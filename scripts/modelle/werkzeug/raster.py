"""Ausschnitt eines Schiffsbilds stark vergrößert mit feinem Raster zum Ablesen der Maße:
python raster.py <bild> <ziel.png> x0 y0 x1 y1 [vergrößerung] [einheiten: Breite des Bilds in Maßeinheiten, sonst 1024]"""
import sys
import cv2
import numpy as np
bild, ziel, *z = sys.argv[1:]
x0, y0, x1, y1 = (float(v) for v in z[:4])
k, e = float(z[4]) if len(z) > 4 else 6.0, float(z[5]) if len(z) > 5 else 1024.0
im = cv2.imread(bild, cv2.IMREAD_UNCHANGED)
s = im.shape[1] / e
a = im[..., 3:].astype(float) / 255
im = (im[..., :3] * a + np.array([54, 46, 40]) * (1 - a)).astype(np.uint8)
o = cv2.resize(im[round(y0 * s):round(y1 * s), round(x0 * s):round(x1 * s)], (round((x1 - x0) * k), round((y1 - y0) * k)), interpolation=cv2.INTER_CUBIC)
o = np.clip(o.astype(float) * 1.5 + 12, 0, 255).astype(np.uint8)
fein = 10 if x1 - x0 < 400 else 50
for v in np.arange(np.ceil(x0 / fein) * fein, x1, fein):
    g = v % 50 == 0
    p = round((v - x0) * k); o[:, p:p + 1] = o[:, p:p + 1] * 0.45 + np.array([120, 200, 120] if g else [90, 90, 90]) * 0.55
    if g or k >= 5: cv2.putText(o, f'{v:.0f}', (p + 2, 11), 0, 0.38, (120, 255, 120), 1, cv2.LINE_AA)
for v in np.arange(np.ceil(y0 / fein) * fein, y1, fein):
    g = v % 50 == 0
    p = round((v - y0) * k); o[p:p + 1] = o[p:p + 1] * 0.45 + np.array([120, 200, 120] if g else [90, 90, 90]) * 0.55
    if g or k >= 3: cv2.putText(o, f'{v:.0f}', (2, p - 2), 0, 0.38, (120, 255, 120), 1, cv2.LINE_AA)
cv2.imwrite(ziel, o)
