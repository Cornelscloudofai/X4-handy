"""Licht, Kamera und Bildausgabe für die Schiffsmodelle (Cycles auf dem Prozessor)."""
import math
import os
import bpy
from mathutils import Vector


def leer():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def licht(name, richtung, staerke, farbe, winkel=3):
    l = bpy.data.lights.new(name, 'SUN')
    l.energy, l.color, l.angle = staerke, farbe, math.radians(winkel)
    o = bpy.data.objects.new(name, l)
    o.rotation_euler = Vector(richtung).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def buehne(breite=1600, hoehe=1000, proben=48, durchsichtig=False):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold = 'CPU', proben, True, 0.03
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.max_bounces, c.glossy_bounces, c.diffuse_bounces = 5, 3, 2
    c.sample_clamp_indirect = 4
    s.render.threads_mode, s.render.threads = 'FIXED', os.cpu_count()
    s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y = breite, hoehe
    s.render.film_transparent = durchsichtig
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    w = bpy.data.worlds.new('all')
    s.world = w
    w.use_nodes = True
    t = w.node_tree
    t.nodes.clear()
    # Umgebung nur für Spiegelungen: oben kühles Nebelblau, unten warmes Dämmern
    k = t.nodes.new('ShaderNodeTexCoord'); g = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB')
    a = t.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = a.inputs[2].default_value = 0.5
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (0.05, 0.028, 0.02, 1), (0.05, 0.105, 0.14, 1)
    e = r.color_ramp.elements.new(0.52); e.color = (0.10, 0.12, 0.14, 1)
    b = t.nodes.new('ShaderNodeBackground'); b.inputs[1].default_value = 1.0
    o = t.nodes.new('ShaderNodeOutputWorld')
    for x, y in ((k.outputs['Generated'], g.inputs[0]), (g.outputs[2], a.inputs[0]), (a.outputs[0], r.inputs[0]), (r.outputs[0], b.inputs[0]), (b.outputs[0], o.inputs[0])):
        t.links.new(x, y)


def himmel(bild=None):
    """Berechneter Nebel mit Sternen, nur für die Kamera sichtbar – das Licht auf dem Schiff bleibt gleich.

    bild: Rundumbild als Zwischenspeicher; fehlt es, wird es einmal berechnet (für Filme mit vielen Bildern).
    """
    from haut import Netz
    w = bpy.context.scene.world
    umgebung = next(k for k in w.node_tree.nodes if k.type == 'BACKGROUND')
    q = Netz.__new__(Netz)
    q.t = w.node_tree
    r = q.n('ShaderNodeTexCoord').outputs['Generated']
    n1 = q.n('ShaderNodeTexNoise', {'Vector': r, 'Scale': 1.5, 'Detail': 9, 'Roughness': 0.58, 'Distortion': 0.9}).outputs['Fac']
    n2 = q.n('ShaderNodeTexNoise', {'Vector': r, 'Scale': 3.4, 'Detail': 8, 'Roughness': 0.62, 'Distortion': 0.4}).outputs['Fac']
    f = q.misch(q.bereich(n1, 0.42, 0.66), (0.0015, 0.003, 0.006, 1), (0.012, 0.075, 0.10, 1))
    f = q.misch(q.bereich(n1, 0.60, 0.80), f, (0.10, 0.30, 0.33, 1))
    f = q.misch(q.bereich(n2, 0.50, 0.72, 0, 0.85), f, (0.004, 0.006, 0.010, 1))
    v = q.n('ShaderNodeTexVoronoi', {'Vector': r, 'Scale': 95.0})
    zufall = q.n('ShaderNodeSeparateColor', {0: v.outputs['Color']}).outputs[0]
    stern = q.rechne('MULTIPLY', q.bereich(v.outputs['Distance'], 0.075, 0.0), q.rechne('MULTIPLY', q.rechne('POWER', zufall, 9.0), 2.2))
    f = q.misch(1.0, f, q.n('ShaderNodeCombineColor', {0: stern, 1: stern, 2: stern}).outputs[0], 'ADD')
    b = q.n('ShaderNodeBackground', {0: f, 1: 1.0})
    aus = next(k for k in w.node_tree.nodes if k.type == 'OUTPUT_WORLD')
    if bild:
        if not os.path.exists(bild):
            _rundum(q, b, aus, bild)
        q.t.links.new(q.n('ShaderNodeTexEnvironment', {0: r}, image=bpy.data.images.load(bild), interpolation='Cubic').outputs[0], b.inputs[0])
    m = q.n('ShaderNodeMixShader', {0: q.n('ShaderNodeLightPath').outputs['Is Camera Ray'], 1: umgebung.outputs[0], 2: b.outputs[0]})
    q.t.links.new(m.outputs[0], aus.inputs[0])


def _rundum(q, hintergrund, aus, datei):
    """Himmel einmal als Rundumbild (EXR) rechnen."""
    s = bpy.context.scene
    r, c, alt = s.render, bpy.data.cameras.new('rundum'), s.camera
    k = bpy.data.objects.new('rundum', c)
    s.collection.objects.link(k)
    c.type, c.panorama_type = 'PANO', 'EQUIRECTANGULAR'
    k.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    q.t.links.new(hintergrund.outputs[0], aus.inputs[0])
    merke = r.resolution_x, r.resolution_y, s.cycles.samples, s.cycles.use_denoising, s.view_settings.view_transform
    versteckt = [o for o in s.objects if o.type == 'MESH' and not o.hide_render]
    for o in versteckt:
        o.hide_render = True
    s.camera, r.resolution_x, r.resolution_y, s.cycles.samples, s.cycles.use_denoising = k, 8192, 4096, 4, False
    r.image_settings.file_format, r.filepath = 'OPEN_EXR', datei
    bpy.ops.render.render(write_still=True)
    r.image_settings.file_format = 'PNG'
    r.resolution_x, r.resolution_y, s.cycles.samples, s.cycles.use_denoising, s.view_settings.view_transform = merke
    for o in versteckt:
        o.hide_render = False
    s.camera = alt
    bpy.data.objects.remove(k)


def lichter(seite=1):
    """seite=1: Sonne von links oben vorn, seite=-1: von rechts."""
    licht('sonne', (0.55 * seite, -0.45, -0.8), 4.2, (1.0, 0.9, 0.78))
    licht('gegenlicht', (-0.8 * seite, 0.75, -0.35), 0.9, (0.35, 0.7, 1.0), 20)
    licht('von_unten', (0.2, -0.3, 0.9), 0.8, (1.0, 0.55, 0.35), 20)


def kamera(ort, ziel=(0, 0, 0), brennweite=50, neigung=0):
    s = bpy.context.scene
    if not s.camera:
        k = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera'))
        s.collection.objects.link(k)
        s.camera = k
    k = s.camera
    k.data.lens = brennweite
    k.location = ort
    q = (Vector(ziel) - Vector(ort)).to_track_quat('-Z', 'Y')
    k.rotation_euler = q.to_euler()
    if neigung:
        k.rotation_euler.rotate_axis('Z', math.radians(neigung))
    return k


def rendern(datei):
    s = bpy.context.scene
    s.render.filepath = datei
    bpy.ops.render.render(write_still=True)
