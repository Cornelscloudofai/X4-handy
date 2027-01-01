"""Schiffsbilder an die 3D-Modelle angleichen: freie Kanonen, kleinere Turmsockel, größerer Landeplatz.

python schiffe_bild.py <balaur|dragon|cobra> <original.webp> <ziel.png>
Gearbeitet wird nur mit Teilen aus dem gemalten Bild selbst (verschieben, strecken an ruhigen Stellen, Flächen aus vorhandenem Blech).
Alles wird für die linke Hälfte beschrieben und danach gespiegelt auf die rechte angewandt. Maße in Bildpunkten wie in den 3D-Dateien.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

W, K = 1024, 4
im = None  # vormultipliziert, H × B × 4


def maske(poly, weich=0.5):
    m = Image.new('L', (W * K, W * K))
    ImageDraw.Draw(m).polygon([(x * K, y * K) for x, y in poly], fill=255)
    a = np.asarray(m.resize((W, W), Image.BOX)).astype(np.float32) / 255
    return nd.gaussian_filter(a, weich) if weich else a


def kreis(x, y, r, weich=0.5):
    return maske([(x + r * np.cos(q), y + r * np.sin(q)) for q in np.linspace(0, 2 * np.pi, 90)], weich)


def auf(teil, m=None):
    """Legt teil (vormultipliziert) durch die Maske m auf das Bild."""
    global im
    t = teil if m is None else teil * m[..., None]
    im = t + im * (1 - t[..., 3:])


def schatten(m, r=5, staerke=0.6, nach=(1, 2)):
    """Weicher Schatten eines Teils auf allem, was schon da ist."""
    s = nd.shift(nd.gaussian_filter(m, r), nach[::-1], order=1) * staerke
    im[..., :3] *= (1 - np.clip(s, 0, 1))[..., None]


def holen(quelle, dx, dy, k=1.0, um=(0, 0)):
    """Bild so verschoben (und um den Punkt um vergrößert), dass die Stelle um nach um + (dx, dy) kommt."""
    y, x = np.mgrid[0:W, 0:W].astype(np.float32)
    sx, sy = (x - um[0] - dx) / k + um[0], (y - um[1] - dy) / k + um[1]
    return np.stack([nd.map_coordinates(quelle[..., c], (sy, sx), order=3 if k != 1 else 1, mode='constant') for c in range(4)], -1).clip(0, 1)


def blech(poly, feld, hell=1.0, kante=0.35, ecke=(0, 0)):
    """Platte mit Blech aus dem Bildfeld (x0, y0, x1, y1), an den Rändern gespiegelt weitergeführt, mit dunkler Fuge und heller Oberkante."""
    x0, y0, x1, y1 = feld
    stueck = vorlage[y0:y1, x0:x1, :3]
    b, h = x1 - x0, y1 - y0
    y, x = np.mgrid[0:W, 0:W]
    fx, fy = (x - ecke[0]) % (2 * b), (y - ecke[1]) % (2 * h)
    f = stueck[np.where(fy < h, fy, 2 * h - 1 - fy), np.where(fx < b, fx, 2 * b - 1 - fx)] * hell
    m = maske(poly, 0.4)
    innen = nd.distance_transform_edt(m > 0.5)
    licht = nd.sobel(nd.gaussian_filter(m, 1.2), 0) * 0.7 + nd.sobel(nd.gaussian_filter(m, 1.2), 1) * 0.5  # oben und links heller
    rand = np.exp(-((innen - 2.6) / 1.0) ** 2)[..., None]
    f = f * (1 + np.clip(licht, -1, 1)[..., None] * rand * kante * 3) + np.array([0.9, 0.85, 0.78]) * np.clip(licht, 0, 1)[..., None] * rand * kante * 0.35
    f *= (1 - 0.85 * np.exp(-((innen - 0.4) / 1.0) ** 2))[..., None]
    auf(np.concatenate([np.clip(f, 0, 1), np.ones((W, W, 1))], -1).astype(np.float32), m)
    return m


def sockel(alt, r, neu, k, grund=0.5):
    """Turmsockel verkleinern: Der alte Ring bleibt dunkel als Grundplatte, darauf sitzt der kleinere."""
    a = kreis(*alt, r, 0.7)
    if neu == alt:
        im[..., :3] *= (1 - a * (1 - grund))[..., None]
        # Das alte Loch schließen
        loch = kreis(*alt, r * 0.72, 1.0)[..., None]
        mittel = np.array([0.13, 0.13, 0.135], np.float32)
        im[..., :3] = im[..., :3] * (1 - loch) + mittel * loch
    m = kreis(*neu, r * k, 0.5)
    schatten(m, 4, 0.75, (1, 2))
    auf(holen(vorlage, neu[0] - alt[0], neu[1] - alt[1], k, alt), m)


def balaur():
    """Der Vorflügel biegt sich nach außen und gibt die äußere Kanone frei (gleiche Kurve wie in balaur.py)."""
    global im
    y = np.arange(W, dtype=np.float32)
    t = np.clip((272 - y) / 140, 0, 1)
    s = 50 * t * t * (3 - 2 * t)
    fluegel = maske([(0, 0), (330, 0), (330, 126), (324, 190), (309.5, 190), (309.5, 150), (305, 138), (276, 136), (273, 150), (271.5, 200), (271.5, 280), (0, 280)], 0.5)
    vorher = vorlage * fluegel[..., None]
    im = vorlage * (1 - fluegel)[..., None]
    zeilen, spalten = np.mgrid[0:W, 0:W].astype(np.float32)
    weg = np.stack([nd.map_coordinates(vorher[..., c], (zeilen, spalten + s[:, None]), order=3, mode='constant') for c in range(4)], -1).clip(0, 1)
    rest = im.copy()  # Kanonen und alles dahinter kommen zuletzt wieder obenauf
    im = np.zeros_like(im)
    blech([(216, 128), (262, 112), (274, 124), (277, 300), (262, 296), (250, 262), (226, 196)], (309, 205, 322, 262), 0.55, 0.1)
    blech([(243, 139), (267, 127), (268.5, 196), (262, 226), (250, 218), (243, 176)], (212, 168, 246, 222), 0.86, 0.35, (230, 120))
    blech([(247, 224), (261, 232), (266, 262), (256, 252)], (212, 168, 246, 222), 0.7, 0.3)
    schatten(weg[..., 3], 5, 0.75, (2, 4))
    schatten(rest[..., 3] * (np.arange(W) < 330), 4, 0.6, (-2, 1))
    auf(weg)
    auf(rest)


def dragon():
    """Das hintere Kanonenpaar rückt samt seiner Kralle nach außen (nach hinten auslaufend), die Sockel werden kleiner."""
    global im
    y = np.arange(W, dtype=np.float32)
    t = np.clip((548 - y) / 62, 0, 1)
    s = 15 * t * t * (3 - 2 * t)
    teil = maske([(280, 398), (335, 401), (336.8, 404), (336.8, 434), (337.4, 440), (337.4, 470), (339, 482), (342, 498), (341, 513), (337.5, 517), (332, 532), (329, 550), (280, 550)], 0.25)
    bild = vorlage * teil[..., None]
    rest = im * (1 - teil)[..., None]
    zeilen, spalten = np.mgrid[0:W, 0:W].astype(np.float32)
    neu = np.stack([nd.map_coordinates(bild[..., c], (zeilen, spalten + s[:, None]), order=3, mode='constant') for c in range(4)], -1).clip(0, 1)
    im = np.zeros_like(im)
    blech([(316, 456), (338, 441), (352, 456), (350, 530), (330, 540), (316, 512)], (409, 482, 421, 532), 0.62, 0.15)
    for k, q in enumerate((462, 478, 494)):  # Streben vom Rumpf zur Kanone
        blech([(318, q), (350, q - 7), (350, q - 1), (318, q + 6)], (409, 482, 421, 532), 1.25, 0.4, (k * 5, 3))
    auf(rest)
    schatten(neu[..., 3], 3, 0.6, (2, 1))
    auf(neu)
    sockel((438.5, 569.5), 30.5, (438.5, 569.5), 0.70)


def cobra():
    """Größerer Landeplatz, kleinere Sockel, hintere Sockel weiter außen."""
    global im
    sockel((432, 509.5), 27, (434, 510), 0.72)
    dunkel = (388, 560, 420, 612)
    p = [(362, 706), (383, 691), (447, 691), (447, 754), (410, 763), (378, 759), (362, 745)]
    schatten(maske(p), 6, 0.7)
    blech(p, dunkel, 0.72, 0.4)
    blech([(424, 699), (443, 699), (443, 746), (424, 746)], dunkel, 0.5, 0.35, (7, 9))
    sockel((429.5, 720.5), 27, (394, 728), 0.72)


def deck():
    """Landeplatz in neun Feldern vergrößern: Ecken und Zeichen bleiben scharf, ruhige Streifen werden hin und her wiederholt."""
    mx, my = 10.5, 11.0
    xs, ys = ((485, 491), (533.5, 539.5)), ((638, 645), (681, 686))

    def achse(a0, a1, streifen, mehr, neu0):
        z, q = [neu0], [a0]
        for s0, s1 in streifen:
            z.append(z[-1] + s0 - q[-1]); q.append(s0)
            n = (s1 - s0 + mehr) / 3
            for ende in (s1, s0, s1):
                z.append(z[-1] + n); q.append(ende)
        return np.array([*z, z[-1] + a1 - q[-1]], np.float32), np.array([*q, a1], np.float32)
    zx, qx = achse(440, 584, xs, mx, 440 - mx)
    zy, qy = achse(550, 760, ys, my, 550 - 2 * my)
    y, x = np.mgrid[0:W, 0:W].astype(np.float32)
    sx, sy = np.interp(x, zx, qx), np.interp(y, zy, qy)
    bild = np.stack([nd.map_coordinates(vorlage[..., c], (sy, sx), order=3) for c in range(4)], -1).clip(0, 1)
    form = maske([(u + (-mx if u < 500 else mx), v + (-2 * my if v < 638 else 0)) for u, v in
                  [(484, 566), (541, 566), (573, 598), (573, 605), (563.5, 611), (563.5, 714), (536, 738), (488, 738), (460.5, 714), (460.5, 611), (451, 605), (451, 598)]], 0.5)
    schatten(form, 6, 0.8, (0, 3))
    auf(bild, form)


if __name__ == '__main__':
    schiff, quelle, ziel = sys.argv[1:4]
    im = np.asarray(Image.open(quelle).convert('RGBA')).astype(np.float32) / 255
    im[..., :3] *= im[..., 3:]
    for seite in range(2):  # zweite Runde: gespiegelt, also die rechte Hälfte
        vorlage = im.copy()
        halb = im[:, W // 2:].copy()
        globals()[schiff]()
        im[:, W // 2:] = halb
        im = im[:, ::-1].copy()
    if schiff == 'cobra':
        vorlage = np.asarray(Image.open(quelle).convert('RGBA')).astype(np.float32) / 255
        vorlage[..., :3] *= vorlage[..., 3:]
        deck()
    im[..., :3] /= np.maximum(im[..., 3:], 1e-4)
    Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)).save(ziel)
