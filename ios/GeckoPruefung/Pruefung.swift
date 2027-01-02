import XCTest

/// Bedient die App wie ein Mensch: im iPhone-Simulator, mit dem echten Speicher und den echten Fenstern von iOS.
/// Zu jedem Schritt gibt es ein Bild. Die Prüfungen laufen der Reihe nach und beginnen mit einer frisch geladenen App.
final class Pruefung: Mensch {
    func test1ErsterStart() {
        oeffnen()
        erwarte("Welche Geckoart hast du", frist: 400)
        bild("Geckoart wählen")
        tipp("Kronengecko")
        bild("Kronengecko gewählt")
        tipp("Fertig")
        erwarte("Was gab es")
        sleep(8) // so lange läuft der Gecko durchs Startbild
        bild("Füttern")
    }

    /// Eintragen, App beenden, wieder öffnen: Der Eintrag ist noch da
    func test2Eintragen() {
        oeffnen("seite:futter")
        tipp("Etwas eintragen")
        bild("Etwas eintragen")
        tipp("Gewicht")
        let feld = app.webViews.textFields.firstMatch
        guard feld.waitForExistence(timeout: 90) else { return fehlt("Feld für das Gewicht") }
        ruhig(feld)
        feld.tap()
        feld.typeText("41")
        bild("Gewicht")
        tipp("Eintragen", genau: true)
        erwarte("41 g")
        sleep(2)
        oeffnen("seite:futter")
        erwarte("41 g")
        bild("Nach dem Neustart")
        app.swipeLeft()
        sleep(3)
        bild("Nach dem Wischen")
    }

    func test3Erinnerungen() {
        oeffnen("seite:einstellungen")
        erwarte("Auf dem iPhone")
        app.swipeUp()
        tipp("Erinnerungen")
        vonIOS("Erlauben", "Allow", bild: "Mitteilungen erlauben")
        erwarte("Uhrzeit")
        bild("Erinnerungen an")
    }

    func test4Symbol() {
        oeffnen("seite:einstellungen")
        tipp("App-Symbol")
        bild("App-Symbol")
        tipp("Kronengecko")
        vonIOS("OK", bild: "Symbol gewechselt")
        erwarte("Auf dem iPhone")
    }

    func test5Foto() {
        oeffnen("blatt:moment")
        tipp("Foto wählen")
        vonIOS("Fotomediathek", "Photo Library", bild: "Foto wählen")
        let fotos = app.images.matching(NSPredicate(format: "identifier CONTAINS 'PXGGridLayout' OR label BEGINSWITH 'Foto,' OR label BEGINSWITH 'Photo,'"))
        guard fotos.firstMatch.waitForExistence(timeout: 90) else { return fehlt("Fotos in der Mediathek") }
        sleep(3)
        bild("Mediathek")
        fotos.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        erwarte("Anderes Foto")
        sleep(3)
        bild("Foto gewählt")
        tipp("Eintragen", genau: true)
        sleep(5)
        oeffnen("seite:fotos")
        sleep(5)
        bild("Fotos")
    }

    func test6Sicherung() {
        oeffnen("seite:einstellungen")
        tipp("Daten sichern")
        tipp("Sicherung speichern")
        vonIOS("In Dateien sichern", "Save to Files", bild: "Sicherung teilen")
        vonIOS("Sichern", "Save", bild: "In Dateien sichern")
        erwarte("gesichert heute")
        bild("Gesichert")
    }

    func test7Datenschutz() {
        oeffnen("seite:datenschutz")
        erwarte("Kurz gesagt")
        bild("Datenschutz")
    }

    /// Langer Druck auf das Symbol
    func test8Kurzbefehl() {
        oeffnen()
        XCUIDevice.shared.press(.home)
        sleep(3)
        let symbol = iOS.icons["Gecko"]
        guard symbol.waitForExistence(timeout: 60) else { return fehlt("Symbol auf dem Home-Bildschirm") }
        for _ in 0..<4 where !symbol.isHittable { iOS.swipeLeft(); sleep(2) }
        bild("Home-Bildschirm")
        symbol.press(forDuration: 1.5)
        vonIOS("Klima messen", bild: "Kurzbefehle")
        erwarte("Bodengrund")
        bild("Klima über Kurzbefehl")
    }
}

/// Der Weg von der Web-App hierher: Die Sicherung liegt schon in „Dateien“, dorthin legt sie probe.py.
final class Umzug: Mensch {
    func testSicherungEinlesen() {
        oeffnen()
        erwarte("Welche Geckoart hast du", frist: 400)
        tipp("Ich habe schon eine Sicherung")
        tipp("Sicherung einlesen")
        sleep(5)
        let datei = app.descendants(matching: .any).matching(enthaelt("Umzug")).firstMatch
        // „Dateien“ beginnt mal hier, mal dort
        for weg in [["Durchsuchen", "Browse"], ["Auf meinem iPhone", "On My iPhone"]] where !datei.waitForExistence(timeout: 15) {
            bild("Dateien")
            let k = app.descendants(matching: .any).matching(NSPredicate(format: "label IN %@", NSArray(array: weg))).firstMatch
            if k.exists { k.tap(); sleep(3) }
        }
        guard datei.waitForExistence(timeout: 30) else { return fehlt("Sicherung in Dateien") }
        bild("Sicherung in Dateien")
        datei.tap()
        sleep(4)
        let oeffne = app.buttons.matching(NSPredicate(format: "label IN %@", NSArray(array: ["Öffnen", "Open"]))).firstMatch
        if oeffne.exists { oeffne.tap() }
        sleep(8)
        bild("Eingelesen")
        oeffnen("seite:tokeh")
        erwarte("Gigi")
        bild("Steckbrief nach dem Umzug")
        oeffnen("seite:fotos")
        sleep(5)
        bild("Fotos nach dem Umzug")
    }
}

// MARK: - Werkzeug

@MainActor
class Mensch: XCTestCase {
    let app = XCUIApplication()
    let iOS = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private static var nummer = 0

    /// Öffnet die App neu. Mit einem Ziel beginnt sie dort und ohne Startbild.
    func oeffnen(_ ziel: String? = nil) {
        continueAfterFailure = false
        app.launchArguments = ziel.map { ["-ziel", $0] } ?? []
        app.launch()
    }

    func enthaelt(_ text: String) -> NSPredicate { NSPredicate(format: "label CONTAINS[c] %@", text) }

    /// Wartet, bis die Seite diesen Text zeigt. Auf einem Mac ohne Grafikkarte dauert das.
    func erwarte(_ text: String, frist: TimeInterval = 120) {
        if !app.webViews.descendants(matching: .any).matching(enthaelt(text)).firstMatch.waitForExistence(timeout: frist) { fehlt(text) }
    }

    /// Tippt auf einen Knopf oder Schalter der Seite, sonst auf den Text
    func tipp(_ text: String, genau: Bool = false) {
        let arten = [XCUIElement.ElementType.button, .switch, .toggle, .checkBox, .link, .staticText].map { NSNumber(value: $0.rawValue) }
        let ding = app.webViews.descendants(matching: .any)
            .matching(NSPredicate(format: genau ? "label == %@ AND elementType IN %@" : "label CONTAINS[c] %@ AND elementType IN %@", text, NSArray(array: arten))).firstMatch
        guard ding.waitForExistence(timeout: 120) else { return fehlt(text) }
        ruhig(ding)
        ding.tap()
        sleep(2)
    }

    /// Ein Fenster von iOS: erst ein Bild, dann der Knopf. Mal gehört er zur App, mal zum Home-Bildschirm.
    func vonIOS(_ namen: String..., bild name: String) {
        let passt = NSPredicate(format: "label IN %@", NSArray(array: namen)), ende = Date() + 90
        while Date() < ende {
            for wo in [app, iOS] {
                let knopf = wo.descendants(matching: .any).matching(passt).firstMatch
                guard knopf.exists else { continue }
                sleep(2)
                bild(name)
                return knopf.tap()
            }
            usleep(500_000)
        }
        fehlt(namen[0])
    }

    /// Blätter schieben sich erst ins Bild: weiter, sobald das Ding stillsteht
    func ruhig(_ ding: XCUIElement) {
        var alt = CGRect.null
        for _ in 0..<30 {
            sleep(1)
            let neu = ding.frame
            if neu == alt { return }
            alt = neu
        }
    }

    func bild(_ name: String) { ablegen(XCTAttachment(screenshot: XCUIScreen.main.screenshot()), name) }

    /// Bricht diese Prüfung ab. Im Ergebnis liegen dann ein Bild und alles, was in dem Moment da war.
    func fehlt(_ text: String) {
        bild("fehlt " + text)
        ablegen(XCTAttachment(string: app.debugDescription), "fehlt " + text)
        XCTFail("Nicht gefunden: \(text)")
    }

    private func ablegen(_ a: XCTAttachment, _ name: String) {
        Self.nummer += 1
        a.name = String(format: "%02d %@", Self.nummer, name)
        a.lifetime = .keepAlways
        add(a)
    }
}
