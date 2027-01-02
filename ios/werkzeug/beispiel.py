#!/usr/bin/env python3
"""Schreibt sechs erfundene Logbücher, je Geckoart eins, für Bilder von der App und zum Ausprobieren.

    python3 ios/werkzeug/beispiel.py <Ordner>      legt dort Logbuch/logbuch.json an, so wie Speicher.swift es liest,
                                                   und Umzug.json, eine Sicherung, wie die Web-App sie schreibt

Die Tage zählen rückwärts ab jetzt. Alle Tiere und Werte sind ausgedacht und keine Empfehlung.
"""
import base64, json, random, sys, time
from datetime import datetime, timedelta
from pathlib import Path

# Name, Geschlecht, geboren, Gewicht und Länge heute, Futter, Aufgaben [Kennung, Name, vor so vielen Tagen erledigt]
TIERE = {
    'tokeh': ('Gigi', 'm', '2023-05', 186, 27.5, ['heimchen', 'mittelmeer', 'schabe', 'heuschrecke'],
              [('wasser', 'Wassernäpfe frisch füllen', 0), ('futter', 'Futtertiere versorgen', 0), ('scheiben', 'Scheiben putzen', 5), ('regen', 'Regenanlage, Düsen und Abfluss prüfen', 12)]),
    'krone': ('Kiwi', 'w', '2024-03', 41, 20, ['brei', 'heimchen', 'brei', 'steppe'],
              [('wasser', 'Wassernapf frisch füllen', 0), ('spruehen', 'Terrarium besprühen', 0), ('futter', 'Futtertiere versorgen', 1), ('scheiben', 'Scheiben putzen', 6)]),
    'tag': ('Mango', 'm', '2024-06', 58, 25, ['heimchen', 'brei', 'steppe'],
            [('wasser', 'Wassernapf frisch füllen', 0), ('spruehen', 'Terrarium besprühen', 0), ('futter', 'Futtertiere versorgen', 1), ('scheiben', 'Scheiben putzen', 3)]),
    'leopard': ('Luna', 'w', '2024-09', 63, 21.5, ['mehlwurm', 'heimchen', 'schabe', 'steppe'],
                [('wasser', 'Wassernapf frisch füllen', 0), ('wetbox', 'Wetbox feucht halten', 1), ('schale', 'Calciumschale auffüllen', 2)]),
    'fett': ('Mokka', 'w', '2023-08', 56, 20.5, ['heimchen', 'schabe', 'steppe'],
             [('wasser', 'Wassernapf frisch füllen', 1), ('wetbox', 'Wetbox feucht halten', 3), ('schale', 'Calciumschale auffüllen', 4)]),
    'riese': ('Kaori', 'm', '2022-04', 248, 34.5, ['brei', 'schabe', 'brei', 'heuschrecke'],
              [('wasser', 'Wassernapf frisch füllen', 0), ('spruehen', 'Terrarium besprühen', 0), ('scheiben', 'Scheiben putzen', 8)])}
NOTIZEN = ['Sehr aktiv, klettert viel', 'Sitzt gern hinter der Korkröhre', 'Hat die neue Pflanze erkundet', 'Trinkt Tropfen von der Scheibe']


def logbuch(art, jetzt):
    name, sex, geboren, gramm, cm, futter, aufgaben = TIERE[art]
    z, monate, nr = random.Random(art), {}, 0

    def eintrag(tage, uhr, k, **rest):
        """uhr: Stunde am Abend. Was heute wäre, liegt kurz vor jetzt."""
        nonlocal nr
        nr += 1
        t = jetzt - timedelta(minutes=70 - nr % 60) if not tage else (jetzt - timedelta(days=tage)).replace(hour=int(uhr), minute=z.randrange(0, 60))
        monate.setdefault('log/' + t.strftime('%Y-%m'), {'e': {}})['e'][f'{art}{nr}'] = {
            'note': None, 'u': int(time.time() * 1000) - tage * 86400000, 'k': k, 't': t.strftime('%Y-%m-%dT%H:%M'), **rest}

    tag, i = 0, 0
    while tag < 150:
        f, n = futter[i % len(futter)], z.choice([3, 4, 4, 5, 6])
        n = 1 if f == 'brei' else n
        eintrag(tag, 20, 'feed', food=[{'f': f, 'n': n}], eaten=n if i % 7 != 3 else max(0, n - 1), via=None if f == 'brei' else ['pinzette', 'frei'][i % 2],
                dust=[] if f == 'brei' else ['d3'] if i % 5 == 1 else ['ca'])
        if i % 2 == 0:
            eintrag(tag, 21, 'mood', v=min(3, z.choice([1, 1, 2, 2, 3]) + (tag < 40) - (tag > 100)))
        i += 1
        tag += z.choice([2, 2, 3])
    for j, tage in enumerate(range(3, 300, 21)):
        eintrag(tage, 19, 'weight', g=round(gramm * (1 - .042 * j + .0009 * j * j) + z.uniform(-.006, .006) * gramm, 1 if gramm < 100 else None))
        if j % 3 == 0:
            eintrag(tage, 19, 'length', cm=round(cm - .55 * j, 1))
    warm, feucht = {'leopard': (31.5, 42), 'fett': (31, 58), 'krone': (25.5, 68), 'riese': (26.5, 70), 'tag': (29.5, 72), 'tokeh': (30, 66)}[art]
    for tage in list(range(0, 21)) + list(range(23, 90, 5)):
        w = lambda grad, prozent: (round(warm - grad + z.uniform(-.7, .7), 1), round(feucht + prozent + z.uniform(-4, 4)))
        o, m, b = w(0, 0), w(2.4, 4), w(4.6, 9)
        eintrag(tage, 18, 'climate', ot=o[0], oh=o[1], mt=m[0], mh=m[1], bt=b[0], bh=b[1])
    for tage in (9, 47, 88, 131):
        eintrag(tage, 20, 'shed')
    for tage in (1, 4, 8, 13, 19, 26):
        eintrag(tage, 8, 'poop')
    if art == 'tokeh':
        for tage in (0, 1, 3, 4, 7, 9, 12, 16, 21, 27, 33):
            eintrag(tage, 23, 'call', c=z.randrange(2, 9))
    for ref, was, tage in aufgaben:
        for mal in range(4):
            eintrag(tage + mal * (1 if tage < 2 else 14), 18, 'task', ref=ref, name=was)
    for n, tage in enumerate((2, 17, 36, 58)):
        eintrag(tage, 22, 'note', note=NOTIZEN[(n + len(art)) % 4])
    eintrag(5, 17, 'stock', f='heimchen', add=None, set=80)
    eintrag(5, 17, 'stock', f='schabe', add=None, set=45)
    heute = jetzt.strftime('%Y-%m-%dT%H:%M')
    monate['log/tafel'] = {'e': {'z1': {'k': 'tafel', 'w': 'tun', 'n': 'Rückwand abbürsten', 't': heute, 'ok': None, 'u': 1},
                                 'z2': {'k': 'tafel', 'w': 'tier', 'n': 'Korkröhre', 't': heute, 'ok': None, 'u': 1}}}
    vor = '' if art == 'tokeh' else art + '/'
    ziele = {h + 't': [round(warm - x - 1.8), round(warm - x + 1.8)] for h, x in (('o', 0), ('m', 2.4), ('b', 4.6))} | {
        h + 'h': [feucht + x - 10, feucht + x + 10] for h, x in (('o', 0), ('m', 4), ('b', 9))}
    return {vor + 'config/app': {'name': name, 'sex': sex, 'born': geboren, 'goal': ziele, 'saved': (jetzt - timedelta(days=3)).strftime('%Y-%m-%d')},
            **{vor + p: m for p, m in monate.items()}}


def schreiben(ordner, art='tokeh', jetzt=None):
    jetzt = jetzt or datetime.now()
    blaetter = {}
    for a in TIERE:
        blaetter |= logbuch(a, jetzt)
    ziel = Path(ordner) / 'Logbuch'
    ziel.mkdir(parents=True, exist_ok=True)
    (ziel / 'logbuch.json').write_text(json.dumps({'app': 'gecko-logbuch', 'v': 1, 'art': art, 'blaetter': blaetter}, ensure_ascii=False), 'utf-8')


def sicherung(ordner, art='tokeh', jetzt=None):
    """Ein Logbuch als Sicherung, mit einem Foto"""
    jetzt, vor = jetzt or datetime.now(), '' if art == 'tokeh' else art + '/'
    b = logbuch(art, jetzt)
    bild = Path(__file__).resolve().parent.parent.parent / 'arten' / art / 'karte.webp'
    log = {id_: e for p, m in b.items() if '/20' in p for id_, e in m['e'].items()}
    log['umzugfoto'] = {'k': 'moment', 't': (jetzt - timedelta(days=2)).strftime('%Y-%m-%dT%H:%M'), 'n': 'Eingezogen', 'note': None, 'img': 'umzugsbild1', 'iw': 480, 'ih': 340, 'u': 1}
    Path(ordner, 'Umzug.json').write_text(json.dumps({
        'app': 'tokeh-logbuch', 'v': 1, 'config': {**b[vor + 'config/app'], 'art': art}, 'log': log, 'tafel': b['log/tafel' if 'log/tafel' in b else vor + 'log/tafel']['e'],
        'fotos': {'umzugsbild1': 'data:image/webp;base64,' + base64.b64encode(bild.read_bytes()).decode()}}, ensure_ascii=False), 'utf-8')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    schreiben(sys.argv[1])
    sicherung(sys.argv[1])
