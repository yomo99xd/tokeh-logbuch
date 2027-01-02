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
        fertig()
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
        fertig()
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
        let tasten = app.keyboards.firstMatch
        guard da(tasten), feld.frame.maxY <= tasten.frame.minY else { throw fehlt("Feld über der Tastatur") }
        try gezeichnet("Gewicht")
        try tipp("Eintragen", genau: true) // die Tastatur ist noch offen, der Knopf liegt darüber
        try erwarte("41\u{a0}g") // in der Liste hält ein geschütztes Leerzeichen beides zusammen
        oeffnen("seite:futter")
        try erwarte("41\u{a0}g")
        bild("Nach dem Neustart")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.42))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.1, dy: 0.42)))
        bild("Nach dem Wischen")
        fertig()
    }

    func test3Sicherung() throws {
        oeffnen("seite:einstellungen")
        try tipp("Daten sichern")
        try tipp("Sicherung speichern")
        try vonIOS("In Dateien sichern", "Save to Files", bild: "Sicherung teilen")
        try vonIOS("Sichern", "Save", bild: "In Dateien sichern")
        try erwarte("gesichert heute")
        bild("Gesichert")
        fertig()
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
        iOS.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1)).tap() // dort steht sie. Eine Frage, wo genau, dauert zu lange
        if !app.wait(for: .runningForeground, timeout: 30) { // zu spät, sie ist oben schon weg und liegt jetzt in der Mitteilungszentrale
            iOS.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0))
                .press(forDuration: 0.1, thenDragTo: iOS.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.9)))
            for _ in 0..<4 where app.state != .runningForeground { // liegt sie in einem Stapel, klappt der erste Tipp ihn nur auf
                bild("Mitteilungszentrale")
                guard da(meldung, frist: 30) else { throw fehlt("Mitteilung in der Mitteilungszentrale") }
                meldung.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0)).withOffset(CGVector(dx: 0, dy: 30)).tap()
                _ = app.wait(for: .runningForeground, timeout: 30)
            }
        }
        try erwarte("Wetbox")
        bild("Mitteilung angetippt")
        fertig()
    }

    func test2Symbol() throws {
        oeffnen("seite:einstellungen")
        try tipp("App-Symbol")
        bild("App-Symbol")
        try tipp("Kronengecko")
        try vonIOS("OK", bild: "Symbol gewechselt")
        try erwarte("Auf dem iPhone")
        fertig()
    }

    func test3Foto() throws {
        oeffnen("blatt:moment")
        try tipp("Foto wählen")
        try vonIOS("Fotomediathek", "Photo Library", bild: "Foto wählen") { try gezeichnet("Foto oder Meilenstein") }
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
        fertig()
    }

    func test4Datenschutz() throws {
        oeffnen("seite:datenschutz")
        try erwarte("Kurz gesagt")
        bild("Datenschutz")
        fertig()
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
        fertig()
    }
}

// MARK: - Nur für die Fehlersuche: Was verdeckt die Tastatur in der jetzigen App?

final class Tastatur: Mensch {
    /// Bild, und wo Feld, Tastatur, Leiste und Knopf liegen
    private func mitBaum(_ name: String) {
        bild(name)
        let t = XCTAttachment(string: app.debugDescription)
        t.name = "99 " + name
        t.lifetime = .keepAlways
        add(t)
    }

    private func gewicht(_ name: String, _ g: String) throws {
        try tipp("Etwas eintragen")
        try tipp("Gewicht")
        bild(name + " offen")
        let feld = app.webViews.textFields.firstMatch
        guard da(feld) else { throw fehlt("Feld für das Gewicht") }
        feld.typeText(g)
        mitBaum(name + " getippt")
    }

    /// Die Tastatur so, wie WebKit sie von sich aus behandelt: erst wie Version 14, dann mit der Korrektur
    func test1Jetzt() throws {
        oeffnen("seite:futter", "-tastaturAlt", "YES")
        try gewicht("Jetzt", "191")
        falls(["Fertig", "Done"])
        bild("Jetzt Tastatur zu")
        try tipp("Schließen")
        try gewicht("Korrektur", "191")
        falls(["Fertig", "Done"])
        bild("Korrektur Tastatur zu")
        try tipp("Eintragen", genau: true)
        try erwarte("191\u{a0}g")
        bild("Korrektur eingetragen")
        fertig()
    }

    /// Die neue App, wie sie ist
    func test2NeueApp() throws {
        oeffnen("seite:futter")
        try gewicht("Neue App", "192")
        try tipp("Eintragen", genau: true)
        try erwarte("192\u{a0}g")
        bild("Neue App eingetragen")
        fertig()
    }
}

final class Netz: Mensch {
    func test1Jetzt() throws { try durch("Jetzt", "http://localhost:8765/") }
    func test2Neu() throws { try durch("Neu", "http://localhost:8766/") }

    /// Bild, und alles, was in dem Moment da war
    private func mitBaum(_ name: String) {
        bild(name)
        let t = XCTAttachment(string: (app.state == .runningForeground ? app : iOS).debugDescription)
        t.name = "99 " + name
        t.lifetime = .keepAlways
        add(t)
    }

    /// Ein Knopf oder eine Zeile von iOS, mal in Safari, mal daneben. Die Seite selbst zählt nicht
    private func knopf(_ wie: NSPredicate) -> XCUIElement? {
        let arten = [XCUIElement.ElementType.button, .cell, .menuItem].map { NSNumber(value: $0.rawValue) }
        for wo in [app, iOS] {
            let k = wo.descendants(matching: .any).matching(NSPredicate(format: "elementType IN %@", NSArray(array: arten))).matching(wie).firstMatch
            if k.exists { return k }
        }
        return nil
    }

    private func druecke(_ namen: [String]) throws {
        let ende = Date() + 120
        while Date() < ende {
            if let k = knopf(heisst(namen)) { k.tap(); return ruhe() }
            sleep(1)
        }
        throw fehlt(namen[0])
    }

    /// Safari zeigt beim ersten Mal einen Hinweis. Solange er offen ist, ist von der Seite nichts zu erfahren
    private func hinweisWeg() {
        let kreuz = app.buttons.matching(NSPredicate(format: "identifier == %@", "xmark.circle.fill")).firstMatch
        if kreuz.exists { kreuz.tap(); ruhe(); return }
        let daneben = app.descendants(matching: .any).matching(NSPredicate(format: "identifier == %@", "PopoverDismissRegion")).firstMatch
        if daneben.exists { app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1)).tap(); ruhe() }
    }

    /// Ein Knopf der Seite. Gibt die App vom Home-Bildschirm keine Auskunft, dann nach seinem Ort auf einem iPhone mit 390 x 844 Punkten
    private func seite(_ text: String, _ x: CGFloat, _ y: CGFloat) {
        let arten = [XCUIElement.ElementType.button, .switch].map { NSNumber(value: $0.rawValue) }
        if app.state == .runningForeground {
            let ding = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@ AND elementType IN %@", text, NSArray(array: arten))).firstMatch
            if da(ding, frist: 60) { ding.tap(); return ruhe() }
        }
        print("Hinweis: „\(text)“ nach dem Ort angetippt")
        iOS.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y)).tap()
        ruhe()
    }

    private func durch(_ name: String, _ adresse: String) throws {
        app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        app.launch()
        ruhe()
        XCUIDevice.shared.system.open(URL(string: adresse)!)
        ruhe(voll: true)
        let ende = Date() + 300
        while !aufDerSeite("Welche Geckoart").exists {
            if Date() > ende { bild(name + " Seite gibt keine Auskunft"); break } // zu sehen ist sie trotzdem
            hinweisWeg()
            sleep(2)
        }
        hinweisWeg()
        bild(name + " in Safari")
        let mehr = app.buttons["MoreMenuButton"]
        guard da(mehr) else { throw fehlt("Mehr in Safari") }
        mehr.tap()
        ruhe()
        mitBaum(name + " Menü")
        try druecke(["Teilen", "Teilen …", "Teilen…", "Share"])
        mitBaum(name + " Teilen")
        let ablegen = NSPredicate(format: "label CONTAINS[c] 'Home' AND (label CONTAINS[c] 'Bildschirm' OR label CONTAINS[c] 'Screen')")
        for runde in 0..<9 {
            if let k = knopf(ablegen) { k.tap(); ruhe(); break }
            if runde == 8 { throw fehlt("Zum Home-Bildschirm") }
            if runde < 2, let k = knopf(heisst(["Mehr anzeigen", "Weitere anzeigen", "View More", "Show More"])) { k.tap(); ruhe(); continue }
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.85)).press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4)))
            bild(name + " Teilen \(runde)")
        }
        mitBaum(name + " Zum Home-Bildschirm")
        try druecke(["Hinzufügen", "Add"])
        XCUIDevice.shared.press(.home)
        ruhe()
        let symbol = iOS.icons.matching(heisst([name])).firstMatch
        guard da(symbol) else { throw fehlt("Symbol " + name) }
        for _ in 0..<4 where !symbol.isHittable { iOS.swipeLeft(); ruhe() }
        bild(name + " Home-Bildschirm")
        symbol.tap()
        app = XCUIApplication(bundleIdentifier: "com.apple.webapp")
        _ = app.wait(for: .runningForeground, timeout: 60)
        ruhe(voll: true)
        mitBaum(name + " geöffnet")
        seite("Tokeh Gekko", 105, 575)
        seite("Fertig", 195, 781)
        bild(name + " Füttern")
        seite("Etwas eintragen", 195, 788)
        seite("Gewicht", 241, 675)
        ruhe()
        mitBaum(name + " Gewicht")
        if app.state == .runningForeground {
            let feld = app.webViews.textFields.firstMatch
            if da(feld) { feld.typeText("186") }
        } else { // die Tasten 1, 8 und 6 nach ihrem Ort
            for (x, y) in [(66.0, 570.0), (195.0, 681.0), (324.0, 626.0)] { iOS.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y)).tap() }
        }
        bild(name + " Gewicht getippt")
        falls(["Fertig", "Done"])
        bild(name + " Gewicht Tastatur zu")
        fertig()
    }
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
        if !["Timed out while evaluating UI query", "Failed to terminate", "Failed to launch", "Failed to get launch progress"].contains(where: issue.compactDescription.contains) { super.record(issue) }
    }

    private var amEnde = false

    /// Letzte Zeile jeder Prüfung. Bricht Xcode eine unterwegs ab und meldet nichts, fällt das so auf.
    func fertig() { amEnde = true }

    override func tearDown() async throws {
        if !amEnde, testRun?.totalFailureCount == 0 { XCTFail("Mittendrin abgebrochen") }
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
    func da(_ ding: XCUIElement, frist: TimeInterval = 240) -> Bool {
        let ende = Date() + frist
        repeat { if ding.waitForExistence(timeout: 5) { return true } } while Date() < ende
        return false
    }

    /// Wartet, bis die Seite diesen Text zeigt
    func erwarte(_ text: String, frist: TimeInterval = 240) throws {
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
    func vonIOS(_ namen: String..., bild name: String, davor: () throws -> Void = {}) throws {
        let ende = Date() + 120
        repeat {
            for wo in [app, iOS] {
                let knopf = wo.descendants(matching: .any).matching(heisst(namen)).firstMatch
                guard knopf.exists else { continue }
                bild(name)
                try davor()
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

    /// Ist ein Eingabefenster auch gezeichnet und nicht nur da? Sein Kopf ist bei jeder Geckoart hell, die abgedunkelte Seite dahinter nicht.
    func gezeichnet(_ titel: String) throws {
        let zeile = app.webViews.staticTexts.matching(enthaelt(titel)).firstMatch // genauso heißt auch das ganze Fenster
        guard da(zeile) else { throw fehlt(titel) }
        // Gemessen wird gleich rechts neben der Schrift
        let r = CGRect(x: zeile.frame.maxX + 12, y: zeile.frame.minY, width: 60, height: zeile.frame.height)
        let punkte = blick(ab: 0), f = CGFloat(breite) / app.frame.width
        let hell = stride(from: Int(r.minY * f), through: Int(r.maxY * f), by: 1).flatMap { y in
            stride(from: Int(r.minX * f), through: Int(r.maxX * f), by: 1).compactMap { x in
                let i = y * breite + x
                return x >= 0 && x < breite && punkte.indices.contains(i) ? punkte[i] : nil
            }
        }
        if !hell.isEmpty, hell.reduce(0, +) / hell.count >= 100 { return }
        #if arch(x86_64)
        // Ein Intel-Mac bei GitHub hat keine Grafikkarte. Geht die Tastatur oder ein Menü auf, steht der Simulator dort manchmal eine halbe Minute still.
        // WebKit wartet nur 15 Sekunden auf ein Bild und lässt die Fläche dann leer. Auf einem iPhone dauert das Bruchteile einer Sekunde.
        print("Hinweis: Das Fenster „\(titel)“ war da, aber nicht gezeichnet. Auf einem Mac ohne Grafikkarte kommt das vor.")
        #else
        throw fehlt("gezeichnetes Fenster " + titel)
        #endif
    }

    private let breite = 66

    /// Was gerade auf dem Schirm ist, klein und in Grau. Von Anfang an ohne die Statusleiste
    private func blick(ab zeile: Int = 12) -> [Int] {
        let b = breite, h = 143
        var punkte = [UInt8](repeating: 0, count: b * h)
        punkte.withUnsafeMutableBytes { p in
            guard let c = CGContext(data: p.baseAddress, width: b, height: h, bitsPerComponent: 8, bytesPerRow: b, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0),
                  let s = XCUIScreen.main.screenshot().image.cgImage else { return }
            c.draw(s, in: CGRect(x: 0, y: 0, width: b, height: h))
        }
        return punkte[(b * zeile)...].map(Int.init)
    }

    func bild(_ name: String, sofort: Bool = false) {
        if !sofort { ruhe() }
        ablegen(XCTAttachment(screenshot: XCUIScreen.main.screenshot()), name)
    }

    /// Zum Abbrechen: throw fehlt(…). Im Ergebnis liegen dann ein Bild und alles, was in dem Moment da war.
    func fehlt(_ text: String) -> Fehlt {
        bild("fehlt " + text)
        ablegen(XCTAttachment(string: (app.state == .runningForeground ? app : iOS).debugDescription), "fehlt " + text)
        return Fehlt(description: "Nicht gefunden: " + text)
    }

    private func ablegen(_ a: XCTAttachment, _ name: String) {
        Self.nummer += 1
        a.name = String(format: "%02d %@", Self.nummer, name)
        a.lifetime = .keepAlways
        add(a)
    }
}
