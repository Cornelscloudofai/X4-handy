"""Schiff für die Halle ablegen: python schiff.py <name> <länge> <höhe> <zielordner>
Turm ablegen:                  python schiff.py turm-<art> 0 0 <zielordner>   (Teile fest, dreh, rohr, lauf in eigenen Gelenken)
M-Schiffe stehen auf der Plattform: länge und höhe (12 m) durch plattform.G teilen. Ihre Turmsockel kommen mit in die Datei.

Liest grafik-vorrat/modelle/<name>.glb, bringt es auf wahre Länge und auf den Drehteller (wie licht.schiff) und schreibt
<name>-form.bin sowie die vier Bemalungsbilder unverändert als JPEG.
"""
import json
import os
import struct
import sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from packen import packen, mass
NAME, LANG, HOCH, ZIEL = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
d = open(f'{H}/../../../grafik-vorrat/modelle/{NAME}.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); start = 28 + n
def roh(i): v = j['bufferViews'][i]; o = start + v.get('byteOffset', 0); return d[o:o + v['byteLength']]
def feld(i): a = j['accessors'][i]; t = {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']]; b = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(roh(a['bufferView']), t, a['count'] * b, a.get('byteOffset', 0)).reshape(-1, b)
def dreh(a): return np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)  # glTF (y oben) nach Halle (z oben)
teile = [(m['name'], p) for m in j['meshes'] for p in m['primitives']]; alle = np.concatenate([dreh(feld(p['attributes']['POSITION'])) for _, p in teile]); u, o = alle.min(0), alle.max(0); f = LANG / (o - u)[1]; c = (u + o) / 2 * f; c[2] = u[2] * f - HOCH
# Turmsockel in der Reihenfolge von loadout.ts (x, y, Oberkante, Radius in Bildpunkten) wie SOCKEL in dragon.py und cobra.py
SOCKEL = dict(dragon=[(438.5, 572, 59, 21), (585.5, 572, 59, 21)], cobra=[(434, 510, 59, 20), (590, 510, 59, 20), (394, 728, 60, 20), (630, 728, 60, 20)]).get(NAME, [])
TURM = NAME.startswith('turm-'); mehr = {}
if TURM:  # eigener Maßstab: Radius des Turms in Bildpunkten / 100; das Spiel passt ihn an den Sockel an
    import re
    q = open(f'{H}/../{NAME.replace("-", "_")}.py').read(); m = re.search(r'ACHSE, ZAPFEN, RADIUS = \(([^)]*)\), \([^)]*\), ([\d.]+)', q); achse = [float(x) for x in m[1].split(',')]
    f, c = 1.0, np.zeros(3); knoten = {k.get('mesh'): k for k in j['nodes']}; ort = lambda k: [round(float(x), 4) for x in dreh(np.array([k.get('translation') or (0, 0, 0)], float))[0]]
    mehr = dict(radius=float(m[2]) / 100, achse=[(achse[0] - 512) / 100, -(achse[1] - 512) / 100], gelenke={k['name']: ort(k) for k in j['nodes'] if k.get('name') in ('dreh', 'rohr', 'lauf')})
    teile = [(knoten[i]['name'] if knoten[i].get('name') in ('dreh', 'rohr', 'lauf') else 'fest', p) for i, m_ in enumerate(j['meshes']) for p in m_['primitives']]; print(mehr)
elif SOCKEL: mehr = dict(sockel=[[*(dreh(np.array([[(x - 512) / 100, z / 100, (y - 512) / 100]]))[0] * f - c).round(4).tolist(), round(float(r / 100 * f), 4)] for x, y, z, r in SOCKEL]); print(mehr)
aus = []
for name, p in teile:
    a = p['attributes']; q = dict(lage=mass(dreh(feld(a['POSITION'])) * f - c), normale=(np.round(dreh(feld(a["NORMAL"])) * 32767).astype(np.int16), {}), ecken=(feld(p['indices']).reshape(-1).astype(np.uint32), {}))
    if 'TEXCOORD_0' in a: q['uv'] = mass(feld(a['TEXCOORD_0']))
    aus.append((name, q)); print(name, {k: v[0].shape for k, v in q.items()})
packen(aus, f'{ZIEL}/{NAME}-form.bin', mehr)
for i in j['images']: open(f"{ZIEL}/{NAME}-{i['name']}.jpg", 'wb').write(roh(i['bufferView'])); print(NAME, i['name'], i['mimeType'])
