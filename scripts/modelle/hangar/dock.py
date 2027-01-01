"""Das große Dock: dieselbe Krallenform wie die Jägerbucht, 55-mal so groß, in einen Asteroiden geschlagen.

Die Jägerbucht (S) ist eines der kleinen leuchtenden Tore in seiner Seitenwand. M-Schiffe stehen auf Plattformen vor der Wand,
L-Schiffe hängen an Klammern in der Schlucht, das XL-Schiff liegt in der Mitte. Örtliche Maße: x quer, y längs zur Öffnung, z hoch.

python dock.py <kacheln> <aus> blick|uebersicht|platz [breite] [proben]
  blick:      Rundumstreifen vom Tor der Jägerbucht aus (135 x 65 Grad), Hintergrund für das Spiel
  uebersicht: das ganze Dock mit allen vier Größen
  platz:      Rundumblick von der Plattform für M-Schiffe (PLATZ), Ausschnitt in Grad: VON, BIS (ab Blickrichtung nach rechts), UNTEN, OBEN; MITTE dreht den Ausschnitt
"""
import math
import os
import sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.dirname(H)]
W = os.path.abspath(f'{H}/../../..')
import bpy
from mathutils import Vector, Matrix
import bucht
import licht
from bucht import profil, AMBER, KALT, WARM, ROT
from formen import Bau, dreh, kurve

G = 55.0                                   # Dock zu Bucht
WINKEL = -50.0                             # Dock gegen die Bucht gedreht
ORT = np.array([2068.0, 0.0, 900.0])       # Lage unserer Bucht in der Dockwand
Z = np.random.default_rng(21)
RIPPEN = [-62, -42, -22, 19, 39, 59]       # in Buchtmetern, mal G; unsere Bucht liegt bei 0
ENDE = 78


def welt(p):
    return (np.asarray(p, float) - ORT) @ dreh(z=WINKEL).T + [0, 56, 0]


def mal(b, g, uv, licht_kraft=1.0):
    """Baukasten vergrößern, Oberflächen dabei feiner kacheln."""
    for (s, _), p in b.t.items():
        p['v'] = [v * g for v in p['v']]; p['uv'] = [np.asarray(u) * uv for u in p['uv']]
        if s == 'licht': p['ton'] = [np.asarray(t) * licht_kraft for t in p['ton']]
    return b


def zusammen(a, b):
    for k, p in b.t.items():
        q = a._topf(*k); q['f'] += [[i + q['n'] for i in f] for f in p['f']]
        for n in ('v', 'uv', 'ton', 'glatt'): q[n] += p[n]
        q['n'] += p['n']
    return a


def wandpunkt(s, t, y, d=0.0):
    """Punkt auf der Dockwand: Seite s, Höhe t (0..1), längs y (m), d nach innen; dazu Richtung nach innen und nach oben."""
    p, q = profil(t, -d / G) * G, profil(min(t + 0.01, 1), -d / G) * G; u = (q - p) / np.linalg.norm(q - p)
    return np.array([s * p[0], y, p[1]]), np.array([-s * u[1], 0, u[0]]), np.array([s * u[0], 0, u[1]])


def kiste(b, stoff, p, n, u, g, **kw):
    """Quader auf der Wand: g = (längs, hoch, heraus)."""
    l = np.cross(u, n); R = np.column_stack([l, u, n]); b.kasten(stoff, p + n * g[2] / 2, g, min(g) * 0.06, R, **kw)


def kleinkram(b, frei=330):
    """Aufbauten, Fensterreihen und kleine Buchten auf den Wänden: geben dem Dock seinen Maßstab."""
    V, T = [], []
    def fenster(p, l, u, n, g, ton):
        V.append(np.array([p + l * a * g[0] / 2 + u * c * g[1] / 2 + n * 1.0 for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))])); T.append(ton)
    for s in (-1, 1):
        for _ in range(3400):
            t, y = Z.beta(1.3, 1.9) * 0.9 + 0.01, Z.uniform(-76, 77) * G; p, n, u = wandpunkt(s, t, y)
            if s > 0 and abs(y) < frei and abs(p[2] - ORT[2]) < frei: continue
            g = np.array([Z.choice([24, 40, 70, 120]), Z.choice([18, 30, 50, 90]), Z.choice([14, 26, 44])]) * Z.uniform(0.7, 1.3)
            kiste(b, 'wand', p - n * 6, n, u, g, ton=Z.uniform(0.6, 1.2), gross=True, skala=7)
            if Z.random() < 0.55:
                l = np.cross(u, n); z = int(Z.integers(2, 9)); f = np.array(WARM if Z.random() < .72 else KALT) * Z.uniform(8, 40)
                for k in range(z):
                    if Z.random() < 0.8: fenster(p + n * (g[2] - 6) + l * ((k + .5) / z - .5) * g[0] * .85 + u * g[1] * Z.choice([-.2, .15]), l, u, n, (g[0] / z * .45, 3.2), f)
        # lange Lichterketten und Stege
        for t in (0.13, 0.24, 0.36, 0.5, 0.66):
            for y in np.arange(-75 * G, 77 * G, 38):
                p, n, u = wandpunkt(s, t, y)
                if s > 0 and abs(y) < frei * .6 and abs(p[2] - ORT[2]) < frei * .6: continue
                if Z.random() < .85: fenster(p + n * 24, np.cross(u, n), u, n, (9, 3.5), np.array(AMBER if t in (.24, .5) else WARM) * 26)
            p0, n, u = wandpunkt(s, t, -75 * G); p1, _, _ = wandpunkt(s, t, 77 * G); m = (p0 + p1) / 2
            if not (s > 0 and abs(m[2] - ORT[2]) < 240): kiste(b, 'metall', m, n, u, (152 * G, 9, 26), ton=0.6, skala=12)
        # Jägerbuchten: gleiche Form wie unsere, 80 m breit
        for t in (0.17, 0.285, 0.42):
            for y in np.arange(-70 * G, 74 * G, 210):
                p, n, u = wandpunkt(s, t + Z.uniform(-.012, .012), y)
                if min(abs(y / G - r) for r in RIPPEN + [ENDE]) < 2.6 or Z.random() < .25 or (s > 0 and abs(y) < frei * 1.27 and abs(p[2] - ORT[2]) < frei * 1.27): continue
                jaegertor(b, p, n, np.array([0, 0, 1.0]), Z.uniform(0.35, 1.1), Z.random())
    V = np.concatenate(V); b.netz('licht', V, [[4 * i + k for k in range(4)] for i in range(len(T))], ton=0); q = b._topf('licht', False); q['ton'][-len(T):] = T


def jaegertor(b, p, n, u, hell, z):
    """Kleines Buchttor in der Ferne: Rahmen, warmer Innenraum, Zunge."""
    n = np.array([n[0], n[1], 0]); n /= np.linalg.norm(n); l = np.cross(u, n); k = np.concatenate([profil(np.linspace(0, 1, 9)), (profil(np.linspace(1, 0, 9)) * [-1, 1])[1:]])
    q = lambda c, d: np.array([p + l * x + u * (y - 20) + n * d for x, y in c])
    a, i = q(k * 1.25, 34), q(k * 1.02, 34); m = len(k); V = np.concatenate([a, i, q(k * 1.02, 20), q(k * 1.25, -30)])
    F = [[j, j + 1, m + j + 1, m + j] for j in range(m - 1)] + [[m + j, m + j + 1, 2 * m + j + 1, 2 * m + j] for j in range(m - 1)] + [[3 * m + j, 3 * m + j + 1, j + 1, j] for j in range(m - 1)]
    b.netz('lack', V, F + [f[::-1] for f in F[:0]], ton=0.9, skala=6)
    c = np.array(WARM if z < .8 else (0.5, 0.8, 1.0)); V = q(k, 21); f = np.array([[list(range(m))]])[0]
    b.netz('licht', V, [list(range(m))], ton=c * 2.6 * hell)
    b.netz('metall', np.array([p + l * x * 30 + u * -20 + n * d for x, d in ((-1, 20), (1, 20), (.6, 74), (-.6, 74))]), [[0, 1, 2, 3]], ton=1.0)
    for x in (-1, 1): b.netz('licht', np.array([p + l * (x * 36 + w) + u * h + n * 35 for w, h in ((-1.6, -18), (1.6, -18), (1.6, 14), (-1.6, 14))]), [[0, 1, 2, 3]], ton=np.array(KALT) * 16)


def plattform(b, p, laenge, breite, winkel):
    """Landeplatz für M-Schiffe: schwere Zunge vor der Wand, Kralle als Stütze, Randlichter. p = Mitte der Oberseite, winkel = Richtung des freien Endes."""
    R = dreh(z=winkel); u = np.array([(-.5, -.5), (.5, -.5), (.5, .28), (.3, .5), (-.3, .5), (-.5, .28)]) * [breite, laenge]
    b.platte('boden', u, 9, p - [0, 0, 9], R, fase=0.8, gross=True, skala=3, ton=1.5); b.platte('metall', u * 0.94, 14, p - [0, 0, 22], R, fase=1, ton=0.5, skala=4)
    b.platte('lack', [(-breite * .5, -laenge * .12), (breite * .5, -laenge * .12), (breite * .5, laenge * .0), (-breite * .5, laenge * .0)], 9.6, p - [0, 0, 9.3], R, fase=0.5, skala=3)
    for s in (-1, 1):
        b.rohr('metall', [p + R @ np.array(q) for q in ((s * breite * .33, laenge * .25, -20), (s * breite * .36, -laenge * .1, -48), (s * breite * .3, -laenge * .5, -95), (s * breite * .2, -laenge * .62, -170))], [5, 9, 13, 18], 8, glatt=False, ton=0.8, skala=3)
        b.platte('zeichen', [(s * breite * .40, -laenge * .42), (s * breite * .415, -laenge * .42), (s * breite * .415, laenge * .25), (s * breite * .40, laenge * .25)], .1, p, R, fase=.01, ton=(.9, .5, .14))
        for k in np.linspace(-.46, .26, 13): lampe_(b, p + R @ np.array([s * breite * .485, k * laenge, .8]), (1.6, 3.4, 1.0), KALT, 60, R)
    b.ring('zeichen', p, breite * .30, breite * .32, .1, 72, fase=.01, ton=(.9, .5, .14)); b.ring('licht', p, breite * .335, breite * .34, .5, 72, ton=np.array(AMBER) * 30)
    for s in (-1, 1):  # Lichtmasten
        q = p + R @ np.array([s * breite * .46, -laenge * .40, 0]); b.rohr('metall', [q, q + [0, 0, 46]], [2.2, 1.2], 8, ton=.8); k = q + R @ np.array([-s * 3, 3, 45]); b.kasten('metall', k, (9, 3, 6), .4, R @ dreh(z=s * 40, x=-35), ton=.5); lampe_(b, k + R @ np.array([-s * 1.6, 1.6, -1.2]), (8, .8, 5), WARM, 260, R @ dreh(z=s * 40, x=-35))


def lampe_(b, p, g, f, k, R=None): b.kasten('licht', p, g, .05, R, ton=np.array(f) * k)


def relief(name, datei, laenge, dicke, n=360, fein=.10):
    """Großes Schiff aus dem Spielbild: Umriss und Helligkeit werden zu einer Form mit Ober- und Unterseite. Bug +y, Oberseite +z."""
    import cv2
    b = cv2.imread(f'{W}/src/assets/sprites/{datei}.webp', cv2.IMREAD_UNCHANGED).astype(np.float32) / 255; a = b[..., 3]
    ys, xs = np.nonzero(a > .5); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max(); m = laenge / (y1 - y0); print(name, b.shape, 'Breite', round((x1 - x0) * m))
    d = cv2.distanceTransform((a > .5).astype(np.uint8), cv2.DIST_L2, 5); g = cv2.GaussianBlur(b[..., :3].mean(-1) * a, (0, 0), b.shape[0] / 420)
    r = np.sqrt(np.clip(d / d.max(), 0, 1)); h = (r * 0.8 + 0.2 * np.clip(d / 6, 0, 1)) * dicke / 2 + (g - .25) * np.clip(d / 5, 0, 1) * dicke * fein
    nx = int(n * (x1 - x0) / (y1 - y0)); X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, n)); q = lambda f: cv2.remap(f, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_LINEAR)
    hh, aa = q(h), q(a); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; px, py = (X - cx) * m, (cy - Y) * m
    V = np.concatenate([np.stack([px, py, hh], -1).reshape(-1, 3), np.stack([px, py, -hh * .7], -1).reshape(-1, 3)]); N = n * nx
    drin = (aa[:-1, :-1] > .5) | (aa[1:, :-1] > .5) | (aa[:-1, 1:] > .5) | (aa[1:, 1:] > .5); i, j = np.nonzero(drin); k = i * nx + j
    F = np.concatenate([np.stack([k, k + nx, k + nx + 1, k + 1], 1), np.stack([k, k + 1, k + nx + 1, k + nx], 1) + N])
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F.tolist()); uv = me.uv_layers.new(name='UVMap'); li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li)
    U = np.stack([X / b.shape[1], 1 - Y / b.shape[0]], -1).reshape(-1, 2); uv.data.foreach_set('uv', U[li % N].ravel()); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); mt = bpy.data.materials.new(name); mt.use_nodes = True; t = mt.node_tree; p = t.nodes['Principled BSDF']
    i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{W}/src/assets/sprites/{datei}.webp'); i.extension = 'EXTEND'; e = t.nodes.new('ShaderNodeHueSaturation'); e.inputs['Value'].default_value = 1.15
    t.links.new(i.outputs[0], e.inputs['Color']); t.links.new(e.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .55; p.inputs['Metallic'].default_value = .15
    bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value = laenge * .004; bu.inputs['Strength'].default_value = .8; t.links.new(i.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], p.inputs['Normal'])
    o.data.materials.append(mt); return o


def lege(o, ort, bug, oben):
    """Objekt im Dock ausrichten: ort, Richtung des Bugs und der Oberseite in Dockmaßen."""
    y = Vector(bug).normalized(); z = Vector(oben); z = (z - y * z.dot(y)).normalized(); x = y.cross(z); M = Matrix((x, y, z)).transposed().to_4x4()
    o.matrix_world = Matrix.Translation(Vector(welt(ort))) @ Matrix.Rotation(math.radians(WINKEL), 4, 'Z') @ M @ Matrix.Diagonal((*o.scale, 1))


XL = dict(ort=np.array([-150.0, 950.0, 1180.0]), bug=(0.10, 1, 0.03), oben=(0.80, 0.05, 0.58))
L = [dict(art='klapper', ort=np.array([900.0, 1750.0, 830.0]), bug=(0.0, 1, -0.04), oben=(0.72, 0, 0.7)), dict(art='waran', ort=np.array([1090.0, 560.0, 610.0]), bug=(-.25, 1, 0), oben=(0.6, 0, 0.8))]
PLATZ = (np.array([1600.0, 250.0, 868.0]), 25.0)   # unsere Plattform (Mitte, Oberseite) und ihre Blickrichtung: Grad links von der Dockachse
M = [('cobra', 1, 1600.0, 250.0, 868.0, 75), ('dragon', 1, 1560.0, 700.0, 900.0, 78), ('dragon', 1, 1560.0, -430.0, 850.0, 60), ('cobra', -1, -1700.0, 700.0, 980.0, 0)]


def baue(mit_schiffen=True, platz=False):
    """platz: ohne unsere eigene Plattform, die steht im Spiel als echte Form da"""
    M = [('dragon', 1, 1600, 1420, 1010, 60), *globals()['M'][2:]] if platz else globals()['M']; a = Bau()
    for y in RIPPEN: bucht.rippe(a, y, 1.0)
    for y in RIPPEN: a.kasten('lack', (0, y, 53.4), (10.5, 3.6, 5.2), 0.8, gross=True)
    bucht.fels(a, 0.0)  # Fels der Bucht, auf die Länge des Docks gezogen
    for (s, _), p in a.t.items():
        if s == 'fels': p['v'] = [v * [1, 1.42, 1] + [0, 3, 0] for v in p['v']]
    q = profil(np.linspace(0, 1, 24), 9.0); q = np.concatenate([q, q[::-1] * [-1, 1]])  # geschlossene Hülle dahinter
    a.schlauch('fels', [np.column_stack([q[:, 0], np.full(len(q), y), q[:, 1] - 2]) for y in np.linspace(-84, ENDE + 1, 14)][::-1], deckel=False, zu=False, gross=True, glatt=True, ton=.6)
    c = Bau(); bucht.tor(c)  # Ausfahrt ins All: dasselbe Tor wie an der Bucht
    for k, p in c.t.items(): p['v'] = [v + [0, ENDE - 53, 0] for v in p['v']]
    del c.t[('boden', True)]; zusammen(a, c)
    mal(a, G, 7.0, 1.6); b = Bau(); kleinkram(b, 110 if platz else 330)
    for s, q in ((1, 0),):  # Boden der Schlucht mit Gräben und Lichtern
        b.kasten('boden', (0, 200, -30), (39.5 * 2 * G, 150 * G, 60), 4, gross=True, skala=24)
        for _ in range(900):
            g = Z.uniform(30, 190, 3) * [1, 1.6, .7]; p = np.array([Z.uniform(-1900, 1900), Z.uniform(-4000, 4100), g[2] / 2]); b.kasten('wand', p, g, 2, gross=True, skala=9, ton=Z.uniform(.5, 1.1))
            if Z.random() < .6: lampe_(b, p + [0, 0, g[2] / 2 + 3], (g[0] * .7, 5, 3), AMBER if Z.random() < .6 else WARM, 30)
    for art, s, x, y, z, w in M: plattform(b, np.array([x, y, z]), 300, 170, w if s > 0 else -90)
    for art, s, x, y, z, w in [m for m in M if m[1] > 0]:
        R = dreh(z=w); p = np.array([x, y, z]); k = p + R @ np.array([0, -150, -14]); e, _, _ = wandpunkt(1, .33, y - 120); e[2] = z - 14
        for v in (-46, 46):
            for h in (0, -40): b.rohr('metall', [k + R @ np.array([v, 0, h]), e + [0, v, h]], 6, 8, ton=.8, skala=3)
            n = 8
            for i in range(n): u0, u1 = i / n, (i + 1) / n; a0, a1 = k + R @ np.array([v, 0, 0]), e + [0, v, 0]; b.rohr('metall', [a0 + (a1 - a0) * u0 + [0, 0, -40 * (i % 2)], a0 + (a1 - a0) * u1 + [0, 0, -40 * ((i + 1) % 2)]], 3.2, 6, ton=.7, skala=3); lampe_(b, a0 + (a1 - a0) * u0 + [0, 0, 7], (3, 3, 2), AMBER, 50)
    # Haltearme: große Krallen greifen das XL-Schiff, kleinere die L-Schiffe
    def arm(fuss, knie, hand, r, stoff='metall'):
        k = kurve([fuss, knie, hand], 16); b.rohr(stoff, k, np.linspace(r, r * .28, 16), 8, glatt=False, ton=.8, skala=8); t = k[9]
        for i in (3, 6, 9, 12): b.kasten('lack', k[i], (r * (2.3 - i * .1),) * 3, r * .2, dreh(z=i * 20, x=i * 15), skala=6)
        for i in range(3, 15, 3): lampe_(b, k[i] + [0, 0, r * (1 - i * .045) + r * .06], (r * .11,) * 3, ROT, 45)
    q = XL['ort']
    for y in (-820, -120, 640):
        arm(q + [-1750, y - 60, 700], q + [-1100, y, 820], q + [-330, y + 30, 250], 62); arm(q + [-1850, y + 30, -560], q + [-1150, y, -700], q + [-360, y - 20, -300], 62)
        arm(q + [300, y + 60, -1160], q + [420, y + 40, -700], q + [180, y, -230], 55)
    for e in L:
        q = e['ort']; w = 1 if e['art'] == 'klapper' else .62
        for y in (-250 * w, 170 * w):
            for o in (1, -1) if w == 1 else (-.5, -1.6): arm(q + np.array([1960 - q[0], y + 260, o * 420 * w]), q + np.array([(1960 - q[0]) * .5, y + 150, o * 330 * w]), q + np.array([50 * w, y, o * 50 * w]), 17 * w)
    for (s, _), p in b.t.items(): pass
    zusammen(a, b)
    for p in a.t.values(): p['v'] = [welt(v) for v in p['v']]
    aus = a.netze()
    if mit_schiffen:
        o = relief('raptor', 'split-raptor-ki', 3191, 420, 620, .20); lege(o, XL['ort'], XL['bug'], XL['oben'])
        for e in L:
            o = relief(e['art'], 'split-klapperschlange-ki' if e['art'] == 'klapper' else 'split-sturmfregatte-ki', 906 if e['art'] == 'klapper' else 400, 120 if e['art'] == 'klapper' else 62); lege(o, e['ort'], e['bug'], e['oben'])
        for art, s, x, y, z, w in M:
            o = licht.schiff(f'{W}/grafik-vorrat/modelle/{art}.glb', 149, 0, 0); m = o.matrix_world.copy(); bpy.context.view_layer.update()
            t = bpy.data.objects.new('platz', None); bpy.context.scene.collection.objects.link(t); o.parent = t; lege(t, np.array([x, y, z + 9]), (math.sin(math.radians(-(w if s > 0 else -90))), math.cos(math.radians(w if s > 0 else -90)), 0), (0, 0, 1))
    return aus


def planet(ort_grad, groesse, weit=60000):
    """Planet vor der Ausfahrt: Meer, Land, Wolken, dünner Lufthauch."""
    az, el = np.radians(ort_grad); d = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=weit * math.radians(groesse) / 2, location=d * weit); o = bpy.context.object; bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new('planet'); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; N = t.nodes.new; L_ = t.links.new; k = N('ShaderNodeTexCoord')
    def r(skala, det, verz, w, farben, lage):
        n = N('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['W'].default_value = w; n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Distortion'].default_value = skala, det, verz; L_(k.outputs['Generated'], n.inputs['Vector'])
        c = N('ShaderNodeValToRGB'); e = c.color_ramp.elements; e[0].position, e[1].position = lage; e[0].color, e[1].color = farben; L_(n.outputs[0], c.inputs[0]); return c.outputs[0]
    land = r(3.2, 12, .4, 3, ((.012, .07, .11, 1), (.30, .15, .08, 1)), (.47, .56)); wolke = r(5.5, 13, 1.6, 9, ((0, 0, 0, 1), (1, 1, 1, 1)), (.50, .72))
    x = N('ShaderNodeMix'); x.data_type = 'RGBA'; L_(wolke, x.inputs[0]); L_(land, x.inputs[6]); x.inputs[7].default_value = (.8, .85, .9, 1); L_(x.outputs[2], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .9
    w = N('ShaderNodeLayerWeight'); w.inputs[0].default_value = .25; q = N('ShaderNodeMix'); q.data_type = 'RGBA'; L_(w.outputs[1], q.inputs[0]); L_(x.outputs[2], q.inputs[6]); q.inputs[7].default_value = (.25, .65, 1.0, 1); L_(q.outputs[2], p.inputs['Base Color'])
    o.data.materials.append(m); return o


if __name__ == '__main__':
    KA, AUS, ART = sys.argv[1:4]; B = int(sys.argv[4]) if len(sys.argv) > 4 else 800; PR = int(sys.argv[5]) if len(sys.argv) > 5 else 16
    ueber = ART != 'blick'
    licht.szene(KA, PR, f'{W}/grafik-vorrat/modelle/mamba.glb' if ueber else None, winkel=180)
    if not ueber:
        for o in [o for o in bpy.data.objects if o.type == 'MESH']: bpy.data.objects.remove(o)
    for o in baue(platz=ART == 'platz'): o.data.materials.append(bpy.data.materials[o['stoff']])
    planet((24, 5.5), 17)
    s = bpy.context.scene; w = s.world.node_tree; h = w.nodes['Background']; h.inputs[1].default_value = .28; bpy.data.lights['sonne'].energy = 14; bpy.data.lights['dock'].energy = 0 if not ueber else 60000
    u = w.nodes.new('ShaderNodeTexEnvironment'); u.image = bpy.data.images.load(os.environ['HIMMEL']); g = w.nodes.new('ShaderNodeBackground'); g.inputs[1].default_value = .9; w.links.new(u.outputs[0], g.inputs[0]); lp = w.nodes.new('ShaderNodeLightPath'); mx = w.nodes.new('ShaderNodeMixShader')
    w.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); w.links.new(h.outputs[0], mx.inputs[1]); w.links.new(g.outputs[0], mx.inputs[2]); w.links.new(mx.outputs[0], w.nodes['World Output'].inputs[0])
    c = bpy.data.cameras.new('k'); k = bpy.data.objects.new('k', c); s.collection.objects.link(k); s.camera = k; c.clip_end = 2e5; c.clip_start = 1; f = float(os.environ.get('F', 65 / 135 if not ueber else .5625))
    if ART == 'platz':
        lo, la = [np.radians([float(os.environ.get(n, v)) for n, v in q]) for q in ((('VON', -180), ('BIS', 180)), (('UNTEN', -90), ('OBEN', 60)))]; f = (la[1] - la[0]) / (lo[1] - lo[0]); f = float(os.environ.get('F', f))
        k.location = welt(PLATZ[0] + [0, 0, 24]); k.rotation_euler = (math.radians(90), 0, math.radians(PLATZ[1] + WINKEL) - math.radians(float(os.environ.get('MITTE', 0)))); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.longitude_min, c.longitude_max = -lo[1], -lo[0]; c.latitude_min, c.latitude_max = la
    elif ART == 'blick':
        k.location = (0, 30, 12); k.rotation_euler = (math.radians(90), 0, 0); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; lo = np.radians([-60, 75]); la = np.radians([-25, 40]); c.longitude_min, c.longitude_max = -lo[1], -lo[0]; c.latitude_min, c.latitude_max = la
    else:
        o, z, v = {'uebersicht': ((-330, 250, 210), (330, 1000, 20), 78), 'vor': ((-60, 300, 60), (20, 60, 12), 50)}[ART]; k.location = o; k.rotation_euler = (Vector(z) - Vector(o)).to_track_quat('-Z', 'Y').to_euler(); c.angle = math.radians(v)
    s.render.resolution_x, s.render.resolution_y = B, int(B * f); s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('T', 4)); vl = bpy.context.view_layer; vl.use_pass_z = True
    s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; s.render.image_settings.color_depth = '16'; s.render.filepath = AUS
    bpy.ops.render.render(write_still=True); print('fertig', AUS)
    if ART == 'platz': np.save(AUS + '.npy', np.array([*(lo + math.radians(float(os.environ.get('MITTE', 0)))), *la, -math.radians(PLATZ[1] + WINKEL)]))
    elif ART != 'blick': np.save(AUS + '.npy', np.array([list(r) for r in k.matrix_world] + [[c.angle, 0, 0, 0]]))
