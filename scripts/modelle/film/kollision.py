"""Prüft die Kamerafahrt: Wie nah kommt die Kamera den Schiffen? python kollision.py (braucht bpy und node). Meldet Stellen unter 1,6 m (Jäger) bzw. 4 m."""
import json
import os
import subprocess
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

HIER = os.path.dirname(os.path.abspath(__file__))
weg = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"""
import {{ FLOTTE, DAUER, kameraBei }} from '{HIER}/plan.js'; import {{ SCHIFFE, CM }} from '{HIER}/../schau/daten.js';
console.log(JSON.stringify({{ weg: [...Array(DAUER * 15)].map((_, i) => kameraBei(i / 15).ort), schiffe: Object.entries(FLOTTE).map(([n, f]) => [n, f.ort, CM[n], SCHIFFE[n].mitte[2], SCHIFFE[n].teile ?? 1]) }}))"""]))
P = np.array(weg['weg'])
tempo = np.linalg.norm(np.diff(P, axis=0), axis=1) * 15
print('schnellste Stelle', round(float(tempo.max())), 'm/s bei', round(int(tempo.argmax()) / 15, 1), 's')
for n, ort, cm, mitte, teile in weg['schiffe']:
    V, F, k = [], [], 0
    for d in [f'{n}-{i + 1}' for i in range(teile)] if teile > 1 else [n]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=f'{HIER}/../../../grafik-vorrat/modelle/{d}.glb')
        bpy.context.view_layer.update()
        for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
            o.data.calc_loop_triangles()
            V += [o.matrix_world @ v.co for v in o.data.vertices]
            F += [tuple(k + i for i in t.vertices) for t in o.data.loop_triangles]
            k = len(V)
    baum = BVHTree.FromPolygons(V, F)
    q = (P - ort) / cm  # Welt (x, y oben, z hinten) -> Blender (x, -z, y), Mitte zurück
    d = np.array([baum.find_nearest((a, -(c + mitte), b))[3] for a, b, c in q]) * cm
    eng = np.where(d < (1.6 if cm < 5 else 4))[0]
    print(f'{n}: mindestens {d.min():.1f} m bei {d.argmin() / 15:.1f} s' + (f'  ZU NAH {eng[0] / 15:.1f}–{eng[-1] / 15:.1f} s' if len(eng) else ''))
