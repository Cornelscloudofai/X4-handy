"""Schiff für die Halle ablegen: python schiff.py <name> <länge> <höhe> <zielordner>
Turm ablegen:                  python schiff.py turm-<art> 0 0 <zielordner>   (Teile fest, dreh, rohr, lauf in eigenen Gelenken; auch turm-l-<art> und turm-<art>-fern)
M-Schiffe stehen auf der Plattform: länge und höhe (12 m) durch plattform.G teilen. Ihre Turmsockel kommen mit in die Datei.
Große Schiffe liegen im Dock:  python schiff.py waran|klapperschlange|raptor 32 mitte <zielordner>   (immer 32 lang, Schiffsmitte 5,4 über dem Boden)

Liest grafik-vorrat/modelle/<name>.glb (Raptor: drei Teile), bringt es auf Länge und an seinen Platz und schreibt
<name>-form.bin sowie die Bemalungsbilder unverändert (<name>-farbe … bzw. raptor-1-farbe …).
"""
import os
import re
import subprocess
import json
import sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from glb import lies
from packen import packen, mass
NAME, LANG, HOCH, ZIEL = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4]
DATEIEN = ['raptor-1', 'raptor-2', 'raptor-3'] if NAME == 'raptor' else [NAME]; MITTE = 5.4
def dreh(a): return np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)  # glTF (y oben) nach Halle (z oben)
geladen = [(n, *lies(f'{H}/../../../grafik-vorrat/modelle/{n}.glb')) for n in DATEIEN]; alle = np.concatenate([dreh(p['lage']) for _, q, _ in geladen for p in q]); u, o = alle.min(0), alle.max(0)
TURM = NAME.startswith('turm-'); mehr = {}
# Turmsockel in der Reihenfolge von loadout.ts (x, y, Oberkante, Radius in Bildpunkten, Kippwinkel: 90 = linke Bordwand, 180 = Bauch)
SOCKEL = dict(dragon=[(438.5, 572, 59, 21), (585.5, 572, 59, 21)], cobra=[(434, 510, 59, 20), (590, 510, 59, 20), (394, 728, 60, 20), (630, 728, 60, 20)]).get(NAME, [])
if HOCH == 'mitte': SOCKEL = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{ GELESEN }} from '{H}/../schau/gelesen.js'; console.log(JSON.stringify(GELESEN['{NAME}'].sockel))"]))
teile = []
if TURM:  # eigener Maßstab: Radius des Turms in Bildpunkten / 100; das Spiel passt ihn an den Sockel an
    q = open(f'{H}/../{NAME.replace("-fern", "").replace("-", "_") if not NAME.startswith("turm-l-") else "turm_l"}.py').read()
    if NAME.startswith('turm-l-'): achse, radius = [512.0, 690.0], 268.0  # alle schweren Türme haben denselben Fuß (turm_l.py)
    else: m = re.search(r'ACHSE, ZAPFEN, RADIUS = \(([^)]*)\), \([^)]*\), ([\d.]+)', q); achse, radius = [float(x) for x in m[1].split(',')], float(m[2])
    f, c = 1.0, np.zeros(3); GELENK = ('dreh', 'rohr', 'lauf'); alles = geladen[0][1]; ort = {}
    import struct
    d = open(f'{H}/../../../grafik-vorrat/modelle/{NAME}.glb', 'rb').read(); j = json.loads(d[20:20 + struct.unpack('<I', d[12:16])[0]])
    gelenke = {k['name']: [round(float(x), 4) for x in dreh(np.array([k.get('translation') or (0, 0, 0)], float))[0]] for k in j['nodes'] if k.get('name') in GELENK}
    mehr = dict(radius=radius / 100, achse=[(achse[0] - 512) / 100, -(achse[1] - 512) / 100], gelenke=gelenke); print(mehr)
    for p in alles: assert np.allclose(p['mass'], p['mass'][0]), 'Maßstab'; teile.append((p['knoten'] if p['knoten'] in GELENK else 'fest', dict(p, lage=p['roh'] * p['mass'] + (0 if p['knoten'] in GELENK or p['knoten'].startswith('turm') else p['ort']))))
else:
    f = LANG / (o - u)[1]; c = (u + o) / 2 * f; c[2] = (c[2] - MITTE) if HOCH == 'mitte' else u[2] * f - float(HOCH)
    for n, q, _ in geladen:
        for p in q: teile.append(('glas' if 'glas' in p['name'] else n, p))
    if SOCKEL: mehr = dict(sockel=[[*(dreh(np.array([[(s[0] - 512) / 100, s[2] / 100, (s[1] - 512) / 100]]))[0] * f - c).round(4).tolist(), round(float(s[3] / 100 * f), 4), *[round(float(w), 2) for w in s[4:5]]] for s in SOCKEL]); print(len(SOCKEL), 'Sockel', mehr['sockel'][:2])
aus = []
for name, p in teile:
    N = dreh(p['normale']); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); q = dict(lage=mass(dreh(p['lage']) * f - c), normale=(np.round(N * 32767).astype(np.int16), {}), ecken=(p['ecken'], {}))
    if p['uv'] is not None and not ('-fern' in NAME): q['uv'] = mass(p['uv'])
    aus.append((name, q)); print(name, {k: v[0].shape for k, v in q.items()})
packen(aus, f'{ZIEL}/{NAME}-form.bin', mehr)
if '-fern' not in NAME:
    for n, _, bilder in geladen:
        for art, (endung, b) in ((k.split('.')[0], v) for k, v in bilder.items()): open(f'{ZIEL}/{n}-{art}.{endung}', 'wb').write(b); print(n, art, endung, round(len(b) / 1e6, 2), 'MB')
