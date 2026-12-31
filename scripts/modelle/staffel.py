"""Alle sechs Split-Jäger in Formation, im echten Größenverhältnis: python staffel.py <ordner mit glb> <himmel.exr> <ziel.png> [breite] [proben]"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import bau, haut, szene  # noqa: E402,E401

ordner, himmel, ziel = sys.argv[1:4]
breite, proben = int(sys.argv[4]) if len(sys.argv) > 4 else 1920, int(sys.argv[5]) if len(sys.argv) > 5 else 40
# Zentimeter je Bildpunkt (daraus die Größe), Platz in der Formation, Querlage, Düsen (x, y, Radius)
SCHIFFE = dict(
    mamba=(3.28, (-1.7, 3.2, -3.3), 0, [(453, 880, 45), (571, 880, 45)]),
    jaguar=(3.24, (-12.1, 2.6, -0.6), 7, [(512, 846, 50)]),
    asp=(3.53, (10.1, 2.4, -4.7), -7, [(437, 846, 35), (587, 846, 35)]),
    chimera=(3.86, (0.7, -3.0, 3.2), 2, [(375, 852, 26), (430, 852, 26), (594, 852, 26), (649, 852, 26)]),
    balaur=(3.47, (-10.1, -3.4, 5.8), 9, [(362, 898, 34), (662, 898, 34), (512, 914, 56)]),
    wolf=(3.34, (12.5, -3.7, 1.7), -9, [(387, 914, 44), (637, 914, 44)]))
szene.leer()
for name, (cm, ort, quer, duesen) in SCHIFFE.items():
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{ordner}/{name}.glb')
    neu = [o for o in bpy.data.objects if o not in vorher]
    ob = next(o for o in neu if o.type == 'MESH' and 'glas' not in o.name)
    for o in neu:
        if o.type == 'MESH' and o != ob:
            o.data.materials.clear()
            o.data.materials.append(haut.glas())
    for k in ob.data.materials[0].node_tree.nodes:
        if k.type == 'BSDF_PRINCIPLED':
            k.inputs['Emission Strength'].default_value = 1.5
    for x, y, r in duesen:
        for g, l, k in ((0.75, 9, 1.7), (0.4, 4.5, 4.5)):
            b = r * g
            bau.schlauch('strahl', [bau.achteck(x, y + b * l * t, 0, max(b * (1 + 0.25 * math.sin(math.pi * t)) * (1 - t) ** 0.7, 0.4), max(b * (1 - t) ** 0.7, 0.4)) for t in np.linspace(0, 1, 14)],
                         spiegeln=False, fase=0, deckel=(False, False), glatt=True)
            o = bau.TEILE.pop()
            for p in o.data.polygons:
                p.use_smooth = True
            o.data.materials.append(haut.flamme(k))
            o.parent = ob
            o.visible_shadow = o.visible_glossy = o.visible_diffuse = False
    ob.rotation_mode = 'XYZ'
    ob.scale = [cm / 3.28] * 3
    ob.location, ob.rotation_euler = ort, (math.radians(2), math.radians(quer), 0)
szene.buehne(breite, breite * 10 // 16, proben)
szene.lichter()
szene.himmel(himmel)
bpy.context.scene.view_settings.exposure += 0.45
szene.kamera((-24, 60, 34), (0, 0, 0), 80, 2)  # weit weg mit langer Brennweite: Nähe verfälscht die Größen kaum
szene.rendern(ziel)
