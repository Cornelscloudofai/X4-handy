"""Leuchten nach dem Rendern: helle, kräftig orange Stellen bekommen einen weichen Schein. python nachglanz.py <bild…> (überschreibt)

Umgebungsvariable GLANZ (Vorgabe 1): Stärke; bei kräftig rot und orange lackierten Schiffen kleiner wählen, sonst leuchtet der Lack mit.
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


def glanz(p):
    im = Image.open(p)
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255
    c = a[..., :3] ** 2.2
    s = np.clip((c[..., 0] - 0.78) / 0.2, 0, 1) * np.clip((c[..., 0] - c[..., 2] - 0.42) / 0.3, 0, 1)
    k = im.width / 1600
    q = c * s[..., None]
    schein = sum(w * np.stack([gaussian_filter(q[..., i], r * k) for i in range(3)], -1) for r, w in ((4, 0.7), (14, 0.9), (48, 1.1)))
    schein *= np.array([1.0, 0.42, 0.16])
    schein *= float(os.environ.get('GLANZ', 1))
    c = 1 - (1 - np.clip(c, 0, 1)) * np.exp(-1.6 * schein)
    alpha = np.maximum(a[..., 3], np.clip(schein.max(-1) * 1.2, 0, 1))
    out = np.dstack([np.clip(c, 0, 1) ** (1 / 2.2), alpha])
    bild = Image.fromarray((out * 255 + 0.5).astype('uint8'))
    (bild if im.mode == 'RGBA' else bild.convert('RGB')).save(p)


if __name__ == '__main__':
    with ProcessPoolExecutor() as ex:
        list(ex.map(glanz, sys.argv[1:]))
