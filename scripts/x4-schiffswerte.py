# Bringt Hülle, Laderaum, Tempo und Reiseantrieb der Frachter und Miner in src/data/shipdata.json auf den Stand des X4-Datenauszugs crissian/x4.
#   python3 -I scripts/x4-schiffswerte.py <pfad-zu-crissian-x4>
# Liest die Dateien nur als Text (extract-ships.mjs führte sie aus und kommt mit dem neuen Aufbau nicht mehr zurecht). Preise und Baumaterial bleiben, wie sie sind.
import json, os, re, sys

daten = os.path.join(sys.argv[1], 'src/app/shared/services/data')
ziel = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src/data/shipdata.json')
schiffe, technik = (open(os.path.join(daten, f), encoding='utf-8').read() for f in ('ships-data.ts', 'equipment-data.ts'))

def eintrag(text, kennung):
    a = text.index("id: '%s'" % kennung)
    b = text.find("\n      id: '", a + 10)
    return text[a:b if b > 0 else a + 6000]

def zahl(text, muster):
    m = re.search(muster, text, re.S)
    return float(m.group(1)) if m else None

d = json.load(open(ziel, encoding='utf-8'))
for name, s in d['ships'].items():
    e = eintrag(schiffe, s['x4Id'])
    antrieb = next(q for q in s['equipment'] if q['id'].startswith('engine'))
    t = eintrag(technik, antrieb['id'])
    reise = re.search(r'travel:\s*\{(.*?)\}', t, re.S).group(1)
    wert = lambda k: zahl(reise, k + r':\s*([\d.]+)')
    v = antrieb['count'] * zahl(t, r'forward:\s*([\d.]+)') / zahl(e, r'drag:\s*\{[^}]*?forward:\s*([\d.]+)')
    neu = dict(hull=zahl(e, r'\n\s*hull:\s*(\d+)'), cargo=zahl(e, r'cargo:\s*\[\s*\{\s*max:\s*(\d+)'), speed=v, travelSpeed=v * wert('thrust'), travelCharge=wert('charge'), travelAttack=wert('attack'))
    print(name.ljust(14), ', '.join('%s %s -> %g' % (k, s.get(k), round(x, 1) if k == 'travelAttack' else round(x)) for k, x in neu.items()))
    for k, x in neu.items():
        s[k] = round(x, 1) if k == 'travelAttack' else round(x)
d['source'] = 'crissian/x4 (dev), Spieldaten-Auszug X4 9.00'
with open(ziel, 'w', encoding='utf-8') as f:
    json.dump(d, f, ensure_ascii=False, indent=1)
