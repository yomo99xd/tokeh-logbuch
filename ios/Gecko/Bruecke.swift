import UIKit
import WebKit

/// Nimmt entgegen, was die Seite vom iPhone braucht. Jede Nachricht ist { tun: "…", … } und bekommt genau eine Antwort.
/// Das Gegenstück in der Seite steht in geraet.js und iphone.js.
@MainActor
final class Bruecke: NSObject, WKScriptMessageHandlerWithReply {
    typealias Antwort = @MainActor @Sendable (Any?, String?) -> Void

    weak var fenster: Fenster?
    private let speicher: Speicher
    /// Eine Datei nach der anderen: So bleibt die Oberfläche flüssig, und die Reihenfolge stimmt
    private let arbeit = DispatchQueue(label: "speicher", qos: .userInitiated)
    private let paket = FileManager.default.temporaryDirectory.appendingPathComponent("teilen", isDirectory: true)
    private var name = ""

    private let stups = UIImpactFeedbackGenerator(style: .light)
    private let wahl = UISelectionFeedbackGenerator()
    private let meldung = UINotificationFeedbackGenerator()

    init(speicher: Speicher) { self.speicher = speicher }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping @MainActor @Sendable (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let n = message.body as? [String: Any], let tun = n["tun"] as? String else {
            return replyHandler(nil, "unbekannt")
        }
        let speicher = self.speicher
        func text(_ k: String) -> String { n[k] as? String ?? "" }

        switch tun {
        // Logbuch
        case "laden":
            let stufe = n["stufe"] as? Int ?? 0
            hinten(replyHandler) { try speicher.laden(stufe: stufe) }
        case "schreiben":
            let t = text("text"), tag = Self.kalendertag(Date())
            hinten(replyHandler) { try speicher.schreiben(t, tag: tag); return true }

        // Fotos
        case "fotoSchreiben":
            let id = text("id"), typ = text("typ"), daten = text("daten")
            hinten(replyHandler) {
                guard let d = Data(base64Encoded: daten) else { throw Speicher.Fehler.bild }
                try speicher.fotoSchreiben(id, typ: typ, daten: d)
                return true
            }
        case "fotoLesen": // als Text für die Sicherung
            let id = text("id")
            hinten(replyHandler) { speicher.fotoLesen(id).map { "data:\($0.typ);base64," + $0.daten.base64EncodedString() } }
        case "fotoLoeschen":
            let id = text("id")
            hinten(replyHandler) { try speicher.fotoLoeschen(id); return true }
        case "fotoListe":
            hinten(replyHandler) { try speicher.fotoListe() }

        // Eine Datei teilen: Sie kommt in Stücken, damit auch eine große Sicherung in den Arbeitsspeicher passt
        case "teilenAnfang":
            name = Inhalt.dateiname(text("name"))
            let ort = paket, datei = paket.appendingPathComponent(name)
            hinten(replyHandler) {
                try? FileManager.default.removeItem(at: ort)
                try FileManager.default.createDirectory(at: ort, withIntermediateDirectories: true)
                try Data().write(to: datei)
                return true
            }
        case "teilenStueck":
            let datei = paket.appendingPathComponent(name), daten = text("daten")
            hinten(replyHandler) {
                guard let d = Data(base64Encoded: daten) else { throw Speicher.Fehler.bild }
                let h = try FileHandle(forWritingTo: datei)
                defer { try? h.close() }
                try h.seekToEnd()
                try h.write(contentsOf: d)
                return true
            }
        case "teilen":
            guard let fenster else { return replyHandler(nil, "fehler") }
            fenster.teilen(paket.appendingPathComponent(name)) { replyHandler($0 ? "fertig" : "abgebrochen", nil) }

        // Erinnerungen
        case "erinnerungen":
            Erinnerungen.planen((n["liste"] as? [[String: Any]] ?? []).compactMap(Erinnerung.init)) { replyHandler($0, nil) }
        case "erinnern": // was in der App eingestellt ist: { an, zeit } als Text
            UserDefaults.standard.set(text("wert"), forKey: "erinnern")
            replyHandler(true, nil)
        case "erlauben":
            Erinnerungen.erlauben { replyHandler($0, nil) }
        case "einstellungen":
            if let u = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(u) }
            replyHandler(true, nil)

        // Alles Übrige
        case "stand":
            let symbol = UIApplication.shared.alternateIconName ?? ""
            let erinnern = UserDefaults.standard.string(forKey: "erinnern") ?? ""
            Erinnerungen.stand { replyHandler(["mitteilungen": $0, "erinnern": erinnern, "symbol": symbol], nil) }
        case "ziel": // Die Seite ist bereit. Wartet schon ein Kurzbefehl oder eine angetippte Mitteilung?
            replyHandler(Ziel.abholen() ?? [:], nil)
        case "symbol": // leer: das Symbol mit dem Tokeh
            let s = text("name")
            UIApplication.shared.setAlternateIconName(s.isEmpty ? nil : s) { fehler in
                let ok = fehler == nil
                DispatchQueue.main.async { replyHandler(ok, ok ? nil : "fehler") }
            }
        case "fuehlen":
            switch text("art") {
            case "wahl": wahl.selectionChanged()
            case "fertig": meldung.notificationOccurred(.success)
            default: stups.impactOccurred()
            }
            replyHandler(true, nil)
        default:
            replyHandler(nil, "unbekannt")
        }
    }

    private func hinten(_ antwort: @escaping Antwort, _ tu: @escaping @Sendable () throws -> Any?) {
        arbeit.async {
            let wert: Any?, fehler: String?
            do {
                wert = try tu() ?? NSNull()
                fehler = nil
            } catch {
                wert = nil
                if case Speicher.Fehler.voll = error { fehler = "voll" } else { fehler = "fehler" }
            }
            DispatchQueue.main.async { antwort(wert, fehler) }
        }
    }

    static func kalendertag(_ d: Date) -> String {
        let t = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", t.year!, t.month!, t.day!)
    }
}
