"""Vorlage für gemalte Szenen: Schiff in Schräglage vor neutralem Grund. python werft.py <schiff> <vorlage> <ziel.png>"""
import importlib
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import bau, haut, szene  # noqa: E402,E401

schiff, vorlage, ziel = sys.argv[1:4]
szene.leer()
importlib.import_module(schiff).modell()
ob = bau.fertig(schiff)
for m in haut.werkstoffe(vorlage):
    ob.data.materials.append(m)
ob.rotation_euler = (math.radians(-6), math.radians(-24), 0)
szene.buehne(1672, 941, 40)
szene.lichter()
szene.kamera((-7.0, 13.0, 4.2), (-0.2, 0.1, 0), 50)
szene.rendern(ziel)
