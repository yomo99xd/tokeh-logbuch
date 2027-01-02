import UIKit
import XCTest

// Bedient die App wie ein Mensch: im iPhone-Simulator, mit dem echten Speicher und den echten Fenstern von iOS.
// Zu jedem Schritt gibt es ein Bild. probe.py startet die drei Klassen einzeln, jedes Mal mit einer frisch geladenen App.

/// Der Weg von der Web-App hierher: Die Sicherung liegt schon in „Dateien“, dorthin legt sie probe.py
final class Umzug: Mensch {
    func testSicherungEinlesen() throws {
        oeffnen()
        try erwarte("Ich habe schon eine Sicherung", frist: 400)
        try tipp("Ich habe schon eine Sicherung")
        try tipp("Sicherung einlesen")
        let datei = app.descendants(matching: .any).matching(enthaelt("Umzug")).firstMatch
        // „Dateien“ beginnt mal hier, mal dort
        for weg in [["Durchsuchen", "Browse"], ["Auf meinem iPhone", "On My iPhone"]] where !da(datei, frist: 15) { falls(weg) }
        guard da(datei) else { throw fehlt("Sicherung in Dateien") }
        bild("Sicherung in Dateien")
        datei.tap()
        ruhe()
        falls(["Öffnen", "Open"])
        bild("Eingelesen")
        oeffnen("seite:tokeh")
        try erwarte("Gigi")
        bild("Steckbrief nach dem Umzug")
        oeffnen("seite:fotos")
        try erwarte("Eingezogen")
        bild("Fotos nach dem Umzug")
    }
}

/// Jemand lädt die App zum ersten Mal. Die Schritte bauen aufeinander auf.
final class ErsterStart: Mensch {
    func test1Geckoart() throws {
        oeffnen()
        try erwarte("Ich habe schon eine Sicherung", frist: 400)
        bild("Geckoart wählen")
        try tipp("Kronengecko")
        bild("Kronengecko gewählt")
        try tipp("Fertig")
        try erwarte("Was gab es")
        bild("Füttern")
    }

    /// Eintragen, App beenden, wieder öffnen: Der Eintrag ist noch da
    func test2Eintragen() throws {
        oeffnen("seite:futter")
        try tipp("Etwas eintragen")
        bild("Etwas eintragen")
        try tipp("Gewicht")
        let feld = app.webViews.textFields.firstMatch
        guard da(feld) else { throw fehlt("Feld für das Gewicht") }
        feld.tap()
        ruhe()
        feld.typeText("41")
        bild("Gewicht")
        falls(["Fertig", "Done"]) // die Tastatur weg, sie verdeckt den Knopf
        try tipp("Eintragen", genau: true)
        try erwarte("41\u{a0}g") // in der Liste hält ein geschütztes Leerzeichen beides zusammen
        oeffnen("seite:futter")
        try erwarte("41\u{a0}g")
        bild("Nach dem Neustart")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.42))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.1, dy: 0.42)))
        bild("Nach dem Wischen")
    }

    func test3Sicherung() throws {
        oeffnen("seite:einstellungen")
        try tipp("Daten sichern")
        try tipp("Sicherung speichern")
        try vonIOS("In Dateien sichern", "Save to Files", bild: "Sicherung teilen")
        try vonIOS("Sichern", "Save", bild: "In Dateien sichern")
        try erwarte("gesichert heute")
        bild("Gesichert")
    }
}

/// Mit sechs erfundenen Logbüchern, die legt probe.py vorher hinein
final class Alltag: Mensch {
    /// Einschalten und erlauben. Ein paar Minuten später kommt wirklich eine Mitteilung, und sie führt zu dem Gecko, um den es geht.
    func test1Erinnerungen() throws {
        let um = Calendar.current.dateComponents([.hour, .minute], from: Date() + 300)
        // Mit Anführungszeichen ringsum, sonst hält iOS die Klammern für eine Liste
        oeffnen("seite:einstellungen", "-erinnern", String(format: #""{\"an\":false,\"zeit\":\"%02d:%02d\"}""#, um.hour!, um.minute!))
        try tipp("Erinnerungen")
        try vonIOS("Erlauben", "Allow", bild: "Mitteilungen erlauben")
        try erwarte("Uhrzeit")
        bild("Erinnerungen an")
        XCUIDevice.shared.press(.home)
        let meldung = iOS.descendants(matching: .any).matching(enthaelt("Wetbox")).firstMatch // diese Aufgabe ist beim Fettschwanzgecko fällig
        guard da(meldung, frist: 420) else { throw fehlt("Mitteilung") }
        bild("Mitteilung", sofort: true)
        sleep(8) // dann ist sie oben weg und liegt in der Mitteilungszentrale
        iOS.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0))
            .press(forDuration: 0.1, thenDragTo: iOS.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.9)))
        bild("Mitteilungszentrale")
        guard da(meldung, frist: 30) else { throw fehlt("Mitteilung in der Mitteilungszentrale") }
        for _ in 0..<3 where app.state != .runningForeground { // liegt sie in einem Stapel, klappt der erste Tipp ihn nur auf
            meldung.tap()
            ruhe()
        }
        try erwarte("Wetbox")
        bild("Mitteilung angetippt")
    }

    func test2Symbol() throws {
        oeffnen("seite:einstellungen")
        try tipp("App-Symbol")
        bild("App-Symbol")
        try tipp("Kronengecko")
        try vonIOS("OK", bild: "Symbol gewechselt")
        try erwarte("Auf dem iPhone")
    }

    func test3Foto() throws {
        oeffnen("blatt:moment")
        try tipp("Foto wählen")
        try vonIOS("Fotomediathek", "Photo Library", bild: "Foto wählen")
        let foto = app.images.matching(NSPredicate(format: "identifier CONTAINS 'PXGGridLayout' OR label BEGINSWITH 'Foto,' OR label BEGINSWITH 'Photo,'")).firstMatch
        // Dieses Fenster gehört iOS. Heißen die Bilder dort einmal anders, dann auf die Stelle, an der eins liegt
        let stelle = da(foto, frist: 60) ? foto.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)) : app.coordinate(withNormalizedOffset: CGVector(dx: 0.17, dy: 0.6))
        bild("Mediathek")
        stelle.tap()
        ruhe()
        falls(["Hinzufügen", "Add", "Fertig", "Done"]) // iOS zeigt das gewählte Foto erst noch einmal groß
        try erwarte("Anderes Foto")
        try tipp("Erste Häutung")
        bild("Foto gewählt")
        try tipp("Eintragen", genau: true)
        try weg("Anderes Foto")
        oeffnen("seite:fotos")
        try erwarte("Erste Häutung")
        bild("Fotos")
    }

    func test4Datenschutz() throws {
        oeffnen("seite:datenschutz")
        try erwarte("Kurz gesagt")
        bild("Datenschutz")
    }

    /// Langer Druck auf das Symbol
    func test5Kurzbefehl() throws {
        oeffnen()
        XCUIDevice.shared.press(.home)
        ruhe()
        let symbol = iOS.icons["Gecko"]
        guard da(symbol) else { throw fehlt("Symbol auf dem Home-Bildschirm") }
        for _ in 0..<4 where !symbol.isHittable { iOS.swipeLeft(); ruhe() }
        bild("Home-Bildschirm")
        symbol.press(forDuration: 1.5)
        try vonIOS("Klima messen", bild: "Kurzbefehle")
        try erwarte("Bodengrund")
        bild("Klima über Kurzbefehl")
    }
}

// MARK: - Lupe, nur für die Fehlersuche

class Blick: Mensch {
    func b(_ name: String) {
        let uhr = DateFormatter()
        uhr.dateFormat = "HH.mm.ss"
        bild(uhr.string(from: Date()) + " " + name, sofort: true)
    }

    func knopf(_ text: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
    }

    func reihe(_ name: String, _ n: Int = 5) { for i in 1...n { b("\(name) \(i)"); usleep(1_500_000) } }

    func gewicht(_ name: String) throws {
        let feld = app.webViews.textFields.firstMatch
        guard da(feld) else { throw fehlt("Feld") }
        b(name + " davor")
        feld.tap()
        reihe(name + " Feld")
        ruhe()
        b(name + " in Ruhe")
        feld.typeText("41")
        ruhe()
        b(name + " getippt")
    }

    func foto(_ name: String) throws {
        let w = knopf("Foto wählen")
        guard da(w) else { throw fehlt("Foto wählen") }
        b(name + " davor")
        w.tap()
        reihe(name + " Menü", 3)
        ruhe()
        b(name + " in Ruhe")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.93)).tap()
        ruhe()
        b(name + " Menü wieder zu")
    }
}

/// So, wie die App ist
final class Lupe: Blick {
    func test1Gewicht() throws {
        oeffnen("seite:futter", "-lupe", "1")
        try tipp("Etwas eintragen")
        b("Eintragen")
        knopf("Gewicht").tap()
        reihe("Gewicht offen")
        ruhe()
        b("Gewicht in Ruhe")
        try gewicht("Gewicht")
        falls(["Fertig", "Done"])
        b("Tastatur weg")
    }

    func test2Foto() throws {
        oeffnen("blatt:moment", "-lupe", "1")
        try foto("Foto")
    }

    /// Die Web-App, wie sie im Netz steht, im Safari des Simulators
    func test3Safari() throws {
        app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        app.launch()
        ruhe()
        b("Safari")
        XCUIDevice.shared.system.open(URL(string: "https://yomo99xd.github.io/tokeh-logbuch/")!)
        sleep(10)
        ruhe(voll: true)
        b("Seite")
        try tipp("Fertig")
        b("Füttern")
        try tipp("Etwas eintragen")
        b("Eintragen")
        knopf("Gewicht").tap()
        reihe("Safari Gewicht offen", 3)
        try gewicht("Safari")
        falls(["Fertig", "Done"])
        b("Safari Tastatur weg")
        try tipp("Schließen")
        try tipp("Etwas eintragen")
        knopf("Foto").tap()
        ruhe()
        try foto("Safari Foto")
    }
}

/// Dasselbe mit kleinen Änderungen, um die Ursache einzukreisen
final class Varianten: Blick {
    private let alle: [(String, [String])] = [
        ("A wie bisher", []),
        ("B kein Rollen", ["-stil", "dialog{overflow:hidden!important}"]),
        ("C keine Bewegung", ["-stil", "dialog,dialog::backdrop,dialog *{animation:none!important;transition:none!important}"]),
        ("D Kopf klebt nicht", ["-stil", ".blatt>header{position:relative!important}"]),
        ("E ohne Rundung", ["-stil", "dialog{border-radius:0!important}"]),
        ("F deckend", ["-dicht", "1"]),
        ("G Kanten", ["-kanten", "1"]),
        ("H Platz", ["-platz", "1"]),
        ("I ohne Knöpfe", ["-stil", "dialog .seg,dialog textarea{display:none!important}"])
    ]

    private func los(_ ziel: String, _ tu: (String) throws -> Void) throws {
        for (name, stil) in alle {
            app.launchArguments = ["-ziel", ziel] + stil.map { $0.contains("{") ? "\"" + $0 + "\"" : $0 }
            app.launch()
            ruhe(voll: true)
            try? tu(name)
        }
    }

    func test1Gewicht() throws { try los("blatt:weight", gewicht) }
    func test2Foto() throws { try los("blatt:moment", foto) }
}

// MARK: - Werkzeug

@MainActor
class Mensch: XCTestCase {
    var app = XCUIApplication()
    let iOS = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private static var nummer = 0

    struct Fehlt: Error, CustomStringConvertible { let description: String }

    /// Auf einem Mac ohne Grafikkarte dauert eine Antwort manchmal länger, als Xcode auf sie wartet, und die App geht nicht schnell genug auf oder zu.
    /// Das ist kein Fehler der App: da() und oeffnen() versuchen es noch einmal, und was wirklich fehlt, meldet fehlt().
    nonisolated override func record(_ issue: XCTIssue) {
        if !["Timed out while evaluating UI query", "Failed to terminate", "Failed to launch"].contains(where: issue.compactDescription.contains) { super.record(issue) }
    }

    /// Öffnet die App neu und wartet, bis die Seite ganz da ist. Mit einem Ziel beginnt sie dort.
    func oeffnen(_ ziel: String? = nil, _ mehr: String...) {
        app.launchArguments = (ziel.map { ["-ziel", $0] } ?? []) + mehr
        for _ in 0..<3 {
            app.launch()
            if app.wait(for: .runningForeground, timeout: 60) { break }
        }
        ruhe(voll: true)
    }

    func enthaelt(_ text: String) -> NSPredicate { NSPredicate(format: "label CONTAINS[c] %@", text) }
    func heisst(_ namen: [String]) -> NSPredicate { NSPredicate(format: "label IN %@", NSArray(array: namen)) }
    func aufDerSeite(_ text: String) -> XCUIElement { app.webViews.descendants(matching: .any).matching(enthaelt(text)).firstMatch }

    /// Fragt so lange, bis das Ding da ist
    func da(_ ding: XCUIElement, frist: TimeInterval = 120) -> Bool {
        let ende = Date() + frist
        repeat { if ding.waitForExistence(timeout: 5) { return true } } while Date() < ende
        return false
    }

    /// Wartet, bis die Seite diesen Text zeigt
    func erwarte(_ text: String, frist: TimeInterval = 120) throws {
        if !da(aufDerSeite(text), frist: frist) { throw fehlt(text) }
    }

    /// Wartet, bis die Seite diesen Text nicht mehr zeigt
    func weg(_ text: String) throws {
        let ende = Date() + 120
        while aufDerSeite(text).exists {
            if Date() > ende { throw fehlt("Ende von " + text) }
            sleep(1)
        }
    }

    /// Tippt auf einen Knopf oder Schalter der Seite, sonst auf den Text
    func tipp(_ text: String, genau: Bool = false) throws {
        let arten = [XCUIElement.ElementType.button, .switch, .toggle, .checkBox, .link, .staticText].map { NSNumber(value: $0.rawValue) }
        let ding = app.webViews.descendants(matching: .any)
            .matching(NSPredicate(format: genau ? "label == %@ AND elementType IN %@" : "label CONTAINS[c] %@ AND elementType IN %@", text, NSArray(array: arten))).firstMatch
        if !ding.exists {
            guard da(ding) else { throw fehlt(text) }
            ruhe() // was gerade erst erscheint, bewegt sich vielleicht noch
        }
        ding.tap()
        ruhe()
    }

    /// Ein Fenster von iOS: erst ein Bild, dann der Knopf. Mal gehört er zur App, mal zum Home-Bildschirm.
    func vonIOS(_ namen: String..., bild name: String) throws {
        let ende = Date() + 120
        repeat {
            for wo in [app, iOS] {
                let knopf = wo.descendants(matching: .any).matching(heisst(namen)).firstMatch
                guard knopf.exists else { continue }
                bild(name)
                knopf.tap()
                return ruhe()
            }
            usleep(500_000)
        } while Date() < ende
        throw fehlt(namen[0])
    }

    /// Tippt darauf, falls es in der nächsten halben Minute da ist
    func falls(_ namen: [String]) {
        let knopf = app.descendants(matching: .any).matching(heisst(namen)).firstMatch
        if da(knopf, frist: 30) { knopf.tap(); ruhe() }
    }

    /// Weiter, sobald sich auf dem Schirm nichts mehr bewegt, und mit „voll“ erst, wenn auch etwas darauf zu sehen ist.
    /// Ohne Grafikkarte dauert das, und wer die App vorher etwas fragt, bekommt keine Antwort.
    func ruhe(voll: Bool = false) {
        let ende = Date() + (voll ? 300 : 40)
        var alt = [Int](), still = 0
        while still < 2, Date() < ende {
            usleep(700_000)
            let neu = autoreleasepool { blick() }
            let bewegt = alt.isEmpty || zip(neu, alt).reduce(0) { $0 + abs($1.0 - $1.1) } > neu.count / 2
            let leer = zip(neu, neu.dropFirst()).reduce(0) { $0 + abs($1.0 - $1.1) } < neu.count * 5 / 2
            still = bewegt || voll && leer ? 0 : still + 1
            alt = neu
        }
    }

    /// Was gerade auf dem Schirm ist, klein und in Grau, ohne die Statusleiste
    private func blick() -> [Int] {
        let b = 66, h = 143
        var punkte = [UInt8](repeating: 0, count: b * h)
        punkte.withUnsafeMutableBytes { p in
            guard let c = CGContext(data: p.baseAddress, width: b, height: h, bitsPerComponent: 8, bytesPerRow: b, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0),
                  let s = XCUIScreen.main.screenshot().image.cgImage else { return }
            c.draw(s, in: CGRect(x: 0, y: 0, width: b, height: h))
        }
        return punkte[(b * 12)...].map(Int.init)
    }

    func bild(_ name: String, sofort: Bool = false) {
        if !sofort { ruhe() }
        ablegen(XCTAttachment(screenshot: XCUIScreen.main.screenshot()), name)
    }

    /// Zum Abbrechen: throw fehlt(…). Im Ergebnis liegen dann ein Bild und alles, was in dem Moment da war.
    func fehlt(_ text: String) -> Fehlt {
        bild("fehlt " + text)
        ablegen(XCTAttachment(string: app.debugDescription), "fehlt " + text)
        return Fehlt(description: "Nicht gefunden: " + text)
    }

    private func ablegen(_ a: XCTAttachment, _ name: String) {
        Self.nummer += 1
        a.name = String(format: "%02d %@", Self.nummer, name)
        a.lifetime = .keepAlways
        add(a)
    }
}
