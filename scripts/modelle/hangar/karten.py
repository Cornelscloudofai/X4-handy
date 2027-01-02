"""Bilder für das Spiel: Lichtkarten entrauschen und verschlüsseln, Kacheln bündeln, Ausblick verschlüsseln.

python karten.py licht <ordner> <ziel> gross|klein|teller    Lichtkarte: Wurzel aus (Helligkeit / 8), damit dunkle Stellen fein bleiben
python karten.py kacheln <kacheln> <ziel>                     je Stoff Farbe und „relief“ (Normale x, y und Rauheit)
python karten.py himmel <himmel.exr> <ziel>                   Himmel vor der Ausfahrt: Wurzel aus (Helligkeit / 6)
python karten.py blick <blick.exr> <ziel>                     Ausblick aus dem Tor: Wurzel aus (Helligkeit / 6)
python karten.py rund <platz.exr> <aus.exr>                   Rundumbild des Docks als Umgebungslicht für Blender (licht.himmel)
python karten.py platz <ordner> <ziel> <klein.exr>             Dock rund um die Plattform: platz-120, platz0, platz120 (je 126 Grad breit) zu drei Bildern, dazu das ganze Rund klein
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
elif ART == 'platz':
    from entwickeln import lies, strahlen
    from dunst import dunst, schein
    def teil(p):
        k = np.load(p + '.npy'); f, z = lies(p); h, b = z.shape; az, el, hoch = strahlen('platz', h, b, k); return dunst(f, z, az, el, hoch + np.sin(el) * np.minimum(z, 9000), .8).astype(np.float32), k
    drei = []
    for m in (-120, 0, 120): f, k = teil(f'{EIN}/platz{m}.exr'); b = f.shape[1]; r = round(b * 3 / 126); drei.append(f[:, r:b - r])
    a = np.concatenate(drei, 1); h, b = a.shape[:2]; rand = b // 24; w = np.concatenate([a[:, -rand:], a, a[:, :rand]], 1); w = schein(w, ((.0015, .35), (.006, .16)))[:, rand:-rand]; kode = lambda q: (np.sqrt(np.clip(q / 6, 0, 1))[..., ::-1] * 255 + .5).astype(np.uint8)
    for i, n in enumerate(('links', 'mitte', 'rechts')): webp(f'{ZIEL}/dock-{n}.webp', kode(w[:, i * b // 3:(i + 1) * b // 3]), 92)
    u, o = np.degrees(k[2:4]); B = 2048; f, k = teil(sys.argv[4]); q = schein(f, ((.004, .3), (.012, .16))); hoch = 90 - (np.arange(B // 2) + .5) / (B // 2) * 180; ku, ko = np.degrees(k[2:4]); x, y = np.meshgrid((np.arange(B) + .5) / B * q.shape[1] - .5, np.clip((ko - hoch) / (ko - ku), 0, 1) * q.shape[0] - .5)
    rund = cv2.remap(cv2.GaussianBlur(q, (0, 0), 1.0), x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); fein = cv2.resize(w, (B, round((o - u) / 180 * B / 2)), interpolation=cv2.INTER_AREA); z0 = round((90 - o) / 180 * B / 2); rund[z0:z0 + len(fein)] = fein; oben = hoch > ko - 4; rund[oben] = cv2.GaussianBlur(rund, (0, 0), 24)[oben]; webp(f'{ZIEL}/dock-rund.webp', kode(rund), 92)
elif ART == 'himmel':
    import OpenEXR
    from dunst import schein
    f = OpenEXR.File(EIN).channels()['RGBA'].pixels[..., :3].astype(np.float32); print('Himmel', f.shape, np.percentile(f, (50, 90, 99, 99.9)), f.max()); webp(f'{ZIEL}/dock-himmel.webp', (np.sqrt(np.clip(schein(f, ((.002, .3), (.008, .14))) / 6, 0, 1))[..., ::-1] * 255 + .5).astype(np.uint8), 94)
elif ART == 'rund':
    import OpenEXR
    from entwickeln import lies, strahlen
    from dunst import dunst
    k = np.load(EIN + '.npy'); f, z = lies(EIN); h, b = z.shape; az, el, hoch = strahlen('platz', h, b, k); f = dunst(f, z, az, el, hoch + np.sin(el) * np.minimum(z, 9000), .8)
    B = 1024; A, E = np.meshgrid((np.arange(B) + .5) / B * 2 * np.pi - np.pi / 2, np.pi / 2 - (np.arange(B // 2) + .5) / (B // 2) * np.pi)  # Bildmitte der Blender-Umgebung ist +x
    x = ((A - k[0]) % (2 * np.pi)) / (k[1] - k[0]) * b - .5; y = np.clip((k[3] - E) / (k[3] - k[2]), 0, 1) * h - .5; f = cv2.remap(cv2.GaussianBlur(f, (0, 0), b / B / 2), x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    OpenEXR.File({'type': OpenEXR.scanlineimage, 'compression': OpenEXR.ZIP_COMPRESSION}, {'RGB': f.astype(np.float32)}).write(ZIEL); print('rund', f.shape, f.mean((0, 1)))
else:
    from entwickeln import lies, strahlen
    from dunst import dunst, schein
    f, z = lies(EIN); h, b = z.shape; az, el, hoch = strahlen('blick', h, b); f = schein(dunst(f, z, az, el, hoch + np.sin(el) * np.minimum(z, 9000)), ((.0025, .35), (.01, .16)))
    webp(f'{ZIEL}/ausblick.webp', (np.sqrt(np.clip(f / 6, 0, 1))[..., ::-1] * 255 + .5).astype(np.uint8), 92)
