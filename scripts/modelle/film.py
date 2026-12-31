"""Kurze Kamerafahrt: python film.py <schiff.glb> <himmel.png> <ausgabeordner> [von] [bis] [breite] [proben] [schritt]

Einstellung A (Bild 0–107): von den Triebwerken an der Flanke entlang nach vorn. Einstellung B (108–203): Vorbeiflug durch ein Trümmerfeld.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Euler, Vector, noise  # noqa: E402
import bau, haut, szene  # noqa: E402,E401

glb, himmel, aus = sys.argv[1:4]
von, bis, breite, proben, schritt = [int(a) for a in (sys.argv[4:] + ['0', '203', '1280', '14', '1'][len(sys.argv) - 4:])]
szene.leer()
bpy.ops.import_scene.gltf(filepath=glb)  # gebackene Bemalung: viel schneller als die berechnete Oberfläche
ob = next(o for o in bpy.data.objects if o.type == 'MESH' and 'glas' not in o.name)
for o in bpy.data.objects:
    if o.type == 'MESH' and o != ob:  # Kanzel: richtiges Glas statt der einfachen Fassung aus der Datei
        o.data.materials.clear()
        o.data.materials.append(haut.glas())
ob.rotation_mode = 'XYZ'
for k in ob.data.materials[0].node_tree.nodes:
    if k.type == 'BSDF_PRINCIPLED':
        k.inputs['Emission Strength'].default_value = 1.5
szene.buehne(breite, breite * 9 // 16, proben)
szene.lichter(-1)
szene.himmel(himmel)
sc = bpy.context.scene

strahlen = []
for s in (-1, 1):
    for hw, l, k in ((0.34, 5.5, 1.7), (0.17, 2.4, 4.5)):
        x0 = s * (512 - 453)
        ringe = [bau.achteck(512 + x0, 880 + l * 100 * t, 0, max(hw * 100 * (1 + 0.25 * math.sin(math.pi * t)) * (1 - t) ** 0.7, 0.4), max(hw * 105 * (1 - t) ** 0.7, 0.4)) for t in np.linspace(0, 1, 14)]
        bau.schlauch('strahl', ringe, spiegeln=False, fase=0, deckel=(False, False), glatt=True)
        o = bau.TEILE.pop()
        for p in o.data.polygons:
            p.use_smooth = True
        o.data.materials.append(haut.flamme(k))
        o.parent = ob
        o.visible_shadow = o.visible_glossy = o.visible_diffuse = False
        strahlen.append(o)


def brocken(n):
    random.seed(4)
    f = bpy.data.materials.new('fels')
    q = haut.Netz(f)
    pos = q.n('ShaderNodeTexCoord').outputs['Object']
    r = q.n('ShaderNodeTexNoise', {'Vector': pos, 'Scale': 3.0, 'Detail': 8, 'Roughness': 0.65}).outputs['Fac']
    b = q.n('ShaderNodeBsdfPrincipled', {'Base Color': q.misch(q.bereich(r, 0.35, 0.7), (0.015, 0.014, 0.014, 1), (0.13, 0.105, 0.09, 1)), 'Roughness': 0.85,
                                         'Normal': q.n('ShaderNodeBump', {'Strength': 0.9, 'Distance': 0.12, 'Height': r}).outputs[0]})
    q.n('ShaderNodeOutputMaterial', {0: b.outputs[0]})
    netze = []
    for k in range(5):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1)
        g = bpy.context.object
        ab = Vector((k * 7.3, 1.7, 3.1))
        for v in g.data.vertices:
            c = v.co.normalized()
            v.co = c * (0.8 + 0.55 * noise.fractal(c * 0.9 + ab, 1.0, 2.0, 5) - 0.16 * abs(noise.noise(c * 2.3 + ab)))
            v.co.z *= 0.75
        g.data.materials.append(f)
        for p in g.data.polygons:
            p.use_smooth = True
        netze.append(g.data)
        bpy.data.objects.remove(g)
    l = []
    for _ in range(n):
        o = bpy.data.objects.new('brocken', random.choice(netze))
        y = random.uniform(-75, 40)
        w, a = random.uniform(5.5, 26), random.uniform(0, 2 * math.pi)
        o.location = (w * math.cos(a) + 1, y, w * math.sin(a) * 0.7)
        o.scale = [random.uniform(0.25, 0.9) * (1 + w / 12)] * 3
        o.rotation_euler = [random.uniform(0, 6) for _ in range(3)]
        sc.collection.objects.link(o)
        l.append(o)
    return l


felsen = brocken(110)


def weich(t):
    return t * t * (3 - 2 * t)


def bahn(punkte, t):
    """Weiche Kurve durch die Punkte (Catmull-Rom)."""
    n = len(punkte) - 1
    i = min(int(t * n), n - 1)
    u = t * n - i
    p = [Vector(punkte[max(0, min(n, i + k))]) for k in (-1, 0, 1, 2)]
    return 0.5 * ((2 * p[1]) + (p[2] - p[0]) * u + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * u * u + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * u ** 3)


def stelle(f):
    """Schiff, Kamera und Ziel für Bild f (auch Zwischenbilder, für die Bewegungsunschärfe)."""
    if f < 108:
        t = f / 107
        e = t * 0.55 + weich(t) * 0.45
        ort = bahn([(3.8, -9.2, 1.0), (8.6, -4.4, 2.7), (9.2, 2.8, 2.3), (5.4, 8.8, 2.8), (2.2, 11.0, 3.6)], e)
        ziel = bahn([(0.4, -3.2, 0), (0.9, -1.2, 0), (0.5, 1.4, 0), (0, 0.8, 0), (0, 0.2, 0)], e)
        lage = Euler((math.radians(1.5 * math.sin(t * 4)), math.radians(4 * math.sin(t * 3)), 0))
        return Vector((0, 0, 0.12 * math.sin(t * 5))), lage, ort, ziel, 34, 0
    t = (f - 108) / 95
    y = -33 + 60 * (0.72 * t + 0.28 * t * t)
    rolle = -38 * weich(min(max((t - 0.25) / 0.5, 0), 1))
    schiff_ort = Vector((-1.2 + 5.5 * max(0, t - 0.55) ** 2 * 4, y, 0.6 + 0.6 * math.sin(t * 3)))
    return schiff_ort, Euler((math.radians(-2), math.radians(rolle), math.radians(-10 * max(0, t - 0.5)))), Vector((2.9, -1.0, -1.5)), schiff_ort + Vector((0, 0.6, 0)), 30 + 20 * (1 - weich(min(t / 0.6, 1))), 6 * t


sc.render.fps = 24
for f in range(von, bis + 1, schritt):
    ziel_datei = f'{aus}/f{f:04d}.png'
    if os.path.exists(ziel_datei):
        continue
    ort, lage, kort, kziel, lens, neig = stelle(f)
    unschaerfe = f >= 108
    for o in felsen:
        o.hide_render = not unschaerfe
    ob.animation_data_clear()
    sc.frame_set(1)
    if unschaerfe:  # Lage davor und danach festhalten, damit Cycles die Bewegung verwischt
        for z, d in ((0, -1), (2, 1)):
            o2, l2, *_ = stelle(min(max(f + d, 108), 203))
            ob.location, ob.rotation_euler = o2, l2
            ob.keyframe_insert('location', frame=z)
            ob.keyframe_insert('rotation_euler', frame=z)
    else:
        ob.location, ob.rotation_euler = ort, lage
    k = szene.kamera(kort, kziel, lens, neig)
    if unschaerfe:
        k.animation_data_clear()
        for z, d in ((0, -1), (2, 1)):
            _, _, c2, z2, _, n2 = stelle(min(max(f + d, 108), 203))
            szene.kamera(c2, z2, lens, n2)
            k.keyframe_insert('rotation_euler', frame=z)
    sc.render.use_motion_blur, sc.render.motion_blur_shutter = unschaerfe, 0.45
    sc.frame_set(1)
    flackern = 1 + 0.10 * math.sin(f * 2.1) + 0.06 * math.sin(f * 5.3)
    for o in strahlen:
        o.scale.y = flackern
        o.location.y = 3.68 * (flackern - 1)
    sc.render.filepath = ziel_datei
    bpy.ops.render.render(write_still=True)
    print('bild', f, flush=True)
