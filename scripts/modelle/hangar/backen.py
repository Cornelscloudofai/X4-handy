"""Licht der Jägerbucht einrechnen und Formen für das Spiel ablegen.

python backen.py <kacheln> <schiff.glb> <ausgabe> form [länge]             halle.bin, teller.bin (Drehscheibe mit Klauen für dieses Schiff), szene.blend
python backen.py <kacheln> <schiff.glb> <ausgabe> licht gross|klein|teller <größe> <proben>   Lichtkarte als EXR
Mit ORT=m und BILD=<Rundumbild.exr> dasselbe für die Plattform der M-Schiffe (länge in Metern, abgelegt geteilt durch plattform.G).
"""
import os
import sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.dirname(H)]
import bpy
import licht
import plattform
from packen import packen, mass, loch

KA, GLB, AUS, WAS = sys.argv[1:5]
GRUPPEN = ('gross', 'klein', 'teller')
M = os.environ.get('ORT') == 'm'; HOCH = 12.0  # Plattform; Höhe des Schiffsbauchs über dem Deck (m)


def gruppe(o):
    return 'teller' if o.get('teller') else 'gross' if o['gross'] else 'klein'


def form(o):
    m = o.data; m.calc_loop_triangles(); n = len(m.loops)
    def hol(q, feld, b, art=np.float32): a = np.empty(len(q) * b, art); q.foreach_get(feld, a); return a.reshape(-1, b)
    M = np.array(o.matrix_world); P = (hol(m.vertices, 'co', 3) @ M[:3, :3].T + M[:3, 3])[hol(m.loops, 'vertex_index', 1, np.int32)[:, 0]]; N = hol(m.corner_normals, 'vector', 3) @ M[:3, :3].T; C = hol(m.color_attributes['ton'].data, 'color', 4)[:, :3]
    D = hol(m.loop_triangles, 'loops', 3, np.int32); f = {}
    f['lage'] = mass(P); f['normale'] = (np.round(N / np.linalg.norm(N, axis=1, keepdims=True) * 127).astype(np.int8), {})
    if o['stoff'] in ('licht', 'glut'): f['ton'] = (C.astype(np.float32), {})
    else:
        f['uv'] = mass(hol(m.uv_layers['kachel'].data, 'uv', 2)); f['uv2'] = mass(hol(m.uv_layers['karte'].data, 'uv', 2)); f['ton'] = (np.clip(C / 2 * 255 + .5, 0, 255).astype(np.uint8), {})
    zeile = np.concatenate([v[0].reshape(n, -1).view(np.uint8).reshape(n, -1) for v in f.values()], 1); z = np.ascontiguousarray(zeile).view([('', np.uint8)] * zeile.shape[1])[:, 0]
    _, erst, um = np.unique(z, return_index=True, return_inverse=True); r = np.argsort(erst); rang = np.empty_like(r); rang[r] = np.arange(len(r)); erst = erst[r]
    aus = {k: (v[0][erst], v[1]) for k, v in f.items()}; aus['ecken'] = (rang[um.reshape(-1)][D].reshape(-1).astype(np.uint32), {}); print(o.name, gruppe(o), 'Ecken', len(erst), 'Dreiecke', len(D))
    return aus


def blick_m():
    """Blickpunkte rund um die Plattform, dicht über dem Deck und von unten"""
    from mathutils import Vector
    return [Vector((*plattform.ort(r, a + v)[:2], z)) for r, z, n, v in ((46, 12, 12, 0), (46, 38, 12, 15), (80, 24, 12, 0), (44, -18, 12, 15), (75, -6, 12, 0), (33, 5, 12, 15), (20, 3, 8, 0), (20, 14, 8, 22), (10, 1.2, 6, 0), (23.6, 1.3, 12, 10)) for a in np.arange(n) * 360 / n] + [Vector((0, 0, 40))]


def trennen(alle):
    """Flächen, die man aus der Halle nie sieht, abspalten: Sie werfen beim Einrechnen noch Schatten, kommen aber nicht ins Spiel."""
    import bmesh
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    V, F, n = [], [], 0
    for o in alle:
        if o['stoff'] in ('licht', 'glut'): continue
        V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[i + n for i in p.vertices] for p in o.data.polygons]; n += len(o.data.vertices)
    baum = BVHTree.FromPolygons(V, F); blick = blick_m() if M else [Vector((x, y, z)) for y in (-50, -36, -20, -4, 12, 28, 44) for x in (-30, -12, 3, 18, 30) for z in (1.4, 9, 20, 31, 36)] + [Vector((x, y, .9)) for x, y in ((0, 9), (-8, -7), (8, -7), (-14, 3), (14, 3), (4, -2), (-4, 2))]
    aus = []
    for o in alle:
        aus.append(o)
        if o['stoff'] in ('licht', 'glut'): continue
        weg = []; mw = o.matrix_world
        for p in o.data.polygons:
            e = [mw @ o.data.vertices[i].co for i in p.vertices]; c = mw @ p.center; nn = (e[1] - e[0]).cross(e[2] - e[0]).normalized(); ok = False
            punkte = [c] + [c + (q - c) * .88 for q in e[:4]]
            for b in sorted(blick, key=lambda b: (b - c).length_squared):
                if (b - c).dot(nn) <= 0 and o['stoff'] != 'stoff': continue
                for q in punkte:
                    s = q + nn * .02; d = b - s; l = d.length
                    if baum.ray_cast(s, d / l, l)[0] is None: ok = True; break
                if ok: break
            if not ok: weg.append(p.index)
        if o['stoff'] == 'fels':  # zusammenhängende Fläche: nur weglassen, was weitab von allem Sichtbaren liegt, sonst bleiben Löcher
            for _ in range(3): w = set(weg); gut = {i for p in o.data.polygons if p.index not in w for i in p.vertices}; weg = [k for k in weg if not gut & set(o.data.polygons[k].vertices)]
        if weg:
            k = o.copy(); k.data = o.data.copy(); k.name = 'dahinter-' + o.name; bpy.context.scene.collection.objects.link(k); k['stoff'] = 'dahinter'; w = set(weg); print(o.name, 'unsichtbar', len(weg), 'von', len(o.data.polygons))
            for m, behalten in ((o, False), (k, True)):
                b = bmesh.new(); b.from_mesh(m.data); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[f for f in b.faces if (f.index in w) != behalten], context='FACES'); b.to_mesh(m.data); b.free()
    return aus


if WAS == 'form':
    LG = float(sys.argv[5]) if len(sys.argv) > 5 else 32.0
    if M: licht.szene_m(KA, 16, GLB, LG, HOCH, 0, os.environ['BILD'])
    else: licht.szene(KA, 16, GLB, LG)
    alle = [o for o in bpy.data.objects if o.type == 'MESH' and 'stoff' in o]
    alle = trennen(alle); bpy.context.view_layer.update()
    for g in GRUPPEN:
        bpy.ops.object.select_all(action='DESELECT'); q = [o for o in alle if gruppe(o) == g and o['stoff'] not in ('licht', 'glut')]
        for o in q: u = o.data.uv_layers.new(name='karte'); o.data.uv_layers.active = u; o.select_set(True)
        bpy.context.view_layer.objects.active = q[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=1.15, margin_method='FRACTION', island_margin={'gross': .0006, 'klein': .0005, 'teller': .0008}[g], area_weight=0.0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
        a = np.concatenate([np.array([c.uv[:] for c in o.data.uv_layers['karte'].data]) for o in q]); print('Abwicklung', g, a.min(0), a.max(0))
    bpy.ops.wm.save_as_mainfile(filepath=f'{AUS}/szene.blend', compress=True)
    for datei, mit in (('plattform' if M else 'halle', lambda o: gruppe(o) != 'teller'), ('teller', lambda o: gruppe(o) == 'teller')): packen([(n, loch(f, 19.1) if n == 'boden:gross:' and not M else f) for n, f in ((f"{o['stoff']}:{gruppe(o)}:{o['teil']}", form(o)) for o in alle if mit(o))], f'{AUS}/{datei}.bin')
else:
    G, B, PR = sys.argv[5], int(sys.argv[6]), int(sys.argv[7]); bpy.ops.wm.open_mainfile(filepath=f'{AUS}/szene.blend'); s = bpy.context.scene
    im = bpy.data.images.new('karte', B, B, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    for m in bpy.data.materials:  # fürs Einrechnen alles matt, ohne Metall; Relief kommt erst im Spiel dazu
        t = m.node_tree
        for n in (t.nodes if t else []):
            if n.type == 'BSDF_PRINCIPLED':
                for e in ('Metallic', 'Normal', 'Roughness'):
                    for l in list(n.inputs[e].links): t.links.remove(l)
                n.inputs['Metallic'].default_value = 0; n.inputs['Roughness'].default_value = .8; n.inputs['Specular IOR Level'].default_value = 0
        if t: i = t.nodes.new('ShaderNodeTexImage'); i.image = im; t.nodes.active = i; i.select = True
    teller, schiffe = [o for o in bpy.data.objects if o.get('teller')], [o for o in bpy.data.objects if o.type == 'MESH' and 'stoff' not in o]
    if G == 'teller': bpy.data.objects['sonne'].hide_render = True; bpy.data.lights['dock'].energy *= .5
    else:
        for o in schiffe: o.hide_render = True
    bpy.ops.object.select_all(action='DESELECT'); q = [o for o in bpy.data.objects if o.type == 'MESH' and 'stoff' in o and gruppe(o) == G and o['stoff'] not in ('licht', 'glut', 'dahinter')]
    for o in q: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers['karte']
    bpy.context.view_layer.objects.active = q[0]; s.render.bake.use_clear = True; s.render.bake.margin = 4; s.render.bake.margin_type = 'EXTEND'; s.cycles.samples = PR; s.cycles.use_adaptive_sampling = False; s.cycles.sample_clamp_indirect = 4; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('T', 4))
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); a = np.empty(B * B * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(B, B, 4)[::-1, :, :3]; np.save(f'{AUS}/karte-{G}.npy', a.astype(np.float16)); print('Karte', G, 'Mittel', a[a.sum(-1) > 0].mean(0), 'hell', np.percentile(a, (50, 90, 99, 99.9)))
