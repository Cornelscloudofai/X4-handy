"""Bilder für das Spiel: Lichtkarten entrauschen und verschlüsseln, Kacheln bündeln, Ausblick verschlüsseln.

python karten.py licht <ordner> <ziel> gross|klein|teller    Lichtkarte: Wurzel aus (Helligkeit / 8), damit dunkle Stellen fein bleiben
python karten.py kacheln <kacheln> <ziel>                     je Stoff Farbe und „relief“ (Normale x, y und Rauheit)
python karten.py blick <blick.exr> <ziel>                     Ausblick aus dem Tor: Wurzel aus (Helligkeit / 6)
"""
import sys
import cv2
import numpy as np

ART, EIN, ZIEL = sys.argv[1:4]


def webp(p, a, q):
    cv2.imwrite(p, a, [cv2.IMWRITE_WEBP_QUALITY, q]); import os; print(p.split('/')[-1], a.shape, round(os.path.getsize(p) / 1e6, 2), 'MB')


def fuellen(a):
    """Lücken zwischen den Flächen mit den Nachbarfarben füllen."""
    g = (a.sum(-1, keepdims=True) > 0).astype(np.float32); stufen = [(a * g, g)]
    while min(stufen[-1][1].shape[:2]) > 2:
        f, w = stufen[-1]; stufen.append((cv2.resize(f, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), cv2.resize(w, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)[..., None]))
    f, w = stufen[-1]; r = f / np.maximum(w, 1e-6)
    for f, w in stufen[-2::-1]: u = cv2.resize(r, f.shape[1::-1], interpolation=cv2.INTER_LINEAR); r = np.where(w > 0, f / np.maximum(w, 1e-6), u)
    return r.astype(np.float32)


def entrauschen(a):  # braucht das Paket oidn; LD_LIBRARY_PATH auf dessen lib.linux.x64 setzen
    import oidn
    a = np.ascontiguousarray(a, np.float32); aus = np.zeros_like(a); d = oidn.NewDevice(); oidn.CommitDevice(d); f = oidn.NewFilter(d, 'RTLightmap')
    oidn.SetSharedFilterImage(f, 'color', a, oidn.FORMAT_FLOAT3, a.shape[1], a.shape[0]); oidn.SetSharedFilterImage(f, 'output', aus, oidn.FORMAT_FLOAT3, a.shape[1], a.shape[0]); oidn.CommitFilter(f); oidn.ExecuteFilter(f); print('OIDN', oidn.GetDeviceError(d)); oidn.ReleaseFilter(f); oidn.ReleaseDevice(d)
    return aus


if ART == 'licht':
    G = sys.argv[4]; a = fuellen(np.load(f'{EIN}/karte-{G}.npy').astype(np.float32)); e = entrauschen(a); print('Mittel vorher/nachher', a.mean((0, 1)), e.mean((0, 1)))
    webp(f'{ZIEL}/licht-{G}.webp', (np.sqrt(np.clip(e / 8, 0, 1))[..., ::-1] * 255 + .5).astype(np.uint8), 94)
elif ART == 'kacheln':
    for n in ('wand', 'boden', 'lack', 'fels', 'metall'):
        f, r, o = (cv2.imread(f'{EIN}/{n}-{k}.png') for k in ('farbe', 'normal', 'orm'))
        if n == 'metall': f, r, o = (cv2.resize(x, (1024, 1024), interpolation=cv2.INTER_AREA) for x in (f, r, o))
        webp(f'{ZIEL}/{n}-farbe.webp', f, 92); webp(f'{ZIEL}/{n}-relief.webp', np.stack([o[..., 1], r[..., 1], r[..., 2]], -1), 90)
else:
    from entwickeln import lies, strahlen
    from dunst import dunst, schein
    f, z = lies(EIN); h, b = z.shape; az, el, hoch = strahlen('blick', h, b); f = schein(dunst(f, z, az, el, hoch + np.sin(el) * np.minimum(z, 9000)), ((.0025, .35), (.01, .16)))
    webp(f'{ZIEL}/ausblick.webp', (np.sqrt(np.clip(f / 6, 0, 1))[..., ::-1] * 255 + .5).astype(np.uint8), 92)
