"""Liest Turmsockel, Mündungen, Triebwerke und Umriss aus den Modellen der großen Schiffe: python sockel.py <ziel.js> <schiff> [...]

So stimmen Drehseite und Modell immer überein; nach jeder Änderung an Sockeln neu laufen lassen.
"""
import importlib
import json
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import bau, szene, teile  # noqa: E402,E401

merk, echt = [], teile.duese
def duese(name, cx, cz, r, vorn, oben, unten, *a, **kw):  # noqa: E302
    merk.append((cx, unten, r, cz))
    return echt(name, cx, cz, r, vorn, oben, unten, *a, **kw)
teile.duese = duese  # noqa: E305
aus = {}
for n in sys.argv[2:]:
    szene.leer()
    for m in (bau.TEILE, bau.SCHNEIDER, bau.LAEUFE, bau.PLAETZE, bau.LAGE, bau.FORM, merk):
        m.clear()
    importlib.import_module(n).modell()
    bpy.context.view_layer.update()
    ecken = np.array([o.matrix_world @ v.co for o in bau.TEILE for v in o.data.vertices]) * 100
    beide = lambda l: sorted({tuple(round(float(v), 1) for v in q) for p in l for q in ((p, (1024 - p[0], *p[1:4], *(-v for v in p[4:]))) if abs(p[0] - 512) > 1 else (p,))}, key=lambda p: (p[1], p[0]))
    aus[n] = dict(kasten=[round(float(v)) for v in (ecken[:, 0].min() + 512, 512 - ecken[:, 1].max(), ecken[:, 0].max() + 512, 512 - ecken[:, 1].min())], hoehe=[round(float(ecken[:, 2].min())), round(float(ecken[:, 2].max()))],
                  duesen=beide(merk), sockel=beide(bau.PLAETZE), kanonen=beide([(x, y, z, r) for name, x, y, z, r, *_ in bau.LAEUFE if not name.startswith('sockel')]))
    print(n, {k: len(v) for k, v in aus[n].items()}, aus[n]['kasten'], aus[n]['hoehe'])
with open(sys.argv[1], 'w') as f:
    f.write('// Von werkzeug/sockel.py aus den Modellen gelesen, nicht von Hand ändern. sockel: x, y, Oberkante, Radius[, Kippwinkel: 90 = linke Bordwand, 180 = Bauch]; kanonen: x, y, Höhe, Radius; duesen: x, y, Radius, Höhe\n')
    f.write('export const GELESEN = {\n' + ''.join(f'  {n}: {json.dumps(d, separators=(",", ":"))},\n' for n, d in aus.items()) + '};\n')
