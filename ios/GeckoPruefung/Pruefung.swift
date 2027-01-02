import XCTest

/// Einmal durch die App wie ein Mensch: im iPhone-Simulator, mit dem echten Speicher und den echten Fenstern von iOS.
/// Zu jedem Schritt gibt es ein Bild. Der Reihe nach, denn jeder Schritt baut auf dem davor auf.
@MainActor
final class Pruefung: XCTestCase {
    private let app = XCUIApplication()
    private let iOS = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private var nummer = 0

    func testDurchDieApp() {
        continueAfterFailure = true

        // Erster Start: Geckoart wählen
        app.launch()
        XCTAssertTrue(da("Welche Geckoart"), "Die App öffnet und fragt nach der Geckoart")
        bild("Geckoart wählen")
        tipp("Kronengecko")
        bild("Kronengecko gewählt")
        tipp("Fertig")
        XCTAssertTrue(da("Was gab es", frist: 15), "Nach der Wahl geht es mit Füttern los")
        sleep(5) // so lange läuft der Gecko durchs Startbild
        bild("Füttern")

        // Eintragen, App beenden, wieder öffnen: Der Eintrag ist noch da
        neu("Gewicht")
        let feld = app.webViews.textFields.firstMatch
        XCTAssertTrue(feld.waitForExistence(timeout: 5), "Feld für das Gewicht")
        feld.tap()
        feld.typeText("41")
        bild("Gewicht")
        tipp("Eintragen", genau: true)
        XCTAssertTrue(da("41 g"), "Gewicht eingetragen")
        sleep(1)
        app.terminate()
        app.launchArguments = ["-ziel", "seite:futter"] // überspringt das Startbild
        app.launch()
        XCTAssertTrue(da("41 g", frist: 15), "Der Eintrag ist nach dem Neustart noch da")
        bild("Nach dem Neustart")

        // Einstellungen: Erinnerungen, App-Symbol, Sicherung, Datenschutz
        app.terminate()
        app.launchArguments = ["-ziel", "seite:einstellungen"]
        app.launch()
        XCTAssertTrue(da("Auf dem iPhone"), "Einstellungen mit dem Teil fürs iPhone")
        app.swipeUp()
        bild("Einstellungen")
        app.webViews.switches.matching(enthaelt("Erinnerungen")).firstMatch.tap()
        let erlauben = iOS.buttons.matching(NSPredicate(format: "label IN %@", ["Erlauben", "Allow"])).firstMatch
        XCTAssertTrue(erlauben.waitForExistence(timeout: 8), "iOS fragt, ob die App Mitteilungen zeigen darf")
        bild("Mitteilungen erlauben")
        erlauben.tap()
        XCTAssertTrue(da("Uhrzeit"), "Danach steht die Uhrzeit da")
        bild("Erinnerungen an")

        tipp("App-Symbol")
        bild("App-Symbol")
        tipp("Kronengecko")
        let gut = iOS.buttons["OK"]
        if gut.waitForExistence(timeout: 8) { bild("Symbol gewechselt"); gut.tap() }
        XCTAssertTrue(da("Auf dem iPhone"), "Zurück in den Einstellungen")

        app.swipeDown()
        tipp("Daten sichern")
        tipp("Sicherung speichern")
        let teilen = app.otherElements["ActivityListView"]
        XCTAssertTrue(teilen.waitForExistence(timeout: 15), "Das Teilen-Menü von iOS öffnet sich")
        bild("Sicherung teilen")

        app.terminate()
        app.launchArguments = ["-ziel", "seite:datenschutz"]
        app.launch()
        XCTAssertTrue(da("Kurz gesagt"), "Datenschutz in der App")
        bild("Datenschutz")

        // Kurzbefehl: langer Druck auf das Symbol
        app.terminate()
        app.launchArguments = []
        XCUIDevice.shared.press(.home)
        let symbol = iOS.icons["Gecko"]
        if symbol.waitForExistence(timeout: 5) {
            symbol.press(forDuration: 1.3)
            bild("Kurzbefehle")
            let klima = iOS.buttons.matching(enthaelt("Klima messen")).firstMatch
            XCTAssertTrue(klima.waitForExistence(timeout: 5), "Kurzbefehle am Symbol")
            klima.tap()
            XCTAssertTrue(da("Bodengrund", frist: 15), "Der Kurzbefehl öffnet das Blatt fürs Klima")
            bild("Klima über Kurzbefehl")
        } else {
            XCTFail("Symbol auf dem Home-Bildschirm nicht gefunden")
        }
    }

    // MARK: Werkzeug

    private func enthaelt(_ text: String) -> NSPredicate { NSPredicate(format: "label CONTAINS[c] %@", text) }

    private func da(_ text: String, frist: TimeInterval = 20) -> Bool {
        app.webViews.descendants(matching: .any).matching(enthaelt(text)).firstMatch.waitForExistence(timeout: frist)
    }

    private func tipp(_ text: String, genau: Bool = false) {
        let passt = genau ? NSPredicate(format: "label == %@", text) : enthaelt(text)
        let knopf = app.webViews.buttons.matching(passt).firstMatch
        guard knopf.waitForExistence(timeout: 20) else {
            bild("fehlt " + text)
            return XCTFail("Knopf fehlt: \(text)")
        }
        knopf.tap()
        sleep(1)
    }

    private func neu(_ was: String) {
        tipp("Etwas eintragen")
        bild("Etwas eintragen")
        tipp(was)
    }

    private func bild(_ name: String) {
        nummer += 1
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = String(format: "%02d %@", nummer, name)
        a.lifetime = .keepAlways
        add(a)
    }
}
