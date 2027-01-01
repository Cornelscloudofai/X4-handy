"""Waran: Im gemalten Bild laufen die beiden Bugrohre schräg aufeinander zu und die Klingenspitzen liegen vor den Mündungen.
Hier wird das Bild zeilenweise so verschoben, dass die Rohre genau nach vorn zeigen und freie Bahn haben. python waran_gerade.py <ein.png> <aus.png>"""
import sys
import cv2
import numpy as np
im = np.roll(cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED), 2, 1)  # die Maße unten zählen von einer um 2 Punkte verschobenen Achse
s, M, ROHR = im.shape[1] / 1024, 512, 487
i = lambda y, a, b: np.interp(y, a, b)
h, b = im.shape[:2]
kx, ky = np.meshgrid(np.arange(b, dtype=np.float32), np.arange(h, dtype=np.float32))
for zeile in range(round(215 * s)):
    y = zeile / s
    mitte = i(y, [28, 43, 50, 80, 95, 115, 130, 145, 155, 165, 200], [487, 487, 485.5, 484.3, 483.8, 483, 482, 481, 480.5, 479, 479])
    innen = i(y, [0, 5, 28, 43, 60, 90, 110, 160, 175, 215], [485.5, 485.2, 483, 480.5, 478.4, 475.4, 471.5, 468, 466, 466])  # Innenkante der Klinge
    ziel = mitte + (ROHR - mitte) * i(y, [195, 213], [1, 0])
    weg = i(y, [0, 5, 28, 62], [5.5, 5.5, 3.8, 0]) if y < 62 else 0
    x = np.arange(b) / s
    l = np.where(x <= M, x, 2 * M - x)
    re = max(ziel + 12, 505)
    vor, nach = ([440, innen, mitte - 7.5, mitte + 7.5, 508], [440, innen - weg, ziel - 7.5, ziel + 7.5, 508])
    if y < 27:  # vor der Mündung gibt es nur die Klinge
        vor, nach = [440, innen, 508], [440, innen - weg, 508]
    if vor[2] < vor[1] + 0.2: vor[2] = vor[1] + 0.2
    if nach[2] < nach[1] + 0.3: nach[1] = nach[2] - 0.3
    q = np.interp(l, nach, vor, left=None, right=None)
    q = np.where((l > 440) & (l < 508), q, l)
    kx[zeile] = np.where(x <= M, q, 2 * M - q) * s
a = im.astype(np.float32); a[..., :3] *= a[..., 3:] / 255
o = cv2.remap(a, kx, ky, cv2.INTER_LANCZOS4)
o[..., 3] = np.clip(o[..., 3], 0, 255); w = np.maximum(o[..., 3:], 1) / 255
o[..., :3] = np.clip(o[..., :3] / w, 0, 255)
o = np.roll(o.astype(np.uint8), -2, 1)  # und wieder zurück
cv2.imwrite(sys.argv[2], o)

# Zweiter Durchgang: der Rest Schräglage (3 Punkte auf 80) wird zeilenweise herausgeschoben, danach zeigen beide Rohre genau nach vorn
b = cv2.imread(sys.argv[2], cv2.IMREAD_UNCHANGED).astype(np.float32)
b[..., :3] *= b[..., 3:] / 255
for _ in range(2):
    for y in range(38, 128):
        weg, k = float(np.interp(y, [45, 124], [3.0, 0.0])), 718 if y < 64 else 720  # k: erster Punkt neben der Klinge
        x = np.arange(k, 752, dtype=np.float32)
        n = cv2.remap(b[y:y + 1], np.maximum(x - weg, k)[None], np.zeros((1, len(x)), np.float32), cv2.INTER_LINEAR)
        luecke = np.clip(weg - np.arange(len(x)), 0, 1)[:, None]
        b[y, k:752] = n[0] * (1 - luecke * ([0.75, 0.75, 0.75, 0.5] if y < 64 else [0.6, 0.6, 0.6, 0.0]))
    b = b[:, ::-1].copy()
b[..., :3] *= 255 / np.maximum(b[..., 3:], 1)
cv2.imwrite(sys.argv[2], np.clip(b, 0, 255).astype(np.uint8))
