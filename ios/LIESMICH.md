# Gecko-Logbuch fürs iPhone

Die App zeigt dieselben Seiten wie die Web-App und bringt mit, was nur eine App kann: Erinnerungen, Einträge und Fotos als Dateien auf dem iPhone, Kurzbefehle am Symbol und sechs App-Symbole.

## Neue Fassung für den App Store

1. Die Web-App ändern wie immer. Die iPhone-App übernimmt es beim Bauen.
2. In `Angaben.xcconfig` die `MARKETING_VERSION` erhöhen.
3. GitHub, Actions, iPhone-App, „Run workflow“: erst „Probe“, dann „Zu Apple hochladen“.

Die Probe baut die App, klickt sie im Simulator durch und legt Bilder und Protokoll in den Zweig `probe`. Sie startet auch bei jeder Änderung am Zweig `app-store`. Auf einem Intel-Mac dauert sie bis zu zwei Stunden, auf einem mit Apple-Chip ginge es schneller, nur ist oft keiner frei. Ein Intel-Mac hat bei GitHub keine Grafikkarte: Streifen im Bild oder ein Fenster, das kurz leer bleibt, kommen daher und nicht von der App.

## Was wo liegt

| Ort | Inhalt |
| --- | --- |
| `Angaben.xcconfig` | Name, Kontakt, Version und Kennung der App |
| `bauen.py` | macht aus der Web-App und `iphone/` den Ordner `Gecko/www` und schreibt `datenschutz.html` und `hilfe.html` |
| `iphone/` | was in der iPhone-App anders ist: Speicher, Erinnerungen, Tastatur, die Zeilen „Auf dem iPhone“ in den Einstellungen |
| `texte/` | Datenschutz und Hilfe, für die App und fürs Internet |
| `Gecko/` | die App in Swift, ohne fremde Bausteine |
| `GeckoPruefung/` | einmal durch die App, wie ein Mensch es täte |
| `werkzeug/` | Probelauf, Beispieldaten, Hochladen zu Apple, Xcode-Projekt |

Zum Hochladen braucht GitHub drei Einträge unter Settings, Secrets and variables, Actions: `APPLE_KEY_ID`, `APPLE_ISSUER_ID` und `APPLE_KEY_P8`. Sie kommen aus App Store Connect, der Schlüssel braucht die Rolle Admin.
