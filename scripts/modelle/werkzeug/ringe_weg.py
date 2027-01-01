"""Nimmt aufgemalte kleine Turmringe aus einem Ausgangsbild: python ringe_weg.py <bild.webp> <ziel.webp>

Die Türme sitzen im 3D-Modell auf echten Sockeln, oft an anderer Stelle; gemalte Ringe schauen sonst daneben oder auf tieferen Platten hervor.
Gesucht werden helle, graue Ringe von 18 bis 30 Bildpunkten Durchmesser; die Stelle wird aus dem Umfeld gefüllt und bekommt die Körnung des Blechs zurück.
"""
import sys
import cv2
import numpy as np

im = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED)
f = im[..., :3]
hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
hell = ((hsv[..., 2] > 150) & (hsv[..., 1] < 60)).astype(np.uint8)
hell = cv2.morphologyEx(hell, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
n, _, st, mi = cv2.connectedComponentsWithStats(hell)
ringe = []
for (x, y, b, h, a), (cx, cy) in zip(st[1:], mi[1:]):
    if 16 <= b <= 34 and 16 <= h <= 34 and abs(b - h) < 7:
        mx, my, r = x + b / 2, y + h / 2, (b + h) / 4
        ys, xs = np.mgrid[int(my - 4):int(my + 5), int(mx - 4):int(mx + 5)]
        if hsv[ys, xs, 2].mean() < 90 and a > 0.25 * np.pi * r * r:  # dunkles Loch in der Mitte
            ringe.append((mx, my, r))
maske = np.zeros(f.shape[:2], np.uint8)
for x, y, r in ringe:
    cv2.circle(maske, (round(x), round(y)), round(r + 5), 255, -1, cv2.LINE_AA)
neu = cv2.inpaint(f, (maske > 0).astype(np.uint8), 7, cv2.INPAINT_TELEA).astype(np.float32)
korn = f.astype(np.float32) - cv2.GaussianBlur(f.astype(np.float32), (0, 0), 2.5)  # Körnung von einer Stelle daneben
for x, y, r in ringe:
    R = round(r + 6)
    x, y = round(x), round(y)
    beste = min(((maske[y + dy - R:y + dy + R, x + dx - R:x + dx + R] > 0).sum() * 9 + np.abs(korn[y + dy - R:y + dy + R, x + dx - R:x + dx + R]).mean(), dx, dy)
                for dx in range(-60, 61, 6) for dy in range(-60, 61, 6) if 0 < y + dy - R and y + dy + R < f.shape[0] and 0 < x + dx - R and x + dx + R < f.shape[1])
    _, dx, dy = beste
    k = korn[y + dy - R:y + dy + R, x + dx - R:x + dx + R]
    m = (maske[y - R:y + R, x - R:x + R] / 255.0)[..., None]
    neu[y - R:y + R, x - R:x + R] += k * m
weich = cv2.GaussianBlur(maske, (0, 0), 1.2).astype(np.float32)[..., None] / 255
weich = np.maximum(weich, maske[..., None] / 255.0)
im[..., :3] = np.clip(f * (1 - weich) + neu * weich, 0, 255).astype(np.uint8)
im[im[..., 3] == 0] = 0
cv2.imwrite(sys.argv[2], im, [cv2.IMWRITE_WEBP_QUALITY, 101])  # 101 = verlustfrei
print(len(ringe), 'Ringe entfernt, Durchmesser', sorted({round(2 * r) for *_, r in ringe}))
