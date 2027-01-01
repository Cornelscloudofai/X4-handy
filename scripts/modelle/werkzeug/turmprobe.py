"""Schwenkt jeden Turm einmal ganz herum und meldet, wo Rohr oder Gehäuse den eigenen Rumpf berührt: python turmprobe.py <schiff> [...]

Genommen werden die echten Turmformen (grafik-vorrat/modelle/turm-*.glb), für kleine und große Sockel jeweils die mit dem weitesten Rohr.
0 Grad = nach vorn, positiv = zur Bordwand hinaus (linke Schiffsseite). Steht etwas im Weg, hebt der Turm das Rohr bis HUB Grad; auch Nachbartürme zählen.
Ausgabe je Turm: Winkel, die auch mit gehobenem Rohr versperrt bleiben, und die Teile, die im Weg stehen.
Mit JS=<datei> davor nur der Bereich von -45 bis 45 Grad: Die Datei nennt je Turm, wie weit das Rohr dort mindestens gehoben sein muss (für die Drehseite, alle Schiffe zusammen angeben).
"""
import importlib
import json
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import bau, szene  # noqa: E402,E401

HUB = 25
JS = os.environ.get('JS')
GLB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'grafik-vorrat', 'modelle')
ARTEN = dict(klein=('puls', 'plasma', 'boson', 'neutron', 'tau', 'flak'), gross=('l-plasma', 'l-boson', 'l-neutron', 'l-tau', 'l-schlaechter'))


def formen(arten):
    """Umriss aller Turmarten als Punktwolke, in Sockelradien, Drehachse im Ursprung: [(Gehäuse, Rohr, Zapfen)]."""
    aus = []
    for art in arten:
        mod = importlib.import_module('turm_' + art.replace('-', '_'))
        vorher = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=f'{GLB}/turm-{art}.glb')
        neu = [o for o in bpy.data.objects if o not in vorher]
        bpy.context.view_layer.update()
        t = {'dreh': [], 'rohr': []}
        achse = np.array([(mod.ACHSE[0] - 512) / 100, (512 - mod.ACHSE[1]) / 100, 0])
        for o in neu:
            if o.type != 'MESH' or 'glas' in o.name:
                continue
            p, n = o, None
            while p:
                if p.name.split('.')[0] in ('rohr', 'dreh'):
                    n = p.name.split('.')[0]
                    break
                p = p.parent
            if n:
                v = np.array([o.matrix_world @ q.co for q in o.data.vertices]) - achse
                t[n].append(v)
        k = 4 / 3 / (mod.RADIUS / 100)
        t = {n: np.concatenate(v) * k for n, v in t.items() if v}
        aus.append((art, t))
        for o in neu:
            bpy.data.objects.remove(o)
    return aus


def main():
    szene.leer()
    form = {g: formen(a) for g, a in ARTEN.items()}
    for g, l in form.items():
        for art, t in l:
            r = t.get('rohr', t['dreh'])
            print(f'  {art}: Rohr reicht {-0 + r[:, 1].max():.2f} Radien weit, Gehäuse {np.hypot(t["dreh"][:, 0], t["dreh"][:, 1]).max():.2f} breit, {t["dreh"][:, 2].max():.2f} hoch, Rohrunterkante {r[r[:, 1] > 1.2][:, 2].min() if (r[:, 1] > 1.2).any() else 0:.2f}')
    heben = {}
    for n in sys.argv[1:]:
        szene.leer()
        for merk in (bau.TEILE, bau.SCHNEIDER, bau.LAEUFE, bau.PLAETZE, bau.LAGE, bau.FORM):
            merk.clear()
        importlib.import_module(n).modell()
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        teile = []
        for o in bau.TEILE:
            me = o.evaluated_get(dg).to_mesh()
            v = [o.matrix_world @ p.co for p in me.vertices]
            if v:
                teile.append((o.name, BVHTree.FromPolygons(v, [tuple(p.vertices) for p in me.polygons]), np.min(v, 0), np.max(v, 0)))
        gut = 0
        for x, y, z, r, *g in bau.PLAETZE:
            g = g[0] if g else 0
            ab = form['gross' if r > 13.5 and n != 'waran' or r > 20 else 'klein']
            dreh = Matrix.Rotation(np.radians(-g), 3, 'Y')
            fuss = np.array(bau.welt(x, y, z))
            reich = r / 100 * 3.2
            nah = [t for t in teile if (t[2] < fuss + reich).all() and (t[3] > fuss - reich).all() and not t[0].startswith(f'sockel{x:.0f}_{y:.0f}')]
            nachbarn = []
            for x2, y2, z2, r2, *g2 in bau.PLAETZE:
                for sp in (1, -1) if abs(x2 - 512) > 1 else (1,):
                    f2 = np.array(bau.welt(x2 if sp > 0 else 1024 - x2, y2, z2))
                    if 1e-6 < np.linalg.norm(f2 - fuss) < reich * 2:
                        nachbarn.append((f'Turm {x2:.0f}/{y2:.0f}', f2, np.array(Matrix.Rotation(np.radians(-(g2[0] if g2 else 0)) * sp, 3, 'Y') @ Vector((0, 0, 1))), r2 / 100))
            zu, schuld, hoch, tafel = [], {}, 0, []
            for w in range(-45, 46, 15) if JS else range(-180, 180, 15):
                seite = Matrix.Rotation(np.radians(w), 3, 'Z')
                for hub in range(0, HUB + 1, 5):
                    wer = set()
                    for art, t in ab:
                        weit = t.get('rohr', t['dreh'])
                        vorn, h = weit[:, 1].max(), weit[weit[:, 1] > weit[:, 1].max() * 0.7]
                        hz, hr = (h[:, 2].max() + h[:, 2].min()) / 2, (h[:, 2].max() - h[:, 2].min()) / 2
                        heb = Matrix.Rotation(np.radians(hub), 3, 'X')
                        d = np.array(dreh @ (seite @ (heb @ Vector((0, 1, 0)))))
                        for a in np.linspace(0, 2 * np.pi, 8, endpoint=False):
                            p = np.array(dreh @ (seite @ (Vector((0, 0, hz)) + heb @ Vector((hr * np.sin(a), 0.9, hr * np.cos(a)))))) * r / 100 + fuss
                            for tn, b, *_ in nah:
                                if b.ray_cast(Vector(p), Vector(d), (vorn - 0.9) * r / 100)[0] is not None:
                                    wer.add(tn)
                            for nn, f2, a2, r2 in nachbarn:  # Gehäuse des Nachbarn als Zylinder
                                for l in np.arange(0, vorn - 0.9, 0.15) * r / 100:
                                    q = p + d * l - f2
                                    hq = float(q @ a2)
                                    if 0 < hq < 0.8 * r2 and np.linalg.norm(q - a2 * hq) < 1.36 * r2:
                                        wer.add(nn)
                                        break
                    if not wer:
                        hoch = max(hoch, hub)
                        break
                tafel.append(hub)
                if wer:
                    zu.append(w)
                    for t in wer:
                        schuld.setdefault(t, []).append(w)
            gut += not zu
            heben.setdefault(n, {})[f'{x:.1f},{y:.1f}'] = tafel
            if abs(x - 512) > 1:
                heben[n][f'{1024 - x:.1f},{y:.1f}'] = tafel[::-1]
            if zu:
                print(f'  {n} {x:.0f}/{y:.0f} ({g:.0f}°): versperrt bei {zu} durch', {k: len(v) for k, v in sorted(schuld.items(), key=lambda q: -len(q[1]))[:6]})
            elif hoch > 10:
                print(f'  {n} {x:.0f}/{y:.0f} ({g:.0f}°): rundum frei, hebt das Rohr dabei bis {hoch}°')
        print(f'{n}: {gut} von {len(bau.PLAETZE)} Türmen (linke Seite) drehen sich {"nach vorn" if JS else "rundum"} frei')
    if JS:
        with open(JS, 'w') as f:
            f.write('// Von werkzeug/turmprobe.py gemessen: x,y des Turms → so viele Grad muss das Rohr bei -45, -30 … 45 Grad Schwenk mindestens gehoben sein\nexport const HEBEN = {\n'
                    + ''.join(f'  {n}: {json.dumps(t, separators=(",", ":"))},\n' for n, t in heben.items()) + '};\n')


main()
