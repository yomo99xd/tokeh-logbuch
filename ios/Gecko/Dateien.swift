import UIKit
import WebKit

/// Gibt der Seite ihre Dateien: gecko://localhost/… liegt in der App, gecko://localhost/foto/… im Speicher.
/// Nichts davon kommt aus dem Internet.
@MainActor
final class Dateien: NSObject, WKURLSchemeHandler {
    private let speicher: Speicher
    private let www = Bundle.main.bundleURL.appendingPathComponent("www", isDirectory: true)
    private let arbeit = DispatchQueue(label: "dateien", qos: .userInitiated, attributes: .concurrent)
    /// Offene Anfragen. Die Nummer zählt hoch, damit eine späte Antwort nie bei einer anderen Anfrage landet
    private var offen: [Int: any WKURLSchemeTask] = [:]
    private var zaehler = 0

    init(speicher: Speicher) { self.speicher = speicher }

    func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
        guard let adresse = urlSchemeTask.request.url else { return urlSchemeTask.didFailWithError(URLError(.badURL)) }
        zaehler += 1
        let nummer = zaehler, www = self.www, speicher = self.speicher
        offen[nummer] = urlSchemeTask
        arbeit.async {
            let (stand, typ, daten) = Self.suche(adresse, www: www, speicher: speicher)
            DispatchQueue.main.async {
                // Inzwischen abgebrochen? Dann darf nichts mehr kommen
                guard let anfrage = self.offen.removeValue(forKey: nummer) else { return }
                // Eine HTTP-Antwort, damit fetch() in der Seite „ok“ meldet
                let kopf = HTTPURLResponse(url: adresse, statusCode: stand, httpVersion: "HTTP/1.1",
                                           headerFields: ["Content-Type": typ, "Content-Length": String(daten.count)])!
                anfrage.didReceive(kopf)
                anfrage.didReceive(daten)
                anfrage.didFinish()
            }
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {
        offen = offen.filter { $0.value !== urlSchemeTask }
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
