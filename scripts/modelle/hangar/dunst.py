"""Dunst und Überstrahlen für die Dockbilder (ohne Blender nutzbar)."""
import numpy as np

SONNE = (0.80, 0.50, 0.42)
DICHTE = 16000.0  # Meter, nach denen zwei Drittel im Dunst verschwunden sind


def dunst(f, z, az, el, oben, kraft=1.0):
    """Dunst im Dock: wird mit der Entfernung dichter, unten am dichtesten, zur Sonne hin heller."""
    d = np.minimum(z, 9000.0); tief = np.clip((500 - oben) / 1400, 0, 1.6); k = 1 - np.exp(-np.maximum(d - 150, 0) / DICHTE * (1 + 2.2 * tief) * kraft); k[z > 20000] = .05 * kraft
    s = np.array(SONNE); s = s / np.linalg.norm(s); r = np.stack([np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el)], -1); c = np.clip((r * s).sum(-1), 0, 1)
    farbe = np.array([.020, .078, .100]) + c[..., None] ** 6 * np.array([.30, .23, .15]) + c[..., None] ** 2 * np.array([.035, .060, .060])
    return f * (1 - k[..., None]) + farbe * k[..., None]


def schein(f, teile=((.004, .5), (.014, .28), (.045, .16)), ab=1.0):
    """Überstrahlen heller Stellen."""
    import cv2
    h = f * np.clip((f.max(-1, keepdims=True) - ab) / ab, 0, 1); h = np.minimum(h, 30); aus = f.copy()
    for s, k in teile: aus += cv2.GaussianBlur(h.astype(np.float32), (0, 0), s * f.shape[0]) * k
    return aus
