"""Richtet das Schiffsbild der Mamba: Die beiden Bugkanonen zeigen gerade nach vorn statt schräg zueinander.

python mamba_bild.py <original.webp> <ziel.png> [aufsicht.png]
aufsicht.png: das 3D-Modell genau von oben (aufsicht.py); daraus kommen Cockpit und Kanonengehäuse.
"""
import math
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

quelle, ziel = sys.argv[1:3]
K = 4  # so viel feiner wird gedreht, damit nichts verwischt
W, H = 1024, 180
# Grenze der linken Kanone zum Panzerarm, am Bild abgelesen
KANONE = [(395, 0), (395, 94.5), (412.5, 94.5), (414, 99), (423.8, 105.8), (423.8, 111), (421.8, 120), (420.3, 130), (418.7, 140), (417, 150), (417, 156.6), (470, 156.6), (470, 0)]
ALT, NEU, WINKEL = (424, 153), (439, 153), math.radians(13.2)
GEHAEUSE = [(404, 101), (424, 101), (452, 101), (454, 154), (446, 174), (429, 200), (407, 232), (388, 254), (372, 252), (396, 180)]
COCKPIT = [(512.5, 211), (500, 218), (495, 240), (490, 262), (486, 300), (487, 332), (493, 352), (492, 364), (498, 382), (512.5, 395)]
ACHSE = 432  # Mitte der gerade gestellten linken Kanone

im = np.asarray(Image.open(quelle).convert('RGBA')).astype(np.float32) / 255
im[..., :3] *= im[..., 3:]


def maske(poly, spiegel, weich=0.0):
    m = Image.new('L', (W * K, W * K))
    ImageDraw.Draw(m).polygon([(((W - x) if spiegel else x) * K, y * K) for x, y in poly], fill=255)
    if weich:
        m = m.filter(ImageFilter.GaussianBlur(weich * K))
    return np.asarray(m.resize((W, W), Image.BOX)).astype(np.float32)[..., None] / 255


def ueber(oben, unten):
    return oben + unten * (1 - oben[..., 3:])


kanonen = np.zeros_like(im)
rest = im.copy()
for sp in (False, True):
    m = maske(KANONE, sp)
    teil = im * m
    rest *= 1 - m
    s = -1 if sp else 1
    ax, bx = [(W - p[0] if sp else p[0]) - 0.5 for p in (ALT, NEU)]
    w = -s * WINKEL
    R = np.array([[math.cos(w), -math.sin(w)], [math.sin(w), math.cos(w)]])  # Ziel (y, x) → Quelle
    x0, x1 = (W - 480, W - 385) if sp else (385, 480)  # nur der Ausschnitt mit der Kanone
    fein = np.stack([nd.zoom(teil[:H, x0:x1, c], K, order=3, grid_mode=True, mode='grid-constant') for c in range(4)], -1)
    ay, by = ALT[1] - 0.5, NEU[1] - 0.5
    a, b = np.array([ay, ax - x0]) * K + (K - 1) / 2, np.array([by, bx - x0]) * K + (K - 1) / 2
    gedreht = np.stack([nd.affine_transform(fein[..., c], R, a - R @ b, order=3) for c in range(4)], -1)
    gedreht = np.stack([np.asarray(Image.fromarray(gedreht[..., c]).resize((x1 - x0, H), Image.LANCZOS)) for c in range(4)], -1)
    kanonen[:H, x0:x1] += np.clip(gedreht, 0, 1)
    # der Schaft war zur Hälfte vom Arm verdeckt: fehlende Seite aus der sichtbaren spiegeln
    x = np.arange(410, ACHSE)
    q = 2 * ACHSE - x
    if sp:
        x, q = W - 1 - x, W - 1 - q
    kanonen[100:H, x] = kanonen[100:H, q]
kanonen[156:H] = 0
kanonen[..., :3] = np.minimum(kanonen[..., :3], kanonen[..., 3:])
if len(sys.argv) > 3:
    # Cockpit und Kanonengehäuse aus dem 3D-Modell, genau von oben gerendert (aufsicht.py)
    c = np.asarray(Image.open(sys.argv[3]).convert('RGBA').resize((W, W), Image.LANCZOS)).astype(np.float32) / 255
    c[..., :3] *= c[..., 3:]
    gehaeuse = c * np.clip(maske(GEHAEUSE, False, 0.3) + maske(GEHAEUSE, True, 0.3), 0, 1)
    cockpit = c * np.clip(maske(COCKPIT, False, 0.5) + maske(COCKPIT, True, 0.5), 0, 1)
    aus = ueber(cockpit, ueber(rest, ueber(gehaeuse, kanonen)))
else:
    aus = ueber(rest, kanonen)
a = np.clip(aus[..., 3:], 0, 1)
rgb = np.where(a > 1e-4, aus[..., :3] / np.maximum(a, 1e-4), 0)
Image.fromarray((np.dstack([np.clip(rgb, 0, 1), a]) * 255 + 0.5).astype('uint8')).save(ziel)
