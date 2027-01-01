"""Schnelle Vorschau: python probe.py <schiff> <ordner mit Vorlage> <ausgabeordner> [ansicht,…] [breite] [proben]"""
import importlib
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import bau, haut, szene  # noqa: E402,E401

ANSICHT = dict(oben=((0, -0.01, 24), (0, 0, 0), 47), vorn=((-7.5, 13.5, 5.2), (-0.42, -0.08, 0), 55), seite=((-19, 1.5, 1.6), (0, 0, 0), 55), hinten=((8.5, -13, 5.5), (0.3, -0.2, -0.1), 54),
               unten=((-8, 9.5, -9.5), (0, 0.1, 0), 47), front=((0, 19, 1.0), (0, 0, -0.2), 55), nah=((-4.2, 8.2, 2.6), (-0.3, 1.6, 0.1), 50),
               kanzel=((-1.9, 4.3, 2.9), (0, 2.1, 0.5), 60), kanone=((-3.2, 7.4, 2.2), (-0.75, 3.4, 0), 55),
               bruecke=((-1.05, 3.6, 1.75), (0, 2.1, 0.68), 60), sockel=((-3.0, 4.6, 2.6), (-0.45, 2.5, 0.5), 60), deck=((-2.6, -0.6, 3.0), (0, 0.9, 0.4), 50), kiel=((-3.2, 8.6, -2.6), (0, 4.6, -0.3), 45),
               fluegel=((-4.6, 5.2, 1.2), (-2.5, 1.45, -0.15), 70), # für die großen, schlanken Schiffe
               v1=((-9, 15, 7), (0, 2.6, 0), 95), v2=((-12, 6, 5.5), (0, -0.4, 0), 78), v3=((7, -15, 6), (0, -2.6, 0), 95), v4=((-10, 7, -8), (0, 0.4, 0), 62), v5=((0, -1.2, 24), (0, 0, 0), 62), v6=((-17, 1.5, 1.2), (0, 0, 0), 62), fluegel_u=((-4.4, 5.0, -1.9), (-2.5, 1.45, -0.15), 70))
schiff, vorlage, aus = sys.argv[1:4]
welche = sys.argv[4].split(',') if len(sys.argv) > 4 else list(ANSICHT)
breite, proben = int(sys.argv[5]) if len(sys.argv) > 5 else 800, int(sys.argv[6]) if len(sys.argv) > 6 else 16
szene.leer()
mod = importlib.import_module(schiff)
mod.modell()
plaetze, glb = [tuple(p) for p in bau.PLAETZE], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'grafik-vorrat', 'modelle')
ob = bau.fertig(schiff)
for m in haut.werkstoffe(vorlage):
    ob.data.materials.append(m)
if os.environ.get('TUERME'):  # z. B. TUERME="plasma,l-plasma,12": Art auf kleinen und großen Sockeln, groß ab Radius; GIER="0,35,0": Schwenk oben, unten, Seite (Grad), "-" = leer
    klein, gross, ab = os.environ['TUERME'].split(',')
    gier, urbild = os.environ.get('GIER', '0,0,0').split(','), {}
    for x, y, z, r, *g in plaetze:
        g = g[0] if g else 0
        art, w = (gross if r >= float(ab) else klein), gier[0 if abs(g) < 45 else 1 if abs(g) > 110 else 2]
        if w == '-':
            continue
        tm = importlib.import_module('turm_' + art.replace('-', '_'))
        if art not in urbild:
            vorher = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=f'{glb}/turm-{art}.glb')
            urbild[art] = [o for o in bpy.data.objects if o not in vorher]
            for o in urbild[art]:
                o.hide_render = True
        for s in (1, -1) if abs(x - 512) > 1 else (1,):
            neu = {o: o.copy() for o in urbild[art]}
            h = bpy.data.objects.new('halter', None)
            bpy.context.scene.collection.objects.link(h)
            h.location, h.scale = bau.welt(x if s > 0 else 1024 - x, y, z), [r * 4 / 3 / tm.RADIUS] * 3
            h.rotation_euler = (0, -np.radians(g) * s, 0)
            for o, k in neu.items():
                bpy.context.scene.collection.objects.link(k)
                k.hide_render = False
                n = o.name.split('.')[0]
                if o.parent in neu:
                    k.parent = neu[o.parent]
                if n.startswith('turm_'):
                    k.parent, k.location = h, (0, (tm.ACHSE[1] - 512) / 100, 0)
                elif n in ('dreh', 'rohr'):
                    k.rotation_mode = 'XYZ'
                    k.rotation_euler = (0, 0, np.radians(float(w) * s * (-1 if abs(g) > 110 else 1))) if n == 'dreh' else (np.radians(4), 0, 0)
szene.buehne(breite, int(breite * 0.625), proben, durchsichtig=os.environ.get('HIMMEL') == '0')
szene.lichter()
if os.environ.get('BAUCHLICHT'):  # Aufhellung von unten für Ansichten der Unterseite
    lampe = bpy.data.objects.new('bauchlicht', bpy.data.lights.new('bauchlicht', 'SUN'))
    lampe.data.energy, lampe.data.angle, lampe.rotation_euler = float(os.environ['BAUCHLICHT']), 0.3, (np.radians(150), np.radians(-25), 0)
    bpy.context.scene.collection.objects.link(lampe)
if os.environ.get('HIMMEL', '1') == '1':
    szene.himmel()
# Die Ansichten sind für die Mamba eingerichtet; andere Schiffe rücken je nach Größe und Mitte heran
ecken = np.array([ob.matrix_world @ v.co for v in ob.data.vertices])
lo, hi = ecken.min(0), ecken.max(0)
mass = max((hi - lo)[1] / 9.45, (hi - lo)[0] / 9.45)
mitte = np.array([0, (lo + hi)[1] / 2 - 0.05, (lo + hi)[2] / 2]) if schiff != 'mamba' else np.zeros(3)
mass = 1 if schiff == 'mamba' else mass
if os.environ.get('SICHT'):  # freie Kameras: name=x,y,z>x,y,z@brennweite (Bildpunkte wie in den Schiffsdateien), mit Leerzeichen getrennt
    punkt = lambda s: tuple(bau.welt(*[float(v) for v in s.split(',')]))
    for s in os.environ['SICHT'].split():
        n, r = s.split('=')
        von, r = r.split('>')
        zu, b = r.split('@')
        ANSICHT[n] = (punkt(von), punkt(zu), float(b), True)
        welche.append(n)
for a in [w for w in welche if w]:
    t = time.time()
    ort, ziel, brenn = ANSICHT[a][:3]
    if len(ANSICHT[a]) > 3:
        szene.kamera(ort, ziel, brenn)
    elif a in ('kanzel', 'kanone', 'nah', 'bruecke', 'sockel', 'deck', 'kiel', 'fluegel', 'fluegel_u'):
        ky = (bau.MITTE - float(os.environ.get('BLICK', getattr(mod, 'KANZEL', 300)))) / 100
        szene.kamera(np.add(ort, (0, ky - 2.1, 0.1)), np.add(ziel, (0, ky - 2.1, 0)), brenn)
    else:
        szene.kamera(np.array(ort) * mass + mitte, np.array(ziel) * mass + mitte, brenn)
    szene.rendern(f'{aus}/{schiff}-{a}.png')
    print(a, f'{time.time() - t:.0f} s')
