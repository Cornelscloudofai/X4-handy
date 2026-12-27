#!/usr/bin/env python3
"""
Musik zum Trailer „Welle um Welle“, komplett im Code geschrieben: Partitur, eigene Klänge und Mischung.
    python3 musik.py <arbeitsordner> <ausgabe.wav>
Klänge: MuseScore General und Fluid R3, beide frei (MIT, Teile gemeinfrei); Werkzeug aus ../duell/musik.py und ../fuenf/musik.py.

144 Schläge je Minute, ein Schlag = 10 Filmbilder, ein Takt = 40 Bilder = 1,67 s. Kein Orchesterstück: Große japanische Trommeln, Shamisen, Koto und
Bambusflöte über einem gebrochenen Trommeltakt und tiefem Bass. Die Melodie D–Es–G–A–B steigt und fällt wie eine Woge. Zwischen den Teilen rauscht die Brandung.
"""
import hashlib, importlib.util, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d

hier = os.path.dirname(os.path.abspath(__file__)); spec = importlib.util.spec_from_file_location('fuenf', f'{hier}/../fuenf/musik.py'); W5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(W5); M = W5.M
SR, FL, MS = M.SR, M.FL, M.MS; TAKTE = 69; M.BPM = 144.0; M.BEAT = 60 / 144; M.BAR = 4 * M.BEAT; M.DAUER = TAKTE * M.BAR + 0.4; N = M.N = int(M.DAUER * SR); M.Stimme.alle.clear()
n, zeit, huell, saege, filtern, leer, lege, wucht, metall, braam, anstieg, sog, herz, klangfarbe, breite, pegel, hall, raum = (getattr(M, k) for k in 'n zeit huell saege filtern leer lege wucht metall braam anstieg sog herz klangfarbe breite pegel hall raum'.split()); kick, klatsch, hihat, grollbass, glasklang, rueck, donner, wind = (getattr(W5, k) for k in 'kick klatsch hihat grollbass glasklang rueck donner wind'.split())
rnd = np.random.default_rng(1831); hz = lambda p: 440 * 2 ** (((n(p) if isinstance(p, str) else p) - 69) / 12); T = lambda takt, schlag=0.0: takt * 4 + schlag; s = lambda b: b * 60 / 144  # s: Schläge → Sekunden

# Teile (Takte): Ruhe 0, Welle 1 5, Jagd 9, Welle 4 13, Karte 17, Horizont 20, Welle 12 25, Welle 15 29, Welle 20 32, Große Welle 36 (Stillstand 41,5 bis 43,2), Rohr 45,
# Welle 27 51 (Untergang 53,4), Wrack 55, Ergebnis 58 (Tippen 60,7), Welle 1 61, Titel 63
STILL, BRUCH, TOD, TIPP = 41.52, 43.2, 53.4, 60.7
WOGE = [('D4', 1), ('Es4', 1), ('G4', 1), ('A4', 2), ('B4', 1), ('A4', 2), ('G4', 1), ('Es4', 1), ('D4', 2), (None, 1), ('A3', 1), ('D4', 2)]  # 16 Schläge: hinauf und hinab
RIFF = ['D3', 'D4', 'D3', 'Es4', 'D3', 'D4', 'A3', 'G3', 'D3', 'D4', 'D3', 'G4', 'Es4', 'D4', 'B3', 'A3']; RIFF2 = ['B2', 'B3', 'B2', 'D4', 'B2', 'G4', 'Es4', 'D4', 'G2', 'G3', 'G2', 'B3', 'A2', 'A3', 'Es4', 'D4']
hoch = lambda L, k: [(n(p) + k if p else None, d) for p, d in L]


def partitur():
    S = {}
    def st(name, *a, **k): S[name] = M.Stimme(name, *a, **k); return S[name]
    fl, fl2, koto, sha, sha2 = st('floete', (0, 77), FL, 0.02), st('floete2', (0, 77), MS, 0.02), st('koto', (0, 107), FL), st('shamisen', (0, 106), FL, 0.006), st('shamisen2', (0, 106), MS, 0.008)
    odo, tai, tom, holz, kass = st('odaiko', (0, 116), FL, 0.006), st('taiko', (0, 116), MS, 0.006), st('tom', (0, 117), FL, 0.006), st('holz', (0, 115), FL, 0.004), st('gran', (128, 48), MS, 0.004)
    gei, bra, cel, bas, tre = st('geigen', (0, 48), MS), st('bratschen', (0, 48), FL), st('celli', (0, 49), MS), st('baesse', (0, 43), MS), st('tremolo', (0, 44), MS); hor, pos, cho, cho2 = st('hoerner', (0, 60), MS), st('blech', (0, 61), MS), st('chor', (0, 52), MS), st('chor2', (0, 53), MS); sta = st('stakkato', (0, 45), MS, 0.006)
    # ---- Ruhe: eine Flöte über dem Wasser
    fl.linie(T(0, 2), [('A4', 3), ('B4', 1), ('A4', 2.5), ('G4', .5), ('Es4', 1), ('D4', 3)], 84); fl.linie(T(3, 1), [('D5', 2), ('Es5', .5), ('D5', 1.5), ('A4', 2.4)], 92)
    for b, p, v in ((0, 'D3', 60), (4.5, 'A3', 54), (8, 'D4', 58), (8.5, 'Es4', 50), (12, 'G3', 60), (12.5, 'A3', 52), (15, 'D5', 78), (16, 'A5', 74), (16.5, 'B5', 66), (17, 'D6', 70)): koto.ton(b, 3, p, v)
    # ---- Trommelgruppe: große Trommel, mittlere, Rand
    def gruppe(a, e, k=1.0, dicht=1.0, halb=False):
        for t in np.arange(a, e, 1.0):
            t = float(t); o = [(0, 1), (1.5, .7), (2.5, .85), (2.75, .6)] if not halb else [(0, 1), (0.75, .6), (2.5, .9)]
            for b, v in o:
                if t * 4 + b < e * 4: odo.ton(T(t, b), 1, 'D2' if b != 1.5 else 'G2', 118 * k * v)
            for i in range(16):
                b = i / 4
                if t * 4 + b >= e * 4: break
                ak = i in (0, 3, 6, 10, 12) if not halb else i in (0, 3, 10); 
                if ak or (dicht > .6 and i % 2 == 0) or dicht > 1: tai.ton(T(t, b), .3, 'D3' if i % 4 else 'A2', (104 if ak else 58) * k)
                if i % 2 and dicht > .8: tom.ton(T(t, b), .2, 'A3' if i % 8 == 7 else 'D4', 52 * k)
            if dicht > .5: [holz.ton(T(t, b), .1, 'A4', v * k) for b, v in ((1, 74), (3, 80), (3.5, 60))]
    def wirbel(a, e, v0, v1, dichte=8):  # Schläge
        m = int((e - a) * dichte)
        for i in range(m): k = i / m; tai.ton(a + i / dichte, .2, 'D3' if i % 2 else 'A2', v0 + (v1 - v0) * k ** 1.4)
    wirbel(T(4), T(4, 3.5), 14, 88); gruppe(5, 9, .92, .7); gruppe(9, 13, 1, 1); gruppe(13, 17, 1, 1.1); wirbel(T(8, 2.5), T(9), 60, 108); wirbel(T(16, 2), T(17), 50, 115)
    for b in (0, 1, 2, 3, 4, 5, 6): holz.ton(T(17, 2) + b, .1, 'D4' if b % 2 else 'A3', 50)
    wirbel(T(19, 2), T(20), 20, 90, 4)
    for i, b in enumerate(range(20, 23)): odo.ton(T(b), 2, 'D2', 84 + 10 * i); odo.ton(T(b, 2.5), 1, 'D2', 60 + 10 * i); tai.ton(T(b, 2.75), 1, 'A2', 60 + 8 * i)
    gruppe(23, 25, .95, .7); wirbel(T(23), T(25), 24, 116); gruppe(25, 29, 1.05, 1.1); gruppe(29, 32, 1.05, .8, True); gruppe(32, 36, 1.1, .9, True); wirbel(T(35, 2), T(36), 50, 116)
    gruppe(36, 39, .9, .5, True); gruppe(39, 41.5, 1.05, 1); wirbel(T(39), T(STILL), 30, 120)
    gruppe(45, 51, 1.12, 1.2); gruppe(51, TOD, 1.12, 1.2); wirbel(T(50, 2), T(51), 60, 118); wirbel(T(52), T(TOD), 40, 122)
    odo.ton(T(TIPP), 3, 'D2', 96)
    for b, v in ((0, 112), (1.5, 76), (2, 90), (3, 92), (3.5, 80), (4, 116), (5.5, 80), (6, 96), (7, 100), (7.25, 84), (7.5, 104), (7.75, 96)): odo.ton(T(61, b), 1, 'D2' if b % 1 == 0 else 'G2', v)
    wirbel(T(62), T(63), 20, 112); gruppe(63, 66, 1.1, .9, True)
    for b in (5, 9, 13, 17, 25, 29, 32, 36, 45, 51, 63, 66): kass.ton(T(b), 3, 'C3', 116); odo.ton(T(b), 3, 'A1', 124)
    # ---- Shamisen: der Motor
    def motor(a, e, L=RIFF, v=88, okt=0, st_=(sha, sha2)):
        for i in range(int(round((e - a) * 16))):
            b = a * 4 + i / 4; ak = i % 16 in (0, 3, 6, 11, 12, 14)
            for q in st_: q.ton(b, .22, n(L[i % 16]) + okt, v * (1.1 if ak else .72))
    motor(5, 9, v=80); motor(9, 11); motor(11, 12, RIFF2); motor(12, 13); motor(13, 15, v=92); motor(15, 16, RIFF2, 92); motor(16, 17, v=94); motor(23, 25, v=60); motor(25, 27, v=94); motor(27, 28, RIFF2, 94); motor(28, 29, v=96); motor(39, 41.5, v=76); motor(45, 47, v=98); motor(47, 48, RIFF2, 98); motor(48, 50, v=100); motor(50, 51, RIFF2, 100); motor(51, 53.25, v=100, okt=1)
    # ---- Karte: Koto allein, ein Schritt zwischen den Wellen
    for i, p in enumerate(('D4', 'G4', 'A4', 'B4', 'D5', 'B4', 'A4', 'G4', 'Es4', 'G4', 'A4', 'D5')): koto.ton(T(17, 1) + i * .5, 2, p, 66 + (i % 4 == 0) * 12)
    for i, p in enumerate(('D5', 'Es5', 'G5', 'A5', 'B5', 'D6')): koto.ton(T(18, 3.8) + i * .12, 2, p, 84)
    fl.linie(T(18, 1), [('A4', 1.5), ('B4', .5), ('A4', 1.5)], 70)
    # ---- Horizont: Bässe und Celli steigen Stufe um Stufe
    for i, (b, p) in enumerate(((20, 'D2'), (21, 'D2'), (22, 'Es2'), (23, 'G2'), (24, 'A2'))): bas.ton(T(b), 4.05, n(p) - 0, 86 + 6 * i); cel.ton(T(b), 4.05, [n(p) + 12, n(p) + 19], 78 + 7 * i); tre.ton(T(b), 4.05, [n(p) + 24, n(p) + 31], 56 + 12 * i)
    for i in range(80): sta.ton(T(20) + i / 4, .2, n(RIFF[i % 16]) - 0, 44 + 60 * i / 80)
    hor.linie(T(22), [('D3', 3), ('Es3', 1), ('G3', 4), ('A3', 3), ('B3', 1)], 96)
    # ---- Kampf: Streicher und Blech tragen die Woge-Melodie
    for a, o, v in ((9, 0, 88), (13, 0, 92), (25, 0, 100), (45, 0, 112), (49, 0, 114)): L = WOGE if a != 49 else WOGE[:8]; hor.linie(T(a), hoch(L, o), v); gei.linie(T(a), hoch(L, o + 12), v - 6); (a >= 25) and bra.linie(T(a), hoch(L, o), v - 8)
    gei.linie(T(45), hoch(WOGE, 24), 92); cho.linie(T(45), hoch(WOGE, 12), 104); cho.linie(T(49), hoch(WOGE[:8], 12), 108)
    for a, L in ((5, 'D2 D2 D2 G2'), (9, 'D2 D2 B1 A1'), (13, 'D2 D2 G1 A1'), (25, 'D2 D2 B1 A1'), (29, 'D2 Es2 D2'), (32, 'D2 D2 B1 G1'), (45, 'D2 D2 B1 G1 D2 Es2'), (51, 'D2 Es2')):
        for i, p in enumerate(L.split()): cel.ton(T(a + i), 3.9, [n(p) + 12, n(p) + 24], 84); bas.ton(T(a + i), 3.9, p, 92)
    pos.linie(T(29), [('D3', 3), ('Es3', 1), ('D3', 4), ('G3', 1.5), ('Es3', 1.5), ('D3', 1)], 108); pos.linie(T(32), [('D3', 2), ('Es3', 2), ('G3', 3), ('Es3', 1), ('B2', 3), ('D3', 1), ('G2', 2), ('A2', 2)], 110); hor.linie(T(32), hoch([('D3', 2), ('Es3', 2), ('G3', 3), ('Es3', 1), ('B2', 3), ('D3', 1), ('G2', 2), ('A2', 2)], 12), 108); cho2.ton(T(32), 7.8, ['D4', 'A4'], 84); cho2.ton(T(34), 7.6, ['B3', 'G4'], 88)
    # ---- Große Welle: alles schwillt, bricht ab, steht, fällt
    for i, (b, d, P) in enumerate(((36, 8, ('D3', 'A3', 'D4')), (38, 4, ('Es3', 'B3', 'G4')), (39, 4, ('G3', 'D4', 'B4')), (40, 6, ('A3', 'Es4', 'A4', 'D5')))): v = 70 + 13 * i; tre.ton(T(b), d, P, v); cho.ton(T(b), d, P, v + 4); gei.ton(T(b), d, [n(q) + 12 for q in P[1:]], v); hor.ton(T(b), d, P[:2], v); bas.ton(T(b), d, n(P[0]) - 12, v + 14); cel.ton(T(b), d, [n(P[0]), n(P[0]) + 7], v + 6)
    for i in range(88): sta.ton(T(36) + i / 4, .2, n(RIFF[i % 16]) + (12 if i > 47 else 0), 52 + 66 * i / 88)
    fl.linie(T(STILL) + 1.4, [('A5', 2.6), ('B5', .5), ('A5', 1.6)], 80); koto.ton(T(STILL) + 1, 4, 'D6', 52); koto.ton(T(STILL) + 3.4, 3, 'Es6', 48)
    for P, b, d in ((('D2', 'D3', 'A3'), BRUCH, 3), (('Es2', 'Es3', 'B3'), BRUCH + .8, 3.9)): pos.ton(T(b), d, P, 122); hor.ton(T(b), d, [n(q) + 12 for q in P[1:]], 118); cho.ton(T(b), d, [n(q) + 12 for q in P], 118); bas.ton(T(b), d, P[0], 120)
    # ---- letzte Welle: es kippt
    pos.linie(T(51), [('D3', 2), ('Es3', 2), ('G3', 2), ('As3', 2), ('A3', 1.4)], 116); gei.linie(T(51), [('D5', 2), ('Es5', 2), ('G5', 2), ('As5', 2), ('A5', 1.4)], 108); tre.linie(T(51), [('A4', 4), ('B4', 4), ('H4', 1.4)], 110); cho.linie(T(51), [('D4', 4), ('Es4', 4), ('F4', 1.4)], 108)
    # ---- Stille: Flöte, noch einmal von unten
    fl.linie(T(55, 1), [('A4', 2.5), ('B4', .8), ('A4', 1.2), ('G4', 1), ('Es4', 1.5), ('D4', 3.5)], 78); koto.ton(T(55), 5, 'D3', 58); koto.ton(T(56, 1), 4, 'G3', 50); koto.ton(T(57, 1), 4, 'A2', 52); koto.ton(T(58, 2), 4, 'D4', 46); koto.ton(T(59, 1), 4, 'Es4', 42); koto.ton(T(59, 3), 4, 'A3', 44)
    # ---- Titel
    for p in (hor, pos): p.linie(T(63), hoch([('D3', 1), ('Es3', 1), ('G3', 1), ('A3', 2), ('B3', 1), ('A3', 2), ('G3', 1), ('Es3', 1), ('D3', 2)], 0 if p is pos else 12), 112)
    gei.linie(T(63), hoch(WOGE[:9], 12), 104); cho.linie(T(63), hoch(WOGE[:9], 0), 106); motor(63, 66, v=84)
    for q, P, v in ((pos, ('D2', 'A2', 'D3'), 112), (hor, ('A3', 'D4'), 108), (cho, ('D4', 'A4', 'D5'), 104), (gei, ('D5', 'A5'), 92), (bas, ('D2',), 112), (cel, ('D3', 'A3'), 100)): q.ton(T(66), 7, P, v)
    fl2.linie(T(66, 2), [('A5', 2), ('B5', .6), ('A5', 1.2), ('G5', .7), ('Es5', .8), ('D5', 3)], 84)
    return S


# ---------- Eigene Klänge ----------
def brandung(auf, ab, g=1.0, saat=1):
    """Brandung: schwillt an, schlägt um, läuft als Gischt aus"""
    r = np.random.default_rng(saat); d = auf + ab; t = zeit(d); e = np.where(t < auf, (t / auf) ** 2.6, np.exp(-(t - auf) * 2.2 / max(0.4, ab * 0.5)) * 0.85 + 0.15 * np.exp(-(t - auf) / ab)) * huell(t, (0, 0), (0.05, 1), (d - 0.3, 1), (d, 0)); lp = np.where(t < auf, 260 + 5200 * (t / auf) ** 3, 7800 * np.exp(-(t - auf) * 0.9) + 700).astype(np.float32); o = []
    for c in (0, 1): x = filtern(r.standard_normal(len(t)).astype(np.float32), lp=lp, hp=70.0); k = filtern(r.standard_normal(len(t)).astype(np.float32), hp=5200.0) * np.where(t < auf, 0, np.exp(-(t - auf) * 1.6)) * 0.5; o.append((x * 1.5 + k) * e * (1 + 0.18 * np.sin(2 * np.pi * 0.7 * t + c)))
    return np.stack(o, 1) * g
def ruf(p, g=1.0, d=0.34, saat=1):
    """kurzer Ruf vieler Kehlen: Sägezahn durch die Resonanzen eines offenen A"""
    r = np.random.default_rng(saat); t = zeit(d); o = []
    for c in (0, 1):
        x = sum(saege(hz(p) * 2 ** ((r.normal(0, 35)) / 1200) * (1 + 0.10 * np.exp(-t * 18) - 0.12 * t / d), r.uniform()) * huell(t, (0, 0), (0.01 + 0.03 * r.uniform(), 1), (d * .5, .7), (d, 0)) for _ in range(7)) + filtern(r.standard_normal(len(t)).astype(np.float32), hp=900.0) * 0.5 * np.exp(-t * 16); o.append(sum(filtern(x, lp=f * 1.25, hp=f * 0.8) * a for f, a in ((720, 1.4), (1180, 1), (2600, .45))) * huell(t, (0, 0), (0.008, 1), (d, 0)))
    return np.tanh(np.stack(o, 1) * 0.5) * g
def subton(p, d, g=1.0): t = zeit(d); return np.tanh(np.sin(2 * np.pi * hz(p) * t) * 1.5 + 0.18 * np.sin(4 * np.pi * hz(p) * t)) * huell(t, (0, 0), (0.008, 1), (d * .7, .85), (d, 0)) * g


def eigenes():
    kk, ba, hi, fl, ri, br = (leer() for _ in range(6))  # Trommeltakt, Bass, Schläge und Rufe, See, Anläufe, Sägezahnblech
    # gebrochener Trommeltakt: 0 große Trommel, 1 kleine Trommel, . leise kleine Trommel
    MUST = {'jagd': ('K..k..K...K.....', '....S..s.s..S..s'), 'dicht': ('K..k..K.k.K..k..', '....S..s.s..S.ss'), 'halb': ('K..k......K..k..', '........S.....s.')}
    def takt(a, e, art, g=1.0, hh=.4):
        A, B = MUST[art]
        for i in range(int(round((e - a) * 16))):
            t = s(a * 4 + i / 4) + (0.012 if i % 2 else 0); q = i % 16
            if A[q] != '.': lege(kk, kick((1.1 if A[q] == 'K' else .75) * g), t)
            if B[q] != '.': lege(kk, klatsch((1 if B[q] == 'S' else .26) * g, 1500, .26), t, 1, .06)
            if hh and (art != 'halb' or i % 2 == 0): lege(kk, hihat(hh * g * (1 if i % 4 == 2 else .4 + .2 * (i % 2 == 0)), .1 if i % 4 == 2 else .05), t, 1, .35 if i % 2 else -.25)
    takt(7, 9, 'halb', .7, .25); takt(9, 13, 'jagd', .95); takt(13, 17, 'dicht', 1); takt(23, 25, 'halb', .7, .3); takt(25, 29, 'dicht', 1.05); takt(29, 36, 'halb', 1.15, .35); takt(39, 41.5, 'jagd', .8); takt(45, 51, 'dicht', 1.1, .5); takt(51, TOD, 'dicht', 1.1, .5); takt(63, 66, 'halb', 1.05, .3)
    # Bass: kurze, knurrende Töne im Rhythmus der großen Trommel, darunter reiner Tiefton
    def bass(a, e, L, g=1.0, lp=520.0):
        for i in range(int(round((e - a) * 16))):
            b = a * 4 + i / 4; q = i % 16; p = L[int((b - a * 4) // 4) % len(L)]
            if q in (0, 3, 6, 10, 11, 14): r = {11: 1, 14: 7}.get(q, 0); lege(ba, grollbass(n(p) + 12 + r, .3 if q in (0, 6) else .18, g, lp), s(b)); q in (0, 6, 10) and lege(ba, subton(p, .5, .75 * g), s(b))
    bass(9, 13, ['D1', 'D1', 'B0', 'A0'], .85, 480); bass(13, 17, ['D1', 'D1', 'G1', 'A0'], 1, 640); bass(25, 29, ['D1', 'D1', 'B0', 'A0'], 1, 700); bass(29, 32, ['D1', 'Es1', 'D1'], 1.1, 760); bass(32, 36, ['D1', 'D1', 'B0', 'G1'], 1.1, 820); bass(39, 41.5, ['G1', 'A1', 'A1'], .8, 560); bass(45, 51, ['D1', 'D1', 'B0', 'G1', 'D1', 'Es1'], 1.05, 760); bass(51, TOD, ['D1', 'Es1', 'F1'], 1.1, 900); bass(63, 66, ['D1', 'D1', 'B0'], .9, 520)
    for b, p, d, g in ((0, 'D1', 5, .4), (17, 'D1', 3, .5), (20, 'D1', 3, .55), (36, 'D1', 3, .6), (TOD, 'D1', 5, .6), (55, 'D1', 3, .28), (58, 'D1', 5, .22), (66, 'D1', 3, .8)): t = zeit(s(d * 4)); lege(ba, np.sin(2 * np.pi * hz(p) * t) * huell(t, (0, 0), (.6, 1), (s(d * 4) - .8, .8), (s(d * 4), 0)) * g, s(T(b)))
    # Rufe am Ende der Sätze
    for i, (b, g) in enumerate(((T(8, 3), .7), (T(8, 3.5), .8), (T(12, 3), .8), (T(12, 3.5), .9), (T(14, 3.5), .6), (T(16, 2), .8), (T(16, 3), .9), (T(16, 3.5), 1), (T(26, 3.5), .7), (T(28, 2), .9), (T(28, 3), .9), (T(28, 3.5), 1), (T(30, 2), .8), (T(33, 2), .8), (T(35, 2), .9), (T(35, 3), 1), (T(46, 3.5), .8), (T(48, 3.5), .8), (T(50, 2), 1), (T(50, 3), 1), (T(50, 3.5), 1), (T(62, 2), .7), (T(62, 3), .9), (T(62, 3.5), 1), (T(65, 3), .8))): lege(hi, ruf('A2' if i % 2 else 'D3', .8 * g, .3, i), s(b))
    # Schläge am Beginn der Teile
    for b, g in ((5, 1), (9, 1.1), (13, 1.1), (17, .8), (25, 1.25), (29, 1.2), (32, 1.3), (36, 1), (BRUCH, 1.5), (45, 1.5), (51, 1.2), (TOD, 1.6), (63, 1.5), (66, 1.5)): lege(hi, wucht(g, 3.2, 36.7), s(T(b)))
    for b, p, d, g in ((25, 'D2', 2.4, .9), (29, 'D2', 2.6, 1), (32, 'D2', 2.6, 1.1), (34, 'B1', 2.4, 1), (BRUCH, 'D2', 2.8, 1.3), (45, 'D2', 2.6, 1.1), (TOD, 'D2', 3.6, 1.2), (63, 'D2', 3, 1.1), (66, 'D2', 5, 1)): lege(br, braam(p, d, g, 2600, 'Es2' if b in (TOD, 34) else None), s(T(b)))
    for b in (23, 24, 24.5, 24.75): lege(hi, metall(.32, 300, 1.6, int(b * 4)), s(T(b)), 1, .2)
    # Erstes Licht am Horizont, dann viele
    lege(hi, glasklang('D6', 3, .5), s(T(3))); r = np.random.default_rng(3); [lege(hi, glasklang(74 + int(r.choice([0, 1, 5, 7, 8, 12, 13])), 1.6, .13), s(T(4)) + .9 * r.uniform() ** .8, 1, r.uniform(-1, 1)) for _ in range(26)]
    # Tippen: Karte, Nochmal
    lege(hi, glasklang('D6', 2, .6), s(T(17)) + 79 / 24)
    # Brandung unter jedem Schnitt, den die gezeichnete Welle verdeckt; die See selbst liegt leise darunter
    for i, (b, auf, ab, g) in enumerate(((5, 1.5, 1.8, .8), (13, 1.1, 1.6, .8), (25, 2.2, 2, 1), (29, .9, 1.4, .8), (36, 1.1, 1.8, .6), (45, 2.6, 2.4, 1.2), (63, 1.3, 2.4, 1), (TOD, .4, 4, .9))): lege(fl, brandung(auf, ab, .55 * g, 10 + i), s(T(b)) - auf)
    for b, d, g in ((0, 5, .5), (17, 3, .3), (55, 6.5, .45), (66, 3, .4)): x = brandung(s(d * 2), s(d * 2), .22 * g, 40 + int(b)) + wind(s(d * 4), .10 * g, 7)[: len(brandung(s(d * 2), s(d * 2), 0, 1))]; lege(fl, x, s(T(b)))
    # Anläufe
    for b, d, g, p in ((5, 3, .4, 'D2'), (25, 7, .75, 'D2'), (STILL, 9, .8, 'D2'), (51, 2, .4, 'A2'), (63, 3, .5, 'D2')): lege(ri, anstieg(s(d), g, p), s(T(b)) - s(d))
    for b in (9, 17, 32, BRUCH, 45, 66): lege(ri, sog(1.0, .6), s(T(b)) - 1.0)
    # Stillstand: ein einzelner hoher Ton, zwei Herzschläge
    d = s(T(BRUCH - STILL)); t = zeit(d); lege(hi, sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate((1174.7, 1178, 2349.3))) * .05 * huell(t, (0, 0), (.08, 1), (d - .4, .7), (d, 0)), s(T(STILL))); lege(hi, herz(1.0), s(T(STILL)) + .55); lege(hi, herz(1.1), s(T(STILL)) + 1.75)
    lege(hi, herz(.6), s(T(56))); lege(hi, herz(.45), s(T(57, 2)))
    return kk, ba, hi, fl, ri, br


# ---------- Mischung ----------
#        Name: Pegel, Seite, Breite, Hall, Klangfarbe
HELL, STREI, TIEF, FELL, ZUPF = ((20, -40), (250, -10), (700, 0), (6000, 2), (20000, 1)), ((20, -40), (170, -9), (420, 0), (4500, 3), (20000, 1)), ((20, -14), (45, 0), (200, 0), (1800, 3), (20000, 0)), ((20, -12), (45, 1), (120, 2), (500, -3), (2500, 2), (20000, 0)), ((20, -40), (120, -8), (300, 0), (2500, 4), (7000, 2), (20000, 0))
PULT = {
    'floete': (0.085, -0.05, 1, 0.75, ((20, -40), (250, -8), (600, 0), (3000, 2), (20000, 2))), 'floete2': (0.05, 0.2, 1, 0.8, HELL), 'koto': (0.075, 0.2, 1.4, 0.5, ZUPF), 'shamisen': (0.085, -0.35, 1, 0.14, ZUPF), 'shamisen2': (0.06, 0.4, 1, 0.16, ZUPF),
    'odaiko': (0.15, 0, 0.8, 0.3, FELL), 'taiko': (0.125, 0.12, 1.6, 0.25, FELL), 'tom': (0.05, -0.3, 1.4, 0.25, ((20, -30), (120, -3), (300, 0), (3000, 3), (20000, 2))), 'holz': (0.04, 0.35, 1, 0.3, HELL), 'gran': (0.10, 0, 1, 0.35, FELL),
    'geigen': (0.085, -0.25, 1.4, 0.35, STREI), 'bratschen': (0.06, 0.2, 1.4, 0.35, STREI), 'celli': (0.075, 0.2, 1.2, 0.25, ((20, -30), (70, -4), (200, 0), (2500, 2), (20000, 0))), 'baesse': (0.075, 0, 0.8, 0.15, TIEF), 'tremolo': (0.06, 0, 1.6, 0.45, STREI), 'stakkato': (0.05, -0.15, 1.4, 0.25, STREI),
    'hoerner': (0.10, 0.25, 1.2, 0.4, ((20, -40), (90, -5), (250, 0), (2500, 3), (20000, 0))), 'blech': (0.11, 0, 1.3, 0.3, ((20, -30), (50, -3), (180, 0), (2200, 3), (20000, 1))), 'chor': (0.095, 0, 1.7, 0.55, STREI), 'chor2': (0.055, 0, 1.7, 0.6, STREI),
}


def mischen(S, ordner, ausgabe):
    ir = raum(2.8, 12); trocken, nass = leer(), leer(); info = {}; L = [(k, st) for k, st in S.items() if st.noten]; t = np.arange(N) / SR; z = lambda takt: s(T(takt))
    with ThreadPoolExecutor(4) as ex: K = list(ex.map(lambda q: q[1].klang(ordner), L))
    for (name, st), x in zip(L, K): g, pan, b, h, eq = PULT[name]; info[name] = pegel(x); x = breite(klangfarbe(x, *eq), b, pan); x *= g / max(pegel(x), 1e-6); trocken += x; nass += x * h
    code = open(__file__, encoding='utf-8').read(); code = code[code.index('# Teile (Takte)'):code.index('def partitur')] + code[code.index('# ---------- Eigene Klänge'):code.index('# ---------- Mischung')]; f = f"{ordner}/eigenes-{hashlib.md5(code.encode()).hexdigest()[:10]}.npy"
    if not os.path.exists(f): np.save(f, np.stack(eigenes()))
    kk, ba, hi, fl, ri, br = np.load(f)
    # der Bass weicht der großen Trommel aus
    q = np.abs(kk).max(1); q = maximum_filter1d(q, int(0.03 * SR)); r = np.exp(-1 / (0.10 * SR)); e = np.zeros(N, np.float32); v = 0.0
    for i in range(0, N, 32): v = max(float(q[i]), v * r ** 32); e[i:i + 32] = v
    duck = (1 - 0.5 * np.clip(e, 0, 1))[:, None]
    for x, g, h, eq in ((kk, 0.36, 0.07, ((20, -6), (42, 0), (20000, 1))), (ba * duck, 0.34, 0.03, ((20, -8), (34, 0), (20000, 0))), (hi, 0.46, 0.28, ((20, -3), (38, 0), (20000, 1))), (fl, 0.42, 0.22, ((20, -12), (60, -2), (200, 0), (20000, 1))), (ri, 0.4, 0.35, ((20, -40), (60, -12), (140, 0), (20000, 0))), (br, 0.40, 0.25, ((20, -20), (45, -2), (90, 0), (20000, 0)))): x = klangfarbe(x, *eq); trocken += x * g; nass += x * g * h
    W = klangfarbe(hall(nass, ir) * 1.6, (20, -40), (130, -12), (300, 0), (5000, 1), (20000, -3)); y = trocken + W
    # Stillstand der großen Welle: alles reißt ab, nur der Hall verweht
    a, e = z(STILL), z(BRUCH); k = huell(t, (a - .001, 1), (a + .05, .12), (e - .02, .12), (e, 1))[:, None]; allein = (hi * 0.46 + W * .8); y = np.where(((t > a) & (t < e))[:, None], y * k + allein * (1 - k) * .9, y)
    # Karte: wie unter Wasser, bis die nächste Welle kommt; Untergang: Höhen gehen verloren
    for a, e, L in ((z(17) + .5, z(20), ((0, 9000), (.5, 2600), (2.6, 3200), (z(3) - .5, 15000))), (z(TOD) + .3, z(55), ((0, 15000), (.8, 1200), (2.2, 2600)))):
        i, j = int(a * SR), int(e * SR); lp = huell(np.arange(j - i) / SR, *L)
        for c in (0, 1): y[i:j, c] = filtern(y[i:j, c], lp=lp, steil=1.4)
    y *= huell(t, (0, .75), (z(4), .85), (z(4.9), 1), (z(5), .95), (z(9), 1.05), (z(17), 1.05), (z(17.3), .8), (z(19.5), .8), (z(20), .8), (z(24.9), 1.02), (z(25), 1.12), (z(29), 1.12), (z(36), 1.15), (z(36.1), .9), (z(STILL), 1.12), (z(STILL) + .1, 1.5), (z(BRUCH) - .02, 1.5), (z(BRUCH), 1.2), (z(45), 1.2), (z(TOD), 1.2), (z(TOD) + 2.4, .8), (z(55), .95), (z(60), .95), (z(61), 1), (z(63), 1.1), (z(66), 1.1), (z(68), .9), (z(69), .7))[:, None]
    y = klangfarbe(y, (20, -8), (30, 0), (80, 1), (180, .5), (350, -1.5), (600, -2.5), (1100, -1), (2200, 1.5), (5000, 3), (12000, 3), (20000, 0))
    y *= 0.74 / np.percentile(np.abs(y), 99.9); y = np.tanh(y * 1.15) / 1.15; q = np.max(np.abs(y), 1); w = int(0.004 * SR); m = maximum_filter1d(q, 2 * w + 1); g = np.minimum(1, 0.89 / np.maximum(m, 1e-6)); r = np.exp(-1 / (0.08 * SR)); h = np.ones(N, np.float32); v = 1.0
    for i in range(0, N, 16): u = g[i:i + 16].min(); v = min(u, 1 - (1 - v) * r ** 16); h[i:i + 16] = v
    k = np.hanning(2 * w + 1); y *= np.convolve(np.pad(h, w, mode='edge'), k / k.sum(), 'valid')[:, None]; a = int(z(67.6) * SR); y[a:] *= np.linspace(1, 0, N - a)[:, None] ** 1.6
    wavfile.write(ausgabe, SR, (np.clip(y, -1, 1) * 32767 * 65536).astype(np.int32)); return info


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True); I = mischen(partitur(), sys.argv[1], sys.argv[2]); print(' '.join(f'{k}:{v:.3f}' for k, v in I.items()))
