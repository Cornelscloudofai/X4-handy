"""Prüft, ob Kanonen, Werfer und Torpedorohre freie Bahn nach vorn haben: python schussbahn.py <schiff> [...]

Von jeder Mündung laufen Strahlen geradeaus nach vorn, dicht gepackt auf dem Rohrquerschnitt und auf einem Ring mit Sicherheitsabstand.
Trifft einer ein Teil des eigenen Schiffs, ist die Bahn versperrt. Die Mündungen meldet `teile.rohr` in `bau.LAEUFE`.
Ein Turm darf sein Rohr dabei bis HUB Grad anheben (vom Schiff weg); mehr braucht er nur, wenn wirklich etwas im Weg steht.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

EIGEN = ('wrakete', 'torpedo', 'ladung')  # steckt selbst im Rohr
WEIT = 1e6  # Türme eines sehr langen Schiffs schießen mit leicht gehobenem Rohr über weit vorn Stehendes hinweg: ein Modell kann WEIT (Bildpunkte) angeben
HUB = 15  # so weit (Grad) darf ein Turm sein Rohr heben, um nach vorn über das eigene Schiff zu schießen
LUFT = 1.5  # so viele Rohrradien rund um die Seelenachse müssen vor der Mündung frei sein


def pruefen(objekte, laeufe, plaetze=(), weit=WEIT):
    """[(Rohr, Anteil versperrt, Anteil der Sicherheitszone versperrt, [Teile im Weg])]; nur Rohre, bei denen etwas im Weg ist."""
    bpy.context.view_layer.update()
    netz = bpy.context.evaluated_depsgraph_get()
    baum = {}
    for o in objekte:
        if o.name.startswith(EIGEN) and not o.name.startswith('torpedorohr'):
            continue
        e = o.evaluated_get(netz)
        me = e.to_mesh()
        v = [o.matrix_world @ p.co for p in me.vertices]
        if v:
            baum[o.name] = (BVHTree.FromPolygons(v, [tuple(p.vertices) for p in me.polygons]), np.min(v, 0), np.max(v, 0))
        e.to_mesh_clear()
    vor, welt = Vector((0, 1, 0)), lambda x, y, z: np.array([(x - 512) / 100, (512 - y) / 100, z / 100])
    aus = []
    for name, x, y, z, r, *g in laeufe:
        if 'turm' in name:
            continue
        von = welt(x, y - 0.4, z)
        w = r * LUFT / 100
        nah = [(n, b) for n, (b, lo, hi) in baum.items() if hi[1] > von[1] and lo[0] < von[0] + w and hi[0] > von[0] - w and lo[2] < von[2] + w and hi[2] > von[2] - w]
        zu, wer = [[], []], set()
        for k, ringe in enumerate(((0, 0.5, 0.95), (1.25, LUFT))):
            for q in ringe:
                for a in np.linspace(0, 2 * np.pi, 16 if q else 1, endpoint=False):
                    p = Vector(von + np.array([np.sin(a), 0, np.cos(a)]) * q * r / 100)
                    im = [n for n, b in nah if b.ray_cast(p, vor, WEIT / 100)[0] is not None]
                    zu[k].append(bool(im))
                    wer.update(im)
        if wer:
            aus.append((name, float(np.mean(zu[0])), float(np.mean(zu[1])), sorted(wer)))
    alle = []  # Türme auf beiden Seiten: Fuß, Richtung nach oben, Radius
    for x, y, z, r, *g in plaetze:
        for s in (1, -1) if abs(x - 512) > 1 else (1,):
            a = np.radians(g[0] if g else 0) * s
            alle.append((welt(x if s > 0 else 1024 - x, y, z), np.array([-np.sin(a), 0, np.cos(a)]), r / 100, s, f'Turm {x:.0f}/{y:.0f}' + (f' ({g[0]:.0f}°)' if g else '')))
    for fuss, auf, r, s, name in alle:
        if s < 0:
            continue
        quer = np.cross([0, 1.0, 0], auf)
        bester = None
        for hub in range(0, HUB + 1, 3):  # mit dem flachsten Winkel anfangen
            d = np.array([0, np.cos(np.radians(hub)), 0]) + auf * np.sin(np.radians(hub))
            senk, von = np.cross(quer, d), fuss + auf * r * 0.44 + d * r * 1.9
            wer = set()
            for q in (0, 0.42, 0.6):
                for a in np.linspace(0, 2 * np.pi, 8 if q else 1, endpoint=False):
                    p = von + (quer * np.sin(a) + senk * np.cos(a)) * q * r
                    ende = p + d * weit / 100 if weit < 1e5 else p + d * 200
                    lo, hi = np.minimum(p, ende), np.maximum(p, ende)
                    wer.update(n for n, (b, l, h) in baum.items() if (h > lo).all() and (l < hi).all() and b.ray_cast(Vector(p), Vector(d), weit / 100)[0] is not None)
            for f2, a2, r2, _, n2 in alle:  # andere Türme als flache Kugel: breiter als hoch
                flach = np.eye(3) + np.outer(a2, a2) * 0.55
                m, dd = flach @ (f2 + a2 * r2 * 0.5 - von), flach @ d
                t = float(m @ dd / (dd @ dd))
                if 0 < t < weit / 100 and np.linalg.norm(m - dd * t) < 1.15 * r2 + 0.45 * r:
                    wer.add(n2)
            if bester is None or len(wer) < len(bester):
                bester = wer
            if not wer:
                break
        HOEHEN[name] = hub
        if bester:
            aus.append((name, 1.0, 1.0, sorted(bester)))
    return aus


HOEHEN = {}  # Turm → Winkel, um den er sein Rohr nach vorn heben muss


if __name__ == '__main__':
    import importlib
    import bau
    import szene
    for n in sys.argv[1:]:
        szene.leer()
        for merk in (bau.TEILE, bau.SCHNEIDER, bau.LAEUFE, bau.PLAETZE, bau.LAGE, bau.FORM):
            merk.clear()
        schiff = importlib.import_module(n)
        schiff.modell()
        b = pruefen(bau.TEILE, bau.LAEUFE, bau.PLAETZE, getattr(schiff, 'WEIT', WEIT))
        print(f'{n}: {len(bau.LAEUFE)} Rohre, {len(b)} nicht ganz frei; Türme heben das Rohr nach vorn um', ', '.join(f'{k}: {v}°' for k, v in HOEHEN.items() if v) or 'nichts')
        HOEHEN.clear()
        for name, a, c, wer in b:
            print(f'  {name}: Rohr {a:.0%}, Sicherheitszone {c:.0%} versperrt durch {", ".join(wer[:8])}')
