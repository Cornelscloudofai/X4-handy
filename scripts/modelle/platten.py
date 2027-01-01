"""Findet die Panzerplatten im Schiffsbild von selbst: python platten.py <bild> <ziel.json> <übersicht.png> [links|rechts|beide] [grob]

Fugen sind im Bild dunkle Linien. Dazwischen liegt je eine Platte. Heraus kommen je Platte ein vereinfachter Umriss (Bildpunkte), die mittlere Farbe
und ob sie Lack (rot) oder Metall (dunkel) ist. Die Übersicht zeigt die Nummern; im Schiffsprogramm nennt man dann nur noch Nummern statt Umrisse.
"""
import json
import sys
import cv2
import numpy as np
from scipy import ndimage as nd
from skimage.segmentation import watershed

quelle, ziel, bild = sys.argv[1:4]
seite = sys.argv[4] if len(sys.argv) > 4 else 'links'
grob = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
im = cv2.imread(quelle, cv2.IMREAD_UNCHANGED)
a = im[..., 3] > 200
bgr = im[..., :3].copy()
bgr[~a] = 0
glatt = cv2.bilateralFilter(bgr, 9, 40, 5)
lab = cv2.cvtColor(glatt, cv2.COLOR_BGR2LAB).astype(np.float32)
L = lab[..., 0]
fuge = cv2.morphologyEx(L, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
kante = np.sqrt(sum(cv2.Sobel(lab[..., k], cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(lab[..., k], cv2.CV_32F, 0, 1) ** 2 for k in range(3)))
wand = np.maximum(fuge / 34, kante / 190)
wand = cv2.GaussianBlur(wand, (0, 0), 1.0 * grob)
frei = (wand < 0.42) & a
d = nd.distance_transform_edt(frei)
kern, _ = nd.label(d > 3.2 * grob)
seg = watershed(wand - d * 0.02, kern, mask=a)
r, b = glatt[..., 2].astype(float) / 255, glatt[..., 0].astype(float) / 255
platten, zeig = [], cv2.resize(bgr, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
for k in range(1, seg.max() + 1):
    m = (seg == k)
    n = int(m.sum())
    if n < 170 * grob:
        continue
    ys, xs = np.nonzero(m)
    cx, cy = xs.mean(), ys.mean()
    if (seite == 'links' and cx > im.shape[1] / 2 + 4) or (seite == 'rechts' and cx < im.shape[1] / 2 - 4):
        continue
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = nd.binary_fill_holes(m).astype(np.uint8)
    ko, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not ko:
        continue
    c = max(ko, key=cv2.contourArea)
    p = cv2.approxPolyDP(c, 2.0 * grob, True)[:, 0]
    if len(p) < 3:
        continue
    lack = float(((r - b > 0.17) & (r > 0.3))[seg == k].mean())
    farbe = [int(v) for v in np.median(bgr[seg == k], axis=0)[::-1]]
    platten.append(dict(poly=[[int(x), int(y)] for x, y in p], lack=round(lack, 2), farbe=farbe, flaeche=n, mitte=[round(cx), round(cy)]))
platten.sort(key=lambda q: (q['mitte'][1] // 40, q['mitte'][0]))
for v in range(0, max(im.shape[:2]), 50):  # Raster zum Ablesen, alle 50 Bildpunkte
    s = 90 if v % 100 == 0 else 45
    cv2.line(zeig, (v * 2, 0), (v * 2, im.shape[0] * 2 - 1), (s, s, s), 1)
    cv2.line(zeig, (0, v * 2), (im.shape[1] * 2 - 1, v * 2), (s, s, s), 1)
for i, q in enumerate(platten):
    f = (0, 255, 255) if q['lack'] > 0.5 else (255, 200, 80)
    cv2.polylines(zeig, [np.array(q['poly'], np.int32) * 2 + 1], True, f, 1, cv2.LINE_AA)
    x, y = q['mitte']
    t = str(i)
    cv2.putText(zeig, t, (x * 2 - 7 * len(t), y * 2 + 6), 0, 0.55, (0, 0, 0), 4, cv2.LINE_AA)
    cv2.putText(zeig, t, (x * 2 - 7 * len(t), y * 2 + 6), 0, 0.55, (255, 255, 255), 1, cv2.LINE_AA)
for v in range(0, max(im.shape[:2]), 50):
    for u in range(0, max(im.shape[:2]) * 2 - 200, 500):
        cv2.putText(zeig, str(v), (u + 2, v * 2 - 3), 0, 0.45, (120, 230, 120), 1, cv2.LINE_AA)
        cv2.putText(zeig, str(v), (v * 2 + 2, u + 12), 0, 0.45, (120, 230, 120), 1, cv2.LINE_AA)
json.dump(platten, open(ziel, 'w'))
cv2.imwrite(bild, zeig)
print(len(platten), 'Platten')
