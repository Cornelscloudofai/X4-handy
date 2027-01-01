"""Prüft, ob Kanonen, Werfer und Torpedorohre freie Bahn nach vorn haben: python schussbahn.py <schiff> [...]

Von jeder Mündung laufen Strahlen geradeaus nach vorn, dicht gepackt auf dem Rohrquerschnitt und auf einem Ring mit Sicherheitsabstand.
Trifft einer ein Teil des eigenen Schiffs, ist die Bahn versperrt. Die Mündungen meldet `teile.rohr` in `bau.LAEUFE`.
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
    vor = Vector((0, 1, 0))
    aus = []
    for name, x, y, z, r in laeufe:
        von = np.array([(x - 512) / 100, (512 - y) / 100 + 0.004, z / 100])
        w = r * LUFT / 100
        nah = [(n, b) for n, (b, lo, hi) in baum.items() if hi[1] > von[1] and lo[0] < von[0] + w and hi[0] > von[0] - w and lo[2] < von[2] + w and hi[2] > von[2] - w]
        zu, wer = [[], []], set()
        for k, ringe in enumerate(((0, 0.5, 0.95), (1.25, LUFT))):
            for q in ringe:
                for a in np.linspace(0, 2 * np.pi, 16 if q else 1, endpoint=False):
                    p = Vector(von + np.array([np.sin(a), 0, np.cos(a)]) * q * r / 100)
                    im = [n for n, b in nah if b.ray_cast(p, vor, (weit if 'turm' in name else WEIT) / 100)[0] is not None]
                    zu[k].append(bool(im))
                    wer.update(im)
        if wer:
            aus.append((name, float(np.mean(zu[0])), float(np.mean(zu[1])), sorted(wer)))
    for x, y, z, r in plaetze:  # ein Turm darf dem Turm vor ihm nicht in den Rücken schießen
        for x2, y2, z2, r2 in plaetze:
            if y - weit < y2 < y - r and abs(x - x2) < 1.33 * r2 + 0.43 * r and z < z2 + 0.7 * r2:
                aus.append((f'Turm {x:.0f}/{y:.0f}', 1.0, 1.0, [f'Turm {x2:.0f}/{y2:.0f}']))
    return aus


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
        print(f'{n}: {len(bau.LAEUFE)} Rohre, {len(b)} nicht ganz frei')
        for name, a, c, wer in b:
            print(f'  {name}: Rohr {a:.0%}, Sicherheitszone {c:.0%} versperrt durch {", ".join(wer[:8])}')
