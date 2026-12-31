"""Findet Teile, die frei im Raum schweben: python schwebt.py <schiff> [...]   Meldet Name, Lage und Abstand zum nächsten Teil (Bildpunkte).

andruecken() setzt sie an die nächste Fläche; `bau.fertig` ruft das bei jedem Bau von selbst auf.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

RAND = 0.012  # so nah (1,2 Bildpunkte) gilt als anliegend
FREI = ('plasma_m', 'laufglut', 'patrone')  # Leuchten mitten im Rohr und Patronen im Gurt dürfen frei stehen


def lose(objekte):
    """[(Objekte der Gruppe, Abstand, Weg zur nächsten Fläche)] für alles, was keine Verbindung zum großen Ganzen hat."""
    bpy.context.view_layer.update()
    netz = bpy.context.evaluated_depsgraph_get()
    teile = []
    for o in objekte:
        e = o.evaluated_get(netz)
        me = e.to_mesh()
        v = [o.matrix_world @ p.co for p in me.vertices]
        if v:
            a = np.array(v)
            teile.append((o, v, a.min(0), a.max(0), BVHTree.FromPolygons(v, [tuple(p.vertices) for p in me.polygons])))
        e.to_mesh_clear()
    n = len(teile)
    eltern = list(range(n))

    def wurzel(i):
        while eltern[i] != i:
            eltern[i] = eltern[eltern[i]]
            i = eltern[i]
        return i
    lo, hi = np.array([t[2] for t in teile]) - RAND, np.array([t[3] for t in teile]) + RAND
    for i in range(n):
        for j in np.nonzero(((lo[i] <= hi[i + 1:]) & (hi[i] >= lo[i + 1:])).all(1))[0] + i + 1:
            if wurzel(i) == wurzel(j):
                continue
            klein, gross = (i, j) if len(teile[i][1]) < len(teile[j][1]) else (j, i)
            if teile[i][4].overlap(teile[j][4]) or any(teile[gross][4].find_nearest(p, RAND)[0] is not None for p in teile[klein][1]):
                eltern[wurzel(i)] = wurzel(j)
    gruppen = {}
    for i in range(n):
        gruppen.setdefault(wurzel(i), []).append(i)
    aus = []
    for g in sorted(gruppen.values(), key=len)[:-1]:
        if teile[g[0]][0].name.startswith(FREI):
            continue
        u, o = np.min([teile[i][2] for i in g], 0), np.max([teile[i][3] for i in g], 0)
        nah = [k for k in range(n) if k not in g and (teile[k][2] <= o + 0.15).all() and (teile[k][3] >= u - 0.15).all()]
        best = (9.0, None)
        for i in g:
            for p in teile[i][1]:
                for k in nah:
                    q = teile[k][4].find_nearest(p, best[0])
                    if q[0] is not None and q[3] < best[0]:
                        best = (q[3], q[0] - p)
        aus.append(([teile[i][0] for i in g], *best))
    return aus


def andruecken(objekte, hoechstens=0.12, tief=0.006):
    """Lose Gruppen auf dem kürzesten Weg an die nächste Fläche schieben, ein wenig hinein."""
    zahl = 0
    for _ in range(2):
        for g, ab, weg in lose(objekte):
            if weg is None or ab > hoechstens:
                continue
            for o in g:
                o.matrix_world.translation += weg * (1 + tief / max(ab, 1e-4))
            zahl += 1
    return zahl


def ragt(objekte, grenze=0.045):
    """Leuchten (schlitz), die nur mit einer Ecke anliegen: [(Name, Abstand der Mitte, Lage)]. Gemessen von mehreren Punkten der Fassung."""
    bpy.context.view_layer.update()
    netz = bpy.context.evaluated_depsgraph_get()
    baum, punkte = {}, {}
    for o in objekte:
        e = o.evaluated_get(netz)
        me = e.to_mesh()
        v = [o.matrix_world @ p.co for p in me.vertices]
        if v:
            baum[o.name] = BVHTree.FromPolygons(v, [tuple(p.vertices) for p in me.polygons])
            punkte[o.name] = v
        e.to_mesh_clear()
    aus = []
    for n, v in punkte.items():
        r = '_r' if n.endswith('_r') else ''
        kern = n[:-2] if r else n
        if not kern.endswith('_f') or kern[:-2] + r not in baum:
            continue
        mitte = sum(v, v[0] * 0) / len(v)
        proben = [mitte] + [mitte.lerp(p, 0.75) for p in v[::max(1, len(v) // 12)]]
        ab = [min((q[3] for k, b in baum.items() if k not in (n, kern[:-2] + r) for q in [b.find_nearest(p, 0.3)] if q[0] is not None), default=0.3) for p in proben]
        frei = sum(a > grenze for a in ab) / len(ab)
        if frei > 0.4:
            aus.append((n, frei, mitte))
    return aus


if __name__ == '__main__':
    import importlib
    import bau
    import szene
    for schiff in [a for a in sys.argv[1:] if a != 'fest']:
        szene.leer()
        bau.TEILE.clear()
        importlib.import_module(schiff).modell()
        if 'fest' in sys.argv:
            andruecken(bau.TEILE)
        rest = lose(bau.TEILE)
        print(f'{schiff}: {len(bau.TEILE)} Teile, {len(rest)} Gruppen schweben')
        for g, ab, _ in rest:
            print(f'  {", ".join(o.name for o in g[:3])}  Abstand {ab * 100:.1f}')
        for n, frei, m in ragt(bau.TEILE):
            if not n.endswith('_r'):
                print(f'  {n} liegt zu {frei:.0%} nicht auf  x {m.x * 100 + bau.MITTE:.0f} y {bau.MITTE - m.y * 100:.0f} z {m.z * 100:.0f}')
