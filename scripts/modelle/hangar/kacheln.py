"""Nahtlose Oberflächen für den Hangar: python kacheln.py <polyhaven-ordner> <ausgabe>

Drei Kacheln (2048 px): wand (Technikplatten, 8 m), boden (große Platten, 10 m), lack (roter, abgeplatzter Panzer, 6 m), dazu fels (12 m).
Je Kachel: farbe, normal, orm (Verschattung, Rauheit, Metall). Grundlage sind freie Oberflächen von Poly Haven (CC0), die Bauform entsteht hier.
"""
import sys
import numpy as np
import cv2

P, A = sys.argv[1:3]
N = 2048
Z = np.random.default_rng(7)


def lies(n, grau=False, g=N):
    import glob
    b = cv2.imread(glob.glob(f'{P}/{n}.*')[0], cv2.IMREAD_GRAYSCALE if grau else cv2.IMREAD_COLOR).astype(np.float32) / 255
    return cv2.resize(b, (g, g), interpolation=cv2.INTER_AREA)


def nahtlos(b, s):
    """Weichzeichnen über den Kachelrand hinweg."""
    r = int(s * 4) + 1
    q = np.pad(b, ((r, r), (r, r)) + ((0, 0),) * (b.ndim - 2), 'wrap')
    return cv2.GaussianBlur(q, (0, 0), s)[r:-r, r:-r]


def teile(x, y, b, h, kleinst, tiefe=0):
    """Rechteck immer weiter teilen: unregelmäßige Technikplatten."""
    if (b < kleinst * 2 and h < kleinst * 2) or (tiefe > 2 and Z.random() < 0.28):
        return [(x, y, b, h)]
    if (b > h) if abs(b - h) > kleinst * 0.5 else Z.random() < 0.5:
        s = int(b * Z.choice([0.33, 0.5, 0.66]) / 32) * 32 or b // 2
        return teile(x, y, s, h, kleinst, tiefe + 1) + teile(x + s, y, b - s, h, kleinst, tiefe + 1)
    s = int(h * Z.choice([0.33, 0.5, 0.66]) / 32) * 32 or h // 2
    return teile(x, y, b, s, kleinst, tiefe + 1) + teile(x, y + s, b, h - s, kleinst, tiefe + 1)


def rechteck(h, x, y, b, l, wert, fase, ecke=0):
    """Erhabene oder vertiefte Platte mit Fase und gekappten Ecken."""
    yy, xx = np.mgrid[0:l, 0:b].astype(np.float32)
    d = np.minimum(np.minimum(xx, b - 1 - xx), np.minimum(yy, l - 1 - yy))
    if ecke:
        for ex, ey in ((xx, yy), (b - 1 - xx, l - 1 - yy)):
            d = np.minimum(d, (ex + ey - ecke) * 0.707)
    k = np.clip(d / fase, 0, 1)
    h[y:y + l, x:x + b] = h[y:y + l, x:x + b] * (1 - (d > 0)) + (h[y:y + l, x:x + b] + wert * k) * (d > 0)
    return d


def schrauben(h, x, y, b, l, r, hoch=1.0, abstand=170):
    for i in np.arange(r * 3, b - r * 2, max(abstand, 1)):
        for j in (r * 3, l - r * 3):
            cv2.circle(h, (int(x + i), int(y + j)), r, float(h[int(y + j) % N, int(x + i) % N] + hoch), -1, cv2.LINE_AA)


def normal(h, kraft):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * kraft
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * kraft
    n = np.stack([-gx, gy, np.ones_like(h)], -1)  # OpenGL: Grün nach oben
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def misch_normal(a, b):
    n = np.stack([a[..., 0] + b[..., 0], a[..., 1] + b[..., 1], a[..., 2] * b[..., 2]], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def karte(n):  # Poly-Haven-Normalkarte (BGR) nach Vektor
    b = lies(n)[..., ::-1] * 2 - 1
    return b / np.linalg.norm(b, axis=-1, keepdims=True)


def schatten(h, s, k):
    return np.clip(1 - np.clip(nahtlos(h, s) - h, 0, None) * k, 0.15, 1)


def raus(name, farbe, n, ao, rau, met):
    cv2.imwrite(f'{A}/{name}-farbe.png', np.clip(farbe * 255 + 0.5, 0, 255).astype(np.uint8))
    cv2.imwrite(f'{A}/{name}-normal.png', np.clip((n[..., ::-1] * 0.5 + 0.5) * 255 + 0.5, 0, 255).astype(np.uint8))
    cv2.imwrite(f'{A}/{name}-orm.png', np.clip(np.stack([met, rau, ao], -1) * 255 + 0.5, 0, 255).astype(np.uint8))


grund, grund_n, grund_r = lies('metal_plate_02_Diffuse'), karte('metal_plate_02_nor_gl'), lies('metal_plate_02_Rough', True)
abgep, abgep_n, abgep_r = lies('rusty_metal_04_Diffuse'), karte('rusty_metal_04_nor_gl'), lies('rusty_metal_04_Rough', True)
riffel_n, riffel_h = karte('metal_plate_nor_gl'), lies('metal_plate_Displacement', True)
weich = grund.mean(-1, keepdims=True)
schmutz = np.roll(weich[::-1, :], 500, 1)
# Maske des abgeplatzten Lacks: helle, graue Stellen der Vorlage sind blankes Metall
sat = abgep.max(-1) - abgep.min(-1)
platz = np.clip((abgep.mean(-1) - 0.30) / 0.12, 0, 1) * np.clip((0.16 - sat) / 0.08, 0, 1)
platz = np.clip(nahtlos(platz, 0.8), 0, 1)

# ---- Technikplatten der Wände ----
h = np.zeros((N, N), np.float32)
ton = np.ones((N, N, 3), np.float32)
rot = np.zeros((N, N), np.float32)
for i, (x, y, b, l) in enumerate(teile(0, 0, N, N, 300)):
    tief = Z.choice([0, 0, -3.5, 2.5, 4.5])
    f = 10
    d = rechteck(h, x + 5, y + 5, b - 10, l - 10, 6 + tief, f, ecke=int(Z.choice([0, 0, 40, 64])))
    innen = (d > 1)
    ton[y + 5:y + l - 5, x + 5:x + b - 5] *= Z.uniform(0.72, 1.22)
    if Z.random() < 0.13:
        rot[y + 5:y + l - 5, x + 5:x + b - 5] = innen
    art = Z.random()
    if art < 0.30 and min(b, l) > 200:  # Lüftungsschlitze
        rechteck(h, x + 40, y + 40, b - 80, l - 80, -7, 8)
        for q in range(y + 62, y + l - 62, 26):
            rechteck(h, x + 56, q, b - 112, 15, 6, 5)
    elif art < 0.52 and min(b, l) > 190:  # aufgesetzter Kasten mit Kanten
        rechteck(h, x + 36, y + 36, b - 72, l - 72, 6, 14, 30)
        for p, q, bb, ll in teile(x + 60, y + 60, b - 120, l - 120, 90):
            if bb > 30 and ll > 30:
                rechteck(h, p + 6, q + 6, bb - 12, ll - 12, Z.choice([-4, 3, 5]), 6)
    elif art < 0.74:  # Leitungen quer
        n = int(Z.integers(2, 5)); hoch = l > b
        for k in range(n):
            o = 46 + k * 34
            if hoch and o < b - 50:
                xx = np.abs(np.arange(-11, 12) / 11.0); h[y + 10:y + l - 10, x + o - 11:x + o + 12] += (np.sqrt(1 - np.clip(xx, 0, 1) ** 2) * 9)[None]
            elif o < l - 50:
                yy = np.abs(np.arange(-11, 12) / 11.0); h[y + o - 11:y + o + 12, x + 10:x + b - 10] += (np.sqrt(1 - np.clip(yy, 0, 1) ** 2) * 9)[:, None]
    schrauben(h, x + 5, y + 5, b - 10, l - 10, 6, 2.5, 120)
n = misch_normal(normal(h, 0.42), grund_n * [0.7, 0.7, 1])
ao = schatten(h, 14, 0.10) * schatten(h, 4, 0.07)
kante = np.clip((h - nahtlos(h, 5)) * 0.16, 0, 1)[..., None] * np.clip(weich * 3.2 - 0.25, 0, 1)
f = np.array([0.205, 0.20, 0.192]) * (0.45 + weich * 2.3) * ton  # BGR
f = f * (1 - rot[..., None] * (1 - platz[..., None])) + np.array([0.045, 0.07, 0.30]) * (0.6 + weich * 1.2) * rot[..., None] * (1 - platz[..., None])
f = f * (1 - kante * 0.7) + np.array([0.50, 0.53, 0.55]) * kante * 0.7
f *= (0.45 + 0.55 * ao[..., None])
raus('wand', f, n, ao, np.clip(0.34 + (grund_r - 0.4) * 0.7 + rot * 0.15, 0.2, 0.9), np.clip(0.85 - rot * 0.6 * (1 - platz), 0, 1))

# ---- Bodenplatten ----
h = np.zeros((N, N), np.float32); ton = np.ones((N, N, 3), np.float32); riff = np.zeros((N, N), np.float32)
for x, y, b, l in teile(0, 0, N, N, 560):
    d = rechteck(h, x + 4, y + 4, b - 8, l - 8, 7, 7, ecke=int(Z.choice([0, 0, 50])))
    ton[y:y + l, x:x + b] *= Z.uniform(0.84, 1.14)
    if Z.random() < 0.34:
        m = 34
        rechteck(h, x + m, y + m, b - 2 * m, l - 2 * m, -2.5, 5)
        riff[y + m + 6:y + l - m - 6, x + m + 6:x + b - m - 6] = 1
    schrauben(h, x + 4, y + 4, b - 8, l - 8, 8, -3, 250)
riff = nahtlos(riff, 2)
n = misch_normal(normal(h, 0.40), grund_n * [0.55, 0.55, 1])
rn = riffel_n.copy(); rn[..., :2] *= riff[..., None]; rn /= np.linalg.norm(rn, axis=-1, keepdims=True)
n = misch_normal(n, rn)
ao = schatten(h, 10, 0.10)
pf = np.clip((nahtlos(schmutz[..., 0], 26) - 0.155) * 16, 0, 1)  # Ölfilm: glatte, dunkle Stellen
f = np.array([0.150, 0.150, 0.150]) * (0.5 + weich * 2.1) * ton * (0.45 + 0.55 * ao[..., None])
f *= 1 - 0.35 * pf[..., None]
f = f * (1 - riff[..., None] * 0.25 * (1 - riffel_h[..., None]))
raus('boden', f, n, ao, np.clip(0.50 + (grund_r - 0.4) * 0.8 - 0.36 * pf, 0.10, 0.9), np.full((N, N), 0.72, np.float32))

# ---- Roter Panzer ----
h = np.zeros((N, N), np.float32); ton = np.ones((N, N, 3), np.float32)
for x, y, b, l in teile(0, 0, N, N, 620):
    rechteck(h, x + 4, y + 4, b - 8, l - 8, 7, 9, ecke=int(Z.choice([0, 70, 110])))
    ton[y:y + l, x:x + b] *= Z.uniform(0.82, 1.15)
    schrauben(h, x + 4, y + 4, b - 8, l - 8, 9, 3, 220)
rand = np.clip((h - nahtlos(h, 9)) * 0.11, 0, 1) * np.clip(weich[..., 0] * 3.4 - 0.2, 0, 1)
blank = np.clip(platz * 0.75 + rand, 0, 1)[..., None]
ao = schatten(h, 12, 0.10)
f = np.array([0.050, 0.075, 0.36]) * (0.45 + abgep.mean(-1, keepdims=True) * 1.9) * ton
f = f * (1 - blank) + np.array([0.20, 0.215, 0.23]) * (0.5 + weich * 2) * blank
f *= 0.5 + 0.5 * ao[..., None]
raus('lack', f, misch_normal(normal(h, 0.40), abgep_n * [0.8, 0.8, 1]), ao, np.clip(0.52 - blank[..., 0] * 0.12 + (abgep_r - 0.5) * 0.35, 0.2, 0.9), 0.15 + 0.75 * blank[..., 0])

# ---- Fels ----
f = lies('dark_rock_02_Diffuse') * np.array([0.92, 0.95, 1.04]) * 1.05
raus('fels', f, karte('dark_rock_02_nor_gl'), lies('dark_rock_02_AO', True), np.clip(lies('dark_rock_02_Rough', True), 0.55, 1), np.zeros((N, N), np.float32))
# ---- Schlichtes Metall für Rohre, Träger, Kleinteile ----
f = np.array([0.215, 0.215, 0.215]) * (0.35 + weich * 2.6)
raus('metall', f, misch_normal(grund_n, abgep_n * [0.25, 0.25, 1]), np.ones((N, N), np.float32), np.clip(0.38 + (grund_r - 0.4) * 0.8, 0.2, 0.9), np.full((N, N), 0.8, np.float32))
print('fertig')
