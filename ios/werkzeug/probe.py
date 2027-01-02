#!/usr/bin/env python3
"""Probelauf auf einem Mac von GitHub, ganz ohne Apple-Konto. Siehe .github/workflows/iphone-app.yml

    python3 ios/werkzeug/probe.py <Ordner für das Ergebnis>

1. Baut die App für echte iPhones, nur ohne Unterschrift.
2. Bedient sie im iPhone-Simulator wie ein Mensch (GeckoPruefung/Pruefung.swift), mit einem Bild zu jedem Schritt. Was dabei nicht klappt, bekommt einen zweiten Versuch.
3. Öffnet sie mit erfundenen Beispieldaten und macht Bilder in der Größe, die der App Store verlangt.

Steht in der Beschreibung der Änderung eine Zeile wie „Nur: Umzug, Alltag“, dann laufen nur diese Teile.
"""
import json, os, plistlib, re, shutil, struct, subprocess, sys, tempfile, time
from pathlib import Path

IOS = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import beispiel  # noqa: E402

BUND = dict(re.findall(r'^(\w+) *= *(.*?) *$', (IOS / 'Angaben.xcconfig').read_text('utf-8'), re.M))['PRODUCT_BUNDLE_IDENTIFIER']
# Name des Bilds, Geckoart, Seite
LADEN = [('1-fuettern', 'tokeh', 'seite:futter'), ('2-arten', 'tokeh', 'blatt:art'), ('3-kalender', 'krone', 'seite:verlauf'), ('4-terrarium', 'tag', 'seite:terrarium'),
         ('5-wachstum', 'leopard', 'seite:wachstum'), ('6-einstellungen', 'fett', 'seite:einstellungen'), ('7-steckbrief', 'riese', 'seite:tokeh')]
fehler, zweite = [], []  # was nicht geklappt hat, und was erst beim zweiten Versuch


def lauf(*b, frist=600, leise=False, **rest):
    if not leise:
        print(time.strftime('%H:%M:%S'), *b[:6], flush=True)
    return subprocess.run([str(x) for x in b], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace', timeout=frist, **rest)


def simctl(*b, **rest):
    return lauf('xcrun', 'simctl', *b, **rest)


def xcode(name, ziel, was, *b, frist=2400):
    """Das Protokoll kommt ganz ins Ergebnis, auf dem Bildschirm stehen nur Fehler und Warnungen aus unserem Code. Zurück kommt es nur, wenn etwas nicht geklappt hat"""
    r = lauf('xcodebuild', was, '-project', 'Gecko.xcodeproj', '-scheme', 'Gecko', *b, cwd=IOS, frist=frist)
    (ziel / f'{name}.txt').write_text(r.stdout, 'utf-8')
    print('\n'.join(dict.fromkeys(z.strip() for z in r.stdout.splitlines()
                                  if re.search(r'(error|warning|Hinweis):|\*\* .* \*\*|Test Case .*(passed|failed)|Executed \d', z) and 'not stripping' not in z))[-6000:], flush=True)
    return r.stdout if r.returncode else ''


def bauen(name, ziel, was, *b):
    if xcode(name, ziel, was, *b):
        fehler.append(name)


def simulator(klein=False):
    """Ein iPhone mit dem neuesten iOS. Es startet im Hintergrund, auf Deutsch.
    Für den App Store das größte: Seine Bilder haben 1320 x 2868 Punkte. Zum Bedienen ein iPhone 11, das hat nur ein Drittel so viele, und ohne Grafikkarte rechnet der Mac jeden einzeln aus."""
    alle = json.loads(simctl('list', 'devices', 'available', '--json').stdout)['devices']
    wahl = [([int(z) for z in re.findall(r'\d+', os_)], g['name'], g['udid'], os_) for os_, l in alle.items() if '.iOS-' in os_ for g in l if re.fullmatch(r'iPhone \d+ Pro Max', g['name'])]
    if not wahl:
        sys.exit('Kein passender Simulator da: ' + ', '.join(alle))
    _, name, nr, os_ = max(wahl)
    if klein:
        for art in 'iPhone-14', 'iPhone-16e', 'iPhone-13':
            r = simctl('create', art, 'com.apple.CoreSimulator.SimDeviceType.' + art, os_)
            neu = re.search(r'[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}', r.stdout)
            if neu:
                name, nr = art, neu[0]
                break
            print(r.stdout, flush=True)
    print('Simulator:', name, os_, flush=True)
    sprache = Path.home() / f'Library/Developer/CoreSimulator/Devices/{nr}/data/Library/Preferences/.GlobalPreferences.plist'
    sprache.parent.mkdir(parents=True, exist_ok=True)
    sprache.write_bytes(plistlib.dumps((plistlib.loads(sprache.read_bytes()) if sprache.exists() else {}) | {'AppleLanguages': ['de-DE'], 'AppleLocale': 'de_DE'}))
    subprocess.Popen(['xcrun', 'simctl', 'bootstatus', nr, '-b'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return nr


def ohne_unterschrift(ziel, bau):
    """So baut sie auch der Lauf zu Apple. Danach steht in inhalt.txt, was wirklich in der App liegt."""
    bauen('bau-iphone', ziel, 'build', '-configuration', 'Release', '-destination', 'generic/platform=iOS', '-derivedDataPath', bau / 'iphone', 'CODE_SIGNING_ALLOWED=NO')
    if fehler:
        return
    app = bau / 'iphone/Build/Products/Release-iphoneos/Gecko.app'
    info = plistlib.loads((app / 'Info.plist').read_bytes())
    dateien = sorted(d for d in app.rglob('*') if d.is_file())
    (ziel / 'inhalt.txt').write_text(json.dumps(info, ensure_ascii=False, indent=1, default=str) + '\n\n' + '\n'.join(f'{d.stat().st_size:>9} {d.relative_to(app)}' for d in dateien)
                                     + f'\n\nzusammen {sum(d.stat().st_size for d in dateien) / 1e6:.1f} MB\n', 'utf-8')


def punkte(bild):
    """Das Bild klein und in Grau, Zeile für Zeile, ohne die Statusleiste"""
    klein = bild.with_suffix('.bmp')
    lauf('sips', '-s', 'format', 'bmp', '--resampleWidth', 66, bild, '--out', klein, leise=True)
    b = klein.read_bytes()
    klein.unlink()
    (ab,), (breit, hoch), (tief,) = struct.unpack_from('<I', b, 10), struct.unpack_from('<ii', b, 18), struct.unpack_from('<H', b, 28)
    je, zeile = tief // 8, (breit * tief + 31) // 32 * 4
    reihen = [[sum(b[i:i + 3]) / 3 for i in range(ab + y * zeile, ab + y * zeile + breit * je, je)] for y in range(abs(hoch))]
    return (reihen[::-1] if hoch > 0 else reihen)[abs(hoch) // 12:]


def foto(nr, nach, frist=400):
    """Wartet, bis die Seite ganz da ist: Es ist etwas zu sehen, und es ändert sich nicht mehr. Ohne Grafikkarte dauert das."""
    mittel, ab, alt = lambda l: sum(l) / len(l), time.time(), None
    while time.time() - ab < frist:
        simctl('io', nr, 'screenshot', '--type=png', nach, leise=True)
        neu = punkte(nach)
        if alt and mittel([abs(a - b) for r in neu for a, b in zip(r, r[1:])]) > 2.5 and mittel([abs(a - b) for r, s in zip(neu, alt) for a, b in zip(r, s)]) < .5:
            print(f'{nach.stem}: nach {time.time() - ab:.0f} s fertig', flush=True)
            return True
        alt = neu
        time.sleep(1.5)
    print(f'{nach.stem}: blieb leer', flush=True)
    return False


def frisch(nr, app):
    """Die App neu auf den Simulator legen. Zurück kommt der Ordner, in dem sie ihr Logbuch ablegt"""
    simctl('uninstall', nr, BUND)
    r = simctl('install', nr, app)
    if r.returncode:
        raise RuntimeError('ließ sich nicht laden: ' + r.stdout[-300:])
    return Path(simctl('get_app_container', nr, BUND, 'data').stdout.strip()) / 'Library/Application Support'


def laden(ziel, klein, app, bau):
    """Beispieldaten in den Speicher der App legen und jede Seite einmal öffnen"""
    (ziel / 'laden').mkdir()
    simctl('shutdown', klein)
    nr = simulator()
    simctl('bootstatus', nr, '-b', frist=900)
    ansehnlich(nr)
    warmlaufen(nr, app, bau)
    ordner = frisch(nr, app)
    for name, art, wohin in LADEN:
        for wie_oft in 1, 2:
            simctl('terminate', nr, BUND)
            beispiel.schreiben(ordner, art)
            r = simctl('launch', nr, BUND, '-ziel', f'art:{art}/{wohin}')
            if not r.returncode and foto(nr, ziel / 'laden' / f'{name}.png'):
                zweite.extend(['Bild ' + name] if wie_oft == 2 else [])
                break
            print(r.stdout, flush=True)
        else:
            fehler.append('Bild ' + name)


def bedienen(ziel, bau, nr, app, name, art=None):
    """Lässt eine Klasse aus Pruefung.swift laufen, mit einer frisch geladenen App. Mit „art“ liegen schon Beispieldaten darin, und jede Prüfung darin steht für sich.
    Ohne Grafikkarte steht der Simulator manchmal minutenlang still. Deshalb gibt es für das, was nicht geklappt hat, einen zweiten Versuch."""
    offen = ['']
    for wie_oft in '', '-2':
        for d in dateien(nr).rglob('*-Sicherung*.json') if wie_oft else []:
            d.unlink()
        ordner = frisch(nr, app)
        if art:
            beispiel.schreiben(ordner, art)
        ergebnis = bau / f'{name}{wie_oft}.xcresult'
        aus = xcode(name.lower() + wie_oft, ziel, 'test-without-building', '-destination', f'id={nr}', '-derivedDataPath', bau / 'simulator', '-resultBundlePath', ergebnis,
                    '-collect-test-diagnostics', 'never', *[f'-only-testing:GeckoPruefung/{name}{o}' for o in offen])
        bilder(ergebnis, bau / (name + wie_oft), ziel / (name.lower() + wie_oft))
        if not aus:
            zweite.extend([name + o for o in offen] if wie_oft else [])
            return
        offen = art and ['/' + t for t in dict.fromkeys(re.findall(rf"Test Case '-\[GeckoPruefung\.{name} (\w+)\]' failed", aus))] or ['']
    fehler.extend(name + o for o in offen)


def bilder(ergebnis, roh, nach):
    """Die Bilder und Texte aus einem Ergebnis von Xcode, klein genug für GitHub"""
    lauf('xcrun', 'xcresulttool', 'export', 'attachments', '--path', ergebnis, '--output-path', roh)
    nach.mkdir()
    for t in json.loads((roh / 'manifest.json').read_text()):
        for a in t.get('attachments', []):
            wie = Path(re.sub(r'_\d+_[0-9A-F-]{36}(?=\.\w+$)', '', a.get('suggestedHumanReadableName') or a['exportedFileName']))
            if not re.match(r'\d\d ', wie.name):
                continue  # was Xcode von sich aus dazulegt
            if wie.suffix == '.txt':
                shutil.copy(roh / a['exportedFileName'], nach / wie.name)
            else:
                lauf('sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', '--resampleWidth', 660, roh / a['exportedFileName'], '--out', nach / (wie.stem + '.jpg'), leise=True)


def dateien(nr):
    """Der Ordner hinter „Auf meinem iPhone“ in „Dateien“"""
    r = simctl('get_app_container', nr, 'com.apple.DocumentsApp', 'groups')
    wo = re.search(r'group\.com\.apple\.FileProvider\.LocalStorage\s+(/.+)', r.stdout)
    if not wo:
        raise RuntimeError('„Dateien“ nicht gefunden: ' + r.stdout[-300:])
    ordner = Path(wo[1].strip()) / 'File Provider Storage'
    ordner.mkdir(exist_ok=True)
    return ordner


def warmlaufen(nr, app, bau):
    """Beim allerersten Öffnen nach dem Hochfahren ist der Simulator noch lange mit sich selbst beschäftigt"""
    frisch(nr, app)
    simctl('launch', nr, BUND)
    foto(nr, bau / 'Erster Start.png', frist=900)
    print('Auslastung:', *(f'{z:.0f}' for z in os.getloadavg()), flush=True)


def ansehnlich(nr):
    """Hell, und oben eine ordentliche Statusleiste"""
    simctl('ui', nr, 'appearance', 'light')
    simctl('status_bar', nr, 'override', '--time', '9:41', '--batteryState', 'discharging', '--batteryLevel', '100', '--cellularBars', '4', '--wifiBars', '3')


def hinlegen(nr, bau):
    """Eine Sicherung aus der Web-App in „Dateien“ ablegen und ein Foto in die Mediathek"""
    ansehnlich(nr)
    beispiel.sicherung(dateien(nr))
    jpg = bau / 'gecko.jpg'
    lauf('sips', '-s', 'format', 'jpeg', next((IOS / 'Gecko/Assets.xcassets/Krone.appiconset').glob('*.png')), '--out', jpg)
    simctl('addmedia', nr, jpg)


def nachlesen(ziel, nr):
    """ErsterStart hat eine Sicherung in „Dateien“ gelegt. Sie muss sich lesen lassen, und das Gewicht von eben steht darin"""
    for d in dateien(nr).rglob('*-Sicherung*.json'):
        shutil.copy(d, ziel / 'sicherung.json')
        if any(e.get('g') == 41 for e in json.loads(d.read_text('utf-8'))['log'].values()):
            return
    fehler.append('Sicherung fehlt oder ist leer')


def netz(ziel, bau, nr, app):
    """Vorübergehend: die Web-App über Safari auf den Home-Bildschirm legen und von dort öffnen, einmal Version 14, einmal mit der Korrektur. Beide liegen auf diesem Mac"""
    dienste = [subprocess.Popen([sys.executable, '-m', 'http.server', tor, '--bind', '127.0.0.1', '--directory', bau / wie], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
               for tor, wie in (('8765', 'Jetzt'), ('8766', 'Neu'))]
    try:
        bedienen(ziel, bau, nr, app, 'Netz')
    finally:
        for d in dienste:
            d.terminate()


def abstuerze(ziel, seit):
    for d in (Path.home() / 'Library/Logs/DiagnosticReports').rglob('*.ips'):
        if d.stat().st_mtime > seit and re.match(r'Gecko|com\.apple\.WebKit', d.name):
            (ziel / 'abstuerze').mkdir(exist_ok=True)
            shutil.copy(d, ziel / 'abstuerze')
            fehler.append('Absturz ' + d.name)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    ziel, bau, seit = Path(sys.argv[1]).resolve(), Path(tempfile.mkdtemp()), time.time()
    ziel.mkdir(parents=True, exist_ok=True)
    version = lauf('xcodebuild', '-version').stdout + lauf('sw_vers').stdout + lauf('uname', '-m').stdout
    for wie in 'Jetzt', 'Neu':
        for d in (IOS / 'werkzeug/neu').iterdir() if wie == 'Neu' else []:
            shutil.copy(d, IOS.parent / d.name)
        shutil.copytree(IOS.parent, bau / wie, ignore=shutil.ignore_patterns('ios', '.git*'))
        seite = bau / wie / 'index.html'  # so heißt dann das Symbol
        seite.write_text(re.sub('(apple-mobile-web-app-title" content=")[^"]*', r'\g<1>' + wie, seite.read_text('utf-8')), 'utf-8')
        arten = bau / wie / 'arten.js'
        arten.write_text(arten.read_text('utf-8').replace('m.content=a.reiter', f"m.content='{wie}'"), 'utf-8')
        zettel = bau / wie / 'manifest.webmanifest'
        zettel.write_text(json.dumps(json.loads(zettel.read_text('utf-8')) | {'name': wie, 'short_name': wie}), 'utf-8')
    r = lauf(sys.executable, IOS / 'bauen.py')
    if r.returncode:
        sys.exit(r.stdout)
    # In der App: beim ersten Öffnen von „Gewicht“ wie in Version 14, danach mit der Korrektur
    skript = IOS / 'Gecko/www/app.js'
    s = skript.read_text('utf-8')
    if s.count('.focus({preventScroll:!f})') != 1:
        sys.exit('app.js sieht anders aus')
    skript.write_text(s.replace('.focus({preventScroll:!f})', ".focus({preventScroll:!f||k==='weight'&&(window.MAL=(window.MAL||0)+1)<2})"), 'utf-8')
    # Der Himmel in der App richtet sich nach der Uhr. In einer dieser drei Gegenden ist immer gerade Tag
    stunde = time.gmtime().tm_hour
    lauf('sudo', 'systemsetup', '-settimezone', 'Africa/Algiers' if 7 <= stunde < 15 else 'America/Phoenix' if 15 <= stunde < 23 else 'Asia/Tokyo')
    time.tzset()
    nr = simulator(klein=True)
    app = bau / 'simulator/Build/Products/Debug-iphonesimulator/Gecko.app'
    nur = re.search(r'^Nur: *(.+)', os.environ.get('BESCHREIBUNG', ''), re.M)
    nur = nur and re.findall(r'\w+', nur[1])
    for teil, schritt in (('Bau', lambda: ohne_unterschrift(ziel, bau)),
                          ('', lambda: bauen('bau-simulator', ziel, 'build-for-testing', '-destination', f'id={nr}', '-derivedDataPath', bau / 'simulator')),
                          ('', lambda: simctl('bootstatus', nr, '-b', frist=900)), ('', lambda: hinlegen(nr, bau)), ('', lambda: warmlaufen(nr, app, bau)),
                          ('Umzug', lambda: bedienen(ziel, bau, nr, app, 'Umzug')),
                          ('ErsterStart', lambda: bedienen(ziel, bau, nr, app, 'ErsterStart')), ('ErsterStart', lambda: nachlesen(ziel, nr)),
                          ('Alltag', lambda: bedienen(ziel, bau, nr, app, 'Alltag', 'tokeh')),
                          ('Tastatur', lambda: bedienen(ziel, bau, nr, app, 'Tastatur', 'tokeh')), ('Netz', lambda: netz(ziel, bau, nr, app)),
                          ('Laden', lambda: laden(ziel, nr, app, bau)), ('', lambda: abstuerze(ziel, seit))):
        if nur and teil and teil not in nur:
            continue
        try:
            schritt()
        except Exception as e:  # der Rest soll trotzdem laufen
            fehler.append(f'{type(e).__name__}: {e}')
            print(fehler[-1], flush=True)
    text = ((f'Nur {", ".join(nur)}. ' if nur else '') + ('Alles hat geklappt.' if not fehler else 'Nicht geklappt: ' + ', '.join(fehler))
            + (' Erst beim zweiten Versuch: ' + ', '.join(zweite) if zweite else '') + '\n\n' + r.stdout + version)
    (ziel / 'ergebnis.txt').write_text(text, 'utf-8')
    print(text)
    # Nur zum Nachsehen: Was nicht geklappt hat, steht im Ergebnis


if __name__ == '__main__':
    main()
