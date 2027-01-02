#!/usr/bin/env python3
"""Stellt den Inhalt der iPhone-App zusammen: Aus den Dateien der Web-App, iphone/ und texte/ wird der Ordner Gecko/www.

    python3 ios/bauen.py            baut Gecko/www
    python3 ios/bauen.py --streng   dasselbe, hört aber auf, solange in Angaben.xcconfig noch etwas fehlt
    python3 ios/bauen.py --seiten   schreibt datenschutz.html und hilfe.html neben die Web-App

Die Web-App bleibt dabei, wie sie ist. Ein paar Stellen werden nur in der Kopie ersetzt, und jede muss genau einmal
vorkommen: Hat sich die Web-App dort geändert, hört das Skript auf, statt etwas Halbes zu bauen.
"""
import html, json, re, shutil, sys
from pathlib import Path
from string import Template

IOS = Path(__file__).resolve().parent
WEB, ZIEL = IOS.parent, IOS / 'Gecko' / 'www'
ARTEN = ['tokeh', 'leopard', 'krone', 'tag', 'fett', 'riese']
DATEIEN = ['arten.js', 'start.js', 'style.css', 'tiere.webp', 'ruf.wav', 'schrift-400.woff', 'schrift-700.woff', 'schrift-lizenz.txt',
           'kopf.webp', 'rumpf.webp', 'schwanz.webp', 'laeufer.webp', 'tokeh-ganz.webp', 'tokeh-haengt.webp', 'tokeh-klettert.webp']

# (Text in der Web-App, Text in der iPhone-App). Was die Namen mit IPHONE. tun, steht in iphone/iphone.js
SEITE = [
    ('<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-kopf-180.png">\n<link rel="icon" href="icon-kopf-192.png">\n', ''),
    ('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="iphone.css">'),
    ('<script src="geraet.js"></script>', '<script src="angaben.js"></script>\n<script src="geraet.js"></script>\n<script src="iphone.js"></script>'),
]
APP = [
    # Andocken: Kurz vor dem Start bekommt iphone.js, was es braucht, danach erfährt es von jeder Änderung
    ('\nstart();\n}', '\nIPHONE.haken({$,S,T,A,SEITE,BLATT,SYM,ico,esc,und,heute,plus,seit,nr,median,gefressen,reiheKl,netzReihe,auf,zu,melde,fehlerBlatt,ausgefuellt,'
                      'zeigen,wechsel,ziel_,aufschlagen,umschlagen,lage:()=>({C,E,B,ANDERE,artOffen,blaettert})});\nstart();\n}'),
    ('function alles(){rechne();zeigen()}', 'function alles(){rechne();zeigen();IPHONE.neu()}'),
    ('ANDERE=neu;navZeigen();', 'ANDERE=neu;IPHONE.neu();navZeigen();'),
    ('saved:c.saved,dran:', 'saved:c.saved,plan:IPHONE.faellig(e,c),dran:'),
    ("function melde(text,zurueck,mehr,frage,eigen){", "function melde(text,zurueck,mehr,frage,eigen){if(zurueck)IPHONE.geschafft(text);"),
    # Alle Bilder liegen in der App, dafür braucht es nie Internet
    ('const bilderFehlen=async id=>!navigator.onLine&&', 'const bilderFehlen=async id=>WEB&&!navigator.onLine&&'),
    # Am Rand ist hier kein Zurück-Wischen des Browsers, dem die App Platz lassen müsste
    ('(ALS_APP||p.clientX>22', '(!WEB||ALS_APP||p.clientX>22'),
    # Nach der ersten Wahl läuft die eigene Art auch hier einmal durchs Startbild
    ('const frisch=()=>{if(WEB&&!RUHE', 'const frisch=()=>{if(!RUHE'),
    # Fotos erst laden, wenn sie ins Bild kommen
    ('data-foto="${esc(id)}" ${rest}>', 'data-foto="${esc(id)}" loading="lazy" ${rest}>'),
    # Kein Markenname in den Vorgaben
    ('Lucky Reptile rät bei der Bright Sun zum Tausch, sobald die UVB-Leistung um mehr als die Hälfte gefallen ist.', 'Wann sie getauscht werden soll, steht beim Hersteller.'),
]


def halt(text):
    sys.exit('HALT: ' + text)


def angaben():
    werte = dict(re.findall(r'^(\w+) *= *(.*?) *$', (IOS / 'Angaben.xcconfig').read_text('utf-8'), re.M))
    if '--streng' in sys.argv or '--seiten' in sys.argv:
        if werte['ANBIETER'] in ('', 'DEIN NAME'):
            halt('In ios/Angaben.xcconfig fehlt noch dein Name (ANBIETER).')
        if not re.fullmatch(r'[^@\s]+@[^@\s]+\.\w+', werte['KONTAKT']):
            halt('In ios/Angaben.xcconfig fehlt noch deine E-Mail-Adresse (KONTAKT).')
    return werte


def text(name, werte):
    """Absätze mit Leerzeile dazwischen: erste Zeile Überschrift, dann der Text"""
    t = Template((IOS / 'texte' / name).read_text('utf-8')).substitute(werte)
    return [absatz.split('\n', 1) for absatz in t.strip().split('\n\n')]


def ersetzt(name, stellen):
    t = (WEB / name).read_text('utf-8')
    for alt, neu in stellen:
        if t.count(alt) != 1:
            halt(f'{name} hat sich geändert, diese Stelle gibt es {t.count(alt)}-mal: {alt[:80]!r}. Bitte ios/bauen.py anpassen.')
        t = t.replace(alt, neu)
    return t


def bauen(werte):
    if ZIEL.exists():
        shutil.rmtree(ZIEL)
    ZIEL.mkdir()
    for d in DATEIEN:
        shutil.copy(WEB / d, ZIEL / d)
    for a in ARTEN:
        (ZIEL / 'arten' / a).mkdir(parents=True)
        for b in sorted((WEB / 'arten' / a).glob('*.webp')):
            if not b.name.startswith('icon-'):
                shutil.copy(b, ZIEL / 'arten' / a / b.name)
    for b in ['geraet.js', 'iphone.js', 'iphone.css']:
        shutil.copy(IOS / 'iphone' / b, ZIEL / b)
    shutil.copytree(IOS / 'iphone' / 'symbole', ZIEL / 'symbole')
    (ZIEL / 'index.html').write_text(ersetzt('index.html', SEITE), 'utf-8')
    (ZIEL / 'app.js').write_text(ersetzt('app.js', APP), 'utf-8')
    a = {'version': werte['MARKETING_VERSION'], 'web': f"https://{werte['WEB_ADRESSE']}/", 'quelle': f"https://{werte['QUELLE']}",
         'datenschutz': text('datenschutz.txt', werte)}
    (ZIEL / 'angaben.js').write_text(f'const ANGABEN={json.dumps(a, ensure_ascii=False, indent=1)};\n', 'utf-8')
    alle = [d for d in ZIEL.rglob('*') if d.is_file()]
    print(f'{len(alle)} Dateien, {sum(d.stat().st_size for d in alle) / 1e6:.1f} MB in {ZIEL}')


def seiten(werte):
    vorlage = Template((IOS / 'seiten' / 'vorlage.html').read_text('utf-8'))
    post = html.escape(werte['KONTAKT'])
    for name, titel, fuss in [('datenschutz', 'Datenschutz', '<a href="hilfe.html">Hilfe</a>'), ('hilfe', 'Hilfe', '<a href="datenschutz.html">Datenschutz</a>')]:
        inhalt = '\n'.join(f'<section><h2>{html.escape(t)}</h2><p>{html.escape(x)}</p></section>' for t, x in text(name + '.txt', werte))
        inhalt = inhalt.replace(post, f'<a href="mailto:{post}">{post}</a>')
        (WEB / (name + '.html')).write_text(vorlage.substitute(TITEL=titel, INHALT=inhalt, FUSS=fuss), 'utf-8')
        print(WEB / (name + '.html'))


if __name__ == '__main__':
    (seiten if '--seiten' in sys.argv else bauen)(angaben())
