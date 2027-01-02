"""Das große Dock für das Spiel ablegen: Formen, eingerechnetes Licht, Schiffe in der Ferne, Himmel vor der Ausfahrt.

python dock_backen.py <kacheln> <aus> form                                dock.bin, dock-schiffe.bin, szene.blend (2 Minuten)
python dock_backen.py <kacheln> <aus> licht weit|platz|schiffe <größe> <proben>   Lichtkarte karte-<gruppe>.npy
python dock_backen.py <kacheln> <datei.ts> daten                          Lagen, Maßstäbe, Strahler für src/hangar3d/dockdaten.ts
python dock_backen.py <kacheln> <aus> himmel <breite> <proben>            Himmel vor der Ausfahrt (Rundumbild, 160 x 115 Grad)
HIMMEL=<himmel.exr> wie bei dock.py. Danach karten.py licht … weit|platz|schiffe und karten.py himmel.

Gruppen: weit = Röhre, Boden, Rückwand, Wandstadt; platz = die drei Liegeplätze, jeder so verkleinert abgewickelt, wie er im Spiel steht;
schiffe = alle Schiffe als leichte Fassung, fertig beleuchtet (sie stehen da, solange man ein anderes ansieht).
"""
import math
import os
import sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.dirname(H)]
import bpy
from mathutils import Matrix, Vector
import dock
import licht
import liegeplatz
from formen import dreh
from packen import packen, mass

KA, AUS, WAS = sys.argv[1:4]
GRUPPE = lambda o: 'weit' if o['teil'] == 'weit' else 'platz'
R0 = np.array(dreh(z=dock.WINKEL)); HER = lambda P: (P - [0, 56, 0]) @ R0 + dock.ORT  # Blenderwelt -> Dockmaße
ECKEN = dict(raptor=46000, klapperschlange=36000, waran=32000, dragon=9000, cobra=9000, mamba=6000)  # Dreiecke der leichten Fassungen


def licht_an(ueber=True):
    planet = dock.planet((24, 5.5), 17); s = bpy.context.scene; w = s.world.node_tree; w.nodes['Background'].inputs[1].default_value = .28; bpy.data.lights['sonne'].energy = 14; bpy.data.lights['dock'].energy = 60000
    u = w.nodes.new('ShaderNodeTexEnvironment'); u.image = bpy.data.images.load(os.environ['HIMMEL']); g = w.nodes.new('ShaderNodeBackground'); g.inputs[1].default_value = .9; w.links.new(u.outputs[0], g.inputs[0])
    lp = w.nodes.new('ShaderNodeLightPath'); mx = w.nodes.new('ShaderNodeMixShader'); w.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); w.links.new(w.nodes['Background'].outputs[0], mx.inputs[1]); w.links.new(g.outputs[0], mx.inputs[2]); w.links.new(mx.outputs[0], w.nodes['World Output'].inputs[0]); return planet


def blickpunkte():
    """Wo die Kamera im Spiel hinkommt: überall im Dock und rund um die Liegeplätze"""
    q = [np.array([x, y, z]) for x in np.arange(-1700, 1701, 680) for y in np.arange(-4200, 4201, 840) for z in (60, 350, 800, 1300, 1800) if abs(x) < dock.wand_x(z) - 200]
    for n, p in liegeplatz.PLATZ.items():
        for d in (7, 14, 26, 44):
            for a in np.arange(12) * math.tau / 12:
                for h in (-.55, -.15, .2, .6, 1.1):
                    o = p['ort'] + np.array([math.sin(a + d) * math.cos(h), math.cos(a + d) * math.cos(h), math.sin(h)]) * d * p['g']
                    if o[2] > 20 and abs(o[0]) < dock.wand_x(min(o[2], 2200)) - 60 and abs(o[1] - 200) < 4200: q.append(o)
    return [Vector(dock.welt(o)) for o in q]


def trennen(alle):
    """Flächen, die man nie sieht (Rückseiten an der Wand, Verdecktes), abspalten: Sie werfen noch Schatten, kommen aber nicht ins Spiel"""
    import bmesh
    from mathutils.bvhtree import BVHTree
    fest = [o for o in alle if o['stoff'] != 'licht']; V, F, n = [], [], 0
    for o in fest: V += [v.co.copy() for v in o.data.vertices]; F += [[i + n for i in p.vertices] for p in o.data.polygons]; n += len(o.data.vertices)
    baum = BVHTree.FromPolygons(V, F); B = blickpunkte(); A = np.array(B); print('Blickpunkte', len(B))
    for o in fest:
        if o['stoff'] == 'fels': continue  # zusammenhängende Fläche, bleibt ganz
        weg = []
        for p in o.data.polygons:
            c = p.center; e = [o.data.vertices[i].co for i in p.vertices]; nn = (e[1] - e[0]).cross(e[-1] - e[0]).normalized(); d = A - np.array(c); vor = d @ np.array(nn); w = np.linalg.norm(d, axis=1); ok = False; gut = np.nonzero(vor > .01 * w)[0]
            for k in gut[np.argsort(w[gut])][:90]:
                for q in (c, c + (e[0] - c) * .9, c + (e[len(e) // 2] - c) * .9):
                    s = q + nn * .15; r = B[k] - s; l = r.length
                    if baum.ray_cast(s, r / l, l)[0] is None: ok = True; break
                if ok: break
            if not ok: weg.append(p.index)
        if weg:
            k = o.copy(); k.data = o.data.copy(); k.name = 'dahinter-' + o.name; bpy.context.scene.collection.objects.link(k); k['stoff'] = 'dahinter'; w = set(weg); print(o.name, 'unsichtbar', len(weg), 'von', len(o.data.polygons))
            for m, behalten in ((o, False), (k, True)):
                b = bmesh.new(); b.from_mesh(m.data); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[f for f in b.faces if (f.index in w) != behalten], context='FACES'); b.to_mesh(m.data); b.free()


def abwickeln(q, rand, mitte=None):
    """Lichtkarten-Abwicklung aller Objekte in ein Bild. mitte(o): (Punkt, Maßstab), damit Liegeplätze gleich fein sind wie im Spiel"""
    alt = []
    for o in q:
        u = o.data.uv_layers.new(name='karte'); o.data.uv_layers.active = u
        if mitte: P = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', P); alt.append(P); c, f = mitte(o); o.data.vertices.foreach_set('co', ((P.reshape(-1, 3) - c) * f).astype(np.float32).ravel()); o.data.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in q: o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = q[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, margin_method='FRACTION', island_margin=rand, area_weight=0.0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    for o, P in zip(q, alt): o.data.vertices.foreach_set('co', P); o.data.update()
    fl = 0.0
    for o in q:
        u = np.empty(len(o.data.loops) * 2); o.data.uv_layers['karte'].data.foreach_get('uv', u); u = u.reshape(-1, 2); o.data.calc_loop_triangles(); t = np.empty(len(o.data.loop_triangles) * 3, np.int32); o.data.loop_triangles.foreach_get('loops', t); t = u[t.reshape(-1, 3)]; a, b = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]; fl += np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2
    print('Abwicklung', len(q), 'Objekte, Füllung', round(fl, 3))


def leicht():
    """Schiffe verkleinern (weniger Dreiecke), mit eigener Abwicklung; Liste der Objekte"""
    aus = []; kinder = {}
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.get('schiff')]: kinder.setdefault(o['schiff'], []).append(o)
    for n, t in kinder.items():
        bpy.ops.object.select_all(action='DESELECT'); k = []
        for o in t: c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); c.select_set(True); k.append(c); o.hide_render = True
        bpy.context.view_layer.objects.active = k[0]
        if len(k) > 1: bpy.ops.object.join()
        c = bpy.context.view_layer.objects.active; c.name = 'leicht-' + n; c['schiff'] = ''; c['leicht'] = n; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        c.data.calc_loop_triangles(); m = c.modifiers.new('weniger', 'DECIMATE'); m.ratio = min(1, ECKEN[n.split('-')[0]] / len(c.data.loop_triangles)); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='weniger')
        c.data.calc_loop_triangles(); print('leicht', n, len(c.data.loop_triangles), 'Dreiecke'); aus.append(c)
    return aus


def form(o, nur_bild=False):
    m = o.data; m.calc_loop_triangles(); n = len(m.loops)
    def hol(q, feld, b, art=np.float32): a = np.empty(len(q) * b, art); q.foreach_get(feld, a); return a.reshape(-1, b)
    P = HER(hol(m.vertices, 'co', 3))[hol(m.loops, 'vertex_index', 1, np.int32)[:, 0]]; N = hol(m.corner_normals, 'vector', 3) @ R0; D = hol(m.loop_triangles, 'loops', 3, np.int32); f = dict(lage=mass(P))
    if nur_bild: f['uv'] = mass(hol(m.uv_layers['karte'].data, 'uv', 2)); f['normale'] = (np.zeros((n, 3), np.int8) + np.array([0, 0, 127], np.int8), {})
    else:
        C = hol(m.color_attributes['ton'].data, 'color', 4)[:, :3]; f['normale'] = (np.round(N / np.linalg.norm(N, axis=1, keepdims=True) * 127).astype(np.int8), {})
        if o['stoff'] == 'licht': f['ton'] = (C.astype(np.float32), {})
        else: f['uv'] = mass(hol(m.uv_layers['kachel'].data, 'uv', 2)); f['uv2'] = mass(hol(m.uv_layers['karte'].data, 'uv', 2)); f['ton'] = (np.clip(C / 2 * 255 + .5, 0, 255).astype(np.uint8), {})
    zeile = np.concatenate([v[0].reshape(n, -1).view(np.uint8).reshape(n, -1) for v in f.values()], 1); z = np.ascontiguousarray(zeile).view([('', np.uint8)] * zeile.shape[1])[:, 0]
    _, erst, um = np.unique(z, return_index=True, return_inverse=True); r = np.argsort(erst); rang = np.empty_like(r); rang[r] = np.arange(len(r)); erst = erst[r]
    aus = {k: (v[0][erst], v[1]) for k, v in f.items()}; aus['ecken'] = (rang[um.reshape(-1)][D].reshape(-1).astype(np.uint32), {}); print(o.name, 'Ecken', len(erst), 'Dreiecke', len(D)); return aus


if WAS == 'form':
    licht.szene(KA, 16, None); [bpy.data.objects.remove(o) for o in [o for o in bpy.data.objects if o.type == 'MESH']]
    alle = dock.baue()
    for o in alle: o.data.materials.append(bpy.data.materials[o['stoff']])
    for o in bpy.data.objects:  # Netze der Schiffe tragen ihre Lage selbst
        if o.type == 'MESH' and 'stoff' not in o: o.data = o.data.copy(); o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)
    dock.strahler(); trennen(alle); fest = [o for o in alle if o['stoff'] != 'licht']
    abwickeln([o for o in fest if GRUPPE(o) == 'weit'], .0004)
    ort = {n: (dock.welt(p['ort']), 1 / p['g']) for n, p in liegeplatz.PLATZ.items()}; abwickeln([o for o in fest if GRUPPE(o) == 'platz'], .0005, lambda o: ort[o['teil']])
    l = leicht(); gast = {'dragon-g': 'klapperschlange', 'mamba-g': 'waran'}; abwickeln(l, .00035, lambda o: ort.get(gast.get(o['leicht'], o['leicht'].split('-')[0]), (dock.welt((0, 0, 0)), 1 / 40)))
    licht_an(); bpy.ops.wm.save_as_mainfile(filepath=f'{AUS}/szene.blend', compress=True)
    packen([(f"{o['stoff']}:{GRUPPE(o)}:{o['teil']}", form(o)) for o in alle if len(o.data.polygons)], f'{AUS}/dock.bin'); packen([(o['leicht'], form(o, True)) for o in l], f'{AUS}/dock-schiffe.bin')
elif WAS == 'daten':
    import json
    bpy.ops.wm.read_factory_settings(use_empty=True); dock.formen_(); r = lambda a, k=1: np.round(np.asarray(a, float), k).tolist(); z = np.arange(0, 2801, 100); s = np.array(licht.SONNE) @ R0; s /= np.linalg.norm(s)
    d = dict(plaetze={n: dict(ort=r(p['ort']), g=p['g'], lampen=[[r(o, 2), r(w, 2), r(f, 2), e, k] for o, w, f, e, k in dock.STRAHLER[n]], strahler=[[*r(p_), *r(d_, 3), *r([w])] for a, p_, d_, w in dock.SPUREN[n] if a == 'strahler'], griffe=[[*r(p_), *r(d_, 3), *r([w])] for a, p_, d_, w in dock.SPUREN[n] if a == 'griff']) for n, p in liegeplatz.PLATZ.items()}, ring=r(dock.PLATZ[0]), sonne=r(s, 4), laenge=[r(dock.HINTEN), r(dock.ENDE * dock.G)], wand=[round(dock.wand_x(h)) for h in z], himmel=[-80, 80, -50, 65])
    open(AUS, 'w').write('// Von scripts/modelle/hangar/dock_backen.py geschrieben, nicht von Hand ändern. Alles in Metern: x quer, y zur Ausfahrt, z hoch.\n// plaetze: Mitte des Schiffs, Meter je Längeneinheit, Lampen (Ort und Ziel ab Schiffsmitte in Längeneinheiten, Farbe, W/m², halber Winkel),\n// strahler und griffe: Ort, Richtung, Halbmesser; wand: Abstand der Dockwand von der Mitte je 100 m Höhe; himmel: Ausschnitt in Grad\nexport type Dockplatz = { ort: number[]; g: number; lampen: [number[], number[], number[], number, number][]; strahler: number[][]; griffe: number[][] };\nexport const DOCK: { plaetze: Record<string, Dockplatz>; ring: number[]; sonne: number[]; laenge: number[]; wand: number[]; himmel: number[] } = ' + json.dumps(d, separators=(', ', ': ')) + ';\n')
elif WAS == 'licht':
    G, B, PR = sys.argv[4], int(sys.argv[5]), int(sys.argv[6]); bpy.ops.wm.open_mainfile(filepath=f'{AUS}/szene.blend'); s = bpy.context.scene; schiffe = G == 'schiffe'
    im = bpy.data.images.new('karte', B, B, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; q = [o for o in bpy.data.objects if o.type == 'MESH' and (o.get('leicht') if schiffe else 'stoff' in o and o['stoff'] not in ('licht', 'dahinter') and GRUPPE(o) == G)]
    for m in bpy.data.materials:
        t = m.node_tree; eigen = m.name in ('wand', 'boden', 'lack', 'fels', 'metall', 'gelb', 'zeichen', 'stoff')
        for n in (t.nodes if t else []):
            if n.type == 'BSDF_PRINCIPLED':  # matt rechnen; Glanz und Relief kommen im Spiel dazu (die Schiffe in der Ferne behalten ihr Relief)
                for e in ('Metallic', 'Normal', 'Roughness') if eigen else ('Metallic',):
                    for l in list(n.inputs[e].links): t.links.remove(l)
                n.inputs['Metallic'].default_value = 0 if eigen else .15
                if eigen: n.inputs['Roughness'].default_value = .8; n.inputs['Specular IOR Level'].default_value = 0
        if t: i = t.nodes.new('ShaderNodeTexImage'); i.image = im; t.nodes.active = i; i.select = True
    if not schiffe:
        for o in bpy.data.objects:
            if o.get('leicht'): o.hide_render = False  # werfen Schatten und Widerschein
    bpy.ops.object.select_all(action='DESELECT')
    for o in q:
        o.select_set(True); u = o.data.uv_layers; u.active = u['karte']
        if schiffe:
            for k in u:
                if k.name != 'karte': k.active_render = True; break
    bpy.context.view_layer.objects.active = q[0]; s.render.bake.use_clear = True; s.render.bake.margin = 4; s.render.bake.margin_type = 'EXTEND'; c = s.cycles; c.samples = PR; c.use_adaptive_sampling = False; c.sample_clamp_indirect = 4; c.use_denoising = False; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('T', 4)); s.render.use_simplify = True; c.texture_limit_render = '4096' if schiffe else '1024'
    bpy.ops.object.bake(type='COMBINED' if schiffe else 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'EMIT', 'DIFFUSE', 'GLOSSY', 'COLOR'} if schiffe else {'DIRECT', 'INDIRECT'}); a = np.empty(B * B * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(B, B, 4)[::-1, :, :3]; np.save(f'{AUS}/karte-{G}.npy', a.astype(np.float16)); print('Karte', G, 'Mittel', a[a.sum(-1) > 0].mean(0), 'hell', np.percentile(a, (50, 90, 99, 99.9)))
else:
    B, PR = int(sys.argv[4]), int(sys.argv[5]); licht.szene(KA, PR, None); [bpy.data.objects.remove(o) for o in [o for o in bpy.data.objects if o.type == 'MESH']]; licht_an(); s = bpy.context.scene
    c = bpy.data.cameras.new('k'); k = bpy.data.objects.new('k', c); s.collection.objects.link(k); s.camera = k; c.clip_end = 2e5; k.location = dock.welt((0, dock.ENDE * dock.G, 1000)); k.rotation_euler = (math.radians(90), 0, math.radians(dock.WINKEL)); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.longitude_min, c.longitude_max = np.radians((-80, 80)); c.latitude_min, c.latitude_max = np.radians((-50, 65))
    s.render.resolution_x, s.render.resolution_y = B, int(B * 115 / 160); s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.filepath = f'{AUS}/himmel.exr'; bpy.ops.render.render(write_still=True)
