"""Nachbearbeitung der Dockbilder: Dunst nach Entfernung, Überstrahlen, Tonwerte.

python entwickeln.py <bild.exr> <aus.png> blick|uebersicht|platz [belichtung]   fertiges Bild
"""
import os
import sys
import cv2
import numpy as np
import OpenEXR
from dunst import dunst, schein


def lies(p):
    k = {}
    for q in OpenEXR.File(p).parts:
        for n, c in q.channels.items(): k[n.split('.', 1)[1]] = np.asarray(c.pixels, np.float32)
    return k['Combined'][..., :3], k['Depth.Z']


def strahlen(art, h, b, k=None):
    """Blickrichtung (Azimut ab +y nach rechts, Höhe) und Höhe des Blickpunkts je Bildpunkt."""
    x, y = (np.arange(b) + .5) / b, (np.arange(h) + .5) / h
    if art == 'blick':
        az, el = np.meshgrid(np.radians(-60 + 135 * x), np.radians(40 - 65 * y)); return az, el, 12.0
    if art == 'platz':
        az, el = np.meshgrid(k[4] + k[0] + (k[1] - k[0]) * x, k[3] + (k[2] - k[3]) * y); return az, el, 0.0
    M, w = k[:4].astype(float), float(k[4, 0]); t = np.tan(w / 2); f = h / b; X, Y = np.meshgrid((2 * x - 1) * t, (1 - 2 * y) * t * f); d = np.stack([X, Y, -np.ones_like(X)], -1) @ M[:3, :3].T; d /= np.linalg.norm(d, axis=-1, keepdims=True)
    return np.arctan2(d[..., 0], d[..., 1]), np.arcsin(d[..., 2]), M[2, 3]


def film(f):
    """Filmkurve mit sanften Lichtern; behält Farbe in hellen Stellen."""
    a = f @ np.array([[.842, .0423, .0424], [.0784, .878, .0784], [.0792, .0792, .879]]); q = np.clip((np.log2(np.maximum(a, 1e-10)) + 12.47393) / 16.5, 0, 1)
    k = 15.5 * q ** 6 - 40.14 * q ** 5 + 31.96 * q ** 4 - 6.868 * q ** 3 + .4298 * q ** 2 + .1191 * q - .00232
    l = (k * [.2126, .7152, .0722]).sum(-1, keepdims=True); k = np.maximum(k, 0) ** 1.18; k = l ** 1.18 + 1.28 * (k - l ** 1.18)
    return np.clip(k @ np.array([[1.19687900, -.0528968, -.0529716], [-.0980208, 1.15190312, -.0980434], [-.0990297, -.0989611, 1.15107367]]), 0, 1)


if __name__ == '__main__':
    EIN, AUS, ART = sys.argv[1:4]; EV = float(sys.argv[4]) if len(sys.argv) > 4 else 0
    f, z = lies(EIN); h, b = z.shape; az, el, hoch = strahlen(ART, h, b, np.load(EIN + '.npy') if ART != 'blick' else None); d = np.minimum(z, 1e6); oben = hoch + np.sin(el) * np.minimum(d, 9000)
    f = dunst(f, z, az, el, oben, 1.0 if ART == 'blick' else .8); f = schein(f) * 2 ** EV
    cv2.imwrite(AUS, (film(f)[..., ::-1] * 255 + .5).astype(np.uint8)); print('fertig', AUS)
