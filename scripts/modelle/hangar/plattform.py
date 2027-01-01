"""Plattform für M-Schiffe: schwerer Ring im großen Dock, in der Mitte eine Hebebühne mit tiefem Schacht.

Gebaut in echten Metern (Mitte der Hebebühne = Ursprung, Deck bei z = 0, +y zur Ausfahrt des Docks), abgelegt in
Hallenmaßen: geteilt durch G. So steht ein 150-Meter-Schiff im Spiel genauso groß auf der Scheibe wie ein Jäger in der Bucht,
und Kamera, Schatten und Spiegelung brauchen keine eigenen Zahlen.
"""
import numpy as np
from formen import Bau, dreh, kurve
from bucht import AMBER, KALT, WARM, ROT, KRALLE, ROST, lampe, leute

G = 4.7                      # so viele Meter sind eine Längeneinheit
Z = np.random.default_rng(5)
INNEN, AUSSEN = 90.0, 124.0  # Deckring
TIEF = 104.0                 # Schacht unter der Scheibe
DREHUNG = -25.0              # Blickrichtung der Plattform gegen die der Jägerbucht (dock.PLATZ + dock.WINKEL), Grad nach links
KRALLEN = (-47.0, 62.0, -125.0)  # Standorte der Krallen mit den Strahlern
WAND = 115.0                 # Richtung des Auslegers zur Dockwand, Grad ab +y im Uhrzeigersinn


def ort(r, az, z=0.0):
    """Punkt auf dem Ring: Halbmesser, Richtung (Grad ab +y im Uhrzeigersinn), Höhe"""
    a = np.radians(az); return np.array([r * np.sin(a), r * np.cos(a), z])


def drz(az): return dreh(z=-az)  # +y zeigt danach nach außen


def verkleinert(b):
    for p in b.t.values(): p['v'] = [np.asarray(v) / G for v in p['v']]
    return b


def kralle(b, az, gr=1.0, licht=1.0):
    """Riesige Kralle am Rand: Panzerplatten, Lichtkerben, Strahler, Spitze über dem Deck."""
    R = drz(az); n = 46
    k = kurve([(116, -30), (131, 2), (142, 34), (141, 66), (127, 92), (99, 109)], n); k = np.column_stack([(k[:, 0] - 116) * gr + 116, k[:, 1] * np.where(k[:, 1] > 0, gr, 1)])
    t = np.gradient(k, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); q = np.stack([-t[:, 1], t[:, 0]], 1)  # q zeigt nach innen
    u = np.linspace(0, 1, n); h = np.interp(u, [0, .25, .7, 1], [11, 9.5, 6, .7]) * gr; w = np.interp(u, [0, .25, .7, 1], [9, 7.5, 4.6, .5]) * gr
    def quer(i, f=1.0, ab=0.0):
        e = [(1.25, 0), (.25, 1), (-.75, .8), (-1, 0), (-.75, -.8), (.25, -1)]; return np.array([R @ np.array([y * (w[i] + ab) * f, *(k[i] + q[i] * (x * h[i] * f + ab * np.sign(x)))]) for x, y in e])
    b.schlauch('metall', [quer(i) for i in range(n)], ton=.75, gross=True, skala=2)
    for a, e, s in ((9, 15, 0), (16, 21, 1), (22, 28, 0), (29, 33, 1), (34, 41, 0)):  # Panzerplatten, zur Spitze schmaler
        b.schlauch('lack' if not s else 'metall', [quer(i, 1.0 - .18 * (i == e), .9 * gr) for i in range(a, e + 1)], ton=1.05 if not s else .9, gross=True, skala=2)
    for v in (1, -1):
        for a, e in ((8, 15), (16, 27), (29, 40)):
            b.rohr('licht', [R @ np.array([v * (w[i] + 1.1 * gr) * 1.0, *(k[i] + q[i] * (.25 * h[i] + 1.3 * gr))]) for i in range(a, e + 1)], .34 * gr, 6, ton=np.array(AMBER) * 11 * licht)
    # Strahlerbänke auf der Innenseite: Gehäuse zwischen zwei Wangen, schmaler als die Kralle
    for i, m in ((24, 3), (36, 2)):
        nach = R @ np.array([0, *q[i]]); hoch = R @ np.array([0, *t[i]]); quer_ = np.cross(hoch, nach); g = 2 * w[i] / m * .84; W = np.stack([quer_, -nach, hoch], 1); c = R @ np.array([0, *(k[i] + q[i] * (1.25 * h[i] + 1.5 * gr))])
        b.kasten('metall', c, (2 * w[i] + .8, 3.4 * gr, g + 1.4), .5, W, ton=.5); b.kasten('lack', c - nach * .9 * gr, (2 * w[i] + 2.2, 2.6 * gr, g + 2.6), .6, W, ton=.95)
        for j in range(m): lampe(b, c + W @ np.array([(j - (m - 1) / 2) * 2 * w[i] / m, -1.75 * gr, 0]), (g * .82, .3, g * .82), WARM, 60 * licht, W)
    for v in (-1, 1):  # Fuß: Streben in den Ring, Wartungstreppe
        b.rohr('metall', [R @ np.array([v * 15 * gr, 112, 1]), R @ np.array([v * 8 * gr, 133 + 4 * gr, 26 * gr])], [2.2, 1.6], 8, ton=.7, glatt=False); b.saeule('lack', R @ np.array([v * 15 * gr, 112, .6]), 3.4, 2.0, 12, ton=.9)


def deck(b):
    """Ring rund um die Hebebühne: Glutrinne, Kranz aus roten Stücken wie in der Jägerbucht, Plattenfeld, Randlichter, Geländer"""
    b.ring('licht', (0, 0, -.9), 90.0, 92.6, .15, 144, ton=np.array(AMBER) * 7)
    b.ring('metall', (0, 0, -3), 92.6, 97.0, 4.2, 144, gross=True, ton=.7, skala=2)
    for k in range(48):
        b.ring('lack' if k % 2 else 'metall', (0, 0, -3), 97.4, 106.6, 5.0 if k % 2 else 4.2, 6, k * 7.5 + .5, k * 7.5 + 7.0, gross=True, ton=1.0 if k % 2 else .9, skala=2)
        if k % 2 == 0: p = ort(102, k * 7.5 + 3.75, 1.3); lampe(b, p, (4.6, .8, .3), AMBER, 16, drz(k * 7.5 + 3.75))
    for r0, r1, n, v in ((107, 113.4, 72, 0), (113.8, 120.6, 60, 3)):  # Plattenfeld, leicht verschieden getönt
        for k in range(n): b.ring('boden', (0, 0, -3), r0, r1, 3.0 + .12 * (k * 7 % 3), 4, k * 360 / n + v + .12, (k + 1) * 360 / n + v - .12, gross=True, ton=(1.5, 1.25, 1.38)[k * 5 % 3], skala=1.6, fase=.1)
    b.ring('metall', (0, 0, -7), 90.4, 122.0, 4.2, 144, gross=True, ton=.5, skala=2)
    for k in range(36):  # Randpanzer, Lichter, Geländer
        if abs((k * 10 + 5 - WAND + 180) % 360 - 180) < 14: continue
        b.ring('lack' if k % 3 else 'metall', (0, 0, -9), 121, 126, 9.6, 5, 90 - k * 10 - 9.6, 90 - k * 10 - .4, gross=True, ton=.95, skala=2, fase=.6)
        for d in (2.5, 7.5): lampe(b, ort(124.2, k * 10 + d, .8), (3.0, 1.1, .5), KALT, 34, drz(k * 10 + d))
        for d in np.arange(0, 10, 1.25): b.kasten('metall', ort(119.9, k * 10 + d, .75), (.16, .16, 1.5), .03, ton=1.3)
        a = np.linspace(k * 10, k * 10 + 10, 5)
        for z in (1.45, .85): b.rohr('gelb' if z > 1 else 'metall', [ort(119.9, w, z) for w in a], .1, 5, ton=1.2)
    for az in range(0, 360, 15):  # Markierungen
        if az % 45: b.platte('zeichen', [(-.3, 107.6), (.3, 107.6), (.3, 112.8), (-.3, 112.8)], .03, (0, 0, .14), drz(az), fase=.004, ton=(.9, .55, .18))
        else:
            for x in (-2.2, 0, 2.2): b.platte('zeichen', [(x + p[0] * .55 - .6, 107.6 + p[1] * .38) for p in KRALLE], .03, (0, 0, .14), drz(az), fase=.004, ton=(.95, .16, .08))


def unterbau(b):
    for k in range(24):
        R = drz(k * 15 + 7.5); M = R @ np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]]); b.platte('metall', [(93, -6.5), (122, -6.5), (122, -10), (112, -22), (97, -34), (93, -34)], 3.0, R @ np.array([-1.5, 0, 0]), M, fase=.3, ton=.7, gross=True, skala=2)
        lampe(b, R @ np.array([0, 112, -19]), (.8, 3.0, .6), AMBER, 14, R @ dreh(x=42))


def trommel(b):
    """Schacht von außen: gerippte Trommel, die unter dem Ring hängt"""
    for z0, z1, r in ((-9, -38, 95.5), (-39.5, -70, 94), (-71.5, -TIEF, 92)):
        b.ring('wand', (0, 0, z1), r - 3, r, z0 - z1, 72, gross=True, ton=.8, skala=2.4, fase=.6)
    for z in (-38.7, -70.7): b.ring('licht', (0, 0, z - .45), 92, 94.1, .9, 96, ton=np.array(AMBER) * 9)
    for k in range(18):
        R = drz(k * 20 + 10); b.kasten('lack' if k % 3 == 0 else 'metall', R @ np.array([0, 96.5, -56]), (5.2, 5.0, 88), 1.2, R, ton=.8, gross=True, skala=2)
        if k % 3 == 1: lampe(b, R @ np.array([0, 99.2, -50]), (.9, .4, 42), KALT, 9, R)
    for z, rr in ((-16, 95.5), (-24, 95.5), (-31, 95.5), (-47, 94), (-55, 94), (-63, 94), (-79, 92), (-88, 92)):  # Fenster und Luken: zeigen die Größe
        for k in range(150):
            if Z.random() < .34 and abs((k * 2.4) % 20 - 10) > 2.2: lampe(b, ort(rr + .05, k * 2.4, z + Z.uniform(-.6, .6)), (1.5, .3, 1.0), WARM if Z.random() < .8 else KALT, Z.uniform(4, 13), drz(k * 2.4))
    b.saeule('metall', (0, 0, -TIEF - 16), (38, 92), 16, 48, ton=.6, gross=True, skala=2); b.saeule('lack', (0, 0, -TIEF - 42), (9, 30), 26, 16, ton=.8, gross=True, skala=2)
    b.saeule('licht', (0, 0, -TIEF - 44.5), 5, 2.4, 24, ton=np.array(ROT) * 14)
    for k in range(6):  # Fangzähne unten
        R = drz(k * 60); b.rohr('metall', [R @ np.array(p) for p in ((0, 80, -TIEF - 2), (0, 86, -TIEF - 24), (0, 66, -TIEF - 52), (0, 44, -TIEF - 66))], [8, 7, 4, .6], 6, glatt=False, ton=.8, gross=True, skala=2)


def ausleger(b):
    """Gitterarm zur Dockwand mit Fahrbahn; an seinem Fuß der Leitstand"""
    R = drz(WAND); L0, L1 = 116, 545; w, h = 17, 30; q = lambda x, y, z: R @ np.array([x, y, z])
    b.kasten('boden', q(0, (L0 + L1) / 2, -1.4), (26, L1 - L0, 2.4), .3, R, gross=True, skala=2, ton=1.1); b.kasten('metall', q(0, (L0 + L1) / 2, -4.2), (20, L1 - L0, 3.2), .4, R, gross=True, ton=.5, skala=2)
    for s in (-1, 1):
        for x, z, r in ((w, -4, 2.3), (w * .55, -h, 2.0)): b.rohr('metall', [q(s * x, y, z) for y in np.linspace(L0, L1, 12)], r, 8, ton=.75, gross=True, skala=2)
        n = 20; y = np.linspace(L0 + 4, L1, n + 1)
        for i in range(n):
            for a, e in (((w, -4), (w * .55, -h)), ((w * .55, -h), (w, -4))) if i % 2 == 0 else (((w * .55, -h), (w, -4)),):
                if i % 2 == 0 and a[0] != w: continue
                b.rohr('metall', [q(s * a[0], y[i], a[1]), q(s * e[0], y[i + 1], e[1])], 1.1, 6, ton=.7, skala=2)
            b.rohr('metall', [q(s * w * .55, y[i], -h), q(0, y[i], -5)], .8, 6, ton=.6)
            lampe(b, q(s * 12.4, y[i], .2), (.7, 2.6, .5), AMBER if i % 2 else KALT, 26, R)
            b.kasten('lack', q(s * w, y[i], -4), (5.6, 3.2, 5.6), .5, R, ton=.9, skala=2)
        for z in (1.1, .6): b.rohr('gelb' if z > 1 else 'metall', [q(s * 12.9, a, z) for a in np.linspace(L0 + 6, L1, 20)], .11, 5, ton=1.1)
    for k, a in enumerate(np.arange(L0 + 60, L1 - 20, 62)):  # Lastwagen auf der Fahrbahn
        s = -1 if k % 2 else 1; wagen(b, q(s * 5.5, a, 0), -WAND + (0 if s > 0 else 180), k % 3)
    # Leitstand: gestaffelter Turm mit Fensterreihen
    c = lambda x, y, z: q(x, y + 133, z)
    b.kasten('wand', c(29, -6, 7), (26, 22, 18), .8, R, gross=True, ton=.9, skala=1.6); b.kasten('lack', c(29, -6, 17.5), (28, 24, 3), .7, R, gross=True, skala=1.6)
    b.kasten('wand', c(31, -6, 27), (17, 16, 17), .7, R, gross=True, ton=.8, skala=1.6); b.kasten('metall', c(31, -7, 37), (22, 22, 4), .9, R, gross=True, ton=.7, skala=1.6); b.kasten('lack', c(31, -7, 43.5), (20, 20, 2.2), .6, R, skala=1.6)
    b.kasten('metall', c(31, -7, 40.4), (18, 18, 4.2), .3, R, ton=.2)
    for v, (gx, gy) in (((0, -1), (17.4, .1)), ((0, 1), (17.4, .1)), ((1, 0), (.1, 17.4)), ((-1, 0), (.1, 17.4))): lampe(b, c(31 + v[0] * 9.05, -7 + v[1] * 9.05, 40.4), (max(gx, .12), max(gy, .12), 2.3), WARM, 7, R)
    for z, hoch in ((4, 9), (9.5, 9), (14, 9), (22, 7), (27, 7), (32, 7)):
        gx, gy, mx = (26, 22, 29) if z < 18 else (17, 16, 31)
        for s in (-1, 1):
            for j in range(hoch):
                if Z.random() < .78: lampe(b, c(mx + s * (gx / 2 + .03), -6 + (j - (hoch - 1) / 2) * gy / hoch * .95, z), (.12, 1.3, 1.0), WARM if Z.random() < .8 else KALT, Z.uniform(4, 12), R)
                if Z.random() < .78: lampe(b, c(mx + (j - (hoch - 1) / 2) * gx / hoch * .95, -6 + s * (gy / 2 + .03), z), (1.5, .12, 1.0), WARM if Z.random() < .8 else KALT, Z.uniform(4, 12), R)
    b.rohr('metall', [c(35, -3, 44), c(35, -3, 66)], [.7, .2], 6, ton=.9); lampe(b, c(35, -3, 66.4), (.8, .8, .8), ROT, 30); b.ring('metall', c(27, -10, 45), 3.0, 3.6, .6, 20, ton=1.1, R=R @ dreh(x=35)); b.saeule('metall', c(27, -10, 44), .7, 3, 8)
    for s in (-1, 1): b.platte('lack', [(0, 0), (34, 0), (34, -10), (0, -34)], 5, q(s * 15 - 2.5, 88 + 30, -8), R @ np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]]), fase=.5, gross=True, ton=.9, skala=2)


def wagen(b, p, w, art=0):
    """Kleine Fahrzeuge: 0 Zugmaschine mit Kisten, 1 Tankwagen, 2 Hubwagen"""
    R = dreh(z=w); q = lambda *a: np.asarray(p) + R @ np.array(a, float)
    b.kasten('gelb', q(0, 3.0, 1.35), (2.6, 2.6, 1.9), .25, R, skala=.6); b.kasten('metall', q(0, 3.7, 1.75), (2.2, 1.3, .9), .1, R, ton=.15); b.kasten('metall', q(0, -1.0, .75), (2.6, 9.6, .5), .1, R, ton=.5)
    for s in (-1, 1):
        for y in (3, -1.2, -4.4): b.saeule('metall', q(s * 1.35 - (.25 if s > 0 else -.25) * 0 - .25, y, .62), .62, .5, 12, R=R @ dreh(y=90), ton=.2)
        lampe(b, q(s * .9, 4.34, 1.0), (.5, .1, .28), WARM, 60, R); lampe(b, q(s * 1.0, -5.84, .9), (.4, .08, .2), ROT, 22, R)
    if art == 0:
        for y in (-3.9, -1.0): b.kasten('lack' if y < -2 else 'wand', q(0, y, 2.1), (2.4, 2.6, 2.2), .12, R, skala=.5, ton=1.1)
    elif art == 1: b.saeule('metall', q(0, -5.4, 2.3), 1.3, 7, 18, R=R @ dreh(x=-90), glatt=True, ton=1.3); b.ring('lack', q(0, -3.6, 2.3), 1.28, 1.42, .5, 18, R=R @ dreh(x=-90))
    else:
        b.rohr('metall', [q(0, -4.6, 1), q(0, .6, 5.2)], [.5, .35], 6, ton=.8, glatt=False); b.kasten('gelb', q(0, .6, 5.9), (2.2, 2.2, 1.2), .1, R, skala=.5)
    lampe(b, q(0, 2.6, 2.45), (1.2, .3, .25), AMBER, 40, R)


def geraet(b):
    """Was auf dem Ring herumsteht: Container, Tanks, Raketengestelle, Lichtmasten, Menschen"""
    def container(az, r, n, hoch):
        for i in range(n):
            for h in range(hoch - (i % 2)):
                b.kasten(('lack', 'wand', 'metall')[(i * 3 + h * 2 + int(az)) % 3], ort(r, az + i * 1.75, 1.4 + h * 2.75) , (2.6, 8.4, 2.6), .14, drz(az + i * 1.75 + Z.uniform(-1, 1)), ton=Z.uniform(.75, 1.25), skala=.8)
    for az, r, n, h in ((-34, 113, 5, 3), (-22, 115, 3, 2), (62, 113, 6, 3), (150, 113, 5, 3), (-118, 114, 7, 3), (-150, 113, 4, 2), (200, 114, 5, 2), (-75, 113, 4, 3)): container(az, r, n, h)
    for az in (-64, -58, 84, 168, -135):  # stehende Tanks
        b.saeule('lack' if az % 4 else 'metall', ort(115, az, 0), 2.9, 10.5, 22, glatt=True, fase=.7, ton=1.0); b.ring('metall', ort(115, az, 3), 2.86, 3.1, .5, 22, ton=.6); b.ring('metall', ort(115, az, 7.4), 2.86, 3.1, .5, 22, ton=.6)
        b.rohr('metall', [ort(115, az, 10.4), ort(115, az, 12), ort(111, az, 12.6), ort(109.5, az, 8), ort(109.5, az, .2)], .35, 7, ton=ROST)
    for az in (8, 72, 132, 188, 248, 308):  # Lichtmasten
        p = ort(117.6, az); R = drz(az); b.saeule('lack', p, 1.5, 1.4, 10, ton=.8); b.rohr('metall', [p + [0, 0, 1], p + [0, 0, 21], p + [0, 0, 21] + R @ np.array([0, -3, 2])], [.55, .4, .3], 7, ton=.9); k = p + [0, 0, 22.6] + R @ np.array([0, -4.2, .4]); W = R @ dreh(x=-52)
        b.kasten('metall', k, (7.2, 1.0, 2.6), .2, W, ton=.4)
        for x in (-2.3, 0, 2.3): lampe(b, k + W @ np.array([x, -.56, 0]), (1.9, .12, 1.9), WARM, 90, W)
        lampe(b, p + [0, 0, 21.8], (.5, .5, .5), ROT, 30)
    for az, r, w, a in ((14, 110, 80, 0), (-12, 116, 262, 1), (-44, 109.5, 94, 2), (48, 109.5, 70, 1), (100, 110, 15, 0), (178, 109.5, 88, 2), (222, 117, 60, 0), (-96, 110, 180, 1)): wagen(b, ort(r, az), w - az, a)
    wer = []
    for az, r, n in ((3, 110, 3), (17, 117, 2), (-9, 109, 4), (-27, 109, 3), (40, 112, 3), (-50, 116, 2), (57, 109, 3), (95, 112, 4), (125, 110, 3), (160, 109, 3), (195, 112, 4), (-110, 109, 3), (-140, 110, 3), (-85, 116, 2)):
        for _ in range(n): p = ort(r + Z.uniform(-1.6, 1.6), az + Z.uniform(-1.3, 1.3)); wer.append((p[0], p[1], .1, Z.uniform(0, 360), int(Z.integers(0, 2))))
    leute(b, wer)


def landeplatz(b, az=26.0):
    """Vorspringender Platz für einen Jäger: zeigt, wie groß ein M-Schiff ist"""
    R = drz(az); q = lambda x, y, z: R @ np.array([x, y, z])
    b.platte('boden', [(-25, 118), (25, 118), (25, 146), (14, 160), (-14, 160), (-25, 146)], 3.0, (0, 0, -2.86), R, fase=.3, gross=True, skala=1.6, ton=1.35); b.platte('metall', [(-22, 118), (22, 118), (22, 144), (12, 157), (-12, 157), (-22, 144)], 5, (0, 0, -7.9), R, fase=.5, ton=.5, gross=True, skala=2)
    c = q(0, 138, .16); b.ring('zeichen', c, 15.2, 16.0, .03, 64, fase=.004, ton=(.9, .55, .18)); b.ring('licht', c, 17.0, 17.35, .12, 64, ton=np.array(AMBER) * 16)
    for s in (-1, 1):
        for y in np.arange(121, 147, 4.2): lampe(b, q(s * 24.2, y, .5), (.8, 1.6, .5), KALT, 30, R)
        for v in np.linspace(.12, .88, 4): lampe(b, q(s * (24.4 - 10.6 * v), 146.2 + 13.4 * v, .5), (1.2, 1.2, .5), KALT, 30, R)
        b.rohr('metall', [q(s * 16, 146, -6), q(s * 12, 118, -26)], [2.4, 3.4], 8, ton=.7, glatt=False)
    b.platte('zeichen', [(p[0] * 1.1 - 1.1, 125 + p[1] * .5) for p in KRALLE], .03, (0, 0, .15), R, fase=.004, ton=(.95, .16, .08))
    for s in (-1, 1):  # Auflager für den Jäger, der im Spiel hier landet
        for y in (132.5, 143): b.kasten('lack', q(s * 2.6, y, .9), (1.5, 2.4, 1.6), .3, R, skala=.6); b.kasten('stoff', q(s * 2.6, y, 1.78), (1.7, 2.6, .2), .05, R, ton=.2); lampe(b, q(s * 3.4, y, 1.0), (.1, 1.2, .25), AMBER, 30, R)
    leute(b, [(*q(-17, 131, .14)[:2], .14, 60, 1), (*q(-18.5, 133, .14)[:2], .14, 100, 0), (*q(15.5, 126, .14)[:2], .14, 330, 1)]); wagen(b, q(-19.5, 142, .14), -az + 12, 0)


def baue():
    """Zwei Teile: oben alles, was sich im Boden spiegelt; unten der Rest (Trommel und Träger unter dem Ring)"""
    b, u = Bau(), Bau(); deck(b); unterbau(u); trommel(u); ausleger(b); landeplatz(b); geraet(b)
    for az in KRALLEN: kralle(b, az)
    return {'': verkleinert(b), 'unten': verkleinert(u)}


def paar(treffer, x0, y0, weit=16):
    """Griffstelle links und rechts unter dem Rumpf in der Nähe von (x0, y0), möglichst eben"""
    best = None
    for dx in np.arange(-weit, weit + .1, 2):
        for dy in np.arange(-weit, weit + .1, 2):
            x, y = x0 + dx, y0 + dy; h = [treffer(s * x + u, y + v)[0] for s in (-1, 1) for u, v in ((0, 0), (2.6, 0), (-2.6, 0), (0, 2.6), (0, -2.6))]
            if x < 5 or any(q is None for q in h): continue
            m = np.hypot(dx, dy) + 2.5 * np.ptp(h)
            if best is None or m < best[0]: best = (m, x, y)
    return best and best[1:]


def scheibe(treffer, name=''):
    """Hebebühne mit Halteklauen, Gerüsten und Schläuchen für ein Schiff. treffer(x, y) in Metern: Höhe der Schiffsunterseite"""
    b = Bau(); H = 1.5
    b.saeule('metall', (0, 0, -2.4), 89.3, 2.6, 144, ton=.35, skala=2)
    def feld(stoff, r0, r1, n, luecke, h, ton, vers=0.0, skala=1.6):
        for k in range(n): b.ring(stoff, (0, 0, .1), r0, r1, h, max(4, int(60 / n) + 2), k * 360 / n + luecke / 2 + vers, (k + 1) * 360 / n - luecke / 2 + vers, ton=ton[k * 5 % len(ton)], fase=.12, skala=skala)
    for r0, r1, n, h in ((82, 89, 72, 1.4), (74.9, 81.6, 60, 1.4), (62, 72.9, 48, 1.4), (50.4, 61.6, 40, 1.4), (37, 48, 32, 1.4), (25, 36.6, 20, 1.4)): feld('boden', r0, r1, n, 26 / r1, h, (1.5, 1.2, 1.38, 1.3), vers=r0 * 3.1)
    feld('lack', 15, 22.8, 12, 3, 2.2, (1.0, .9))
    for r, k in ((73.9, 8), (49.2, 8), (23.9, 10)): b.ring('licht', (0, 0, .9), r - .55, r + .55, .7, 144, ton=np.array(AMBER) * k)
    for k in range(180):
        if k % 2 and k % 30 > 4: b.platte('zeichen', [(85.6, -1.3), (88.2, .1), (88.2, 1.3), (85.6, -.1)], .03, (0, 0, H + .02), dreh(z=k * 2), fase=.004, ton=(.9, .52, .14))
    for s in (-1, 1):
        for x, g in ((4.6, 1.5), (11.5, 1.25)): b.platte('zeichen', [(s * (x + p[0] * g), 51.6 + p[1] * g * .62) for p in KRALLE], .03, (0, 0, H + .02), fase=.004, ton=(.95, .16, .08))
    for k in range(24): lampe(b, ort(67.5, k * 15 + 7.5, H + .1), (1.5, .5, .2), KALT if k % 2 else AMBER, 18, drz(k * 15 + 7.5))
    b.saeule('metall', (0, 0, H), (14, 11), 3, 32, ton=.7, skala=1.6); b.saeule('wand', (0, 0, H + 3), 7.5, 2.4, 24, ton=.9)
    for k in range(6): lampe(b, ort(12.3, k * 60, H + 2), (2.2, .4, .5), KALT, 12, drz(k * 60))
    # Halteklauen: drei Paare mit Kolben, unter dem Rumpf drei Finger
    stellen = [p for p in (paar(treffer, *q) for q in ((20, 42), (26, -4), (22, -46))) if p]; print(name, 'Klauen', stellen)
    for x, y in stellen:
        for s in (-1, 1):
            z = treffer(s * x, y)[0]; k = np.array([s * x, y, z]); f = np.array([s * (x + 17), y * 1.12, H]); w = np.degrees(np.arctan2(k[1] - f[1], k[0] - f[0])); R = dreh(z=w)
            b.kasten('lack', f + [0, 0, 1.3], (14, 10, 2.8), .8, R, skala=1.6); b.kasten('metall', f + [0, 0, 3.3], (8, 5.6, 2.2), .5, R, ton=.6)
            g = f + R @ np.array([-4.2, 0, 0]) + [0, 0, z * .62]
            for v in (-2, 2):
                o = R @ np.array([0, v, 0]); b.rohr('metall', [f + o + [0, 0, 3.4], f * .5 + g * .5 + o + [0, 0, 1], g + o], [1.9, 1.65, 1.5], 10, glatt=False, ton=.9)
                b.rohr('wand', [f + o * .5 + R @ np.array([3.4, 0, 3.4]), g * .45 + k * .55 + o * .5 - [0, 0, 2.6]], [1.0, .62], 10, ton=1.9)
            b.saeule('lack', g + R @ np.array([0, 3.6, 0]), 2.5, 7.2, 20, R=R @ dreh(x=90), ton=1.0); e = k - [0, 0, 2.2]
            b.rohr('metall', [g, g * .45 + e * .55 + [0, 0, .7], e], [2.4, 2.0, 2.3], 8, glatt=False, ton=.8)
            b.saeule('metall', k - [0, 0, 3.0], (2.2, 3.6), 2.2, 14, ton=.6); b.saeule('stoff', k - [0, 0, .85], 3.3, .8, 18, ton=.2)
            for q in range(3):
                A = dreh(z=w + q * 120 + 60); b.rohr('lack', [k + A @ np.array(p) for p in ((2, 0, -2.6), (4.5, 0, -1.4), (5.0, 0, .1))], [1.0, .8, .28], 6, glatt=False, ton=1.0)
            lampe(b, e + R @ np.array([-2.4, 0, -.5]), (.4, 1.8, .5), ROT, 14, R); lampe(b, f + R @ np.array([0, -4.3, 1.4]), (5, .15, .5), AMBER, 16, R); lampe(b, f + R @ np.array([0, 4.3, 1.4]), (5, .15, .5), AMBER, 16, R)
            leiter(b, f + R @ np.array([6.2, 1.5, 0]), 3.9, R)
    # Gerüsttürme neben dem Schiff, mit Leuten und Schweißplatz
    def geruest(x, y, h, w):
        R = dreh(z=w); q = lambda a, c, z: np.array([x, y, H]) + R @ np.array([a, c, z])
        for a in (-2, 2):
            for c in (-3.4, 3.4): b.rohr('metall', [q(a, c, 0), q(a, c, h + 1.3)], .16, 6, ton=1.2)
        n = int(h // 3)
        for k in range(1, n + 1):
            z = h * k / n; b.kasten('metall', q(0, 0, z), (4.4, 7.2, .2), .04, R, ton=1.1)
            for c in (-3.5, 3.5): b.rohr('gelb', [q(-2, c, z + 1.1), q(2, c, z + 1.1)], .07, 5)
            b.rohr('gelb', [q(2.05, -3.5, z + 1.1), q(2.05, 3.5, z + 1.1)], .07, 5)
            for a in (-2, 2): b.rohr('metall', [q(a, -3.4, z - h / n), q(a, 3.4, z)], .07, 5, ton=1.0)
            lampe(b, q(0, 0, z - .22), (2.4, .3, .1), WARM, 45, R)
        p = [q(Z.uniform(-1, 1), Z.uniform(-2.5, 2.5), h * k / n + .1) for k in range(1, n + 1) for _ in range(1 + k % 2)]; leute(b, [(*v, Z.uniform(0, 360), int(Z.integers(0, 2))) for v in p])
    for x, y, h, w in ((34, 30, 15, 12), (-36, -24, 12, 186), (38, -40, 12, -8)):
        z = min((v for v in (treffer(x + a, y + c)[0] for a in (-3, 0, 3) for c in (-4, 0, 4)) if v is not None), default=None); geruest(x, y, h if z is None else max(3.1, min(h, z - 3.4)), w)
    # Schläuche und Kabel vom Boden zum Bauch, Wagen und Leute darunter
    for x, y, c in ((-4, 9, .25), (4, 6, .9), (1.5, -12, .5), (-2, -22, ROST), (5, 24, .3)):
        z = treffer(x, y)[0]
        if z is None: continue
        b.rohr('metall', kurve([(x * 1.6, y * .7, H + 3.5), (x * 2.6, y * .9, H + 3.2), (x * 2.2, y, (z + H) / 2), (x, y, z - 1.2), (x, y, z + .2)], 18), .55, 9, ton=c); b.saeule('metall', (x, y, z - 1.2), 1.1, 1.3, 14, ton=1.2)
    for x, y, w, a in ((-50, 12, 30, 0), (47, 8, 200, 1), (-44, 48, 120, 2), (50, -58, 300, 0), (-20, -72, 75, 1), (16, 66, 250, 2)): wagen(b, (x, y, H), w, a)
    wer = []
    for x, y, n in ((-46, 16, 3), (43, 12, 3), (12, 10, 3), (-13, -6, 2), (-9, 52, 3), (28, 62, 2), (-34, -50, 4), (30, -68, 3), (8, -60, 2), (-60, -14, 2), (62, 26, 2), (-22, 30, 2)):
        for _ in range(n): wer.append((x + Z.uniform(-2, 2), y + Z.uniform(-2, 2), H, Z.uniform(0, 360), int(Z.integers(0, 2))))
    leute(b, wer)
    for x, y in ((-56, 30), (-54.5, 33), (55, -20), (53, -23), (-40, 62), (36, 52)): b.kasten('wand' if x > 0 else 'lack', (x, y, H + 1.1), (2.4, 3.4, 2.2), .12, dreh(z=Z.uniform(0, 90)), skala=.5)
    return verkleinert(b)


def leiter(b, p, h, R):
    for s in (-.4, .4): b.rohr('gelb', [p + R @ np.array([0, s, 0]), p + R @ np.array([0, s, h])], .07, 5)
    for z in np.arange(.4, h, .45): b.rohr('gelb', [p + R @ np.array([0, -.4, z]), p + R @ np.array([0, .4, z])], .05, 5)
