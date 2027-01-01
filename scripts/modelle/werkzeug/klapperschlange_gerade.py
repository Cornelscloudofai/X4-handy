"""Klapperschlange: Bildfehler im gemalten Bild beheben. python klapperschlange_gerade.py <ein.png> <spiel.png> <vorlage.png>

Gefunden: Panzerplatten links und rechts verschieden gefärbt, ein überzähliges Paar runder Turmluken ohne Turm, die übrigen Luken schräg gekippt,
ein Schleier aus fast durchsichtigen Punkten rund ums Schiff. Ergebnis: saubere linke Hälfte gespiegelt, zwölf runde Luken genau unter den Türmen.
Die Vorlage für das 3D-Modell bekommt gar keine gemalten Luken, dort sitzen echte Sockel.
"""
import sys
import cv2
import numpy as np
im = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED).astype(np.float32)
im[im[..., 3] < 24] = 0
kern = cv2.erode((im[..., 3] > 0).astype(np.uint8), np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats((im[..., 3] > 0).astype(np.uint8))
im[lab != 1 + np.argmax(st[1:, 4])] = 0  # lose Krümel neben dem Schiff
LUKEN = [(583, 212), (566, 307.5), (565, 390), (557.5, 582.5), (549.5, 696.5), (541.5, 795), (538.5, 923)]
TUERME = [(566, 307.5), (565, 390), (557.5, 582.5), (549.5, 696.5), (541.5, 795), (538.5, 923)]


def spiegeln(a):
    o = a.copy()
    o[:, 628:] = a[:, 627:1:-1][:, :626]
    return o


maske = np.zeros(im.shape[:2], np.uint8)
for x, y in LUKEN:
    cv2.circle(maske, (round(x), round(y)), 15, 255, -1)
farbe = np.clip(im[..., :3], 0, 255).astype(np.uint8)
glatt = cv2.inpaint(farbe, maske, 9, cv2.INPAINT_TELEA).astype(np.float32)
koernung = farbe.astype(np.float32) - cv2.GaussianBlur(farbe.astype(np.float32), (0, 0), 2.5)  # Körnung des Lacks aus der Nachbarschaft, damit die Stelle nicht glatt wirkt
w = cv2.GaussianBlur(maske.astype(np.float32) / 255, (0, 0), 1.2)[..., None]
ohne = im.copy()
ohne[..., :3] = im[..., :3] * (1 - w) + np.clip(glatt + np.roll(koernung, 31, 0) * 0.5, 0, 255) * w
ohne = spiegeln(ohne)
cv2.imwrite(sys.argv[3], np.clip(ohne, 0, 255).astype(np.uint8))
g = 4  # runde Luke: Schatten, heller Ring, dunkle Scheibe, Zahnkranz
spiel = ohne.copy()
for x0, y0 in TUERME:
    for x in (x0, 1255 - x0):
        k = 20
        yy, xx = np.mgrid[0:2 * k * g, 0:2 * k * g].astype(np.float32) / g - k
        ix, iy = int(x), int(y0)
        r, q = np.hypot(xx - (x - ix), yy - (y0 - iy)), np.arctan2(xx, -yy)
        licht = 0.62 + 0.38 * np.cos(q + 0.7)
        f = np.zeros((*r.shape, 4), np.float32)
        for aus, innen, ton in ((12.4, 0, 16), (11.4, 9.4, None), (9.4, 0, 30), (7.2, 6.2, 74), (3.2, 0, 62), (1.8, 0, 24)):
            m = (r <= aus) & (r >= innen)
            f[m] = np.stack([np.full(m.sum(), 255.)] * 4, 1)
            v = (150 + 90 * licht[m]) if ton is None else np.full(m.sum(), float(ton)) * (0.8 + 0.4 * licht[m])
            f[m, 0], f[m, 1], f[m, 2] = v * 1.02, v, v * 0.97
        for s in range(8):  # Bolzen im Ring
            a = s * np.pi / 4 + np.pi / 8
            f[np.hypot(xx - 10.4 * np.sin(a), yy + 10.4 * np.cos(a)) < 0.7, :3] = 60
        f = cv2.resize(f, (2 * k, 2 * k), interpolation=cv2.INTER_AREA)
        al = f[..., 3:] / 255
        t = spiel[iy - k:iy + k, ix - k:ix + k, :3]
        schatten = cv2.GaussianBlur(al[..., 0], (0, 0), 2)[..., None]
        t[:] = t * (1 - 0.45 * schatten) * (1 - al) + f[..., :3] * al
cv2.imwrite(sys.argv[2], np.clip(spiel, 0, 255).astype(np.uint8))
