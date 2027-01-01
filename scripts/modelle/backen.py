"""Schreibt das Modell als GLB (übliche 3D-Datei mit fertigen Bildern): python backen.py <schiff> <vorlage> <ziel.glb> [größe]"""
import importlib
import math
import os
import sys
import tempfile
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import bau, haut, szene  # noqa: E402,E401

schiff, vorlage, ziel = sys.argv[1:4]
N = int(sys.argv[4]) if len(sys.argv) > 4 else 4096
szene.leer()
importlib.import_module(schiff).modell()
ob = bau.fertig(schiff)
for m in haut.werkstoffe(vorlage):
    ob.data.materials.append(m)
szene.buehne(proben=4)
glas = list(ob.children)  # Kanzelglas bleibt ein eigenes, durchsichtiges Objekt ohne Bilder
for g in glas:
    g.hide_render = True
sc = bpy.context.scene
mod = sys.modules[schiff]


def zerlegen():
    """Sehr lange Schiffe nennen in TAFELN Grenzen (y im Bild): jeder Abschnitt wird ein eigenes Objekt mit eigenen Bildern und eine eigene Datei."""
    import bmesh
    grenzen = [-1e9] + list(getattr(mod, 'TAFELN', ())) + [1e9]
    if len(grenzen) == 2:
        return [(ob, ziel)]
    aus = []
    for k in range(len(grenzen) - 1):
        o = bpy.data.objects.new(f'{schiff}{k + 1}', ob.data.copy())
        sc.collection.objects.link(o)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not grenzen[k] <= 512 - f.calc_center_median().y * 100 < grenzen[k + 1]], context='FACES')
        bm.to_mesh(o.data)
        bm.free()
        aus.append((o, ziel.replace('.glb', f'-{k + 1}.glb')))
    bpy.data.objects.remove(ob)
    return aus


def auslegen(ob):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    ob.data.uv_layers.new(name='atlas')
    ob.data.uv_layers.active = ob.data.uv_layers['atlas']
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.0012, area_weight=0.6)
    bpy.ops.object.mode_set(mode='OBJECT')


def ziel_bild(name, n, farbe):
    im = bpy.data.images.new(name, n, n, alpha=False, float_buffer=False)
    im.colorspace_settings.name = 'sRGB' if farbe else 'Non-Color'
    for m in ob.data.materials:
        k = haut.SOCKEL[m.name]['netz'].t.nodes.new('ShaderNodeTexImage')
        k.image = im
        m.node_tree.nodes.active = k
    return im


def backen(was, name, n, farbe=False, proben=4):
    t = time.time()
    im = ziel_bild(name, n, farbe)
    sc.cycles.samples = proben
    for m in ob.data.materials:
        s = haut.SOCKEL[m.name]
        q = s['netz']
        if was in s:
            w = s[was]
            sock = w if isinstance(w, bpy.types.NodeSocket) else q.rechne('ADD', w, 0.0)
            q.t.links.new(q.n('ShaderNodeEmission', {0: sock, 1: 1.0}).outputs[0], s['aus'].inputs[0])
        else:
            q.t.links.new(s['bsdf'].outputs[0], s['aus'].inputs[0])
    bpy.ops.object.bake(type='EMIT' if was != 'NORMAL' and was != 'AO' else was, margin=6, use_clear=True)
    print(name, f'{time.time() - t:.0f} s', flush=True)
    return im


def feld(im):
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)


def trennen():
    """Turm in drei Teile zerlegen: fester Fuß, drehbares Haus (dreh), hebbare Rohre (rohr) und, falls vorhanden, ein drehendes Rohrbündel (lauf) mit Drehpunkten an der richtigen Stelle."""
    import bmesh
    from mathutils import Matrix
    mod = sys.modules[schiff]
    nr = np.empty(len(ob.data.polygons), np.int32)
    ob.data.attributes['gruppe'].data.foreach_get('value', nr)
    eltern = ob
    for g, name in ((1, 'dreh'), (2, 'rohr'), (3, 'lauf')):
        if not (nr == g).any():
            continue
        me = ob.data.copy()
        neu = bpy.data.objects.new(f'{name}', me)
        sc.collection.objects.link(neu)
        for o, weg in ((neu, lambda k: k != g),):
            bm = bmesh.new()
            bm.from_mesh(o.data)
            lage = bm.faces.layers.int['gruppe']
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if weg(f[lage])], context='FACES')
            bm.to_mesh(o.data)
            bm.free()
        ort = bau.welt(*(mod.ACHSE if g == 1 else mod.ZAPFEN if g == 2 else mod.LAUFACHSE))
        neu.data.transform(Matrix.Translation(-ort))
        neu.matrix_world = Matrix.Translation(ort)
        neu.parent = eltern
        neu.matrix_parent_inverse = eltern.matrix_world.inverted()
        bpy.context.view_layer.update()
        neu.select_set(True)
        eltern = neu
    if (nr > 0).any():
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        lage = bm.faces.layers.int['gruppe']
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[lage]], context='FACES')
        bm.to_mesh(ob.data)
        bm.free()


fertige = zerlegen()
glasort = {g: 512 - (g.matrix_world @ g.data.vertices[0].co).y * 100 for g in glas}
gm = bpy.data.materials.new('glas_einfach')
gq = haut.Netz(gm)
gq.n('ShaderNodeOutputMaterial', {0: gq.n('ShaderNodeBsdfPrincipled', {'Base Color': (0.05, 0.022, 0.010, 1), 'Metallic': 0.0, 'Roughness': 0.05, 'Alpha': 0.30}).outputs[0]})
for o in glas:
    o.data.materials.clear()
    o.data.materials.append(gm)
    for n in [a.name for a in o.data.uv_layers]:
        o.data.uv_layers.remove(o.data.uv_layers[n])
grenzen = [-1e9] + list(getattr(mod, 'TAFELN', ())) + [1e9]
for nr, (ob, datei) in enumerate(fertige):
    if os.environ.get('NUR') and str(nr + 1) not in os.environ['NUR'].split(','):  # NUR=2,3: nur diese Abschnitte neu rechnen
        continue
    auslegen(ob)
    farbe, licht = backen('farbe', 'farbe', N, True), backen('licht', 'licht', N // 2, True)
    metall, rau, ao = backen('metall', 'metall', N // 2), backen('rauheit', 'rau', N // 2), backen('AO', 'ao', N // 2, proben=24)
    normal = backen('NORMAL', 'normal', N)
    orm = bpy.data.images.new('orm', N // 2, N // 2, alpha=False)
    orm.colorspace_settings.name = 'Non-Color'
    o = np.ones((N // 2, N // 2, 4), np.float32)
    o[..., 0], o[..., 1], o[..., 2] = feld(ao)[..., 0], feld(rau)[..., 0], feld(metall)[..., 0]
    orm.pixels.foreach_set(o.ravel())

    m = bpy.data.materials.new(schiff)
    q = haut.Netz(m)
    tmp = tempfile.mkdtemp()
    def tex(im, farbe, art='JPEG'):
        p = f'{tmp}/{im.name}.' + ('jpg' if art == 'JPEG' else 'png')
        im.filepath_raw, im.file_format = p, art
        sc.render.image_settings.quality = 93
        im.save(quality=93)
        neu = bpy.data.images.load(p)
        neu.colorspace_settings.name = 'sRGB' if farbe else 'Non-Color'
        return q.n('ShaderNodeTexImage', image=neu).outputs[0]

    t = q.n('ShaderNodeSeparateColor', {0: tex(orm, False)})
    b = q.n('ShaderNodeBsdfPrincipled', {'Base Color': tex(farbe, True), 'Roughness': t.outputs[1], 'Metallic': t.outputs[2], 'Emission Color': tex(licht, True), 'Emission Strength': 2.0,
                                         'Normal': q.n('ShaderNodeNormalMap', {1: tex(normal, False)}).outputs[0]})
    q.n('ShaderNodeOutputMaterial', {0: b.outputs[0]})
    gruppe = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    gruppe.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g = q.t.nodes.new('ShaderNodeGroup')
    g.node_tree = gruppe
    q.t.links.new(t.outputs[0], g.inputs[0])
    ob.data.materials.clear()
    ob.data.materials.append(m)
    ob.data.polygons.foreach_set('material_index', np.zeros(len(ob.data.polygons), np.int32))
    ob.data.uv_layers.remove(ob.data.uv_layers['bild'])
    for n in ('art', 'proj'):
        ob.data.attributes.remove(ob.data.attributes[n])
    trennen()
    for o in glas:
        if grenzen[nr] <= glasort[o] < grenzen[nr + 1]:
            o.hide_render = False
            o.select_set(True)
    os.makedirs(os.path.dirname(os.path.abspath(datei)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=datei, export_format='GLB', use_selection=True, export_image_format='AUTO', export_jpeg_quality=93, export_yup=True)
    for o in glas:
        o.hide_render = True
        o.select_set(False)
    print('fertig', datei, os.path.getsize(datei) // 1024, 'KB', flush=True)
