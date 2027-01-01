"""Schlankes Ablageformat für Formen im Spiel (gelesen von src/hangar3d/laden.ts)."""
import gzip
import json
import os
import numpy as np


def packen(teile, pfad, mehr=None):
    """Eigenes schlankes Format: Länge, JSON-Kopf, dann je Feld byteweise umsortierte Zahlen, alles gzip (der Browser packt es selbst aus)."""
    kopf, daten, ort = [], [], 0
    for name, felder in teile:
        k = {'name': name, 'felder': {}}
        for n, (a, mehrw) in felder.items():
            a = np.ascontiguousarray(a); f = a.reshape(len(a), -1)
            if f.dtype.kind in 'ui' and f.dtype.itemsize > 1:  # Unterschied zum Vorgänger: packt viel besser
                f = np.diff(f, axis=0, prepend=np.zeros((1, f.shape[1]), f.dtype)).astype(f.dtype)
            r = f.reshape(len(a), -1).view(np.uint8).reshape(len(a), -1).T.tobytes(); k['felder'][n] = dict(art=str(a.dtype), zahl=len(a), breit=f.shape[1], ort=ort, lang=len(r), **mehrw); daten.append(r); ort += len(r)
        kopf.append(k)
    j = json.dumps(dict(teile=kopf, **(mehr or {})), separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    roh = np.uint32(len(j)).tobytes() + j + b''.join(daten); open(pfad, 'wb').write(gzip.compress(roh, 9)); print('gepackt', pfad, round(len(roh) / 1e6, 1), 'MB ->', round(os.path.getsize(pfad) / 1e6, 2), 'MB')


def mass(a, art=np.uint16):
    """Werte auf ganze Zahlen legen; min und spanne stehen im Kopf."""
    u, s = a.min(0), np.maximum(np.ptp(a, 0), 1e-9); m = np.iinfo(art).max
    return np.round((a - u) / s * m).astype(art), dict(min=[float(x) for x in u], spanne=[float(x) for x in s])
