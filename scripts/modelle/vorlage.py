"""Bereitet das Schiffsbild als Bemalung vor: python vorlage.py <bild> <zielordner> [ton]

Ränder nach außen verlängern, Masken für Lackplatten und Leuchtschlitze. Mit „ton“ kommen Lack- und Metallfarbe der Seitenflächen aus dem Bild
(ton_lack, ton_metall, farben.json) und die Leuchtschlitze nur aus den Bauteilen; ohne „ton“ gilt das Rostrot der Mamba.
"""
import json
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

quelle, ziel, ton = sys.argv[1], sys.argv[2], 'ton' in sys.argv[3:]
im = np.asarray(Image.open(quelle).convert('RGBA')).astype(float) / 255
a = im[..., 3]
B, H = im.shape[1], im.shape[0]  # Bilder dürfen größer als 1024 Punkte sein und hochkant stehen
K = B / 1024 if B == H else 1.0  # Abstände wachsen mit der Auflösung
_, (iy, ix) = nd.distance_transform_edt(a < 0.98, return_indices=True)
farbe = im[iy, ix, :3]
r, g, b = farbe[..., 0], farbe[..., 1], farbe[..., 2]
lack = ((r - b > 0.17) & (r > 0.3)).astype(float)
lack = nd.binary_opening(lack > 0, iterations=2)
glut = np.clip((r - 0.8) / 0.15, 0, 1) * np.clip((0.33 - b) / 0.12, 0, 1) * np.clip((r - g - 0.12) / 0.15, 0, 1)
kern, n = nd.label(glut > 0.45)
gross = nd.sum(np.ones_like(kern), kern, range(1, n + 1))
schlitz = nd.binary_dilation(np.isin(kern, 1 + np.flatnonzero(gross > 14)), iterations=5)
if not ton:
    schlitz[:, 270:480] &= ~((np.arange(1024)[:, None] > 530) & (np.arange(1024)[:, None] < 590))  # Glanz auf dem Lack, kein Licht
glut = schlitz * np.clip((r - 0.45) / 0.45, 0, 1) ** 1.5 * np.clip((r - b - 0.3) / 0.3, 0, 1)
lack = lack if ton else lack & ~schlitz
# doppelt so groß rechnen, damit nahe Aufnahmen weich statt pixelig aussehen
N = (4096, round(4096 * H / B)) if B >= H else (round(4096 * B / H), 4096)
if B != H:
    N = (B * 2, H * 2)  # sehr lange Schiffe: doppelte Bildauflösung
def speichern(name, feld):
    q = Image.fromarray((np.clip(feld, 0, 1) * 255).astype('uint8'))
    q.resize(N, Image.LANCZOS).save(f'{ziel}/{name}.png')
speichern('farbe', farbe)
speichern('lack', nd.gaussian_filter(nd.binary_dilation(lack, iterations=round(3 * K)).astype(float), 1.0 * K))
speichern('glut', nd.gaussian_filter(glut, 0.6))
hell = farbe @ np.array([0.3, 0.59, 0.11])
speichern('hoehe', 0.5 + 1.6 * (hell - nd.gaussian_filter(hell, 9 * K)))

if ton:
    speichern('glut', glut * 0)
    fest = a > 0.98
    rot = g / np.maximum(r, 1e-3)
    rot = rot < 1.15 * np.median(rot[lack & fest])  # gelbe Markierungen und rostige Rohre sind kein Lackton
    schwer = lambda f, m: np.stack([nd.gaussian_filter(f[..., k] * m, 11 * K) for k in range(3)], -1) / np.maximum(nd.gaussian_filter(m, 11 * K), 1e-5)[..., None]
    for name, maske in (('lack', lack & fest & rot), ('metall', ~nd.binary_dilation(lack, iterations=4) & fest & (glut < 0.02) & (r < 0.75))):
        f = schwer(farbe, maske.astype(float))
        nah = nd.gaussian_filter(maske.astype(float), 11 * K) > 0.02
        _, (iy, ix) = nd.distance_transform_edt(~nah, return_indices=True)
        speichern('ton_' + name, f[iy, ix])
    linear = lambda c: [float(((v + 0.055) / 1.055) ** 2.4) if v > 0.04 else float(v / 12.92) for v in c]
    px = farbe[lack & fest]
    json.dump(dict(lack=linear(np.median(px, axis=0)), hell=linear(np.percentile(px, 88, axis=0))), open(f'{ziel}/farben.json', 'w'))
