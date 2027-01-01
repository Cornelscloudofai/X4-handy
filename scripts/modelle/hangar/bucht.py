"""Jägerbucht: in den Fels geschlagene Halle der Split für S-Schiffe. baue() liefert einen gefüllten Baukasten (formen.Bau).

Mitte der Drehscheibe = Ursprung, Tor bei y = +52, Schmiede bei y = -56, Scheitel rund 52 m hoch.
"""
import numpy as np
from formen import Bau, dreh, kurve

Z = np.random.default_rng(11)
RIPPEN = [-46, -30, -14, 2, 18, 34]
PROFIL = [(33, 0), (37.5, 10), (39, 21), (35.5, 33), (26, 43.5), (12.5, 50), (3.0, 52)]  # Innenkante einer Rippe, rechte Seite
GRAU, DUNKEL, ROST = 1.0, 0.55, (1.25, 0.72, 0.5)
AMBER, KALT, WARM, ROT = (1.0, 0.42, 0.10), (0.35, 0.85, 1.0), (1.0, 0.80, 0.58), (1.0, 0.07, 0.03)


_K = kurve(PROFIL, 200); _N = np.gradient(_K, axis=0); _N = np.stack([_N[:, 1], -_N[:, 0]], 1) / np.linalg.norm(_N, axis=1, keepdims=True); _S = np.linspace(0, 1, 200)


def profil(t, aussen=0.0):
    """Punkt(e) auf dem Hallenquerschnitt: t 0 (Boden) bis 1 (Scheitel), um aussen nach außen versetzt."""
    q = _K + _N * aussen
    return np.stack([np.interp(t, _S, q[:, 0]), np.interp(t, _S, q[:, 1])], -1)


def lampe(b, mitte, gr, farbe, kraft, R=None):
    """Leuchtkörper; Kraft steht im Farbton (wird beim Rechnen als Licht gelesen)."""
    b.kasten('licht', mitte, gr, 0.02, R=R, ton=np.array(farbe) * kraft)


def rippe(b, y, kraft=1.0, tor=False):
    """Krallenbogen mit Panzerplatten und Lichtleiste."""
    n = 40; t = np.linspace(0, 1, n); breit = np.interp(t, [0, 0.3, 1], [3.6, 2.8, 1.8]) * (1.25 if tor else 1); tief = np.interp(t, [0, 0.25, 1], [5.2, 3.4, 2.4])
    for s in (1, -1):
        i, a = profil(t), np.stack([profil(w, d) for w, d in zip(t, tief)])
        # zwei Dornen: die Innenkante springt spitz nach innen
        sporn = np.zeros(n)
        for m, h in ((0.36, 2.6), (0.70, 2.0)):
            sporn += np.where(t < m, np.clip(1 - (m - t) / 0.13, 0, 1) ** 1.7, np.clip(1 - (t - m) / 0.02, 0, 1)) * h
        j = np.stack([profil(w, -d) for w, d in zip(t, sporn)])
        ringe = []
        for k in range(n):
            h, f = breit[k] / 2, 0.35
            q = [(j[k], -h + f), (j[k], h - f), (j[k] * 0.9 + a[k] * 0.1, h), (a[k], h), (a[k], -h), (j[k] * 0.9 + a[k] * 0.1, -h)]
            ringe.append([(s * p[0], y + w, p[1]) for p, w in q][::s])
        b.schlauch('metall', ringe, ton=0.8, gross=True)
        # Panzerplatten auf der Innenseite, mit Lücken; rot, oben spitz zulaufend
        for u, o, r in ((0.02, 0.15, 1), (0.165, 0.325, 1), (0.40, 0.52, 1), (0.54, 0.665, 1), (0.73, 0.85, 1), (0.865, 0.97, 0)):
            w = np.linspace(u, o, 7); g = np.interp(w, [0, 1], [1.32, 0.8]) * (1.25 if tor else 1) * (1 - 0.35 * np.linspace(0, 1, 7) ** 3)
            sp = np.interp(w, t, sporn); ringe = []
            for k in range(7):
                p0, p1 = profil(w[k], 0.1 - sp[k]), profil(w[k], -0.34 - sp[k])
                ringe.append([(s * p0[0], y - g[k], p0[1]), (s * p1[0], y - g[k] + 0.22, p1[1]), (s * p1[0], y + g[k] - 0.22, p1[1]), (s * p0[0], y + g[k], p0[1])][::-s])
            b.schlauch('lack' if r else 'metall', ringe, ton=1.0, gross=True)
        # Lichtleisten beiderseits in der Kehle
        for v in (-1, 1):
            for u, o in ((0.04, 0.30), (0.42, 0.64), (0.74, 0.94)):
                w = np.linspace(u, o, 9); ringe = []
                for k in range(9):
                    q = profil(w[k], 0.55); h = np.interp(w[k], t, breit) / 2
                    ringe.append([(s * (q[0] + dx), y + v * (h + dy), q[1] + dz) for dx, dz, dy in ((-.14, 0, -.05), (.14, 0, -.05), (.14, 0, .09), (-.14, 0, .09))][::s * v])
                b.schlauch('licht', ringe, ton=np.array(AMBER) * 9 * kraft)
        # Fuß: schwere Schuhe mit Bolzen
        b.kasten('metall', (s * 35.6, y, 1.1), (7.4, breit[0] + 1.6, 2.2), 0.35, ton=0.7, gross=True)
        b.kasten('lack', (s * 34.2, y, 2.5), (4.0, breit[0] + 0.8, 0.9), 0.3, ton=0.9)
        for v in (-1, 1):
            for x in (33.1, 35.2, 37.3): b.saeule('metall', (s * x, y + v * (breit[0] / 2 + 0.5), 2.2), 0.24, 0.3, 8, ton=1.3)


def fels(b, t0=0.17):
    """Roher Fels zwischen den Rippen, oberhalb der Technikwand."""
    nt, ny = 74, 150; t = np.linspace(t0, 1.0, nt); y = np.linspace(-58, 53, ny)
    def rauschen(f, seed):
        g = np.random.default_rng(seed).random((int(f * 1.5) + 4, int(f * 2) + 4)); u, v = np.meshgrid(t * f * 1.5, (y + 58) / 111 * f * 2, indexing='ij')
        i, j = u.astype(int), v.astype(int); a, c = u - i, v - j; a, c = a * a * (3 - 2 * a), c * c * (3 - 2 * c)
        return (g[i, j] * (1 - a) + g[i + 1, j] * a) * (1 - c) + (g[i, j + 1] * (1 - a) + g[i + 1, j + 1] * a) * c
    for s in (1, -1):
        r = sum(rauschen(f, 5 + k * 2 + s) * w for k, (f, w) in enumerate(((5, 3.4), (11, 2.0), (24, 1.0), (52, 0.5))))
        stufe = np.floor(r * 1.6) / 1.6; r = r * 0.45 + stufe * 0.55  # Abbruchkanten
        tief = 1.6 + r * 0.85
        P = np.zeros((nt, ny, 3))
        for i in range(nt):
            for j in range(ny):
                q = profil(t[i], tief[i, j]); P[i, j] = (s * q[0] if i < nt - 1 else 0.0, y[j], q[1])
        b.flaeche('fels', P if s < 0 else P[:, ::-1], gross=True, glatt=True, ton=1.0)


def technik(b, y0, y1, s, art):
    """Wandfeld zwischen zwei Rippen, unten 11 m hoch."""
    L = y1 - y0 - 3.6; m = (y0 + y1) / 2; X = s * 39.6
    b.kasten('wand', (s * 41.2, m, 6.2), (4.0, L + 2, 12.4), 0.2, gross=True)
    b.kasten('metall', (s * 38.9, m, 0.7), (1.6, L, 1.4), 0.2, ton=0.6)
    b.kasten('metall', (s * 38.9, m, 11.6), (1.8, L, 0.9), 0.2, ton=0.7)
    if art == 'tor':
        b.kasten('lack', (s * 39.0, m, 3.6), (1.2, 6.6, 7.2), 0.5, ton=0.8)
        for v in (-1, 1): b.kasten('wand', (s * 38.55, m + v * 1.45, 3.3), (0.8, 2.7, 6.0), 0.25, ton=1.1)
        lampe(b, (s * 38.4, m, 7.55), (0.3, 4.6, 0.28), AMBER, 14)
        for v in (-1, 1): b.kasten('gelb', (s * 38.3, m + v * 3.5, 3.4), (0.5, 0.4, 6.4), 0.08)
    elif art == 'tanks':
        for v in (-4.2, 0, 4.2):
            b.saeule('lack' if v else 'metall', (s * 36.9, m + v, 0.5), 1.7, 7.4, 28, glatt=True, ton=0.95, fase=0.5)
            b.ring('metall', (s * 36.9, m + v, 2.2), 1.66, 1.86, 0.35, 28, ton=0.6); b.ring('metall', (s * 36.9, m + v, 5.9), 1.66, 1.86, 0.35, 28, ton=0.6)
            b.rohr('metall', [(s * 36.9, m + v, 7.9), (s * 36.9, m + v, 9.3), (s * 37.6, m + v, 10.1), (s * 39.2, m + v, 10.2)], 0.3, ton=0.9)
        lampe(b, (s * 37.9, m + 2.1, 9.0), (0.25, 0.25, 1.4), ROT, 7)
    elif art == 'regal':  # Raketenmagazin
        b.kasten('metall', (s * 38.4, m, 5.6), (2.4, 9.6, 9.2), 0.25, ton=0.45)
        for i in range(4):
            for j in range(3):
                c = (s * 37.0, m - 3.3 + i * 2.2, 2.7 + j * 2.7)
                b.ring('metall', c, 0.72, 0.98, 0.5, 20, R=dreh(y=-90 * s), ton=1.1)
                b.saeule('lack', (c[0] + s * 0.4, c[1], c[2]), (0.6, 0.12), 1.3, 18, R=dreh(y=-90 * s), glatt=True, ton=1.2)
        lampe(b, (s * 37.2, m, 10.6), (0.25, 8.4, 0.25), WARM, 9)
    else:  # Maschinen
        for k in range(7):
            g = (Z.uniform(1, 2.6), Z.uniform(1.6, 3.6), Z.uniform(1.4, 3.6)); b.kasten('wand', (s * (39.2 - g[0] / 2), m + Z.uniform(-L / 2 + 2, L / 2 - 2), Z.uniform(1.4, 8.5)), g, 0.16, ton=Z.uniform(0.7, 1.2), skala=0.6)
        for k in range(3): lampe(b, (s * 38.0, m + (k - 1) * 4.2, 10.4), (0.2, 1.6, 0.2), (AMBER, KALT, AMBER)[k], 9)
    for k in range(3):  # Leitungsbündel über der Wand
        z = 13.0 + k * 0.62; b.rohr('metall', [(s * 39.4, y0 + 1, z), (s * 39.4, m, z - 0.05), (s * 39.4, y1 - 1, z)], 0.24, 8, ton=ROST if k == 1 else 0.8)


def steg(b, s):
    """Laufsteg in 15 m Höhe mit Geländer, Lampen darunter."""
    y0, y1, x0, x1 = -52, 46, 34.6, 38.6
    b.kasten('boden', (s * (x0 + x1) / 2, (y0 + y1) / 2, 15.0), (x1 - x0, y1 - y0, 0.3), 0.06, gross=True, skala=0.5, ton=1.3)
    for z, r in ((16.25, 0.055), (15.75, 0.035)): b.rohr('metall', [(s * (x0 + .1), y0, z), (s * (x0 + .1), y1, z)], r, 6, ton=1.5)
    for y in np.arange(y0, y1 + .1, 2.45): b.kasten('metall', (s * (x0 + .1), y, 15.7), (0.09, 0.09, 1.15), 0.02, ton=1.3)
    b.kasten('gelb', (s * (x0 + .02), (y0 + y1) / 2, 15.0), (0.1, y1 - y0, 0.34), 0.03)
    for y in np.arange(-38, 40, 16):  # Kragarme
        b.platte('metall', [(0, 0), (4.4, 0), (4.4, -3.2), (3.4, -3.2), (0, -0.5)], 0.5, (s * 34.8, y + 0.25, 14.85), np.array([[s, 0, 0], [0, 0, -1], [0, 1, 0]]), ton=0.7)
        for v in (-4, 4):
            lampe(b, (s * 36.4, y + v, 14.72), (1.5, 0.28, 0.12), WARM, 75); b.kasten('metall', (s * 36.4, y + v, 14.82), (1.8, 0.5, 0.14), 0.04, ton=0.5)


def fluter(b):
    """Strahler auf dem Steg, die den Fels zwischen den Rippen von unten anleuchten."""
    for s in (-1, 1):
        for k, y in enumerate((-51, -38, -22, -6, 10, 26, 42.5)):
            b.kasten('metall', (s * 37.9, y, 15.45), (1.0, 3.4, 0.6), 0.12, ton=0.5); lampe(b, (s * 37.8, y, 15.8), (0.5, 2.9, 0.12), (1.0, 0.62, 0.34), 130)
    for x in (-5.5, 0, 5.5): b.kasten('metall', (x, -52.2, 19.9), (2.6, 0.9, 0.7), 0.12, ton=0.5); lampe(b, (x, -52.2, 20.3), (2.2, 0.5, 0.1), (1.0, 0.30, 0.16), 120)


def leute(b, punkte):
    """Kleine Figuren für den Maßstab (rund 2 m)."""
    for x, y, z, w, art in punkte:
        R = dreh(z=w); q = lambda dx, dy, dz: np.array([x, y, z]) + R @ np.array([dx, dy, dz]); t = (0.55, 0.45, 0.4) if art else (0.8, 0.35, 0.2)
        for v in (-1, 1):
            b.rohr('metall', [q(v * .13, 0, .05), q(v * .12, .03, .5), q(v * .1, 0, .98)], [.1, .09, .12], 7, ton=0.5)
            b.rohr('metall', [q(v * .27, 0, 1.55), q(v * .36, .05, 1.25), q(v * .28, .26 if art else .05, 1.02)], [.09, .07, .06], 7, ton=t)
        b.rohr('metall', [q(0, 0, .95), q(0, 0, 1.2), q(0, 0, 1.52), q(0, 0, 1.66)], [.19, .18, .26, .1], 9, ton=t)
        b.rohr('metall', [q(0, .0, 1.66), q(0, .01, 1.76), q(0, .0, 1.92), q(0, -.03, 2.0)], [.08, .13, .12, .05], 9, ton=0.7)
        lampe(b, q(0, .13, 1.80), (.16, .03, .05), KALT, 10)


def boden(b):
    n = 48
    x, y = np.meshgrid(np.linspace(-40, 40, 41), np.linspace(-58, 53, 57), indexing='ij')
    P = np.stack([x, y, 0 * x], -1)
    b.flaeche('boden', P.transpose(1, 0, 2)[::1], gross=True)
    # Vertiefung mit Glut rund um die Drehscheibe, Kranz aus roten Stücken
    b.ring('licht', (0, 0, 0.02), 19.15, 19.75, 0.03, 96, ton=np.array(AMBER) * 7)
    b.ring('metall', (0, 0, 0), 19.75, 20.6, 0.45, 96, gross=True, ton=0.7)
    for k in range(24):
        b.ring('lack' if k % 2 else 'metall', (0, 0, 0), 20.7, 23.0, 0.55 if k % 2 else 0.36, 6, k * 15 + 1, k * 15 + 14, gross=True, ton=1.0 if k % 2 else 0.9)
    for k in range(12): lampe(b, (21.85 * np.cos(k * np.pi / 6 + .13), 21.85 * np.sin(k * np.pi / 6 + .13), 0.42), (0.9, 0.22, 0.14), AMBER, 16, dreh(z=np.degrees(k * np.pi / 6 + .13)))
    # Startbahn zum Tor: Leitlichter, Pfeile
    for s in (-1, 1):
        b.kasten('metall', (s * 13.2, 38, 0.12), (0.9, 29, 0.24), 0.08, ton=0.7)
        for y in np.arange(25.5, 53, 3.0): lampe(b, (s * 13.2, y, 0.26), (0.34, 1.3, 0.08), KALT, 14)
    for y in (30, 36.5, 43):
        for s in (-1, 1): b.platte('zeichen', [(0, 0), (4.6, -3.3), (4.6, -2.0), (0, 1.3)], 0.02, (0, y, 0.005), np.diag([s, 1, 1]), fase=0.002, ton=(0.9, 0.55, 0.18))
    for s in (-1, 1):  # Rinnen mit Gittern längs der Halle
        b.kasten('metall', (s * 29.3, -2, 0.03), (1.3, 104, 0.1), 0.03, ton=0.35)
        for y in np.arange(-50, 46, 8.0): lampe(b, (s * 29.3, y, 0.1), (0.3, 2.2, 0.05), AMBER, 5)
    for s in (-1, 1):
        for y0, y1 in ((-54, -24), (24, 50)): b.kasten('zeichen', (s * 27.7, (y0 + y1) / 2, 0.01), (0.35, y1 - y0, 0.02), 0.004, ton=(0.85, 0.5, 0.15))


def decke(b):
    """Kranbahn im Scheitel, Lampenreihen, Kettenkran mit Greifer, Lüftungsrohre."""
    b.kasten('metall', (0, -2, 48.2), (3.4, 108, 2.0), 0.3, gross=True, ton=0.6)
    for s in (-1, 1): b.kasten('lack', (s * 2.2, -2, 47.0), (0.7, 108, 0.7), 0.15, gross=True)
    for y in np.arange(-50, 52, 4.0): b.kasten('metall', (0, y, 47.1), (5.2, 0.5, 0.5), 0.08, ton=0.9)
    for s in (-1, 1):
        for y in (-38, -22, -6, 10, 26, 42):
            R = dreh(y=s * 16); c = np.array([s * 15.5, y, 38.5])
            b.kasten('metall', c + R @ [0, 0, 0.7], (4.6, 8.6, 1.0), 0.3, R, ton=0.5); b.kasten('lack', c + R @ [0, 0, 1.3], (3.0, 6.4, 0.5), 0.2, R)
            b.kasten('metall', c + R @ [0, 0, 0.12], (4.2, 8.2, 0.1), 0.02, R, ton=1.2)
            for u in (-1.5, -0.5, 0.5, 1.5):
                for v in (-2.05, 2.05): b.kasten('licht', c + R @ [u, v, -0.02], (0.34, 3.7, 0.2), 0.05, R, ton=np.array(WARM) * 60)
            for v in (-4.0, 0, 4.0): b.kasten('metall', c + R @ [0, v, -0.1], (4.4, 0.3, 0.6), 0.05, R, ton=0.5)
            for u in (-2.15, 2.15): b.kasten('metall', c + R @ [u, 0, -0.1], (0.25, 8.4, 0.6), 0.05, R, ton=0.5)
            for v in (-3.4, 3.4): b.rohr('metall', [c + R @ [0, v, 1.2], (s * 15.2, y + v, 47.5)], 0.08, 6, ton=0.7)
    for s, r, z, x in ((-1, 1.5, 30, 33.0), (1, 1.1, 27, 34.6), (1, 0.7, 29.6, 33.9)):  # große Rohre längs
        b.rohr('metall', [(s * x, -57, z), (s * x, -10, z), (s * x, 40, z), (s * (x + 1.5), 50, z + 1.5)], r, 16, ton=0.75 if s < 0 else ROST)
        for y2 in np.arange(-52, 46, 7.5): b.ring('metall', (s * x, y2, z), r, r + 0.18, 0.5, 20, R=dreh(x=90), ton=0.5)
    for k, (x, y0, y1, d) in enumerate(((-9, -30, 2, 5), (11, -14, 18, 6), (-22, 2, 34, 4), (21, -46, -14, 5))):  # durchhängende Kabel
        t = np.linspace(0, 1, 18); b.rohr('metall', np.stack([x + 0 * t, y0 + (y1 - y0) * t, 46 - abs(x) * 0.22 - d * 4 * t * (1 - t)], 1), 0.11, 6, ton=0.35)


def kran():
    """Laufkatze mit Greifer, fährt im Spiel langsam die Kranbahn entlang."""
    b = Bau()
    # Laufkatze mit Greifer
    y = -27; b.kasten('lack', (0, y, 45.2), (7.5, 6.5, 2.4), 0.5); b.kasten('wand', (0, y, 43.5), (4.6, 4.6, 1.6), 0.3, skala=0.5)
    for s in (-1, 1): lampe(b, (s * 3.9, y, 45.0), (0.15, 3.0, 0.3), AMBER, 12)
    for x, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): b.rohr('metall', [(x * 1.2, y + v * 1.2, 43), (x * 0.8, y + v * 0.8, 40)], 0.09, 6, ton=0.8)
    b.saeule('lack', (0, y, 38.6), (1.5, 1.9), 2.0, 12, ton=1.0); b.saeule('metall', (0, y, 37.9), 1.1, 0.8, 16, ton=0.7)
    for k in range(4):
        R = dreh(z=k * 90 + 45)
        p = kurve([(0.9, 38.6), (3.2, 37.8), (3.8, 35.8), (2.5, 33.8), (0.8, 33.0)], 14); r = np.linspace(0.42, 0.08, 14)
        b.rohr('metall', [R @ np.array([a, 0, c]) + [0, y, 0] for a, c in p], r, 6, glatt=False, ton=1.0)
    return b


KRALLE = [(0, 0), (1.5, 1.2), (2.3, 4.5), (2.1, 9.0), (0.6, 14.5), (0.4, 9.5), (-0.1, 5.0)]


def schmiede(b):
    """Rückwand: achteckiges Schmiedetor mit Glut, Zeichen der Familie, Banner, Lüfter."""
    t = np.linspace(0, 1, 40); r = profil(t, 4.0); um = [(x, z) for x, z in r] + [(-x, z) for x, z in r[::-1]]
    o = [(9.5 * np.cos(a), 9.0 + 8.6 * np.sin(a)) for a in np.radians(np.arange(22.5, 360, 45))]  # Öffnung
    o = [(x, max(z, 0.0)) for x, z in o]
    # Wand als Ring zwischen Hallenumriss und Toröffnung
    n = 96; w = np.linspace(-np.pi / 2, 1.5 * np.pi, n, endpoint=False)
    def strahl(poly, a, c=(0, 9.0)):
        d = np.array([np.cos(a), np.sin(a)]); best = 99
        for p, q in zip(poly, poly[1:] + poly[:1]):
            p, q = np.array(p) - c, np.array(q) - c; e = q - p; det = d[0] * -e[1] + d[1] * e[0]
            if abs(det) < 1e-9: continue
            s = (p[0] * -e[1] + p[1] * e[0]) / det; u = (d[0] * p[1] - d[1] * p[0]) / det
            if s > 0 and -1e-6 <= u <= 1 + 1e-6: best = min(best, s)
        return np.array(c) + d * best
    a, i = [strahl(um, q) for q in w], [strahl(o, q) for q in w]; P = []
    for k in range(7): P.append([((1 - k / 6) * p + k / 6 * q) for p, q in zip(i, a)])
    P = np.array(P); V = np.stack([P[..., 0], np.full(P.shape[:2], -56.0), P[..., 1]], -1); V = np.concatenate([V, V[:, :1]], 1)
    b.flaeche('wand', V, gross=True, skala=1.6)
    # Torrahmen, Flügel, Glutraum
    for p, q in zip(o, o[1:] + o[:1]):
        if p[1] < 0.1 and q[1] < 0.1: continue
        m = ((p[0] + q[0]) / 2, -55.4, (p[1] + q[1]) / 2); l = np.hypot(q[0] - p[0], q[1] - p[1]); wi = np.degrees(np.arctan2(q[1] - p[1], q[0] - p[0]))
        b.kasten('lack', m, (l + 1.2, 2.6, 1.9), 0.4, dreh(y=-wi), gross=True); lampe(b, (m[0] * 0.90, -54.3, 9 + (m[2] - 9) * 0.90), (l * 0.72, 0.3, 0.3), AMBER, 22, dreh(y=-wi))
    for s in (-1, 1):  # halb offene Flügel mit Zahnung
        b.platte('wand', [(4.3, 0), (9.6, 0), (9.6, 15.6), (5.6, 17.4), (4.3, 17.0), (4.3, 13.5), (3.1, 12.4), (4.3, 11.2), (4.3, 7.0), (3.1, 5.9), (4.3, 4.7)], 1.0, (0, -57.6, 0), np.array([[s, 0, 0], [0, 0, 1], [0, 1, 0]]) , gross=True, skala=0.8)
        for z in (3, 9.3, 15): b.kasten('lack', (s * 7.2, -56.5, z), (3.6, 0.5, 1.6), 0.2)
    b.netz('glut', [(-11, -68, -1), (11, -68, -1), (11, -68, 19), (-11, -68, 19)], [[3, 2, 1, 0]], ton=(1, 1, 1))
    b.kasten('metall', (0, -62.5, -0.1), (20, 11, 0.3), 0.05, ton=0.5)
    for x in (-3.4, 0.6, 3.1): b.rohr('metall', [(x, -64, 19), (x + .3, -64, 12), (x, -64, 9.5)], 0.14, 6, ton=0.2)
    b.saeule('metall', (1.8, -64.5, 0), (1.9, 2.5), 5.2, 14, ton=0.3); b.kasten('metall', (-3.2, -63.5, 1.6), (3, 3, 3.2), 0.2, ton=0.25)
    # Zeichen der Familie: drei Krallenhiebe im Ring, dahinter rotes Licht
    R = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]); c = np.array([0, -55.2, 29.5])
    b.ring('metall', c, 7.0, 8.3, 0.9, 72, R=dreh(x=-90), ton=0.7); b.ring('licht', c - [0, .25, 0], 8.45, 8.75, 0.15, 72, R=dreh(x=-90), ton=np.array(ROT) * 20)
    for dx, g in ((-4.0, 0.72), (-0.6, 0.88), (2.9, 0.72)):
        p = np.array(KRALLE) * g; b.platte('lack', [(x + dx, z - 7.0 * g) for x, z in p], 0.7, (0, -54.2, 29.5), R, fase=0.2)
        q = np.array(KRALLE); m = q.mean(0); q = (m + (q - m) * [1.5, 1.1]) * g  # Glut hinter den Hieben
        b.platte('licht', [(x + dx, z - 7.0 * g) for x, z in q], 0.1, (0, -54.95, 29.5), R, fase=0.02, ton=np.array((1.0, .16, .04)) * 9)
    for s in (-1, 1):  # Strebepfeiler mit Lichtkerben
        for x, h in ((12.6, 47), (23.2, 41)):
            b.platte('metall', [(-1.1, 0), (1.1, 0), (1.1, h - 4), (0, h), (-1.1, h - 4)], 2.2, (s * x, -53.9, 0), R, fase=0.35, gross=True, ton=.8); b.kasten('lack', (s * x, -53.75, 9), (2.9, 1.0, 5.5), .3); b.kasten('lack', (s * x, -53.75, h * .62), (2.7, 1.0, 4.2), .3)
            for z in (16, 20.5): lampe(b, (s * x, -53.8, z), (.34, .2, 2.8), AMBER, 14)
    for s in (-1, 1):  # Banner
        q = np.zeros((26, 9, 3))
        for i in range(26):
            for j in range(9):
                z = 27.5 - i * 0.66; x = 15.5 + j * 0.62; q[i, j] = (s * x, -54.4 + 0.22 * np.sin(j * 1.15 + i * 0.16) + 0.1 * np.sin(i * 0.5), z - (1.6 * (1 - abs(j - 4) / 4) if i == 25 else 0))
        b.flaeche('stoff', q if s > 0 else q[:, ::-1], glatt=True, ton=(1, 1, 1), uv=None); b.kasten('metall', (s * 18, -54.4, 27.9), (6.4, 0.5, 0.5), 0.12, ton=1.2)
        lampe(b, (s * 18, -53.0, 29.2), (4.6, 0.3, 0.2), WARM, 22)
        for k in range(3): b.kasten('wand', (s * (22.5 + k * 3.4), -54.9, 3.6 + (k % 2)), (2.9, 2.4, 7.2 + 2 * (k % 2)), 0.25, skala=0.6, ton=0.9)
    b.ring('metall', (0, -55.3, 43.5), 3.4, 4.2, 0.8, 40, R=dreh(x=-90), ton=0.6)


def luefter():
    """Flügelrad in der Rückwand, dreht sich im Spiel um seine Mitte (0, -55, 43.5)."""
    b = Bau(); R = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]])
    for k in range(7): b.platte('metall', [(0.5, -0.1), (3.3, -0.9), (3.3, 0.5), (0.5, 0.25)], 0.1, (0, -55.0, 43.5), R @ dreh(z=k * 360 / 7), ton=0.8)
    b.saeule('metall', (0, -54.8, 43.5), 0.6, 0.5, 14, R=R, ton=1.0)
    return b


def tor(b):
    """Öffnung zum großen Dock: schwerer Bogen mit Fangzähnen, Kraftfeldleiste, Rampe nach draußen."""
    rippe(b, 51, 0.8, tor=True)
    t = np.linspace(0, 1, 60)
    # Blende rund um die Öffnung
    for s in (-1, 1):
        ringe = []
        for w in t:
            i, a = profil(w, -2.6 if w > 0.02 else -2.0), profil(w, 7)
            ringe.append([(s * i[0], 53, i[1]), (s * a[0], 53, a[1]), (s * a[0], 56.5, a[1]), (s * i[0], 56.5, i[1])][::-s])
        b.schlauch('wand', ringe, gross=True)
        ringe = []
        for w in t: i = profil(w, -2.75); ringe.append([(s * (i[0] + dx), 54.75 + dy, i[1]) for dx, dy in ((-.12, -.2), (.12, -.2), (.12, .2), (-.12, .2))][::s])
        b.schlauch('licht', ringe, ton=np.array(KALT) * 20)
        for m, l in ((0.30, 8.5), (0.55, 10.5), (0.78, 8.5)):  # Zähne
            p, q = profil(m, -2.0), profil(m + 0.05, -2.0); n = np.array([0, 24]) - p; n = n / np.linalg.norm(n); u = (q - p) / np.linalg.norm(q - p)
            f = lambda x, z: (x * n + z * u + p)
            pts = [f(-1.5, -2.9), f(l * .45, -1.5), f(l, 1.3), f(l * .42, 1.5), f(-1.5, 2.9)]
            b.platte('lack', [(x, z) for x, z in pts], 2.0, (0, 55.8, 0), np.array([[s, 0, 0], [0, 0, -1], [0, 1, 0]]), fase=0.35, gross=True)
    b.platte('lack', [(-7.5, 54.5), (-5.2, 48.6), (0, 45.6), (5.2, 48.6), (7.5, 54.5)], 4.4, (0, 56.8, 0), np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]), fase=0.5, gross=True)  # Schlussstein
    for s in (-1, 1): lampe(b, (s * 2.7, 54.75, 46.95), (6.0, .4, .24), KALT, 20, dreh(y=s * -30))
    b.platte('boden', [(-29, 53), (29, 53), (25, 64), (13, 74), (-13, 74), (-25, 64)], 1.0, (0, 0, -1.0), fase=0.1, gross=True)
    for s in (-1, 1):
        for p, q in (((29, 53.6), (25, 64)), ((25, 64), (13, 74))):
            for k in np.linspace(.1, .9, 5): x, y = np.array(p) * (1 - k) + np.array(q) * k; lampe(b, (s * (x - .5), y - .4, 0.12), (0.5, 0.5, 0.18), KALT, 26)


def geraet(b):
    """Arbeitsplätze am Rand: Kisten, Fässer, Raketenwagen, Gerüsttreppe, Schweißplatz."""
    for x, y, n in ((-31, 9, 7), (30.5, -37, 8), (-30, -41, 6), (31, 25, 6), (27.5, -50.5, 5)):
        for k in range(n):
            g = np.array([Z.choice([1.4, 2.0, 2.8]), Z.choice([1.4, 2.0]), Z.choice([1.1, 1.5])]); p = np.array([x + Z.uniform(-2.6, 2.6), y + Z.uniform(-3, 3), g[2] / 2 + (1.5 if k > n - 3 else 0)])
            R = dreh(z=Z.uniform(-14, 14)); b.kasten('lack' if k % 3 == 0 else 'wand', p, g, 0.09, R, skala=0.35, ton=Z.uniform(0.7, 1.2)); b.kasten('metall', p, g * [1.03, 0.14, 1.03], 0.04, R, ton=0.6)
    for x, y in ((-32, -8), (-31.2, -9.6), (-32.6, -10.4), (32.2, 8.5), (31, 9.8), (33, 10.6)): b.saeule('lack', (x, y, 0), 0.62, 1.75, 18, glatt=True, ton=Z.uniform(.7, 1.1)); b.ring('metall', (x, y, 0.85), 0.6, 0.67, 0.1, 18, ton=1)
    for x, y, w in ((27.3, 4, 8), (-27.0, -17, -14)):  # Raketenwagen
        R = dreh(z=w); q = lambda *p: np.array([x, y, 0]) + R @ np.array(p)
        b.kasten('gelb', q(0, 0, 0.75), (2.2, 5.4, 0.35), 0.08, R); [b.saeule('metall', q(a * 0.95 - .15, c, 0.35), 0.35, 0.3, 14, R=R @ dreh(y=90), ton=0.25) for a in (-1, 1) for c in (-1.9, 1.9)]
        for a in (-0.62, 0, 0.62):
            b.saeule('wand', q(a, -2.2, 1.24), 0.27, 3.9, 16, R=R @ dreh(x=-90), glatt=True, skala=.5, ton=1.6); b.saeule('lack', q(a, 1.68, 1.24), (0.27, 0.05), 0.95, 16, R=R @ dreh(x=-90), glatt=True, ton=1.4)
    for s, y in ((-1, 22), (1, -18)):  # Treppe zum Steg
        for k in range(30): b.kasten('metall', (s * 33.0, y + k * 0.36, 0.3 + k * 0.5), (1.7, 0.42, 0.08), 0.02, ton=1.1)
        for v in (-.9, .9):
            b.rohr('metall', [(s * (33 + v), y, 0.1), (s * (33 + v), y + 10.6, 14.9)], 0.1, 6, ton=0.6); b.rohr('metall', [(s * (33 + v), y, 1.2), (s * (33 + v), y + 10.6, 16.0)], 0.045, 6, ton=1.5)
    # Schweißplatz mit Strahler
    b.rohr('metall', [(-25.5, 15.5, 0), (-25.5, 15.5, 5.2)], 0.1, 8, ton=0.8); b.kasten('metall', (-25.3, 15.3, 5.5), (1.6, 0.5, 0.9), 0.08, dreh(z=-40), ton=0.4); lampe(b, (-25.08, 15.05, 5.45), (1.3, 0.1, 0.6), WARM, 60, dreh(z=-40))
    # Beutestück: Bugpanzer eines Xenon-Jägers an Ketten
    c = np.array([29.0, -22, 23.5]); R = dreh(x=-62, y=14, z=78)
    b.platte('xenon', [(-5.5, -2.8), (-2.0, -3.6), (3.8, -1.4), (6.4, 0.3), (3.2, 1.9), (-1.2, 3.7), (-5.0, 2.2), (-3.7, 0.2)], 1.5, c, R, fase=0.5); b.platte('xenon', [(-3.4, -1.9), (1.4, -1.5), (4.0, 0.2), (1.0, 1.7), (-3.0, 1.5)], 0.9, c + R @ [0, 0, 1.45], R, fase=0.35)
    lampe(b, c + R @ [1.3, 0.1, 2.38], (3.4, 0.26, 0.08), ROT, 16, R)
    for p in ((-4.4, -2), (-3.6, 1.6), (3.8, 0.3)): e = c + R @ [p[0], p[1], 0.7]; b.rohr('metall', [e, (e[0] + .6, e[1], 41)], 0.09, 6, ton=0.9)


def baue():
    b = Bau()
    fluter(b); boden(b); fels(b); decke(b); schmiede(b); tor(b); geraet(b)
    for k, y in enumerate(RIPPEN): rippe(b, y, 1.0)
    kanten = [-56] + RIPPEN + [51]; arten = {1: ['maschine', 'regal', 'tanks', 'tor', 'maschine', 'regal', 'maschine'], -1: ['tanks', 'maschine', 'tor', 'regal', 'maschine', 'tanks', 'maschine']}
    for s in (1, -1):
        steg(b, s)
        for k in range(7): technik(b, kanten[k] + (0 if k else -2), kanten[k + 1], s, arten[s][k])
    leute(b, [(-24.5, 9, 0, 200, 1), (-26, 11.5, 0, 150, 0), (25, 2.5, 0, 80, 1), (24.6, -12, 0, 110, 0), (-36, 20, 15.15, -90, 0), (36.5, -20, 15.15, 80, 0), (36.2, -21.3, 15.15, 110, 1), (9, -47, 0, 30, 0), (-7, -50, 0, 190, 1), (16, 46, 0, 160, 0)])
    return b


def drehteller(treffer):
    """Drehscheibe mit Halteklauen. treffer(x, y) liefert die Höhe der Schiffsunterseite und die Flächenrichtung (Schiff steht bei 0 Grad)."""
    b = Bau(); H = 0.42
    b.saeule('metall', (0, 0, 0.02), 19.0, 0.16, 96, ton=0.35)
    def seg(stoff, r0, r1, n, lueck, h, **kw):
        for k in range(n): b.ring(stoff, (0, 0, 0.1), r0, r1, h, max(4, int(48 / n) + 2), k * 360 / n + lueck / 2 + kw.get('vers', 0), (k + 1) * 360 / n - lueck / 2 + kw.get('vers', 0), ton=kw['ton'][k % len(kw['ton'])], fase=0.05)
    seg('boden', 15.9, 18.95, 24, 0.9, 0.34, ton=(1.5, 1.25)); seg('boden', 10.6, 15.6, 12, 1.4, 0.34, ton=(1.35, 1.1, 1.5), vers=7.5); seg('boden', 5.2, 10.3, 8, 2.2, 0.34, ton=(1.5, 1.2)); seg('lack', 3.0, 4.9, 6, 4, 0.5, ton=(1.0, 0.9))
    b.ring('licht', (0, 0, 0.2), 10.36, 10.54, 0.16, 96, ton=np.array(AMBER) * 8); b.ring('licht', (0, 0, 0.2), 15.66, 15.84, 0.16, 96, ton=np.array(AMBER) * 8); b.ring('licht', (0, 0, 0.2), 4.95, 5.1, 0.2, 64, ton=np.array(AMBER) * 10)
    for k in range(120):  # Warnstreifen am Rand
        if k % 2 and k % 20 > 3: b.platte('zeichen', [(18.25, -0.48), (18.8, 0.02), (18.8, 0.46), (18.25, -0.04)], 0.02, (0, 0, H + 0.02), dreh(z=k * 3), fase=0.002, ton=(0.9, 0.52, 0.14))
    for s in (-1, 1):  # aufgemalte Krallen als Richtungszeichen zum Bug
        for k, (x, g) in enumerate(((1.1, 0.34), (2.5, 0.28))): b.platte('zeichen', [(s * (x + p[0] * g), 11.2 + p[1] * g * 0.95) for p in KRALLE], 0.02, (0, 0, H + 0.02), fase=0.002, ton=(0.95, 0.16, 0.08))
    b.saeule('metall', (0, 0, 0.3), (3.0, 2.3), 0.7, 24, ton=0.7); b.saeule('wand', (0, 0, 0.9), 1.6, 0.5, 16, skala=0.4)
    lampe(b, (0, 2.9, 0.75), (1.2, 0.2, 0.12), KALT, 10); lampe(b, (0, -2.9, 0.75), (1.2, 0.2, 0.12), KALT, 10)
    # Halteklauen: Fuß auf der Scheibe, geknickter Arm, Kopf mit drei Fingern am Rumpf
    def paar():
        """Griffstelle unter beiden Flügeln: nächste Stelle, an der links und rechts Rumpf ist (auch rund um den Kopf der Klaue)"""
        for d in sorted(((a, c) for a in np.arange(-1.2, 2.5, .3) for c in np.arange(-1.5, 1.6, .3)), key=lambda q: q[0] ** 2 + q[1] ** 2):
            x, y = 4.6 + d[0], -5.2 + d[1]
            if all(treffer(s * x + u, y + v)[0] is not None for s in (-1, 1) for u, v in ((0, 0), (.6, 0), (-.6, 0), (0, .6), (0, -.6))): return x, y
        return 4.6, -5.2
    px, py = paar()
    for x, y, fx, fy in ((0.0, 7.2, 0.0, 11.6), (-px, py, -px - 4.4, py - 3.4), (px, py, px + 4.4, py - 3.4)):
        z, n = treffer(x, y)
        if z is None: print('kein Rumpf bei', x, y); continue
        w = np.degrees(np.arctan2(y - fy, x - fx)); R = dreh(z=w); f = np.array([fx, fy, H]); k = np.array([x, y, z]); print('Klaue', x, y, 'Höhe', round(float(z), 2))
        b.kasten('lack', f + [0, 0, 0.35], (3.0, 2.2, 0.8), 0.25, R); b.kasten('metall', f + [0, 0, 0.9], (2.0, 1.5, 0.6), 0.15, R, ton=0.6)
        g = f + R @ [-0.9, 0, 0] + [0, 0, z * 0.55]  # Gelenk außen
        for v in (-0.5, 0.5):
            o = R @ [0, v, 0]; b.rohr('metall', [f + o + [0, 0, 0.9], (f * .5 + g * .5) + o + [0, 0, .25], g + o], [0.34, 0.30, 0.26], 10, glatt=False, ton=0.9)
        b.saeule('lack', g + R @ [0, 0.95, 0], 0.52, 1.9, 20, R=R @ dreh(x=90), ton=1.0)
        e = k - [0, 0, 0.55]
        b.rohr('metall', [g, g * .45 + e * .55 + [0, 0, .12], e], [0.38, 0.32, 0.42], 8, glatt=False, ton=0.8); b.rohr('wand', [f + R @ [0.7, 0, 1.0], g * .5 + e * .5 - [0, 0, .15]], [0.2, 0.13], 10, ton=1.9)
        b.saeule('metall', k - [0, 0, 0.75], (0.55, 0.9), 0.55, 12, ton=0.6); b.saeule('stoff', k - [0, 0, 0.22], 0.82, 0.2, 16, ton=0.2)
        for q in range(3):
            A = dreh(z=w + q * 120 + 60)
            b.rohr('lack', [k + A @ np.array(p) for p in ((0.5, 0, -0.65), (1.15, 0, -0.35), (1.25, 0, 0.02))], [0.24, 0.2, 0.07], 6, glatt=False, ton=1.0)
        lampe(b, e + R @ [-0.55, 0, -0.15], (0.12, 0.5, 0.14), ROT, 12, R)
    # Versorgungsschläuche von der Nabe zum Bauch
    for x, y, c in ((-1.0, 0.6, 0.25), (0.9, 0.2, 0.9), (0.2, -1.4, 0.5)):
        z, n = treffer(x * 1.3, y * 1.6)
        if z is None: continue
        b.rohr('metall', kurve([(x * 0.9, y * 0.9, 1.3), (x * 2.1, y * 2.0, 1.35), (x * 1.9, y * 2.1, (z + 1) / 2), (x * 1.3, y * 1.6, z - 0.3), (x * 1.3, y * 1.6, z + 0.05)], 16), 0.14, 8, ton=c)
        b.saeule('metall', (x * 1.3, y * 1.6, z - 0.28), 0.26, 0.3, 12, ton=1.2)
    return b
