"""Vorschau der Jägerbucht: python probe.py <kacheln> <schiff.glb> <aus.png> <ansicht> [breite] [proben]"""
import os
import sys
import math
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.dirname(H)]
import bpy
from mathutils import Vector
import licht
KA, GLB, AUS, ANSICHT = sys.argv[1:5]; B = int(sys.argv[5]) if len(sys.argv) > 5 else 500; PR = int(sys.argv[6]) if len(sys.argv) > 6 else 24
licht.szene(KA, PR, GLB, winkel=float(os.environ.get('DREH', 205)))
BL = {
    'spiel': ((-15, -42, 12), (0, 1, 2.5), 66),  # Kameraort, Blickpunkt, Bildwinkel senkrecht
    'vorn': ((-19, -30, 12.5), (0.5, 2, 5.5), 62), 'hinten': ((20, 33, 11), (0, -2, 7.5), 64), 'seite': ((-33.5, 4, 9), (0, 0, 6.5), 66),
    'halle': ((-6, -50, 20), (1, 10, 17), 78), 'zurueck': ((10, 48, 17), (-2, -12, 18), 78), 'hoch': ((-17, -28, 8), (1, 6, 17), 82), 'nah': ((-14, -20, 8), (0, -4, 5), 50)}
o, z, w = BL[ANSICHT]; c = bpy.data.cameras.new('k'); k = bpy.data.objects.new('k', c); s = bpy.context.scene; s.collection.objects.link(k); s.camera = k
k.location = o; k.rotation_euler = (Vector(z) - Vector(o)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(w); c.clip_end = 9000
f = float(os.environ.get('F', 1.0)); s.render.resolution_x, s.render.resolution_y = B, int(B * f); s.render.filepath = AUS; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('T', 4))
bpy.ops.render.render(write_still=True); print('fertig', AUS)
