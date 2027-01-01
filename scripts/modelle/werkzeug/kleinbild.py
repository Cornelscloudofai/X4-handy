"""Kleines Auswahlbild mit durchsichtigem Grund aus fertigen 3D-Dateien: python kleinbild.py <ziel.webp> <kamera x,y,z> <brennweite> <datei.glb> [weitere Teile]

Die Kamera blickt auf die Mitte des Modells; x,y,z ist die Richtung, der Abstand ergibt sich von selbst aus der Größe.
"""
import os
import sys
import tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from PIL import Image  # noqa: E402
import szene  # noqa: E402

ziel, richtung, brenn = sys.argv[1], [float(v) for v in sys.argv[2].split(',')], float(sys.argv[3])
szene.leer()
for f in sys.argv[4:]:
    bpy.ops.import_scene.gltf(filepath=f)
bpy.context.view_layer.update()
p = np.array([o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box])
mitte, gross = (p.min(0) + p.max(0)) / 2, np.linalg.norm(p.max(0) - p.min(0))
szene.buehne(960, 600, 24, True)
szene.lichter()
v = Vector(richtung).normalized()
szene.kamera(tuple(Vector(mitte) + v * gross * brenn / 36 * 1.25), tuple(mitte), brenn)
bpy.context.scene.camera.data.clip_end = 1e4
tmp = tempfile.mktemp('.png')
szene.rendern(tmp)
im = Image.open(tmp).convert('RGBA')
b = im.getbbox()
im = im.crop(b)
f = min(400 / im.width, 250 / im.height)
im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
aus = Image.new('RGBA', (400, 250))
aus.alpha_composite(im, ((400 - im.width) // 2, (250 - im.height) // 2))
aus.save(ziel, quality=92)
