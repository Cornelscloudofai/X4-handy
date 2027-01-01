"""Leichte Fassung eines Turms für Schiffe mit sehr vielen Türmen: python fern.py <turm.glb> <ziel.glb> [Dreiecke]

Nur die Form, stark vereinfacht, ohne Bilder: Die Seite nimmt die Bilder des vollen Turms. Am Raptor ist ein Turm 14 m breit, das Schiff 3.191 m lang.
"""
import sys
import bpy

quelle, ziel, n = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 3000
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=quelle)
netze = [o for o in bpy.data.objects if o.type == 'MESH']
summe = sum(len(o.data.polygons) for o in netze)
for o in netze:
    m = o.modifiers.new('leicht', 'DECIMATE')
    m.ratio = min(1, n / summe)
    o.data.materials.clear()
bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', export_apply=True, export_yup=True, export_materials='NONE')
print(ziel, summe, '->', n)
