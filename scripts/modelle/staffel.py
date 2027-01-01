"""Split-Schiffe zusammen im echten Größenverhältnis: python staffel.py <ordner mit glb> <himmel.exr> <ziel.png> [breite] [proben] [jaeger|verband|flotte]

jaeger: die sechs Jäger in Formation. verband: Dragon und Cobra mit aufgesetzten Türmen, dazu Jäger als Geleit, ein Jaguar landet auf der Cobra.
flotte: vom Jäger bis zum Raptor alle Größen in einem Bild, die großen Schiffe mit Türmen auf jedem Sockel.
"""
import importlib
import json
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
DUESEN = {n: s[3] for n, s in SCHIFFE.items()} | dict(dragon=[(512, 922, 46)], cobra=[(428, 916, 33), (512, 930, 37), (596, 916, 33)])
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'schau', 'gelesen.js')) as f:  # Waran, Klapperschlange, Raptor
    GELESEN = {z.split(':', 1)[0].strip(): json.loads(z.split(':', 1)[1].strip().rstrip(',')) for z in f if z.startswith('  ')}
DUESEN |= {n: g['duesen'] for n, g in GELESEN.items()}
KLEIN = 1  # Verkleinerung der ganzen Szene
CM = {n: s[0] for n, s in SCHIFFE.items()} | dict(dragon=16.99, cobra=16.48, waran=39.8, klapperschlange=73.3, raptor=63.7)


def laden(name):
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{ordner}/{name}.glb')
    neu = [o for o in bpy.data.objects if o not in vorher]
    for k in {m for o in neu if o.type == 'MESH' for m in o.data.materials}:
        for n in k.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                n.inputs['Emission Strength'].default_value = 1.5
    return neu


def schiff(name, ort, quer=0, schub=True):
    neu = [o for d in ((name,) if os.path.exists(f'{ordner}/{name}.glb') else [f'{name}-{i}' for i in (1, 2, 3)]) for o in laden(d)]
    ob = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(ob)
    for o in neu:
        if o.parent is None:
            o.parent = ob
        if o.type == 'MESH' and 'glas' in o.name:
            o.data.materials.clear()
            o.data.materials.append(haut.glas())
    for x, y, r, *z in DUESEN[name] if schub else ():
        z = z[0] if z else 0
        for g, l, k in ((0.75, 9, 1.7), (0.4, 4.5, 4.5)):
            b = r * g
            bau.schlauch('strahl', [bau.achteck(x, y + b * l * t, z, max(b * (1 + 0.25 * math.sin(math.pi * t)) * (1 - t) ** 0.7, 0.4), max(b * (1 - t) ** 0.7, 0.4)) for t in np.linspace(0, 1, 14)],
                         spiegeln=False, fase=0, deckel=(False, False), glatt=True)
            o = bau.TEILE.pop()
            for p in o.data.polygons:
                p.use_smooth = True
            o.data.materials.append(haut.flamme(k, name == 'waran'))
            o.parent = ob
            o.visible_shadow = o.visible_glossy = o.visible_diffuse = False
    ob.rotation_mode = 'XYZ'
    ob.scale = [CM[name] / 3.28 * KLEIN] * 3
    ob.location, ob.rotation_euler = ort, (math.radians(2), math.radians(quer), 0)
    return ob


def turm(an, art, x, y, z, r, gier, nick=8, grad=0):
    """Turm auf einen Sockel (Bildpunkte des Schiffs) setzen; gier und nick in Grad, grad: 90 = linke Bordwand, 180 = Bauch."""
    mod = importlib.import_module('turm_' + art)
    neu = {o.name.split('.')[0]: o for o in laden('turm-' + art.replace('_', '-'))}
    halter = bpy.data.objects.new('halter', None)
    bpy.context.scene.collection.objects.link(halter)
    halter.parent, halter.location, halter.scale = an, bau.welt(x, y, z), [r * 4 / 3 / mod.RADIUS] * 3
    halter.rotation_euler = (0, -math.radians(grad), 0)
    neu['turm_' + art].parent, neu['turm_' + art].location = halter, (0, (mod.ACHSE[1] - 512) / 100, 0)
    for n, w in (('dreh', (0, 0, gier)), ('rohr', (nick, 0, 0))):
        if n not in neu:
            continue  # das Silo hat kein Rohr
        neu[n].rotation_mode = 'XYZ'
        neu[n].rotation_euler = [math.radians(a) for a in w]


def bestuecken(an, name, klein, gross, silo=()):
    """Auf jeden Sockel eines großen Schiffs ein Turm; klein und gross: Turmarten der Reihe nach vom Bug zum Heck."""
    urbild = {}
    alle = GELESEN[name]['sockel']
    for menge, arten in (([s for s in alle if s[3] <= 14], klein), ([s for s in alle if s[3] > 14], gross)):
        for i, (x, y, z, r, *grad) in enumerate(menge):
            grad = grad[0] if grad else 0
            art = arten[i * len(arten) // len(menge)]
            if art not in urbild:
                vorher = set(bpy.data.objects)
                turm(an, art, x, y, z, r, 0, 16 if name == 'klapperschlange' else 9, grad)  # so weit heben, dass die Rohre über Platten und Nachbarn zeigen
                urbild[art] = [o for o in bpy.data.objects if o not in vorher]
                continue
            neu = {o: o.copy() for o in urbild[art]}  # Form und Bilder werden geteilt
            for o, k in neu.items():
                bpy.context.scene.collection.objects.link(k)
                if o.parent in neu:
                    k.parent = neu[o.parent]
                else:
                    k.location, k.scale = bau.welt(x, y, z), [r * 4 / 3 / importlib.import_module('turm_' + art).RADIUS] * 3
                    k.rotation_euler = (0, -math.radians(grad), 0)


szene.leer()
was = sys.argv[6] if len(sys.argv) > 6 else 'jaeger'
if was == 'flotte':
    KLEIN = 1 / 20
    ort = np.array((-112.0, 74.0, 50.0))  # Kamera; alle Schiffe stehen in einer Ebene quer zum Blick, so stimmen die Größen
    vor = -ort / np.linalg.norm(ort)
    rechts = np.cross(vor, (0, 0, 1)) / np.linalg.norm(np.cross(vor, (0, 0, 1)))
    hoch = np.cross(rechts, vor)
    for n, u, v, q in (('raptor', -14.0, 1.9, 2), ('klapperschlange', -7.6, -7.9, -4), ('waran', 4.6, -6.6, 6), ('cobra', 10.6, -7.0, -5), ('dragon', 14.4, -5.8, 7),
                       ('mamba', 16.2, -7.6, 9), ('jaguar', 17.2, -8.2, -8), ('asp', 18.1, -7.3, 6), ('balaur', 19.1, -7.9, -6), ('chimera', 20.0, -7.0, 8), ('wolf', 21.1, -7.6, -9)):
        ob = schiff(n, tuple(rechts * u + hoch * v), q)
        if n in GELESEN:
            bestuecken(ob, n, *dict(raptor=(('puls', 'flak', 'plasma', 'neutron', 'puls', 'flak'), ('l_plasma', 'l_neutron', 'l_tau', 'l_boson')), klapperschlange=(('puls', 'flak', 'neutron'), ('l_plasma', 'l_neutron')),
                                    waran=(('puls', 'flak'), ('l_schlaechter',)))[n])
    blick = (tuple(ort), (0, 0, 0), 110, 2)
elif was == 'verband':
    d, c = schiff('dragon', (-15.5, 5, 0), 3), schiff('cobra', (17.5, -4, -5), -3)
    turm(d, 'plasma', 438.5, 572, 59, 21, 16)
    turm(d, 'plasma', 585.5, 572, 59, 21, 12)
    for x, y, z, art, g in ((434, 510, 59, 'neutron', 14), (590, 510, 59, 'neutron', 10), (394, 728, 60, 'puls', 16), (630, 728, 60, 'puls', -12)):
        turm(c, art, x, y, z, 20, g)
    schiff('jaguar', (17.4, -10.35, -1.1), -3, schub=False)  # im Landeanflug über dem Deck der Cobra
    # alle Jäger gleich weit von der Kamera wie die großen Schiffe, sonst täuschen die Größen
    for n, ort, q in (('mamba', (4.1, 15.5, -7.0), 6), ('asp', (26.4, 7.6, 9.2), -6), ('balaur', (-19.3, -15.4, 13.9), 9), ('chimera', (-3.9, -9.1, 14.8), -5), ('wolf', (15.1, 22.3, -8.3), -9)):
        schiff(n, ort, q)
    blick = ((-52, 118, 66), (0, 1, 0), 78, 2)
else:
    for name, (_, ort, quer, _) in SCHIFFE.items():
        schiff(name, ort, quer)
    blick = ((-24, 60, 34), (0, 0, 0), 80, 2)
szene.buehne(breite, breite * 10 // 16, proben)
szene.lichter()
szene.himmel(himmel)
bpy.context.scene.view_settings.exposure += 0.45
szene.kamera(*blick)  # weit weg mit langer Brennweite: Nähe verfälscht die Größen kaum
if os.environ.get('LAGE'):  # nur sagen, wo die Schiffe im Bild landen (0 bis 1, von links unten)
    from bpy_extras.object_utils import world_to_camera_view
    from mathutils import Vector
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.parent is not None and o.parent.name.split('.')[0] in CM and 'strahl' not in o.name:
            e = [world_to_camera_view(bpy.context.scene, bpy.context.scene.camera, o.matrix_world @ Vector(c)) for c in o.bound_box]
            print('LAGE', o.name, [round(v, 2) for v in o.location], 'x', round(min(q.x for q in e), 2), round(max(q.x for q in e), 2), 'y', round(min(q.y for q in e), 2), round(max(q.y for q in e), 2))
    sys.exit()
szene.rendern(ziel)
