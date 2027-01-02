#!/usr/bin/env python3
"""Baut die iPhone-App, unterschreibt sie und lädt sie zu Apple hoch.

Läuft auf einem Mac von GitHub, siehe .github/workflows/iphone-app.yml. Davor muss ios/bauen.py --streng gelaufen sein.
Drei Geheimnisse aus App Store Connect kommen über die Umgebung herein, der Schlüssel braucht dort die Rolle „Admin“:

    APPLE_KEY_ID      Schlüssel-ID
    APPLE_ISSUER_ID   Aussteller-ID
    APPLE_KEY_P8      Inhalt der Datei AuthKey_….p8

Zertifikat und Profil zum Unterschreiben legt jeder Lauf neu an und nimmt dafür die vom letzten Mal zurück. Der private
Schlüssel dazu entsteht auf dem Mac von GitHub und verschwindet mit ihm. Was im App Store steht, hängt nicht daran.
"""
import base64, hashlib, json, os, plistlib, re, secrets, shutil, subprocess, sys, tempfile, time
import urllib.error, urllib.parse, urllib.request
from pathlib import Path

IOS = Path(__file__).resolve().parent.parent
API = 'https://api.appstoreconnect.apple.com/v1/'
NAME = 'Gecko Logbuch GitHub'  # so heißt das Profil bei Apple. Nur Profile mit diesem Namen räumt das Skript auf
PROFILE = Path.home() / 'Library/Developer/Xcode/UserData/Provisioning Profiles'
# Zwischenzertifikate von Apple (apple.com/certificateauthority) mit ihren Prüfsummen
WWDR = {'G3': 'dcf21878c77f4198e4b4614f03d696d89c66c66008d4244e1b99161aac91601f',
        'G4': 'ea4757885538dd8cb59ff4556f676087d83c85e70902c122e42c0808b5bce14c',
        'G5': '53fd008278e5a595fe1e908ae9c5e5675f26243264a5a6438c023e3ce2870760',
        'G6': 'bdd4ed6e74691f0c2bfd01be0296197af1379e0418e2d300efa9c3bef642ca30'}


class Halt(Exception):
    """Etwas fehlt oder geht nicht, mit einem Satz, was zu tun ist"""


class Absage(Exception):
    """Apple hat eine Anfrage abgelehnt"""
    def __init__(self, nr, text):
        self.nr = nr
        try:
            self.gruende = [f"{e.get('code', '')}: {e.get('detail') or e.get('title', '')}" for e in json.loads(text)['errors']]
        except (ValueError, KeyError, TypeError):
            self.gruende = [text[:300]]
        super().__init__(f'{nr} ' + ' | '.join(self.gruende))


def sag(text):
    print(text, flush=True)


def zettel(text):
    """Steht nach dem Lauf groß auf der Seite bei GitHub"""
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write(text + '\n')


def verdecken(wert):
    """Das Protokoll ist öffentlich: Ab jetzt steht dort *** statt dieses Werts"""
    if os.environ.get('GITHUB_ACTIONS') and wert:
        sag(f'::add-mask::{wert}')


def lauf(*befehl, **rest):
    r = subprocess.run([str(b) for b in befehl], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, **rest)
    if r.returncode:
        raise Halt(f'{befehl[0]} {befehl[1]} ging nicht: ' + r.stdout.decode('utf-8', 'replace').strip()[-600:])
    return r.stdout


# ---------- App Store Connect ----------

class Apple:
    def __init__(self, schluessel, aussteller, p8, ordner):
        kern = re.sub(r'-----[^-]+-----|\s', '', p8)  # beim Kopieren gehen Umbrüche leicht verloren
        if not re.fullmatch(r'[A-Za-z0-9+/]{100,}={0,2}', kern):
            raise Halt('Das Geheimnis APPLE_KEY_P8 sieht nicht richtig aus. Es ist der ganze Inhalt der Datei AuthKey_….p8, '
                       'von -----BEGIN PRIVATE KEY----- bis -----END PRIVATE KEY-----.')
        self.schluessel, self.aussteller, self.ordner = schluessel, aussteller, ordner
        self.p8 = ordner / f'AuthKey_{schluessel}.p8'
        self.p8.touch(0o600)
        self.p8.write_text('-----BEGIN PRIVATE KEY-----\n' + '\n'.join(kern[i:i + 64] for i in range(0, len(kern), 64)) + '\n-----END PRIVATE KEY-----\n')

    def ausweis(self):
        """Gilt eine Viertelstunde (JWT mit ES256)"""
        b = lambda x: base64.urlsafe_b64encode(x).rstrip(b'=')
        jetzt = int(time.time())
        t = b(json.dumps({'alg': 'ES256', 'kid': self.schluessel, 'typ': 'JWT'}).encode()) + b'.' + b(json.dumps(
            {'iss': self.aussteller, 'iat': jetzt - 60, 'exp': jetzt + 900, 'aud': 'appstoreconnect-v1'}).encode())
        r = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', self.p8], input=t, capture_output=True)
        if r.returncode:
            raise Halt('Mit dem Geheimnis APPLE_KEY_P8 lässt sich nichts unterschreiben. Kopier den Inhalt der Datei noch einmal ganz.')
        # openssl liefert zwei Zahlen in DER verpackt, der Ausweis will sie mit je 32 Byte hintereinander
        der, i, zahlen = r.stdout, 2, b''
        for _ in range(2):
            n = der[i + 1]
            zahlen += int.from_bytes(der[i + 2:i + 2 + n], 'big').to_bytes(32, 'big')
            i += 2 + n
        return (t + b'.' + b(zahlen)).decode()

    def ruf(self, art, pfad, inhalt=None, **frage):
        url = API + pfad + ('?' + urllib.parse.urlencode({k.replace('_', '[') + ']' if '_' in k else k: v for k, v in frage.items()}) if frage else '')
        for versuch in range(4):
            a = urllib.request.Request(url, inhalt and json.dumps(inhalt).encode(), method=art,
                                       headers={'Authorization': 'Bearer ' + self.ausweis(), 'Content-Type': 'application/json'})
            try:
                with urllib.request.urlopen(a, timeout=60) as r:
                    return json.loads(r.read() or b'{}').get('data')
            except urllib.error.HTTPError as e:
                # Anlegen wird nach einem Fehler bei Apple nicht wiederholt, sonst gibt es am Ende zwei davon
                nochmal = e.code == 429 or e.code >= 500 and art != 'POST'
                if versuch == 3 or not nochmal:
                    raise Absage(e.code, e.read().decode('utf-8', 'replace')) from None
            except OSError as e:
                if versuch == 3 or art == 'POST':
                    raise Halt(f'Apple ist gerade nicht zu erreichen ({e}). Versuch es später noch einmal.') from None
            time.sleep(4 * 2 ** versuch)

    def finde(self, was, feld, wert):
        """Der Filter bei Apple findet auch Ähnliches, hier zählt nur genau gleich"""
        return [x for x in self.ruf('GET', was, limit=200, **{'filter_' + feld: wert}) if x['attributes'][feld] == wert]

    def neu(self, was, werte, **dazu):
        verweis = lambda x: [{'type': y['type'], 'id': y['id']} for y in x] if isinstance(x, list) else {'type': x['type'], 'id': x['id']}
        d = {'type': was, 'attributes': werte}
        if dazu:
            d['relationships'] = {k: {'data': verweis(v)} for k, v in dazu.items()}
        return self.ruf('POST', was, {'data': d})

    def weg(self, was, nr):
        try:
            self.ruf('DELETE', f'{was}/{nr}')
        except Absage as e:
            if e.nr != 404:
                raise


def anmelden(apple, kennung):
    """Die Kennung der App bei Apple eintragen. Den Eintrag in App Store Connect muss ein Mensch anlegen."""
    da = apple.finde('bundleIds', 'identifier', kennung)
    if not da:
        try:
            da = [apple.neu('bundleIds', {'identifier': kennung, 'name': 'Gecko Logbuch', 'platform': 'IOS'})]
        except Absage as e:
            if e.nr == 409:
                raise Halt(f'Apple nimmt die Kennung {kennung} nicht an, wahrscheinlich gehört sie schon jemand anderem. Trag in '
                           f'ios/Angaben.xcconfig bei PRODUCT_BUNDLE_IDENTIFIER eine andere ein. Antwort von Apple: {e}') from None
            raise
        sag(f'Kennung {kennung} bei Apple eingetragen')
    if not apple.finde('apps', 'bundleId', kennung):
        raise Halt('Fast geschafft, jetzt bist du dran: Lege die App bei Apple an. Öffne appstoreconnect.apple.com, dann Apps, dann das Plus, '
                   'dann „Neue App“. Plattform iOS, Name Gecko-Logbuch, Hauptsprache Deutsch, Bundle-ID '
                   f'„Gecko Logbuch - {kennung}“, SKU gecko-logbuch, voller Zugriff. Danach startest du diesen Lauf einfach noch einmal.')
    return da[0]


def zertifikat(apple, kennung):
    """Neues Zertifikat und Profil. Liefert die Dateien und was im Profil steht."""
    for p in apple.finde('profiles', 'name', NAME):
        alt = apple.ruf('GET', f"profiles/{p['id']}/certificates")
        apple.weg('profiles', p['id'])
        for z in alt:
            apple.weg('certificates', z['id'])
        sag('Zertifikat und Profil vom letzten Mal zurückgenommen')

    o = apple.ordner
    lauf('openssl', 'req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', o / 'privat.pem', '-out', o / 'antrag.csr', '-subj', '/CN=Gecko Logbuch/C=DE')
    try:
        z = apple.neu('certificates', {'certificateType': 'DISTRIBUTION', 'csrContent': (o / 'antrag.csr').read_text()})
    except Absage as e:
        if e.nr == 409:
            raise Halt('Apple gibt kein weiteres Zertifikat heraus, weil es schon genug davon gibt. Öffne developer.apple.com/account, dann '
                       f'Certificates, und lösche unter „Distribution“ eines, das du nicht mehr brauchst. Antwort von Apple: {e}') from None
        raise
    try:
        p = apple.neu('profiles', {'name': NAME, 'profileType': 'IOS_APP_STORE'}, bundleId=kennung, certificates=[z])
    except BaseException:
        apple.weg('certificates', z['id'])  # sonst bliebe es liegen, und Apple erlaubt nur wenige
        raise
    (o / 'zertifikat.cer').write_bytes(base64.b64decode(z['attributes']['certificateContent']))
    profil = base64.b64decode(p['attributes']['profileContent'])
    return profil, plistlib.loads(profil[profil.index(b'<?xml'):profil.index(b'</plist>') + 8])


# ---------- Mac ----------

class Bund:
    """Ein Schlüsselbund nur für diesen Lauf. Danach ist er weg und alles wieder, wie es war."""
    def __init__(self, ordner):
        self.ordner, self.pfad, self.wort = ordner, ordner / 'lauf.keychain-db', secrets.token_urlsafe(24)

    def __enter__(self):
        o = self.ordner
        self.vorher = re.findall(r'"(.+?)"', lauf('security', 'list-keychains', '-d', 'user').decode())
        lauf('security', 'create-keychain', '-p', self.wort, self.pfad)
        try:
            lauf('security', 'set-keychain-settings', '-lut', '21600', self.pfad)
            lauf('security', 'unlock-keychain', '-p', self.wort, self.pfad)
            lauf('openssl', 'x509', '-inform', 'DER', '-in', o / 'zertifikat.cer', '-out', o / 'zertifikat.pem')
            # Diese Verfahren kann jeder Schlüsselbund lesen, die neueren Vorgaben von OpenSSL nicht
            lauf('openssl', 'pkcs12', '-export', '-inkey', o / 'privat.pem', '-in', o / 'zertifikat.pem', '-out', o / 'zertifikat.p12', '-passout',
                 'pass:' + self.wort, '-keypbe', 'PBE-SHA1-3DES', '-certpbe', 'PBE-SHA1-3DES', '-macalg', 'sha1')
            self.zwischen()
            lauf('security', 'import', o / 'zertifikat.p12', '-k', self.pfad, '-P', self.wort, '-f', 'pkcs12', '-T', '/usr/bin/codesign', '-T', '/usr/bin/security')
            lauf('security', 'set-key-partition-list', '-S', 'apple-tool:,apple:,codesign:', '-s', '-k', self.wort, self.pfad)
            lauf('security', 'list-keychains', '-d', 'user', '-s', self.pfad, *self.vorher)
        except BaseException:
            self.__exit__()
            raise
        return self

    def zwischen(self):
        """Das Zertifikat von Apple, das zwischen unserem und der Wurzel steht. Meist liegt es schon auf dem Mac."""
        von = lauf('openssl', 'x509', '-in', self.ordner / 'zertifikat.pem', '-noout', '-issuer').decode()
        g = re.search(r'\bOU ?= ?(G\d)\b', von)
        if not g or g[1] not in WWDR:
            return sag('Unbekannter Aussteller, ich verlasse mich auf die Zertifikate dieses Macs')
        try:
            with urllib.request.urlopen(f'https://www.apple.com/certificateauthority/AppleWWDRCA{g[1]}.cer', timeout=30) as r:
                c = r.read()
        except OSError as e:
            return sag(f'Zwischenzertifikat {g[1]} nicht geladen ({e}), vielleicht hat der Mac es schon')
        if hashlib.sha256(c).hexdigest() != WWDR[g[1]]:
            return sag(f'Zwischenzertifikat {g[1]} hat eine andere Prüfsumme als erwartet, ich nehme es nicht')
        (self.ordner / 'zwischen.cer').write_bytes(c)
        lauf('security', 'import', self.ordner / 'zwischen.cer', '-k', self.pfad)

    def __exit__(self, *_):
        subprocess.run(['security', 'list-keychains', '-d', 'user', '-s', *self.vorher], capture_output=True)
        subprocess.run(['security', 'delete-keychain', str(self.pfad)], capture_output=True)


def xcode(ordner, was, *rest):
    """Das ganze Protokoll bleibt auf dem Mac, denn darin steht dein Name. Zu sehen sind nur die Zeilen mit Fehlern."""
    datei = ordner / 'xcode.txt'
    with open(datei, 'wb') as f:
        r = subprocess.run(['xcodebuild', *map(str, rest)], cwd=IOS, stdout=f, stderr=subprocess.STDOUT)
    if r.returncode:
        zeilen = datei.read_text('utf-8', 'replace').splitlines()
        wichtig = list(dict.fromkeys(z.strip() for z in zeilen if re.search(r'\berror\b|\bfailed\b|rovisioning|signing', z, re.I)))
        sag('\n'.join((wichtig or zeilen)[-25:]))
        raise Halt(f'Xcode konnte die App nicht {was}. Die Zeilen darüber sagen, warum.')


def bauen(apple, werte, profil, inhalt, nummer):
    """Archiv bauen und als .ipa verpacken"""
    o, team, kennung = apple.ordner, inhalt['TeamIdentifier'][0], werte['PRODUCT_BUNDLE_IDENTIFIER']
    verdecken(team)
    verdecken(inhalt.get('TeamName'))
    PROFILE.mkdir(parents=True, exist_ok=True)
    abgelegt = PROFILE / (inhalt['UUID'] + '.mobileprovision')
    abgelegt.write_bytes(profil)
    try:
        with Bund(o) as bund:
            sag('Die App wird gebaut …')
            xcode(o, 'bauen', 'archive', '-project', 'Gecko.xcodeproj', '-scheme', 'Gecko', '-configuration', 'Release', '-destination', 'generic/platform=iOS',
                  '-archivePath', o / 'Gecko.xcarchive', 'CODE_SIGN_STYLE=Manual', 'CODE_SIGN_IDENTITY=Apple Distribution', f'DEVELOPMENT_TEAM={team}',
                  f'PROVISIONING_PROFILE_SPECIFIER={NAME}', f'CURRENT_PROJECT_VERSION={nummer}', f'OTHER_CODE_SIGN_FLAGS=--keychain {bund.pfad}')
            with open(o / 'export.plist', 'wb') as f:
                plistlib.dump({'method': 'app-store-connect', 'destination': 'export', 'signingStyle': 'manual', 'signingCertificate': 'Apple Distribution',
                               'teamID': team, 'provisioningProfiles': {kennung: NAME}, 'uploadSymbols': True, 'manageAppVersionAndBuildNumber': False}, f)
            xcode(o, 'verpacken', '-exportArchive', '-archivePath', o / 'Gecko.xcarchive', '-exportPath', o / 'fertig', '-exportOptionsPlist', o / 'export.plist')
    finally:
        abgelegt.unlink(missing_ok=True)
    ipa = list((o / 'fertig').glob('*.ipa'))
    if len(ipa) != 1:
        raise Halt('Xcode hat keine .ipa-Datei erzeugt.')
    return ipa[0]


def hochladen(apple, ipa):
    sag(f'{ipa.stat().st_size / 1e6:.1f} MB gehen jetzt zu Apple …')
    for versuch in range(3):
        r = subprocess.run(['xcrun', 'altool', '--upload-app', '-f', ipa, '-t', 'ios', '--apiKey', apple.schluessel, '--apiIssuer', apple.aussteller],
                           env={**os.environ, 'API_PRIVATE_KEYS_DIR': str(apple.ordner)}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        if not r.returncode:
            return
        text = r.stdout.decode('utf-8', 'replace').strip()
        sag(text[-3000:])
        # Hat Apple einen Grund genannt, hilft Wiederholen nicht
        if re.search(r'ITMS-\d+|ENTITY_ERROR|STATE_ERROR|\(-?\d{5}\)|Validation failed|already been used', text) or versuch == 2:
            raise Halt('Apple hat die Datei nicht angenommen. Die Zeilen darüber sagen, warum.')
        time.sleep(20)


def main():
    werte = dict(re.findall(r'^(\w+) *= *(.*?) *$', (IOS / 'Angaben.xcconfig').read_text('utf-8'), re.M))
    nummer = os.environ.get('GITHUB_RUN_NUMBER') or time.strftime('%Y%m%d%H%M', time.gmtime())
    fehlt = [n for n in ('APPLE_KEY_ID', 'APPLE_ISSUER_ID', 'APPLE_KEY_P8') if not os.environ.get(n, '').strip()]
    if fehlt:
        raise Halt('Bei GitHub fehlt noch: ' + ', '.join(fehlt) + '. Trag es unter Settings, dann Secrets and variables, dann Actions ein.')
    if not (IOS / 'Gecko/www/index.html').exists():
        raise Halt('Der Ordner ios/Gecko/www fehlt, erst ios/bauen.py starten.')
    ordner = Path(tempfile.mkdtemp())
    try:
        apple = Apple(os.environ['APPLE_KEY_ID'].strip(), os.environ['APPLE_ISSUER_ID'].strip(), os.environ['APPLE_KEY_P8'], ordner)
        kennung = anmelden(apple, werte['PRODUCT_BUNDLE_IDENTIFIER'])
        profil, inhalt = zertifikat(apple, kennung)
        hochladen(apple, bauen(apple, werte, profil, inhalt, nummer))
    finally:
        shutil.rmtree(ordner, ignore_errors=True)
    fertig = f"Version {werte['MARKETING_VERSION']} ({nummer}) ist bei Apple."
    sag(fertig)
    zettel(f'## {fertig}\nApple verarbeitet sie jetzt, das dauert meist 10 bis 30 Minuten. Danach kommt eine E-Mail, und die App steht in App Store Connect '
           'unter „TestFlight“. Dort kannst du sie auf deinem iPhone ausprobieren, bevor du sie zur Prüfung einreichst.')


if __name__ == '__main__':
    try:
        main()
    except (Halt, Absage) as e:
        t = str(e)
        if isinstance(e, Absage):
            hilfe = ('In App Store Connect wartet eine Vereinbarung auf deine Zustimmung. Öffne appstoreconnect.apple.com und bestätige sie.' if 'AGREEMENT' in t else
                     'Apple kennt den Schlüssel nicht. Prüf die drei Geheimnisse APPLE_KEY_ID, APPLE_ISSUER_ID und APPLE_KEY_P8.' if e.nr == 401 else
                     'Der Schlüssel darf das nicht. Er braucht in App Store Connect die Rolle „Admin“.' if e.nr == 403 else 'Apple hat das abgelehnt.')
            t = f'{hilfe} Antwort von Apple: {t}'
        zettel(f'## Noch nicht hochgeladen\n{t}')
        sag('::error::' + t.replace('%', '%25').replace('\r', '').replace('\n', '%0A') if os.environ.get('GITHUB_ACTIONS') else t)
        sys.exit(1)
