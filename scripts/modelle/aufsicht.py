"""Modell genau von oben, deckungsgleich mit dem Schiffsbild (1024 px), ohne Hintergrund: python aufsicht.py <schiff> <vorlage> <ziel.png> [x0,y0,x1,y1] [proben]

Damit lassen sich neue Teile (Cockpit, Kanonenhalter) aus dem 3D-Modell ins 2D-Bild übernehmen. Doppelte Auflösung.
"""
import importlib
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import bau, haut, szene  # noqa: E402,E401

schiff, vorlage, ziel = sys.argv[1:4]
x0, y0, x1, y1 = [float(v) for v in (sys.argv[4] if len(sys.argv) > 4 else '0,0,1024,1024').split(',')]
szene.leer()
importlib.import_module(schiff).modell()
ob = bau.fertig(schiff)
for m in haut.werkstoffe(vorlage):
    ob.data.materials.append(m)
szene.buehne(2048, 2048, int(sys.argv[5]) if len(sys.argv) > 5 else 40, durchsichtig=True)
szene.licht('oben', (-0.25, -0.45, -1), 4.2, (1, 0.94, 0.86), 6)
szene.licht('rand', (0.6, 0.5, -0.5), 1.0, (1, 0.75, 0.5), 10)
r = bpy.context.scene.render
r.use_border, r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = True, x0 / 1024, x1 / 1024, 1 - y1 / 1024, 1 - y0 / 1024
k = szene.kamera((0, 0, 24), (0, 0.0001, 0), 50)
k.rotation_euler = (0, 0, 0)
k.data.type, k.data.ortho_scale = 'ORTHO', 10.24
szene.rendern(ziel)
