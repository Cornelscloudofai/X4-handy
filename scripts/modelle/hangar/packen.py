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


def lesen(pfad):
    """Gegenstück zu packen(): Liste (Name, Felder)"""
    r = gzip.decompress(open(pfad, 'rb').read()); n = int(np.frombuffer(r, np.uint32, 1)[0]); kopf, d, teile = json.loads(r[4:4 + n]), r[4 + n:], []
    for t in kopf['teile']:
        fs = {}
        for name, f in t['felder'].items():
            art = np.dtype(f['art']); a = np.frombuffer(d, np.uint8, f['lang'], f['ort']).reshape(-1, f['zahl']).T.copy().view(art).reshape(f['zahl'], f['breit'])
            if art.kind in 'ui' and art.itemsize > 1: a = np.cumsum(a, axis=0, dtype=art)
            fs[name] = (a.reshape(-1) if f['breit'] == 1 else a, {k: f[k] for k in ('min', 'spanne') if k in f})
        teile.append((t['name'], fs))
    return teile


def loch(felder, r, n=96):
    """Rundes Loch in alle Dreiecke schneiden, die flach auf dem Hallenboden (z = 0) liegen: Schacht unter der Drehscheibe"""
    namen = [k for k in felder if k != 'ecken']; breit = [felder[k][0].shape[1] for k in namen]; E = np.concatenate([felder[k][0].astype(np.float64) for k in namen], 1); D = felder['ecken'][0].reshape(-1, 3)
    u, s = (np.array(felder['lage'][1][k]) for k in ('min', 'spanne')); m = np.iinfo(felder['lage'][0].dtype).max; o = sum(breit[:namen.index('lage')]); P = E[:, o:o + 3] / m * s + u
    w = (np.arange(n) + .5) / n * 2 * np.pi; N = np.stack([np.cos(w), np.sin(w)], 1); c = r * np.cos(np.pi / n); ort = lambda q: q[:, o:o + 2] / m * s[:2] + u[:2]
    def halb(q, e, innen):  # Vieleck an der Kante e kappen
        d = (ort(q) @ N[e] - c) * (1 if innen else -1); aus = []
        for i in range(len(q)):
            j = (i + 1) % len(q)
            if d[i] <= 0: aus.append(q[i])
            if (d[i] < 0) != (d[j] < 0) and d[i] != d[j]: aus.append(q[i] + (q[j] - q[i]) * d[i] / (d[i] - d[j]))
        return np.array(aus)
    bleibt, neu, flach = [], [], (np.abs(P[:, 2]) < .02)
    for t in D:
        if not flach[t].all() or (P[t][:, :2] @ N.T - c).min(0).max() >= 0: bleibt.append(t); continue
        q = E[t]
        for e in range(n):
            a = halb(q, e, False)
            if len(a) >= 3: neu += [np.stack([a[0], a[i], a[i + 1]]) for i in range(1, len(a) - 1)]
            q = halb(q, e, True)
            if len(q) < 3: break
    Q = np.round(np.concatenate(neu)); i0 = len(E); alle = np.concatenate([E, Q]); ecken = np.concatenate([np.array(bleibt), np.arange(len(Q)).reshape(-1, 3) + i0]); benutzt, um = np.unique(ecken, return_inverse=True); alle = alle[benutzt]; aus, k = {}, 0
    for name, b in zip(namen, breit): a = felder[name]; aus[name] = (alle[:, k:k + b].astype(a[0].dtype), a[1]); k += b
    aus['ecken'] = (um.reshape(-1).astype(np.uint32), {}); print('Loch: Dreiecke', len(D), '->', len(ecken)); return aus
