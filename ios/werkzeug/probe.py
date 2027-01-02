#!/usr/bin/env python3
"""Probelauf auf einem Mac von GitHub, ganz ohne Apple-Konto. Siehe .github/workflows/iphone-app.yml

    python3 ios/werkzeug/probe.py <Ordner für das Ergebnis>

1. Baut die App für echte iPhones, nur ohne Unterschrift.
2. Bedient sie im iPhone-Simulator wie ein Mensch (GeckoPruefung/Pruefung.swift), mit einem Bild zu jedem Schritt.
3. Öffnet sie mit erfundenen Beispieldaten und macht Bilder für die Seite im App Store, in der Größe, die Apple verlangt.
"""
import json, plistlib, re, subprocess, sys, tempfile, time
from pathlib import Path

IOS = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import beispiel  # noqa: E402

BUND = dict(re.findall(r'^(\w+) *= *(.*?) *$', (IOS / 'Angaben.xcconfig').read_text('utf-8'), re.M))['PRODUCT_BUNDLE_IDENTIFIER']
# Name des Bilds, Geckoart, Seite
LADEN = [('1-fuettern', 'tokeh', 'seite:futter'), ('2-arten', 'tokeh', 'blatt:art'), ('3-kalender', 'krone', 'seite:verlauf'), ('4-terrarium', 'tag', 'seite:terrarium'),
         ('5-wachstum', 'leopard', 'seite:wachstum'), ('6-einstellungen', 'fett', 'seite:einstellungen'), ('7-steckbrief', 'riese', 'seite:tokeh')]
fehler = []


def lauf(*b, frist=600, **rest):
    print('$', *b[:6], flush=True)
    return subprocess.run([str(x) for x in b], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace', timeout=frist, **rest)


def simctl(*b, **rest):
    return lauf('xcrun', 'simctl', *b, **rest)


def xcode(name, ziel, *b, frist=1500):
    """Das Protokoll kommt ganz ins Ergebnis, auf dem Bildschirm stehen nur Fehler und Warnungen aus unserem Code"""
    r = lauf('xcodebuild', *b, cwd=IOS, frist=frist)
    (ziel / f'{name}.txt').write_text(r.stdout, 'utf-8')
    print('\n'.join(dict.fromkeys(z.strip() for z in r.stdout.splitlines() if re.search(r'(error|warning):|\*\* .* \*\*|Test Case .*(passed|failed)|Executed \d', z)))[-6000:], flush=True)
    if r.returncode:
        fehler.append(name)
    return not r.returncode


def simulator():
    """Das größte iPhone mit dem neuesten iOS: Seine Bilder haben 1320 x 2868 Punkte"""
    alle = json.loads(simctl('list', 'devices', 'available', '--json').stdout)['devices']
    wahl = [([int(z) for z in re.findall(r'\d+', os_)], g['name'], g['udid']) for os_, l in alle.items() if '.iOS-' in os_ for g in l if re.fullmatch(r'iPhone \d+ Pro Max', g['name'])]
    if not wahl:
        sys.exit('Kein passender Simulator da: ' + ', '.join(alle))
    _, name, nr = max(wahl)
    print('Simulator:', *max(wahl)[:2], flush=True)
    return nr


def ohne_unterschrift(ziel, bau):
    """So baut sie auch der Lauf zu Apple. Danach steht in inhalt.txt, was wirklich in der App liegt."""
    if not xcode('bau-iphone', ziel, 'build', '-project', 'Gecko.xcodeproj', '-scheme', 'Gecko', '-configuration', 'Release', '-destination', 'generic/platform=iOS',
                 '-derivedDataPath', bau / 'iphone', 'CODE_SIGNING_ALLOWED=NO'):
        return
    app = bau / 'iphone/Build/Products/Release-iphoneos/Gecko.app'
    info = plistlib.loads((app / 'Info.plist').read_bytes())
    dateien = sorted(d for d in app.rglob('*') if d.is_file())
    (ziel / 'inhalt.txt').write_text(json.dumps(info, ensure_ascii=False, indent=1, default=str) + '\n\n' + '\n'.join(f'{d.stat().st_size:>9} {d.relative_to(app)}' for d in dateien)
                                     + f'\n\nzusammen {sum(d.stat().st_size for d in dateien) / 1e6:.1f} MB\n', 'utf-8')


def bedienen(ziel, bau, nr):
    ergebnis = bau / 'pruefung.xcresult'
    xcode('pruefung', ziel, 'test', '-project', 'Gecko.xcodeproj', '-scheme', 'Gecko', '-destination', f'id={nr}', '-derivedDataPath', bau / 'simulator', '-resultBundlePath', ergebnis)
    roh = bau / 'bilder'
    lauf('xcrun', 'xcresulttool', 'export', 'attachments', '--path', ergebnis, '--output-path', roh)
    (ziel / 'schritte').mkdir()
    if (roh / 'manifest.json').exists():
        for t in json.loads((roh / 'manifest.json').read_text()):
            for a in t.get('attachments', []):
                name = re.sub(r'_\d+_[0-9A-F-]{36}(?=\.\w+$)', '', a.get('suggestedHumanReadableName') or a['exportedFileName'])
                klein(roh / a['exportedFileName'], ziel / 'schritte' / (Path(name).stem + '.jpg'))


def klein(von, nach, breite=660):
    lauf('sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', '--resampleWidth', breite, von, '--out', nach)


def laden(ziel, bau, nr):
    """Beispieldaten in den Speicher der App legen und jede Seite einmal öffnen"""
    (ziel / 'laden').mkdir()
    app = bau / 'simulator/Build/Products/Debug-iphonesimulator/Gecko.app'
    simctl('bootstatus', nr, '-b')
    simctl('uninstall', nr, BUND)
    r = simctl('install', nr, app)
    if r.returncode:
        fehler.append('laden')
        return print(r.stdout)
    simctl('ui', nr, 'appearance', 'light')
    simctl('status_bar', nr, 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100', '--cellularBars', '4', '--wifiBars', '3')
    ordner = Path(simctl('get_app_container', nr, BUND, 'data').stdout.strip()) / 'Library/Application Support'
    for name, art, wohin in LADEN:
        simctl('terminate', nr, BUND)
        beispiel.schreiben(ordner, art)
        r = simctl('launch', nr, BUND, '-ziel', f'art:{art}/{wohin}')
        time.sleep(8)
        simctl('io', nr, 'screenshot', '--type=png', ziel / 'laden' / f'{name}.png')
        if r.returncode:
            fehler.append('laden ' + name)
            print(r.stdout)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    ziel, bau = Path(sys.argv[1]).resolve(), Path(tempfile.mkdtemp())
    ziel.mkdir(parents=True, exist_ok=True)
    version = lauf('xcodebuild', '-version').stdout + lauf('sw_vers').stdout
    r = lauf(sys.executable, IOS / 'bauen.py')
    if r.returncode:
        sys.exit(r.stdout)
    # Der Himmel in der App richtet sich nach der Uhr. In einer dieser drei Gegenden ist immer gerade Tag
    stunde = time.gmtime().tm_hour
    lauf('sudo', 'systemsetup', '-settimezone', 'Africa/Algiers' if 7 <= stunde < 15 else 'America/Phoenix' if 15 <= stunde < 23 else 'Asia/Tokyo')
    time.tzset()
    nr = simulator()
    for schritt in (lambda: ohne_unterschrift(ziel, bau), lambda: bedienen(ziel, bau, nr), lambda: laden(ziel, bau, nr)):
        try:
            schritt()
        except Exception as e:  # der Rest soll trotzdem laufen
            fehler.append(f'{type(e).__name__}: {e}')
            print(fehler[-1], flush=True)
    text = ('Alles hat geklappt.' if not fehler else 'Nicht geklappt: ' + ', '.join(fehler)) + '\n\n' + r.stdout + version
    (ziel / 'ergebnis.txt').write_text(text, 'utf-8')
    print(text)
    sys.exit(bool(fehler))


if __name__ == '__main__':
    main()
