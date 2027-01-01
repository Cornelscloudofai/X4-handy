"""Nennt das Teil an einer Stelle eines Probebilds: python wasistdas.py <schiff> "x,y,z>x,y,z@brennweite" <breite> <höhe> px,py [px,py ...]

Blick, Brennweite und Bildgröße wie beim Aufruf von probe.py (SICHT). Gut, um fremde Flecken oder halb versunkene Teile zu finden.
"""
import importlib
import os
import re
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
import bau, szene  # noqa: E402,E401

schiff, blick, b, h = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
z = [float(v) for v in re.split('[,>@]', blick)]
von, zu = Vector(bau.welt(*z[:3])), Vector(bau.welt(*z[3:6]))
vorn = (zu - von).normalized()
rechts = vorn.cross(Vector((0, 0, 1))).normalized()
hoch = rechts.cross(vorn)
szene.leer()
importlib.import_module(schiff).modell()
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
for p in sys.argv[5:]:
    x, y = (float(v) for v in p.split(','))
    d = (vorn + rechts * ((x / b - 0.5) * 36 / z[6]) + hoch * ((0.5 - y / h) * h / b * 36 / z[6])).normalized()
    t = bpy.context.scene.ray_cast(dg, von, d)
    print(p, t[4].name if t[0] else 'nichts', [round(v) for v in (t[1].x * 100 + 512, 512 - t[1].y * 100, t[1].z * 100)] if t[0] else '')
