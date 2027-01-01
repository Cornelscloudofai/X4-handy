"""Sucht gebogene Panzerplatten (schmiege), die über den Rumpf hinaus ins Leere stehen: python ueberhang.py <schiff> [...]

Misst von jedem Punkt der Plattenunterseite den Abstand zum nächsten anderen Teil. Gemeldet wird, was mehr als GRENZE Bildpunkte frei steht.
"""
import importlib
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import bau, szene  # noqa: E402,E401

GRENZE = 6
for n in sys.argv[1:]:
    szene.leer()
    for m in (bau.TEILE, bau.SCHNEIDER, bau.LAEUFE, bau.PLAETZE, bau.LAGE, bau.FORM, bau.RINDE):
        m.clear()
    importlib.import_module(n).modell()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    alle = []
    for o in bau.TEILE:
        me = o.evaluated_get(dg).to_mesh()
        v = np.array([o.matrix_world @ p.co for p in me.vertices])
        if len(v):
            alle.append((o.name, v, BVHTree.FromPolygons([tuple(p) for p in v], [tuple(p.vertices) for p in me.polygons]), v.min(0), v.max(0)))
    print(f'{n}: {len(bau.RINDE)} gebogene Platten')
    for name, v, _, lo, hi in alle:
        if name not in bau.RINDE:
            continue
        nah = [t for t in alle if t[0] != name and (t[3] < hi + 0.3).all() and (t[4] > lo - 0.3).all()]
        frei = np.array([min([t[2].find_nearest(tuple(p))[3] or 9 for t in nah] or [9]) for p in v[:: max(1, len(v) // 400)]]) * 100
        if (frei > GRENZE).mean() > 0.02:
            print(f'  {name}: {(frei > GRENZE).mean() * 100:.0f} % der Punkte stehen frei, höchstens {frei.max():.0f} Bildpunkte')
