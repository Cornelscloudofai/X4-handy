"""Bereitet das Schiffsbild als Bemalung vor: Ränder nach außen verlängern, Masken für Lackplatten und Leuchtschlitze."""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

quelle, ziel = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(quelle).convert('RGBA')).astype(float) / 255
a = im[..., 3]
_, (iy, ix) = nd.distance_transform_edt(a < 0.98, return_indices=True)
farbe = im[iy, ix, :3]
r, g, b = farbe[..., 0], farbe[..., 1], farbe[..., 2]
lack = ((r - b > 0.17) & (r > 0.3)).astype(float)
lack = nd.binary_opening(lack > 0, iterations=2)
glut = np.clip((r - 0.8) / 0.15, 0, 1) * np.clip((0.33 - b) / 0.12, 0, 1) * np.clip((r - g - 0.12) / 0.15, 0, 1)
kern, n = nd.label(glut > 0.45)
gross = nd.sum(np.ones_like(kern), kern, range(1, n + 1))
schlitz = nd.binary_dilation(np.isin(kern, 1 + np.flatnonzero(gross > 14)), iterations=5)
schlitz[:, 270:480] &= ~((np.arange(1024)[:, None] > 530) & (np.arange(1024)[:, None] < 590))  # Glanz auf dem Lack, kein Licht
glut = schlitz * np.clip((r - 0.45) / 0.45, 0, 1) ** 1.5 * np.clip((r - b - 0.3) / 0.3, 0, 1)
lack = lack & ~schlitz
# doppelt so groß rechnen, damit nahe Aufnahmen weich statt pixelig aussehen
N = 4096
def speichern(name, feld):
    q = Image.fromarray((np.clip(feld, 0, 1) * 255).astype('uint8'))
    q.resize((N, N), Image.LANCZOS).save(f'{ziel}/{name}.png')
speichern('farbe', farbe)
speichern('lack', nd.gaussian_filter(nd.binary_dilation(lack, iterations=3).astype(float), 1.0))
speichern('glut', nd.gaussian_filter(glut, 0.6))
hell = farbe @ np.array([0.3, 0.59, 0.11])
speichern('hoehe', 0.5 + 1.6 * (hell - nd.gaussian_filter(hell, 9)))
