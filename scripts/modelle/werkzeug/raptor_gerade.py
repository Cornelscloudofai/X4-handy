"""Raptor: Bildfehler im gemalten Bild beheben. python raptor_gerade.py <ein.png> <aus.png> [vorlage]

Das Bild ist aus vier Stücken zusammengesetzt. An den Nähten (y = 1254, 2508, 3762) sprangen Helligkeit und Kanten, dort lagen auch angeschnittene Turmringe.
Außerdem: links und rechts verschiedene Platten, zwei Turmringe am Bug ohne Turm, ein Schleier aus fast durchsichtigen Punkten. Für beide Ebenen (ganzes Schiff und obere
Panzerdecks) mit denselben Maßen benutzen. vorlage: ohne gemalte Triebwerksflammen, als Bemalung für das 3D-Modell.
"""
import os
import sys
import cv2
import numpy as np
ein, aus = sys.argv[1:3]
im = cv2.imread(ein, cv2.IMREAD_UNCHANGED).astype(np.float32)
lage = cv2.imread(os.environ.get('GANZ', ein), cv2.IMREAD_UNCHANGED).astype(np.float32)  # Verschiebungen immer am ganzen Schiff messen, damit beide Ebenen übereinander bleiben
NAHT, A = (1254, 2508, 3762), 625.5
dunst = (im[..., 3] < 24) & (np.arange(im.shape[0])[:, None] < 4700)
im[dunst] = 0
im[..., :3] *= im[..., 3:] / 255
lage[lage[..., 3] < 24] = 0
lage[..., :3] *= lage[..., 3:] / 255


def versatz(oben, unten, weit=16):
    """Welche Stelle der unteren Zeile gehört zu welcher der oberen? Verschiebung je Spalte, weich über die Breite."""
    f = lambda z: np.concatenate([z, 3 * (z - cv2.blur(z, (1, 9)))], 1)
    o, u = f(oben), f(unten)
    n, s = len(o), np.arange(-weit, weit + 1)
    k = np.stack([np.abs(o - u[np.clip(np.arange(n) + d, 0, n - 1)]).mean(1) for d in s], 1)
    k = cv2.blur(k, (1, 7)) + np.abs(s) * 0.25
    w, von = k[0], np.zeros(k.shape, int)
    for x in range(1, n):
        m = np.stack([np.r_[1e9, w[:-1]] + 6, w, np.r_[w[1:], 1e9] + 6])
        von[x] = m.argmin(0) - 1
        w = m.min(0) + k[x]
    d = np.zeros(n)
    d[-1] = w.argmin()
    for x in range(n - 1, 0, -1):
        d[x - 1] = d[x] + von[x, int(d[x])]
    return cv2.GaussianBlur((d - weit).astype(np.float32)[:, None], (1, 1), 0)[:, 0]


H, B = im.shape[:2]
for y in NAHT:
    d = versatz(lage[y - 4:y].mean(0), lage[y:y + 4].mean(0))
    d = cv2.GaussianBlur(d[:, None], (1, 21), 4)[:, 0]
    for z in range(y - 70, y + 70):
        if z < y:
            a = 0.5 * np.clip(1 - (y - 1 - z) / 70, 0, 1) ** 2
            kx = np.arange(B) - d * a
        else:
            a = 0.5 * np.clip(1 - (z - y) / 70, 0, 1) ** 2
            kx = np.arange(B) + d * a
        im[z] = cv2.remap(im[z:z + 1], kx.astype(np.float32)[None], np.zeros((1, B), np.float32), cv2.INTER_CUBIC)[0]
    im = np.clip(im, 0, 255)
    for nah, weit, streu in ((5, 170, 26), (2, 26, 4)):  # erst die Helligkeit weiträumig angleichen, dann die feinen Reste direkt an der Naht
        o, u = im[y - nah:y].mean(0), im[y:y + nah].mean(0)
        beide = ((o[:, 3] > 200) & (u[:, 3] > 200)).astype(np.float32)[:, None]
        g = cv2.GaussianBlur((u - o)[:, :3] * beide, (1, 2 * int(3 * streu) + 1), streu) / np.maximum(cv2.GaussianBlur(beide, (1, 2 * int(3 * streu) + 1), streu), 0.05).reshape(-1, 1)
        for z in range(y - weit, y + weit):
            t = (y - 0.5 - z) / weit
            a = 0.5 * (1 - abs(t)) ** 2 * (1 if t > 0 else -1)
            im[z, :, :3] += g * a * (im[z, :, 3:] / 255)
    im = np.clip(im, 0, 255)

# linke Seite gespiegelt nach rechts: beide Seiten tragen danach dieselben Platten und die Türme sitzen genau auf ihren Ringen
im[:, 626:1252] = im[:, :626][:, ::-1]
im[:, 1252:] = 0

# Turmringe: angeschnittene und schiefe Reihen neu setzen, zwei überzählige am Bug entfernen
weg = [(605, 785)] + [(x, y) for y in (2397, 2440, 2485, 2512, 2546, 2587) for x in (462, 499)] + [(x, y) for y in (3755, 3785, 3828, 3871) for x in (221, 258)]
neu = [(x, 2394 + 39 * k) for k in range(6) for x in (461, 498)] + [(x, 3746 + 42 * k) for k in range(4) for x in (221, 258)]
yy, xx = np.mgrid[-20:21, -20:21]
r = np.hypot(xx, yy)
muster = np.median([im[2996 + 44 * k - 20:2996 + 44 * k + 21, x - 20:x + 21, :3] for k in (0, 1) for x in (439, 476)], 0)
fl = np.clip(im[..., :3], 0, 255).astype(np.uint8)
maske = np.zeros((H, B), np.uint8)
for x, y in weg:
    for q in (x, 1251 - x):
        cv2.circle(maske, (q, y), 17, 255, -1)
maske[im[..., 3] < 250] = 0
glatt = cv2.inpaint(fl, maske, 7, cv2.INPAINT_TELEA).astype(np.float32)
korn = fl - cv2.GaussianBlur(fl, (0, 0), 2.0).astype(np.float32)
w = cv2.GaussianBlur(maske.astype(np.float32) / 255, (0, 0), 1.2)[..., None]
im[..., :3] = im[..., :3] * (1 - w) + (glatt + np.roll(korn, (0, -75), (0, 1)) * 0.6) * w
ring = np.clip((13.5 - r) / 2, 0, 1)[..., None]
schatten = np.exp(-((r - 12) / 4) ** 2)[..., None] * 0.35 * (r > 11)[..., None]
for x, y in neu:
    for q in (x, 1251 - x):
        t = im[y - 20:y + 21, q - 20:q + 21]
        if np.median(t[..., 3]) > 250:
            t[..., 3] = np.where(r < 18, 255, t[..., 3])  # kleine Löcher an der alten Schnittkante schließen
            t[..., :3] = (t[..., :3] * (1 - schatten)) * (1 - ring) + muster * ring
if 'vorlage' in sys.argv:
    im[4775:, 470:782] = 0
im[..., :3] *= 255 / np.maximum(im[..., 3:], 1)
cv2.imwrite(aus, np.clip(im, 0, 255).astype(np.uint8))
