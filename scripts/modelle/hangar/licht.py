"""Stoffe, Licht und Renderer der Jägerbucht (Cycles)."""
import math
import os
import numpy as np
import bpy
from mathutils import Vector
import bucht
import plattform

SONNE = (0.80, 0.50, 0.42)  # Richtung zur Sonne, die durch das große Dock hereinfällt


def stoffe(ka):
    S = {}
    def neu(n):
        m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
        o = t.nodes.new('ShaderNodeOutputMaterial'); S[n] = m
        return t, o
    def bild(t, datei, farbe):
        i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(datei, check_existing=True); i.image.colorspace_settings.name = 'sRGB' if farbe else 'Non-Color'
        u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'kachel'; t.links.new(u.outputs[0], i.inputs[0]); return i.outputs[0]
    for n, k in (('wand', 'wand'), ('boden', 'boden'), ('lack', 'lack'), ('fels', 'fels'), ('metall', 'metall'), ('xenon', 'metall'), ('gelb', 'lack'), ('zeichen', 'metall')):
        t, o = neu(n); p = t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(p.outputs[0], o.inputs[0])
        a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'ton'
        x = t.nodes.new('ShaderNodeMix'); x.data_type, x.blend_type, x.clamp_result = 'RGBA', 'MULTIPLY', False; x.inputs[0].default_value = 1
        f = bild(t, f'{ka}/{k}-farbe.png', True)
        if n in ('gelb', 'zeichen'):  # Warnfarbe: Abplatzungen aus der Vorlage
            h = t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Hue'].default_value = 0.6 if n == 'gelb' else 0.5; h.inputs['Value'].default_value = 1.7 if n == 'gelb' else 7; t.links.new(f, h.inputs['Color']); f = h.outputs[0]
        if n == 'xenon': h = t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Value'].default_value = 0.35; t.links.new(f, h.inputs['Color']); f = h.outputs[0]
        t.links.new(f, x.inputs[6]); t.links.new(a.outputs[0], x.inputs[7]); t.links.new(x.outputs[2], p.inputs['Base Color'])
        q = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(bild(t, f'{ka}/{k}-orm.png', False), q.inputs[0]); t.links.new(q.outputs[1], p.inputs['Roughness'])
        if n in ('gelb', 'zeichen'): p.inputs['Metallic'].default_value = 0.1
        else: t.links.new(q.outputs[2], p.inputs['Metallic'])
        nm = t.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'kachel'; nm.inputs[0].default_value = 1.0; t.links.new(bild(t, f'{ka}/{k}-normal.png', False), nm.inputs[1]); t.links.new(nm.outputs[0], p.inputs['Normal'])
    t, o = neu('licht'); e = t.nodes.new('ShaderNodeEmission'); a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'ton'; t.links.new(a.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0])
    l = t.nodes.new('ShaderNodeLightPath'); q = t.nodes.new('ShaderNodeMapRange'); q.inputs['To Min'].default_value, q.inputs['To Max'].default_value = 1.0, 0.30; t.links.new(l.outputs['Is Camera Ray'], q.inputs[0]); t.links.new(q.outputs[0], e.inputs[1])
    t, o = neu('glut'); e = t.nodes.new('ShaderNodeEmission'); g = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); d = t.nodes.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = 19
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (1, 0.33, 0.06, 1), (0.16, 0.02, 0.004, 1); q = r.color_ramp.elements.new(0.35); q.color = (0.75, 0.14, 0.02, 1)
    t.links.new(g.outputs[0], s.inputs[0]); t.links.new(s.outputs[2], d.inputs[0]); t.links.new(d.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0]); e.inputs[1].default_value = 22
    t, o = neu('stoff'); p = t.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = (0.30, 0.018, 0.012, 1); p.inputs['Roughness'].default_value = 0.9; t.links.new(p.outputs[0], o.inputs[0])
    return S


def grund(proben):
    """Renderer einstellen"""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.use_denoising, c.denoiser = 'CPU', proben, True, 0.04, True, 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.sample_clamp_indirect, c.use_light_tree = 5, 3, 3, 6, True
    s.render.threads_mode = 'AUTO'; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = 0.25
    return s


def lampe(n, art, kraft, farbe, ort=None, ziel=None, **kw):
    l = bpy.data.lights.new(n, art); l.energy, l.color = kraft, farbe
    for k, v in kw.items(): setattr(l, k, v)
    o = bpy.data.objects.new(n, l); bpy.context.scene.collection.objects.link(o)
    if ort is not None: o.location = ort
    if ziel is not None: o.rotation_euler = (Vector(ort) - Vector(ziel)).to_track_quat('Z', 'Y').to_euler()
    return o


def himmel(bild, kraft=1.0):
    """Rundumbild des Docks (x rechts von der Blickrichtung) als Umgebungslicht"""
    s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; t = w.node_tree; b = t.nodes['Background']
    i = t.nodes.new('ShaderNodeTexEnvironment'); i.image = bpy.data.images.load(bild); i.image.colorspace_settings.name = 'Linear Rec.709'; t.links.new(i.outputs[0], b.inputs[0]); b.inputs[1].default_value = kraft


def szene_m(ka, proben=24, glb=None, laenge=149.2, hoch=14.0, winkel=0.0, bild=None):
    """Plattform für M-Schiffe, alles durch plattform.G geteilt; laenge und hoch in Metern"""
    bpy.ops.wm.read_factory_settings(use_empty=True); S = stoffe(ka); G = plattform.G
    for teil, b in plattform.baue().items():
        for o in b.netze(): o.data.materials.append(S[o['stoff']]); o['teil'] = teil
    if glb:
        w = schiff(glb, laenge / G, hoch / G, 0.0); bpy.context.view_layer.update(); t = bpy.data.objects.new('drehteller', None); bpy.context.scene.collection.objects.link(t); unten = unterseite()
        def treffer(x, y): z, n = unten(x / G, y / G); return (None if z is None else z * G), n
        for o in plattform.scheibe(treffer, os.path.basename(glb)).netze(): o.data.materials.append(S[o['stoff']]); o['teller'] = True; o['teil'] = 'teller'; o.parent = t
        w.parent = t; t.rotation_euler = (0, 0, math.radians(winkel))
    grund(proben); q = np.array(SONNE); a = math.radians(-plattform.DREHUNG); q = (q[0] * math.cos(a) - q[1] * math.sin(a), q[0] * math.sin(a) + q[1] * math.cos(a), q[2])
    lampe('sonne', 'SUN', 6.0, (1.0, 0.86, 0.70), angle=0.012).rotation_euler = Vector(q).to_track_quat('Z', 'Y').to_euler()
    for az in plattform.KRALLEN:  # Strahler unter den Krallenspitzen
        for d in (-3, 3): o = plattform.ort(99 / G, az + d, 101 / G); lampe('kralle', 'SPOT', 24000, (1.0, 0.82, 0.62), o, (o[0] * .22, o[1] * .32, 1.5), spot_size=math.radians(58), spot_blend=.6, shadow_soft_size=.5)
    for az in (8, 72, 132, 188, 248, 308): o = plattform.ort(113 / G, az, 22 / G); lampe('mast', 'SPOT', 3200, (1.0, .84, .66), o, plattform.ort(70 / G, az, 0), spot_size=math.radians(95), spot_blend=.7, shadow_soft_size=.3)
    o = lampe('dock', 'AREA', 60000, (0.42, 0.78, 1.0), (-14, 62, 26), (0, 0, 2), shape='RECTANGLE', size=70, size_y=45); o.visible_camera = o.visible_glossy = False  # kaltes Licht vom Tor des Docks
    if bild: himmel(bild, 2.4)
    return S


def szene(ka, proben=24, glb=None, laenge=32.0, hoch=2.9, winkel=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = stoffe(ka)
    for teil, b in (('', bucht.baue()), ('kran', bucht.kran()), ('luefter', bucht.luefter())):
        for o in b.netze(): o.data.materials.append(S[o['stoff']]); o['teil'] = teil
    if glb:
        w = schiff(glb, laenge, hoch, 0.0); bpy.context.view_layer.update(); t = bpy.data.objects.new('drehteller', None); bpy.context.scene.collection.objects.link(t)
        for o in bucht.drehteller(unterseite()).netze(): o.data.materials.append(S[o['stoff']]); o['teller'] = True; o['teil'] = 'teller'; o.parent = t
        w.parent = t; t.rotation_euler = (0, 0, math.radians(winkel))
    s = grund(proben)
    o = lampe('sonne', 'SUN', 9.0, (1.0, 0.86, 0.70), angle=0.012); o.rotation_euler = Vector(SONNE).to_track_quat('Z', 'Y').to_euler()
    o = lampe('dock', 'AREA', 60000, (0.42, 0.78, 1.0), shape='RECTANGLE', size=60, size_y=40); o.location = (0, 60, 24); o.rotation_euler = (math.radians(-90), 0, 0); o.visible_camera = False; o.visible_glossy = False
    for x in (-15.5, 15.5):  # gerichtetes Arbeitslicht unter den Deckenlampen
        for y in (-22, -6, 10): o = lampe('decke', 'SPOT', 26000, (1.0, 0.82, 0.62), spot_size=math.radians(74), spot_blend=0.5, shadow_soft_size=1.2); o.location = (x, y, 38); o.rotation_euler = (Vector((x, y, 38)) - Vector((x * 0.25, y * 0.6, 0))).to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.10, 0.24, 0.31, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    return S


def unterseite():
    """Sucht von unten die Schiffsunterseite; vor() muss gerade nur das Schiff über dem Teller haben."""
    from mathutils.bvhtree import BVHTree
    d = bpy.context.evaluated_depsgraph_get(); baeume = []
    for o in bpy.data.objects:
        if o.type != 'MESH' or 'stoff' in o: continue
        m = o.evaluated_get(d).to_mesh(); V = [o.matrix_world @ v.co for v in m.vertices]; baeume.append(BVHTree.FromPolygons(V, [list(p.vertices) for p in m.polygons]))
    def f(x, y):
        best = (None, None)
        for b in baeume:
            p, n, _, _ = b.ray_cast(Vector((x, y, -5)), Vector((0, 0, 1)))
            if p is not None and (best[0] is None or p.z < best[0]): best = (p.z, n)
        return best
    return f


def schiff(glb, laenge, hoch, winkel):
    """Schiff auf seine wahre Länge bringen und auf die Drehscheibe stellen; Bug zeigt bei 0 Grad zum Tor."""
    vor = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glb); neu = [o for o in bpy.data.objects if o not in vor]
    bpy.context.view_layer.update(); P = np.array([o.matrix_world @ Vector(e) for o in neu if o.type == 'MESH' for e in o.bound_box]); a, e = P.min(0), P.max(0); print('Schiff', a.round(3), e.round(3))
    f = laenge / (e - a)[1]; w = bpy.data.objects.new('schiff', None); bpy.context.scene.collection.objects.link(w)
    for o in neu:
        if o.parent is None: o.parent = w
    w.scale = (f,) * 3; c = (a + e) / 2; R = math.radians(winkel)
    w.rotation_euler = (0, 0, R); w.location = (-f * (c[0] * math.cos(R) - c[1] * math.sin(R)), -f * (c[0] * math.sin(R) + c[1] * math.cos(R)), hoch - a[2] * f)
    return w
