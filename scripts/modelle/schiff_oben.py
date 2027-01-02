"""Großes Schiff genau von oben als neues Spielbild, ohne Hintergrund: python schiff_oben.py <schiff> <vorlage> <ziel.png> [breite] [proben] [ab z]

Rahmen je Schiff steht in RAHMEN (Bildpunkte der 3D-Datei: Breite, Höhe, Mitte längs); die Längsachse liegt genau in der Bildmitte.
ab z: nur Teile oberhalb dieser Höhe (Raptor: Oberdeck als eigene Ebene, darunter fliegen die Jäger in das Maul).
Die Turmplätze im Spiel (src/minigames/loadout.ts) benutzen denselben Rahmen und die Liste aus schau/gelesen.js.
"""
import importlib
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import bau, haut, szene  # noqa: E402,E401

RAHMEN = dict(waran=(1024, 1024, 512), klapperschlange=(1254, 1254, 627), raptor=(1254, 5016, 2508))
schiff, vorlage, ziel = sys.argv[1:4]
B, H, mitte = RAHMEN[schiff]
breite = int(sys.argv[4]) if len(sys.argv) > 4 else B
szene.leer()
importlib.import_module(schiff).modell()
ob = bau.fertig(schiff)
for m in haut.werkstoffe(vorlage):
    ob.data.materials.append(m)
szene.buehne(breite, round(breite * H / B), int(sys.argv[5]) if len(sys.argv) > 5 else 40, durchsichtig=True)
bpy.context.scene.cycles.use_auto_tile = False
szene.licht('oben', (-0.25, -0.45, -1), 4.2, (1, 0.94, 0.86), 6)
szene.licht('rand', (0.6, 0.5, -0.5), 1.0, (1, 0.75, 0.5), 10)
y = (512 - mitte) / 100
k = szene.kamera((0, y, 24), (0, y + 0.0001, 0), 50)
k.rotation_euler = (0, 0, 0)
k.data.type, k.data.ortho_scale = 'ORTHO', max(B, H) / 100
if len(sys.argv) > 6:
    k.data.clip_end = 24 - float(sys.argv[6]) / 100
szene.rendern(ziel)
