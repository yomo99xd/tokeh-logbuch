import UIKit
@preconcurrency import WebKit // Mit WKURLSchemeTask arbeitet nur der Hauptthread, das sieht der Übersetzer nicht

/// Gibt der Seite ihre Dateien: gecko://localhost/… liegt in der App, gecko://localhost/foto/… im Speicher.
/// Nichts davon kommt aus dem Internet.
@MainActor
final class Dateien: NSObject, WKURLSchemeHandler {
    private let speicher: Speicher
    private let www = Bundle.main.bundleURL.appendingPathComponent("www", isDirectory: true)
    private let arbeit = DispatchQueue(label: "dateien", qos: .userInitiated, attributes: .concurrent)
    private var laufend = Set<ObjectIdentifier>()

    init(speicher: Speicher) { self.speicher = speicher }

    func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
        guard let adresse = urlSchemeTask.request.url else { return urlSchemeTask.didFailWithError(URLError(.badURL)) }
        let nummer = ObjectIdentifier(urlSchemeTask), www = self.www, speicher = self.speicher
        laufend.insert(nummer)
        arbeit.async {
            let (stand, typ, daten) = Self.suche(adresse, www: www, speicher: speicher)
            DispatchQueue.main.async {
                // Inzwischen abgebrochen? Dann darf nichts mehr kommen
                guard self.laufend.remove(nummer) != nil else { return }
                // Eine HTTP-Antwort, damit fetch() in der Seite „ok“ meldet
                let kopf = HTTPURLResponse(url: adresse, statusCode: stand, httpVersion: "HTTP/1.1",
                                           headerFields: ["Content-Type": typ, "Content-Length": String(daten.count)])!
                urlSchemeTask.didReceive(kopf)
                urlSchemeTask.didReceive(daten)
                urlSchemeTask.didFinish()
            }
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {
        laufend.remove(ObjectIdentifier(urlSchemeTask))
    }

    nonisolated private static func suche(_ adresse: URL, www: URL, speicher: Speicher) -> (Int, String, Data) {
        guard let weg = Inhalt.weg(adresse) else { return (404, "text/plain", Data()) }
        if weg.hasPrefix("foto/") {
            guard let f = speicher.fotoLesen(String(weg.dropFirst(5))) else { return (404, "image/gif", Inhalt.leer) }
            return (200, f.typ, f.daten)
        }
        guard let d = try? Data(contentsOf: www.appendingPathComponent(weg)) else { return (404, "text/plain", Data()) }
        return (200, Inhalt.typ(weg), d)
    }
}
