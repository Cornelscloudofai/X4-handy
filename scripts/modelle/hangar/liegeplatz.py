"""Liegeplätze der großen Schiffe im Dock: Waran und Klapperschlange hängen an Krallenbügeln vor der rechten Wand, der Raptor ruht
mitten im Dock auf drei Tragkrallen, die aus dem Boden wachsen, und wird von der linken Wand aus gehalten und versorgt.

Alles in echten Metern. Jeder Platz hat eigene Maße: Ursprung ist die Mitte des Schiffs, x nach rechts, y zum Bug (zur Ausfahrt), z nach oben.
Die Bügel greifen dort, wo der Rumpf wirklich ist (Strahlen auf das 3D-Modell), und lassen alle Turmplätze frei.
"""
import os
import numpy as np
from formen import Bau, dreh, kurve
from bucht import AMBER, KALT, WARM, ROT, KRALLE

W = os.path.abspath(f'{os.path.dirname(os.path.abspath(__file__))}/../../..')
Z = np.random.default_rng(77)
# ort: Mitte des Schiffs im Dock; g: so viele Meter sind im Spiel eine Längeneinheit (dann ist jedes Schiff dort 32 lang)
PLATZ = {
    'waran': dict(ort=np.array([1470.0, -1150.0, 720.0]), laenge=400.0, g=12.5, datei=['waran']),
    'klapperschlange': dict(ort=np.array([1130.0, 1750.0, 880.0]), laenge=906.0, g=28.3125, datei=['klapperschlange']),
    'raptor': dict(ort=np.array([-620.0, -700.0, 1060.0]), laenge=3191.0, g=99.71875, datei=['raptor-1', 'raptor-2', 'raptor-3']),
}


SPUR = []  # Strahlerbänke und Griffstellen in Schiffsmaßen: daraus entstehen im Spiel Lichtkegel und Schweißfunken


class Rumpf:
    """Schiff laden und abtasten: oben(x, y), unten(x, y), seite(s, y, z) geben die Rumpffläche in Metern zurück"""

    def __init__(self, name):
        import bpy
        from mathutils import Matrix, Vector
        from mathutils.bvhtree import BVHTree
        q = PLATZ[name]; vor = set(bpy.data.objects)
        for d in q['datei']: bpy.ops.import_scene.gltf(filepath=f'{W}/grafik-vorrat/modelle/{d}.glb')
        self.teile = [o for o in bpy.data.objects if o not in vor and o.type == 'MESH']; bpy.context.view_layer.update(); V, F, n = [], [], 0
        for o in self.teile: V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[i + n for i in p.vertices] for p in o.data.polygons]; n += len(o.data.vertices)
        A = np.array(V); u, o = A.min(0), A.max(0); f = q['laenge'] / (o - u)[1]; c = (u + o) / 2; self.M = Matrix.Diagonal((f, f, f, 1)) @ Matrix.Translation(Vector(-c)); self.mass = (o - u) * f
        self.V = Vector; self.baum = BVHTree.FromPolygons([Vector(v) for v in (A - c) * f], F)

    def strahl(self, von, nach):
        p = self.baum.ray_cast(self.V(von), self.V(nach).normalized())[0]; return None if p is None else np.array(p)

    def oben(self, x, y): return self.strahl((x, y, 3000), (0, 0, -1))
    def unten(self, x, y): return self.strahl((x, y, -3000), (0, 0, 1))
    def seite(self, s, y, z=0.0): return self.strahl((s * 4000, y, z), (-s, 0, 0))

    def eben(self, art, x, y, weit):
        """Griffstelle in der Nähe, möglichst eben: (Punkt)"""
        f = {'oben': self.oben, 'unten': self.unten}[art]; best = None
        for dx in np.linspace(-weit, weit, 7):
            for dy in np.linspace(-weit, weit, 7):
                h = [f(x + dx + a, y + dy + c) for a, c in ((0, 0), (weit * .18, 0), (-weit * .18, 0), (0, weit * .18), (0, -weit * .18))]
                if any(p is None for p in h): continue
                m = np.hypot(dx, dy) * .25 + 3 * np.ptp([p[2] for p in h])
                if best is None or m < best[0]: best = (m, h[0])
        return best and best[1]


def lampe(b, p, g, f, k, R=None): b.kasten('licht', p, g, 0, R, ton=np.array(f) * k)


def kralle(b, weg, breit, tief, quer, innen, licht=1.0, schuppen=7, n=44, bank=(), skala=4):
    """Gepanzerte Kralle entlang eines Wegs: Träger, Panzerschuppen, Lichtkerben, Strahlerbänke, spitze Klaue.
    quer: Richtung der Breite; innen: dort liegt das Schiff (Innenseite); breit, tief: Maße am Fuß (m)"""
    k = kurve(weg, n); t = np.gradient(k, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); quer = np.asarray(quer, float); q = np.cross(t, quer); q /= np.linalg.norm(q, axis=1, keepdims=True)
    q *= np.sign(((np.asarray(innen, float) - k) * q).sum(1).sum()) or 1; u = np.linspace(0, 1, n); w = breit * np.interp(u, [0, .2, .75, 1], [1, .86, .5, .10]); h = tief * np.interp(u, [0, .2, .75, 1], [1, .9, .55, .12])
    def ring(i, f=1.0, ab=0.0, kappe=0.0): return np.array([k[i] + quer * (y * (w[i] * f + ab)) + q[i] * (x * (h[i] * f + ab) - kappe) for x, y in ((1.2, 0), (.3, 1), (-.75, .8), (-1.05, 0), (-.75, -.8), (.3, -1))])
    b.schlauch('metall', [ring(i) for i in range(n)], ton=.75, gross=True, skala=skala)
    e = np.linspace(.03, .93, schuppen + 1)
    for j in range(schuppen):
        a, z = int(e[j] * (n - 1)), max(int(e[j + 1] * (n - 1)) - 1, int(e[j] * (n - 1)) + 2)
        b.schlauch('lack' if j % 3 != 1 else 'wand', [ring(i, 1.0, breit * (.10 - .07 * (i - a) / (z - a))) for i in range(a, z + 1)], ton=1.05 if j % 3 != 1 else .95, gross=True, skala=skala)
        for v in (1, -1): b.rohr('licht', [k[i] + quer * v * (w[i] + breit * .115) + q[i] * .25 * h[i] for i in range(a + 1, z)], breit * .022, 5, ton=np.array(AMBER) * 15 * licht)
    for u0, m in bank:  # Strahler auf der Innenseite, auf das Schiff gerichtet
        i = int(u0 * (n - 1)); R = np.stack([quer, -q[i], np.cross(quer, -q[i])], 1); c = k[i] + q[i] * h[i] * 1.28; g = 1.7 * w[i] / m
        b.kasten('metall', c, (2 * w[i], h[i] * .30, g * 1.25), breit * .03, R, ton=.5); SPUR.append(('strahler', c, q[i], w[i]))
        for j in range(m): lampe(b, c + R @ np.array([(j - (m - 1) / 2) * g * 1.1, -h[i] * .17, 0]), (g * .8, breit * .02, g * .8), WARM, 120 * licht, R)
    return k, q


def finger(b, p, n, r, quer):
    """Greifkissen mit drei kurzen Krallen an der Stelle p; n zeigt vom Rumpf weg"""
    n = np.asarray(n, float); n /= np.linalg.norm(n); SPUR.append(('griff', np.array(p, float), n, r)); u = np.cross(n, quer); u /= np.linalg.norm(u); R = np.stack([np.cross(u, n), u, n], 1)
    b.saeule('metall', p + n * r * .18, (r * .62, r * .9), r * .8, 14, R=R, ton=.6, fase=r * .05, skala=2); b.saeule('stoff', p - n * r * .03, r * .78, r * .22, 16, R=R, ton=.2, fase=r * .03)
    for k in range(3):
        A = R @ dreh(z=k * 120 + 30); b.rohr('lack', [p + A @ np.array(q) * r for q in ((.5, 0, .9), (1.15, 0, .55), (1.25, 0, .02))], [r * .24, r * .19, r * .05], 6, glatt=False, skala=2)


def gitter(b, a, e, breite, hoehe, n, r, fahrbahn=True, hoch=(0, 0, 1)):
    """Gitterträger von a nach e: vier Gurte, Streben, obenauf ein Steg mit Lichtern"""
    a, e = np.asarray(a, float), np.asarray(e, float); d = e - a; L = np.linalg.norm(d); d /= L; s = np.cross(d, hoch); s /= np.linalg.norm(s); o = np.cross(s, d); P = lambda t, x, y: a + d * t * L + s * x * breite / 2 + o * y
    for x in (-1, 1):
        for y in (0, -hoehe): b.rohr('metall', [P(0, x, y), P(1, x, y)], r, 6, ton=.75, glatt=False, skala=3)
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        for x in (-1, 1):
            b.rohr('metall', [P(t0, x, 0 if i % 2 else -hoehe), P(t1, x, -hoehe if i % 2 else 0)], r * .55, 5, ton=.7, glatt=False); b.kasten('lack', P(t0, x, 0), (r * 3, r * 3, r * 3), r * .4, np.stack([s, d, o], 1), skala=3)
        b.rohr('metall', [P(t0, -1, -hoehe), P(t0, 1, -hoehe)], r * .5, 5, ton=.6, glatt=False)
        if fahrbahn:
            for x in (-.72, .72): lampe(b, P(t0, x, r * 1.1), (r * .55, r * 1.8, r * .35), AMBER if i % 2 else KALT, 30, np.stack([s, d, o], 1))
    if fahrbahn: b.kasten('boden', P(.5, 0, r * .4), (breite * .8, L, r * .9), 0, np.stack([s, d, o], 1), gross=True, skala=3, ton=1.1)
    return P


def fensterwand(b, p, l, u, n, lang, hoch, zeilen, g=(3.4, 1.9), dicht=.72, kraft=1.0):
    """Fensterreihen auf einer Wandfläche: p Mitte, l längs, u hoch, n nach außen"""
    m = int(lang / (g[0] * 1.9)); R = np.stack([l, n, u], 1)
    for z in range(zeilen):
        for k in range(m):
            if Z.random() < dicht: lampe(b, p + l * ((k + .5) / m - .5) * lang + u * ((z + .5) / zeilen - .5) * hoch + n * .15, (g[0], .3, g[1]), WARM if Z.random() < .78 else KALT, Z.uniform(6, 20) * kraft, R)


def steuerhaus(b, p, R, g):
    """Leitstand: gestaffelter Block mit umlaufendem Fensterband"""
    X = lambda *q: p + R @ (np.array(q, float) * g)
    b.kasten('wand', X(0, 0, 10), np.array([30, 24, 20]) * g, g, R, gross=True, skala=2); b.kasten('lack', X(0, 0, 21), np.array([33, 27, 2.6]) * g, .5 * g, R, gross=True, skala=2); b.kasten('metall', X(0, 0, 25), np.array([26, 20, 5]) * g, .3 * g, R, ton=.2); b.kasten('lack', X(0, 0, 28.6), np.array([30, 24, 2.2]) * g, .6 * g, R, skala=2)
    for v, (a, c) in (((0, -1), (25, .2)), ((0, 1), (25, .2)), ((1, 0), (.2, 19)), ((-1, 0), (.2, 19))): lampe(b, X(v[0] * 13.1, v[1] * 10.1, 25), np.array([max(a, .2), max(c, .2), 2.6]) * g, WARM, 9, R)
    for s in (-1, 1): fensterwand(b, X(0, s * 12.1, 10), R[:, 0], R[:, 2], s * R[:, 1], 28 * g, 15 * g, 3); fensterwand(b, X(s * 15.1, 0, 10), R[:, 1], R[:, 2], s * R[:, 0], 22 * g, 15 * g, 3)
    b.rohr('metall', [X(9, 6, 29), X(9, 6, 58)], [.9 * g, .25 * g], 6, ton=.9, glatt=False); lampe(b, X(9, 6, 58.5), (1.2 * g,) * 3, ROT, 40)


def landefeld(b, p, R, g):
    """Landefeld für einen Jäger (g = 1: 46 m breit) mit Randlichtern"""
    X = lambda *q: p + R @ (np.array(q, float) * g); u = np.array([(-23, -22), (23, -22), (23, 12), (13, 25), (-13, 25), (-23, 12)]) * g
    b.platte('boden', u, 2.4 * g, X(0, 0, -2.4), R, fase=.3, gross=True, skala=2, ton=1.4); b.platte('metall', u * .93, 4 * g, X(0, 0, -6.4), R, fase=.4, ton=.5, skala=2)
    b.ring('zeichen', X(0, 0, .02), 15.2 * g, 16.2 * g, .05, 48, fase=.004, R=R, ton=(.9, .55, .18)); b.ring('licht', X(0, 0, 0), 17.3 * g, 17.7 * g, .2, 48, R=R, ton=np.array(AMBER) * 18)
    for s in (-1, 1):
        for y in np.arange(-19, 12, 5.0): lampe(b, X(s * 22.2, y, .5), np.array([.9, 1.8, .6]) * g, KALT, 34, R)


def buegel(b, r, y, s, oben, unten, wand, bank=True):
    """Krallenbügel um ein L-Schiff: Nabe auf der Wandseite, eine Kralle greift über den Rücken, eine unter den Bauch, ein Kolben stützt die Flanke"""
    f = r.seite(1, y); xf = f[0]; X0 = xf + 92 * s; quer = (0, 1, 0); po, pu = r.eben('oben', oben, y, 16 * s), r.eben('unten', unten, y, 16 * s)
    for p, v in ((po, 1), (pu, -1)):
        h = abs(p[2]); n = np.array([.25, 0, v]); ende = p + n / np.linalg.norm(n) * 8 * s
        kralle(b, [(X0, y, v * 10 * s), (X0 - 2 * s, y, v * (h + 30 * s)), (X0 - 42 * s, y, v * (h + 72 * s)), (max(xf * .62, p[0] + 34 * s), y, v * (h + 66 * s)), (p[0] + 14 * s, y, v * (h + 36 * s)), ende], 15 * s, 13 * s, quer, (0, y, 0), bank=((.50, 3), (.68, 2)) if bank else (), skala=3)
        finger(b, p, n, 10 * s, (0, 1, 0))
    b.saeule('lack', (X0, y - 20 * s, 0), 24 * s, 40 * s, 28, R=dreh(x=-90), gross=True, skala=3, fase=2 * s, ton=.95); b.saeule('metall', (X0, y - 25 * s, 0), 15 * s, 50 * s, 24, R=dreh(x=-90), ton=.6, skala=2, fase=1.5 * s)
    for v in (-1, 1): b.ring('licht', (X0, y + v * 21 * s, 0), 17 * s, 18.4 * s, .8 * s, 40, R=dreh(x=90), ton=np.array(AMBER) * 16)
    k = f + np.array([7 * s, 0, 0])  # Kolben an die Flanke
    for v in (-9, 9): b.rohr('metall', [(X0, y + v * s, 0), (X0 - 40 * s, y + v * s, f[2] * .5), k + [6 * s, v * .5 * s, 0]], [6.5 * s, 5.5 * s, 4.5 * s], 10, glatt=False, ton=.9, skala=2)
    b.rohr('wand', [(X0 - 30 * s, y, f[2] * .4), k + [4 * s, 0, 0]], 3.6 * s, 10, ton=1.9); finger(b, f, (1, 0, 0), 8.5 * s, (0, 1, 0))
    gitter(b, (X0 + 14 * s, y, 8 * s), (wand, y, 8 * s), 34 * s, 40 * s, max(6, int((wand - X0) / (42 * s))), 4.0 * s)
    b.platte('lack', [(0, 0), (70 * s, 0), (70 * s, -16 * s), (0, -70 * s)], 12 * s, (X0 + 10 * s, y + 6 * s, -2 * s), np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]), fase=s, gross=True, skala=3)
    return X0


def gang(b, r, x, y0, y1, s, stellen):
    """Steg zwischen den beiden Bügeln mit Fensterreihen und ausfahrbaren Brücken zu den Schleusen im Rumpf"""
    L = abs(y1 - y0); m = (y0 + y1) / 2; b.kasten('wand', (x, m, 13 * s), (17 * s, L, 15 * s), 1.2 * s, gross=True, skala=3, ton=.95); b.kasten('lack', (x, m, 21.6 * s), (20 * s, L, 2.6 * s), .6 * s, gross=True, skala=3); b.kasten('boden', (x - 11 * s, m, 4.6 * s), (9 * s, L, 1.4 * s), .3 * s, gross=True, skala=2, ton=1.2)
    for v in (-1, 1): fensterwand(b, np.array([x + v * 8.6 * s, m, 13 * s]), np.array([0, 1.0, 0]), np.array([0, 0, 1.0]), np.array([v, 0, 0]), L * .96, 11 * s, max(2, int(4 * s)))
    for y in np.arange(min(y0, y1) + 12 * s, max(y0, y1), 24 * s): lampe(b, (x - 15.2 * s, y, 5.6 * s), (.7 * s, 2.4 * s, .5 * s), KALT, 30); b.kasten('metall', (x, y, 23.5 * s), (13 * s, 2 * s, 3 * s), .3, ton=.7)
    b.rohr('gelb', [(x - 15 * s, min(y0, y1), 7.0 * s), (x - 15 * s, max(y0, y1), 7.0 * s)], .18 * s + .06, 5)
    for y, z in stellen:  # Brücken zur Schleuse
        f = r.seite(1, y, z)
        if f is None: continue
        a = np.array([x - 9 * s, y, z]); e = f + [1.0, 0, 0]; c = (a + e) / 2; l = abs(a[0] - e[0]); b.kasten('wand', c, (l, 6.4 * s, 6.4 * s), .6 * s, skala=2, gross=True); b.kasten('lack', e + [3.5 * s, 0, 0], (6 * s, 9.5 * s, 9.5 * s), .9 * s, skala=2)
        for v in (-1, 1): fensterwand(b, c + [0, v * 3.25 * s, .6 * s], np.array([1.0, 0, 0]), np.array([0, 0, 1.0]), np.array([0, v, 0]), l * .9, 2 * s, 1, g=(2.6, 1.5), dicht=.95)
        lampe(b, e + [7 * s, 0, 5.2 * s], (.6 * s, 7 * s, .4 * s), AMBER, 30)


def schlaeuche(b, r, x, ys, s):
    """Tankleitungen vom Steg zum Rumpf"""
    for y in ys:
        f = r.seite(1, y, 6 * s * (1 if y > 0 else -1))
        if f is None: continue
        for k in range(3): yy = y + (k - 1) * 4.2 * s; b.rohr('metall', kurve([(x - 8 * s, yy, 8 * s), (x - 24 * s, yy, 6 * s), ((x + f[0]) / 2, yy, -16 * s - k * 3 * s), (f[0] + 8 * s, yy, f[2] - 4 * s), f + [0, (k - 1) * 4.2 * s, 0]], 16), 1.1 * s, 7, ton=(.3, .9, (.55, .28, .14))[k])
        b.kasten('lack', f + [1.2 * s, 0, 0], (3 * s, 14 * s, 5 * s), .5 * s, skala=2)


def waran(b, r, wand):
    s = .62; X = [buegel(b, r, y, s, o, u, wand) for y, o, u in ((112, 8, 10), (-108, 14, 14))]; x = max(X)
    gang(b, r, x + 4, 112, -108, s, ((36, 2), (-24, 2))); schlaeuche(b, r, x, (62, -66), s); steuerhaus(b, np.array([x + 10, 4, 14.0]), dreh(z=90), .62)
    landefeld(b, np.array([x + 2, 168.0, 6.0]), dreh(z=0), 1.0); b.rohr('metall', [(x + 2, 128, -2), (x + 2, 150, -2)], 6, 8, ton=.7, glatt=False, skala=2)
    return dict(mamba=(x + 2, 168.0, 6.0, 0.0))


def klapperschlange(b, r, wand):
    s = 1.45; X = [buegel(b, r, y, s, o, u, wand) for y, o, u in ((62, 22, 30), (-292, 50, 40))]; x = max(X)
    gang(b, r, x + 6, 62, -292, s, ((-40, -12), (-210, -14))); schlaeuche(b, r, x, (-90, -165), s); steuerhaus(b, np.array([x + 22, -115, 30.0]), dreh(z=90), 1.25)
    landefeld(b, np.array([x + 20, 190.0, 12.0]), dreh(z=0), 3.3); b.rohr('metall', [(x + 20, 80, -12), (x + 20, 130, -12)], 15, 8, ton=.7, glatt=False, skala=3)
    for v in (-1, 1): b.rohr('metall', [(x + 20 + v * 40, 150, -6), (x + 20, 90, -60)], 6, 8, ton=.7, glatt=False, skala=3)
    return dict(dragon=(x + 20, 190.0, 12.0, 0.0))


def raptor(b, r, boden, wand):
    """boden: Höhe des Dockbodens, wand: x der linken Dockwand, beides in Schiffsmaßen"""
    for y, x0 in ((620, 110), (-250, 130), (-1230, 90)):  # Tragkrallen aus dem Boden, je zwei wie eine offene Hand
        for v in (-1, 1):
            p = r.eben('unten', v * x0, y, 40); n = np.array([v * .35, 0, -1])
            kralle(b, [(v * 560, y, boden - 30), (v * 520, y, boden + 300), (v * 455, y, boden + 560), (v * 330, y, p[2] - 190), (v * (x0 + 95), y, p[2] - 110), p + n / np.linalg.norm(n) * 30], 92, 84, (0, 1, 0), (0, y, 0), bank=((.52, 4), (.70, 3)), schuppen=8, skala=10)
            finger(b, p, n, 38, (0, 1, 0)); b.saeule('lack', (v * 560, y, boden), (150, 118), 60, 20, gross=True, skala=9, fase=8, ton=.9); b.ring('licht', (v * 560, y, boden + 62), 122, 128, 5, 48, ton=np.array(AMBER) * 16)
            for k in range(3): w = dreh(z=90 + v * (50 - k * 50)); b.platte('metall', [(0, 0), (150, 0), (150, 14), (0, 190)], 24, (v * 560, y, boden), w @ np.array([[0, 1, 0], [1, 0, 0], [0, 0, 1.0]]) @ np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0.0]]), fase=3, gross=True, skala=8, ton=.8)
    for y, x1 in ((380, 170), (-620, 200), (-1180, 150)):  # Halteklauen von der linken Wand über den Rücken
        p = r.eben('oben', -x1, y, 40); n = np.array([-.5, 0, 1]); kralle(b, [(wand, y, 180), (wand + 260, y, 330), (wand * .5 - 240, y, 400), (-520, y, 350), (-x1 - 110, y, p[2] + 190), p + n / np.linalg.norm(n) * 28], 74, 66, (0, 1, 0), (0, y, -400), bank=((.62, 4), (.78, 2)), schuppen=8, skala=9); finger(b, p, n, 34, (0, 1, 0))
        b.saeule('wand', (wand - 30, y, 180), 130, 90, 20, R=dreh(y=90), gross=True, skala=9, fase=8)
    for y in (560, -130, -900):  # Versorgungsbrücken an die linke Flanke, mit Fensterreihen
        f = r.seite(-1, y, -20 if y > 0 else -30)
        if f is None: continue
        e = f + [-30, 0, 0]; a = np.array([wand, y, e[2]]); c = (a + e) / 2; l = abs(e[0] - a[0]); gitter(b, a + [0, 0, -18], e + [-60, 0, -18], 80, 90, 14, 8); b.kasten('wand', c + [0, 0, 16], (l - 40, 44, 34), 3, gross=True, skala=7); b.kasten('lack', e + [6, 0, 14], (56, 66, 54), 7, gross=True, skala=7)
        for v in (-1, 1): fensterwand(b, c + [0, v * 22.2, 16], np.array([1.0, 0, 0]), np.array([0, 0, 1.0]), np.array([0, v, 0]), l * .9, 26, 3, g=(7, 3.2))
        steuerhaus(b, np.array([a[0] + l * .45, y + 60, e[2] - 10]), dreh(z=0), 2.0)
    return {}
