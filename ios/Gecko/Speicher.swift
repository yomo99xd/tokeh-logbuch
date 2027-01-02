import Foundation

/// Das Logbuch und die Fotos, als Dateien in der App.
///
/// Der Ordner liegt in „Application Support“: iOS räumt ihn nicht von sich aus auf, und er gehört zur
/// iCloud-Sicherung des iPhones.
///
///     logbuch.json   alle Einträge, Notizen und Einstellungen, jedes Mal ganz und in einem Zug geschrieben
///     frueher/       der Stand vom Beginn jedes Tages, an dem etwas eingetragen wurde, die letzten zehn
///     fotos/         eine Datei je Foto
struct Speicher: Sendable {
    enum Fehler: Error { case voll, kennung, bild }

    static let behalten = 10

    let ordner: URL
    private var logbuch: URL { ordner.appendingPathComponent("logbuch.json") }
    private var frueher: URL { ordner.appendingPathComponent("frueher", isDirectory: true) }
    private var fotos: URL { ordner.appendingPathComponent("fotos", isDirectory: true) }

    func anlegen() throws {
        for o in [frueher, fotos] {
            try FileManager.default.createDirectory(at: o, withIntermediateDirectories: true)
        }
    }

    // MARK: Logbuch

    /// Stufe 0 ist der neueste Stand, 1 und mehr sind die früheren, falls eine Datei einmal beschädigt ist.
    /// nil heißt: Weiter zurück gibt es keinen. Lässt sich eine vorhandene Datei nicht öffnen, ist das ein Fehler:
    /// Sonst hielte die App das Logbuch für leer und schriebe darüber.
    func laden(stufe: Int = 0) throws -> String? {
        let neu = FileManager.default.fileExists(atPath: logbuch.path) ? [logbuch] : []
        let staende = neu + staendeVonFrueher().reversed()
        guard staende.indices.contains(stufe) else { return nil }
        return String(decoding: try Data(contentsOf: staende[stufe]), as: UTF8.self)
    }

    /// tag: Kalendertag als 2026-12-31. Beim ersten Schreiben eines Tages bleibt der bisherige Stand als Kopie liegen
    func schreiben(_ text: String, tag: String) throws {
        let da = FileManager.default
        let kopie = frueher.appendingPathComponent(tag + ".json")
        if da.fileExists(atPath: logbuch.path), !da.fileExists(atPath: kopie.path) {
            try? da.copyItem(at: logbuch, to: kopie)
            for alt in staendeVonFrueher().dropLast(Self.behalten) { try? da.removeItem(at: alt) }
        }
        try sichern(Data(text.utf8), nach: logbuch)
    }

    private func staendeVonFrueher() -> [URL] {
        let alle = (try? FileManager.default.contentsOfDirectory(atPath: frueher.path)) ?? []
        return alle.filter { $0.hasSuffix(".json") }.sorted().map { frueher.appendingPathComponent($0) }
    }

    /// Entweder steht danach die ganze Datei da oder noch die alte, nie eine halbe
    private func sichern(_ daten: Data, nach ziel: URL) throws {
        do {
            try daten.write(to: ziel, options: .atomic)
        } catch let x as CocoaError where x.code == .fileWriteOutOfSpace {
            throw Fehler.voll
        }
    }

    // MARK: Fotos

    private static let endungen = ["image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"]

    /// Nur Buchstaben, Ziffern, _ und -, damit eine Kennung nie aus dem Ordner hinausführt
    static func gueltig(_ kennung: String) -> Bool {
        (8...80).contains(kennung.utf8.count) && kennung.utf8.allSatisfy {
            (48...57).contains($0) || (65...90).contains($0) || (97...122).contains($0) || $0 == 95 || $0 == 45
        }
    }

    private func stellen(_ kennung: String) -> [(ort: URL, typ: String)] {
        Self.endungen.sorted { $0.value < $1.value }.map { (fotos.appendingPathComponent("\(kennung).\($0.value)"), $0.key) }
    }

    func fotoSchreiben(_ kennung: String, typ: String, daten: Data) throws {
        guard Self.gueltig(kennung) else { throw Fehler.kennung }
        guard let endung = Self.endungen[typ], !daten.isEmpty else { throw Fehler.bild }
        try sichern(daten, nach: fotos.appendingPathComponent("\(kennung).\(endung)"))
    }

    func fotoLesen(_ kennung: String) -> (daten: Data, typ: String)? {
        guard Self.gueltig(kennung) else { return nil }
        for s in stellen(kennung) { if let d = try? Data(contentsOf: s.ort) { return (d, s.typ) } }
        return nil
    }

    func fotoLoeschen(_ kennung: String) throws {
        guard Self.gueltig(kennung) else { throw Fehler.kennung }
        for s in stellen(kennung) where FileManager.default.fileExists(atPath: s.ort.path) {
            try FileManager.default.removeItem(at: s.ort)
        }
    }

    func fotoListe() throws -> [String] {
        try FileManager.default.contentsOfDirectory(atPath: fotos.path)
            .map { ($0 as NSString).deletingPathExtension }.filter(Self.gueltig).sorted()
    }
}

/// Welche Datei zu einer Adresse der Seite gehört und was darin steckt
enum Inhalt {
    /// Der Weg im Ordner www. nil bei allem, was aus ihm hinausführen würde
    static func weg(_ adresse: URL) -> String? {
        let teile = adresse.path.split(separator: "/")
        guard !teile.contains(where: { $0.hasPrefix(".") || $0.contains("\0") }) else { return nil }
        return teile.isEmpty ? "index.html" : teile.joined(separator: "/")
    }

    static func typ(_ weg: String) -> String {
        switch (weg as NSString).pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "txt": return "text/plain; charset=utf-8"
        case "json": return "application/json"
        case "webp": return "image/webp"
        case "png": return "image/png"
        case "jpg": return "image/jpeg"
        case "woff": return "font/woff"
        case "wav": return "audio/wav"
        default: return "application/octet-stream"
        }
    }

    /// Ein durchsichtiger Punkt, falls es ein Foto nicht mehr gibt
    static let leer = Data(base64Encoded: "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")!

    /// Ein Dateiname, den man teilen kann
    static func dateiname(_ name: String) -> String {
        let n = String(name.map { "/\\:\0".contains($0) ? "-" : $0 }.prefix(120)).trimmingCharacters(in: .whitespacesAndNewlines)
        return n.isEmpty || n.hasPrefix(".") ? "Gecko-Logbuch" + n : n
    }
}

/// Eine Mitteilung, wie die Seite sie bestellt: { id, t: [Jahr, Monat, Tag, Stunde, Minute], titel, text, ziel }
struct Erinnerung: Equatable, Sendable {
    let id: String, wann: DateComponents, titel: String, text: String, ziel: [String: String]

    init?(_ n: [String: Any]) {
        guard let id = n["id"] as? String, let t = n["t"] as? [Int], t.count == 5,
              let titel = n["titel"] as? String, let text = n["text"] as? String, !text.isEmpty else { return nil }
        self.id = id
        wann = DateComponents(year: t[0], month: t[1], day: t[2], hour: t[3], minute: t[4])
        self.titel = titel
        self.text = text
        ziel = n["ziel"] as? [String: String] ?? [:]
    }
}
