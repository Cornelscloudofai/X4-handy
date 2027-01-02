#!/usr/bin/env python3
"""
Musik zum Flottenfilm, komplett im Code geschrieben: Partitur, eigene Klänge und Mischung.
    python3 musik.py <arbeitsordner> <ausgabe.wav>
Klänge: MuseScore General und Fluid R3, beide frei (MIT, Teile gemeinfrei); Werkzeug aus scripts/trailer/duell/musik.py.

96 Schläge je Minute, ein Takt = 2,5 s = 75 Filmbilder. Die Musik wächst mit den Schiffen: Jäger = Streicher und leichte Trommeln, Korvette und Fregatte =
halbes Tempo und Blech, Waran = Marsch, Klapperschlange = eine Terz höher und eine Rassel, Raptor = Chor und lange Akkorde. Zum Schluss alles zusammen.
"""
import hashlib, importlib.util, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d

hier = os.path.dirname(os.path.abspath(__file__)); spec = importlib.util.spec_from_file_location('duell', f'{hier}/../../trailer/duell/musik.py'); M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M)
SR, FL, MS = M.SR, M.FL, M.MS
M.BPM, M.BEAT, M.BAR, M.DAUER = 96.0, 0.625, 2.5, 130.0; N = M.N = int(M.DAUER * SR); M.Stimme.alle.clear()
n, zeit, huell, saege, filtern, leer, lege, wucht, metall, tick, braam, anstieg, sog, herz, flaeche, klangfarbe, breite, pegel, hall, raum = (getattr(M, k) for k in 'n zeit huell saege filtern leer lege wucht metall tick braam anstieg sog herz flaeche klangfarbe breite pegel hall raum'.split())
T = lambda takt, schlag=0.0: takt * 4 + schlag; s = lambda takt, schlag=0.0: takt * 2.5 + schlag * 0.625

# Teile (Takte): Mamba 0, Jaguar 4, Chimera 6, Wolf 8, Asp 10, Balaur 12, Dragon 14, Cobra 17, Landeplatz 19,5, Waran 22, Klapperschlange 28, Raptor 35,
# Rückflug 43, alle feuern 47, Schrift 50, Ende 52
THEMA = [('D4', 1.5), ('F4', .5), ('Es4', 1), ('D4', 1), ('A4', 3), ('G4', .5), ('F4', .5), ('B4', 2), ('A4', 1), ('F4', 1), ('Es4', 2), ('D4', 2)]  # vier Takte
AKK = {'Dm': ['D4', 'F4', 'A4', 'B4'], 'B': ['D4', 'F4', 'B4', 'C5'], 'Es': ['Es4', 'G4', 'B4', 'C5'], 'Gm': ['D4', 'G4', 'B4', 'C5'], 'A': ['Cis4', 'E4', 'A4', 'B4'], 'Fm': ['F4', 'As4', 'C5', 'Des5'], 'Des': ['F4', 'As4', 'Des5', 'Es5'], 'Ges': ['Ges4', 'B4', 'Des5', 'Es5'], 'C': ['E4', 'G4', 'C5', 'Des5']}
BASS = {'Dm': 'D2', 'B': 'B1', 'Es': 'Es2', 'Gm': 'G1', 'A': 'A1', 'Fm': 'F1', 'Des': 'Des2', 'Ges': 'Ges1', 'C': 'C2'}
MUST = [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 3, 2, 1, 0]
hoch = lambda L, k: [(n(p) + k if p else None, d) for p, d in L]


def partitur():
    S = {}
    def st(name, *a, **k): S[name] = M.Stimme(name, *a, **k); return S[name]
    cello, trem, tief = st('cello', (17, 42)), st('trem-hoch', (21, 44)), st('trem-tief', (41, 44))
    vl1, vl2, vla, vc, kb = st('geigen1', (21, 49)), st('geigen2', (26, 49)), st('bratschen', (31, 49)), st('celli', (41, 49)), st('baesse', (51, 49))
    o1, o2, o3, o4 = st('ost-geigen', (25, 48)), st('ost-bratschen', (30, 48)), st('ost-celli', (40, 48)), st('ost-baesse', (50, 48)); zp, zb = st('zupf', (40, 45)), st('zupf-bass', (50, 45))
    hrn, hr2, pos, tub, trp, blech = st('hoerner', (17, 60)), st('hoerner2', (0, 60), FL), st('posaunen', (17, 57)), st('tuba', (17, 58)), st('trompeten', (17, 56)), st('blech', (18, 61))
    chor, chr2, orgel = st('chor', (17, 52)), st('chor2', (0, 52), FL), st('orgel', (0, 19), FL)
    pno, pau, tai, tai2, gr, bk, snr = st('klavier', (0, 0)), st('pauken', (0, 47)), st('taiko', (0, 116)), st('taiko2', (0, 116), FL), st('gran-cassa', (8, 116)), st('orch-schlag', (128, 48)), st('ruehr', (128, 48))

    def treiben(takt, akk, k=1.0, ab=0, bis=16, geigen=True):
        """Sechzehntel in den Streichern, Bässe im Muster 3+3+2"""
        for i in range(ab, bis):
            p = n(AKK[akk][MUST[i]]); a = i in (0, 3, 6, 8, 11, 14); v = (104 if a else 72) * k; t = T(takt) + i * .25
            o2.ton(t, .17, p, v); zp.ton(t, .2, p - 12, v - 6)
            if geigen: o1.ton(t, .17, p + 12, v - 8)
            if a: b = n(BASS[akk]); o4.ton(t, .36, b, 114 * k); o3.ton(t, .34, [b + 12, b + 19] if i in (0, 8) else b + 12, 110 * k); zb.ton(t, .4, b, 106 * k)
    def trommeln(takt, k=1.0, wirbel=False, schwer=True):
        for i, v in {0: 124, 3: 92, 6: 102, 8: 118, 11: 90, 14: 98}.items():
            t = T(takt) + i * .25; tai.ton(t, .8, 'C2' if i in (0, 8) else 'E2', v * k); tai2.ton(t + .01, .8, 'A1' if i in (0, 8) else 'D2', (v - 8) * k)
            if schwer and i in (0, 8): gr.ton(t, 1.5, 'C2', 120 * k)
        if wirbel: [(tai.ton(T(takt) + i * .25, .3, 'G2', (66 + 12 * (i - 12)) * k), tai2.ton(T(takt) + i * .25 + .125, .3, 'A2', (56 + 12 * (i - 12)) * k)) for i in range(12, 16)]
    def marsch(takt, k=1.0, auf=True):
        """halbes Tempo: schwerer Schlag auf eins und drei, kleine Trommel dazwischen"""
        for b, v in ((0, 127), (2, 112), (3.5, 88)): tai.ton(T(takt, b), 1, 'C2', v * k); tai2.ton(T(takt, b) + .01, 1, 'G1', (v - 6) * k); gr.ton(T(takt, b), 2, 'C2', (v - 2) * k)
        for b, v in ((1, 66), (1.5, 44), (1.75, 50), (3, 70), (3.25, 40), (3.75, 54)): snr.ton(T(takt, b), .2, 38, v * k)
        for b in (0, 2): pau.ton(T(takt, b), .8, 'D2', 92 * k)
        if auf: bk.ton(T(takt), 3, 57, 84 * k)
    def stoss(takt, d, P, H, a=118, k=1.0):
        """Blechakkord: hart angesetzt, weicht zurück"""
        tub.ton(T(takt), d, P[0], a); pos.ton(T(takt), d, P[1:], a + 2); blech.ton(T(takt), d, P[1:] + H, a - 6)
        for x, u, w in ((tub, 118, 82), (pos, 122, 78), (blech, 110, 60)): x.verlauf((T(takt) - .05, u * k), (T(takt, d * .5), w * k), (T(takt, d - .1), u * .72 * k), (T(takt, d), 0))
    def wirbel(a, e, v0, v1, je=8): m = int((e - a) * je); [(snr.ton(a + i / je, .1, 38, v0 + (v1 - v0) * (i / m) ** 1.5), pau.ton(a + i / je, .12, 'A1', (v0 + (v1 - v0) * (i / m) ** 1.5) * .9)) for i in range(m)]

    # ---- Mamba (0–3): ein Cello über dem Brummen, dann der Anlauf
    pno.ton(T(0, .5), 6, ['D1', 'D2'], 66); pno.ton(T(2), 6, ['B0', 'B1'], 64); pno.ton(T(1, 2), 3, 'A4', 38); pno.ton(T(2, 2), 3, 'B4', 40)
    cello.linie(T(0, 2), [('D3', 1.5), ('F3', .5), ('Es3', 1), ('D3', 1), ('A3', 3), ('G3', .5), ('F3', .5), ('B3', 2), ('A3', 1.5)], 98)
    cello.verlauf((T(0, 1.9), 30), (T(1), 76), (T(1, 2), 90), (T(2), 82), (T(2, 2), 98), (T(3), 104), (T(3, 1.6), 40), (T(3, 1.8), 0))
    trem.ton(T(2), 7.9, ['D6', 'A5'], 70); trem.verlauf((T(2), 0), (T(3), 44), (T(3, 3.8), 112), (T(3, 3.95), 0))
    for i in range(12): v = 40 + 5 * i; o4.ton(T(2, 2) + i * .5, .22, 'D2', v); o3.ton(T(2, 2) + i * .5, .2, 'D3', v - 6); zb.ton(T(2, 2) + i * .5, .3, 'D2', v)
    wirbel(T(3, 1), T(4), 18, 92)
    # ---- Jäger (4–13): schnell und leicht, zu jedem Schiff ein neuer Akkord
    for i, (a, k) in enumerate((('Dm', .8), ('Dm', .82), ('B', .86), ('Gm', .86), ('Dm', .88), ('Es', .9), ('B', .92), ('Gm', .94), ('Es', .98), ('A', 1))): treiben(4 + i, a, k, geigen=i >= 2); trommeln(4 + i, .74 + .025 * i, i in (1, 3, 5, 7, 9), i % 2 == 0)
    hrn.linie(T(6), THEMA[:7] + [('B4', 1.9)], 102); hrn.verlauf((T(6) - .05, 70), (T(7), 92), (T(8), 84), (T(8, 1.9), 70), (T(8, 2), 0))
    hrn.linie(T(10), THEMA, 110); hr2.linie(T(10), THEMA, 98); hrn.verlauf((T(10) - .05, 88), (T(11), 106), (T(12), 100), (T(13), 104), (T(13, 3.9), 122), (T(14), 0))
    vl1.linie(T(8, 2), [('D6', 1.5), ('Es6', .5), ('D6', 2), ('B5', 1), ('A5', .9)], 96); vl2.linie(T(8, 2), [('D5', 1.5), ('Es5', .5), ('D5', 2), ('B4', 1), ('A4', .9)], 92)
    vl1.linie(T(12), [('B5', 2), ('A5', 1), ('F5', 1), ('E5', 1), ('G5', 1), ('A5', 1), ('Cis6', .9)], 108); vl2.linie(T(12), [('G5', 2), ('F5', 1), ('D5', 1), ('Cis5', 1), ('E5', 1), ('G5', 1), ('A5', .9)], 104)
    for x in (vl1, vl2): x.verlauf((T(8, 1.9), 66), (T(9, 2), 88), (T(10), 50), (T(12) - .05, 82), (T(13), 100), (T(13, 3.8), 124), (T(13, 3.95), 0))
    for t, v in ((4, 108), (6, 90), (8, 88), (10, 100), (12, 104)): bk.ton(T(t), 3, 57, v); bk.ton(T(t), 3, 49, v - 20)
    wirbel(T(13, 1), T(14), 20, 108)
    # ---- Dragon (14–16) und Cobra (17–21): halbes Tempo, tiefes Blech trägt das Thema
    for t in range(14, 20): marsch(t, .92 + .01 * (t - 14), t in (14, 17))
    for t, a in ((14, 'Dm'), (15, 'Dm'), (16, 'B'), (17, 'Gm'), (18, 'Es'), (19, 'Dm')): treiben(t, a, .66, geigen=False)
    stoss(14, 3.6, ['D2', 'A2', 'D3'], ['F3', 'A3']); stoss(16, 3.6, ['B1', 'F2', 'B2'], ['D3', 'F3'], 112, .94); stoss(17, 3.6, ['G1', 'D2', 'G2'], ['B2', 'D3'], 120); stoss(18, 3.6, ['Es2', 'B2', 'Es3'], ['G3', 'B3'], 112, .94)
    hr2.linie(T(14, 2), [('D4', 1), ('F4', 1), ('Es4', 1), ('D4', 1), ('A4', 4)], 108); hrn.linie(T(14, 2), [('D4', 1), ('F4', 1), ('Es4', 1), ('D4', 1), ('A4', 4)], 112); hrn.linie(T(17, 2), [('G4', 1), ('B4', 1), ('B4', 2), ('A4', 1), ('G4', 1), ('A4', 3.5)], 112)
    hrn.verlauf((T(14, 1.9), 96), (T(15, 2), 114), (T(16, 2), 70), (T(17, 1.9), 96), (T(18, 2), 112), (T(19, 3), 60), (T(20), 0))
    # Landeplatz: alles wird leise, nur Zupfer, Klavier und hohe Geigen
    for i in range(20): p = ['D3', 'A3', 'D4', 'F4', 'A4', 'F4', 'D4', 'A3'][i % 8]; zp.ton(T(19, 2) + i * .5, .5, p if i < 10 else n(p) - (1 if 'D' in p else 0), 78); pno.ton(T(19, 2) + i * .5, 1.5, n(p) + 12, 40)
    vl1.ton(T(19, 2), 9.8, ['A5', 'D6'], 70); vl2.ton(T(19, 2), 9.8, ['F5'], 70); vc.ton(T(20), 4, ['D2', 'A2'], 80); vc.ton(T(21), 3.9, ['B1', 'F2'], 84)
    for x in (vl1, vl2): x.verlauf((T(19, 2) - .05, 0), (T(20, 2), 52), (T(21), 60), (T(21, 3.8), 110), (T(21, 3.95), 0))
    vc.verlauf((T(20) - .05, 50), (T(21), 70), (T(21, 3.8), 116), (T(21, 3.95), 0)); wirbel(T(21, 1), T(22), 16, 116); marsch(20, .5, False)
    # ---- Waran (22–27): Marsch, Posaunen mit dem Thema, darüber die Hörner
    for i, a in enumerate(('Dm', 'Dm', 'B', 'Es', 'Gm', 'A')): marsch(22 + i, 1.0, i % 2 == 0); treiben(22 + i, a, .84, geigen=i >= 2)
    for t, P, H in ((22, ['D2', 'A2', 'D3'], ['F3', 'A3', 'D4']), (23, ['D2', 'A2', 'D3'], ['A3', 'D4']), (24, ['B1', 'F2', 'B2'], ['D3', 'B3', 'D4']), (25, ['Es2', 'B2', 'Es3'], ['G3', 'B3', 'Es4']), (26, ['G1', 'D2', 'G2'], ['B3', 'D4', 'G4']), (27, ['A1', 'E2', 'A2'], ['Cis4', 'E4', 'A4'])): stoss(t, 3.7, P, H, 120, 1.0 if t in (22, 24, 26) else .9)
    for x, v in ((hrn, 116), (hr2, 108)): x.linie(T(22), THEMA + [('D4', 1), ('G4', 1), ('B4', 2), ('A4', 2), ('Cis5', 1.9)], v)
    hrn.verlauf((T(22) - .05, 104), (T(24), 116), (T(26), 110), (T(27, 3.8), 126), (T(27, 3.95), 0)); chr2.linie(T(24), [('D4', 4), ('Es4', 4), ('D4', 4), ('Cis4', 3.9)], 92); chor.ton(T(26), 4, ['G3', 'B3', 'D4'], 96); chor.ton(T(27), 3.9, ['A3', 'Cis4', 'E4'], 100)
    chor.verlauf((T(26) - .05, 60), (T(27), 84), (T(27, 3.8), 120), (T(27, 3.95), 0)); trp.linie(T(26), [('G4', 2), ('B4', 2), ('A4', 2), ('E5', 1.9)], 100); trp.verlauf((T(26) - .05, 60), (T(27, 3.8), 112), (T(27, 3.95), 0)); wirbel(T(27), T(28), 24, 118)
    # ---- Klapperschlange (28–34): eine Terz höher, hinterhältiger; tiefe Streicher schleichen, Blech schnappt zu
    for i, a in enumerate(('Fm', 'Fm', 'Des', 'Ges', 'Fm', 'Des', 'C')):
        t = 28 + i; treiben(t, a, .92 if i != 3 else .7, geigen=i not in (2, 3)); (marsch if i in (0, 1, 4, 5) else trommeln)(t, .98 if i != 3 else .6)
    for t, P, H, k in ((28, ['F1', 'C2', 'F2'], ['As3', 'C4', 'F4'], 1), (30, ['Des2', 'As2', 'Des3'], ['F3', 'As3', 'Des4'], .92), (31, ['Ges1', 'Des2', 'Ges2'], ['B3', 'Des4', 'Ges4'], .9), (32, ['F1', 'C2', 'F2'], ['As3', 'C4', 'F4'], 1), (33, ['Des2', 'As2', 'Des3'], ['As3', 'Des4'], .95), (34, ['C2', 'G2', 'C3'], ['E3', 'B3', 'C4'], 1)): stoss(t, 3.6 if t != 34 else 3.2, P, H, 118, k)
    schlange = [('F3', 1.5), ('Ges3', .5), ('F3', 1), ('E3', 1), ('As3', 2), ('G3', 1), ('Ges3', 1), ('F3', 1.5), ('Ges3', .5), ('As3', 1), ('B3', 1), ('Des4', 3.8)]
    vc.linie(T(28), schlange, 112); hr2.linie(T(28), schlange, 104); vc.verlauf((T(28) - .05, 92), (T(30), 110), (T(31, 3.8), 84), (T(32), 104), (T(34, 3), 124), (T(34, 3.3), 0)); hrn.linie(T(32), hoch(THEMA[:8], 3) + [('B4', 1.2)], 118); trp.linie(T(32), hoch(THEMA[:8], 3) + [('B4', 1.2)], 104)
    vc.ton(T(32), 8, ['F2', 'C3'], 106); vc.ton(T(34), 3.3, ['C2', 'G2'], 110)
    for x, v in ((hrn, 116), (trp, 96)): x.verlauf((T(32) - .05, v), (T(34), v), (T(34, 3.1), 124), (T(34, 3.25), 0))
    wirbel(T(33, 2), T(34, 3.25), 20, 122)
    # ---- Raptor (35–42): weit und langsam. Chor, Orgel, lange Akkorde; die Trommeln schlagen nur noch selten
    HARM = [(35, 'D2', ['D3', 'A3', 'D4', 'F4'], ['D2', 'A2', 'D3']), (36, 'D2', ['D3', 'A3', 'D4', 'A4'], ['D2', 'A2', 'D3']), (37, 'B1', ['D3', 'F3', 'B3', 'B4'], ['B1', 'F2', 'B2']), (38, 'F1', ['C3', 'F3', 'A3', 'A4'], ['F1', 'C2', 'F2']), (39, 'G1', ['D3', 'G3', 'B3', 'G4'], ['G1', 'D2', 'G2']), (40, 'Es2', ['Es3', 'G3', 'B3', 'B4'], ['Es2', 'B2', 'Es3']), (41, 'B1', ['D3', 'F3', 'B3', 'F4'], ['B1', 'F2', 'B2']), (42, 'A1', ['Cis3', 'E3', 'A3', 'E4'], ['A1', 'E2', 'A2'])]
    for t, b, C, P in HARM:
        chor.ton(T(t), 4, C, 112); chr2.ton(T(t), 4, C[1:], 100); orgel.ton(T(t), 4, [n(b), n(b) + 12] + C[:3], 92); vla.ton(T(t), 4, C[1:3], 96); vc.ton(T(t), 4, [n(b) + 12, n(b) + 19], 100); kb.ton(T(t), 4, b, 108); tub.ton(T(t), 3.9, P[0], 112); pos.ton(T(t), 3.9, P[1:], 106)
        for i in range(16): p = C[[0, 1, 2, 1][i % 4]]; zp.ton(T(t) + i * .25, .3, p, 64 + (18 if i % 4 == 0 else 0)); o2.ton(T(t) + i * .25, .17, p, 52 + (18 if i % 4 == 0 else 0))
    for x, a in ((chor, 104), (vla, 92), (vc, 100), (kb, 108), (tub, 104), (pos, 92)): x.verlauf((T(35) - .05, a), (T(36, 3), a - 14), (T(37), a), (T(38, 3), a - 12), (T(39), a), (T(41), a + 4), (T(42, 3.8), 122), (T(42, 3.95), 0))
    weit = [('D4', 3), ('F4', 1), ('Es4', 2), ('D4', 2), ('B4', 3), ('A4', 1), ('A4', 4), ('G4', 2), ('B4', 2), ('B4', 2), ('A4', 1), ('G4', 1), ('F4', 2), ('B4', 2), ('A4', 2), ('Cis5', 1.9)]
    hrn.linie(T(35), weit, 114); hr2.linie(T(35), weit, 104); hrn.verlauf((T(35) - .05, 108), (T(37), 116), (T(38, 3), 100), (T(40), 114), (T(42, 3.8), 126), (T(42, 3.95), 0))
    vl1.linie(T(37), hoch(weit[4:], 12), 100); vl2.linie(T(37), hoch(weit[4:], 0), 96)
    for x in (vl1, vl2): x.verlauf((T(37) - .05, 70), (T(39), 92), (T(41), 104), (T(42, 3.8), 124), (T(42, 3.95), 0))
    for t, v in ((35, 127), (36, 92), (37, 118), (38, 88), (39, 122), (40, 100), (41, 120), (42, 108)): gr.ton(T(t), 4, 'C2', v); tai.ton(T(t), 3, 'A1', v); tai2.ton(T(t), 3, 'G1', v); tai.ton(T(t, 3), 1, 'C2', v * .6); tai.ton(T(t, 3.5), 1, 'C2', v * .7)
    for t in (35, 37, 39, 41): bk.ton(T(t), 4, 57, 108); bk.ton(T(t), 4, 49, 96)
    wirbel(T(42), T(43), 14, 112)
    # ---- Rückflug (43–46): im vollen Tempo über das Deck nach vorn, steigt Takt für Takt
    for i, a in enumerate(('Dm', 'B', 'Es', 'A')): treiben(43 + i, a, .9 + .04 * i); trommeln(43 + i, .9 + .03 * i, True)
    for t, P, H in ((43, ['D2', 'A2', 'D3'], ['A3', 'D4']), (44, ['B1', 'F2', 'B2'], ['B3', 'D4']), (45, ['Es2', 'B2', 'Es3'], ['B3', 'Es4']), (46, ['A1', 'E2', 'A2'], ['Cis4', 'E4'])): stoss(t, 3.6, P, H, 112 + 2 * (t - 43), .82 + .06 * (t - 43))
    lauf = [('D5', 2), ('F5', 2), ('F5', 2), ('B5', 2), ('G5', 2), ('B5', 2), ('A5', 1), ('Cis6', 1), ('E6', 1.4)]
    vl1.linie(T(43), lauf, 110); vl2.linie(T(43), hoch(lauf, -12), 108); hrn.linie(T(44), hoch(lauf[2:], -12), 112)
    for x in (vl1, vl2): x.verlauf((T(43) - .05, 76), (T(45), 100), (T(46, 3.3), 126), (T(46, 3.45), 0))
    hrn.verlauf((T(44) - .05, 84), (T(46, 3.3), 126), (T(46, 3.45), 0)); wirbel(T(45, 2), T(46, 3.5), 22, 124)
    # ---- Alle feuern (47–49), Schrift (50–51)
    for i, a in enumerate(('Dm', 'B', 'Es')): treiben(47 + i, a, 1.06); trommeln(47 + i, 1.04, True); marsch(47 + i, .9, True)
    for x, v, k in ((hrn, 122, 0), (hr2, 116, 0), (trp, 116, 0), (vl1, 118, 24), (vl2, 116, 12)): x.linie(T(47), hoch([('D4', 1.5), ('F4', .5), ('Es4', 1), ('D4', 1), ('B4', 2), ('A4', 1), ('F4', 1), ('G4', 2), ('B4', 1), ('C5', 1), ('D5', 7)], k), v)
    for t, d, P, C in ((47, 4, ['D2', 'A2', 'D3'], ['D3', 'A3', 'D4', 'F4']), (48, 4, ['B1', 'F2', 'B2'], ['D3', 'F3', 'B3', 'D4']), (49, 4, ['Es2', 'B2', 'Es3'], ['Es3', 'G3', 'B3', 'Es4']), (50, 7, ['D2', 'A2', 'D3'], ['D3', 'A3', 'D4', 'A4'])):
        tub.ton(T(t), d - .08, P[0], 122); pos.ton(T(t), d - .08, P[1:], 122); blech.ton(T(t), d - .08, P[1:] + C[1:3], 114); chor.ton(T(t), d, C, 118); chr2.ton(T(t), d, C[1:], 108); orgel.ton(T(t), d, [n(P[0]) - 0, *C[:3]], 100); vla.ton(T(t), d, C[1:], 108); vc.ton(T(t), d, [n(P[0]) + 12, n(P[0]) + 19], 112); kb.ton(T(t), d, P[0], 116)
    for x, a in ((hrn, 122), (trp, 108), (vl1, 112), (vl2, 112), (tub, 120), (pos, 120), (blech, 110), (chor, 118), (vla, 110), (vc, 114), (kb, 116)): x.verlauf((T(47) - .05, a), (T(49), a - 6), (T(49, 3.8), min(127, a + 8)), (T(50), min(127, a + 6)), (T(50, 3), a * .7), (T(51, 1), a * .42), (T(51, 3), 8), (T(51, 3.4), 0))
    for t, v in ((50, 127), (50.5, 84), (51, 104)): gr.ton(T(t), 4, 'C2', v); tai.ton(T(t), 3, 'A1', v); tai2.ton(T(t), 3, 'G1', v)
    for t in (47, 48, 49, 50): bk.ton(T(t), 4, 57, 118); bk.ton(T(t), 4, 49, 110)
    pno.ton(T(50), 7, ['D1', 'D2', 'D3'], 120); pno.ton(T(51, 1), 5, ['A4', 'D5'], 50)
    return S


# ---------- Eigene Klänge ----------
def rassel(d, g=1.0, an=.25):
    """die Klapper am Schwanz: viele kurze, harte Körner, erst langsam, dann rasend"""
    r = np.random.default_rng(int(d * 100)); y = np.zeros(int(d * SR) + 4000, np.float32); t = 0.0; k = filtern(M.rauschen(.03), hp=3200.0) * np.exp(-zeit(.03) * 190) * 3
    while t < d: i = int(t * SR); u = t / d; y[i:i + len(k)] += k * r.uniform(.5, 1) * min(1, u / an) * min(1, (1 - u) / .18); t += r.normal(.030, .003) * (1.5 - .7 * min(1, u * 2))
    return y * g


def eigenes():
    hi, fl, br, ri, ra = leer(), leer(), leer(), leer(), leer()
    # Schläge am Anfang der Teile
    for t, g in ((4, 1.1), (6, .7), (8, .7), (10, .8), (12, .85), (14, 1.25), (16, .8), (17, 1.1), (18, .7), (22, 1.35), (24, .9), (26, .95), (28, 1.3), (30, .9), (32, 1.1), (33, .8), (35, 1.6), (37, 1), (39, 1.1), (41, 1), (43, 1.2), (45, .9), (47, 1.5), (48, .9), (49, 1), (50, 1.6)): lege(hi, wucht(g, 3.4, 36.7), s(t))
    lege(hi, wucht(.5, 3, 36.7), s(0, .5)); lege(hi, wucht(.45, 3, 36.7), s(2))
    # Hammer auf Stahl, im Marsch auf der Zwei und der Vier
    for t in range(22, 28): lege(hi, metall(.4, 392 if t % 2 else 415, saat=t), s(t, 1), 1, -.2); lege(hi, metall(.34, 440, saat=t + 30), s(t, 3), 1, .2)
    for t in (14, 15, 17, 18, 32, 33, 47, 48, 49): lege(hi, metall(.3, 350, 2, saat=t), s(t, 1), 1, .25); lege(hi, metall(.26, 466, 2, saat=t + 9), s(t, 3), 1, -.25)
    for t, g in ((4, .4), (14, .55), (22, .7), (28, .6), (35, .9), (47, .7), (50, .8)): lege(hi, metall(g, 220, 4.5, saat=7), s(t), 1, .05)
    # Grundton unter dem Anfang und unter dem Raptor
    lege(fl, flaeche(0, s(4), 'D1', ((0, 0), (1.5, .55), (s(2), .6), (s(3, 3.9), 1), (s(4), 0)), ((0, 80), (s(2), 190), (s(3, 3.9), 1300)), .42), 0)
    lege(fl, flaeche(0, s(8), 'D1', ((0, .9), (s(2), .7), (s(7.9), .9), (s(8), 0)), ((0, 700), (s(1), 180), (s(7.9), 600)), .34), s(35)); lege(fl, flaeche(0, s(2), 'D1', ((0, 1), (s(1), .5), (s(1.8), 0)), ((0, 900), (s(2), 90)), .4), s(50))
    # knurrendes Blech
    for t, p, d, g, r in ((14, 'D2', 3.4, .9, None), (17, 'G1', 3.2, .8, None), (22, 'D2', 3.6, 1.05, 'Es2'), (24, 'B1', 3, .8, None), (26, 'G1', 3, .85, None), (28, 'F1', 3.6, 1.1, 'Ges1'), (31, 'Ges1', 3, .7, None), (32, 'F1', 3.2, .9, None), (35, 'D2', 6, 1.25, None), (39, 'G1', 4.4, .8, None), (47, 'D2', 3, 1, None), (49, 'Es2', 2.6, .9, None), (50, 'D2', 5.5, 1.15, None)): lege(br, braam(p, d, g, 2900, r), s(t))
    # Anläufe und Sog
    for t, d, g, p in ((4, 1.4, .5, 'D2'), (14, 1, .5, 'A1'), (22, 1.5, .65, 'D2'), (28, 1, .6, 'F2'), (34.8, 1.8, .8, 'C2'), (43, 1, .55, 'A1'), (46.87, 2.6, .85, 'D2')): lege(ri, anstieg(s(d), g, p), s(t) - s(d))
    for t, g in ((4, .5), (14, .5), (22, .6), (28, .5), (35, .9), (47, .8), (50, .6)): lege(ri, sog(1.2, g), s(t) - 1.2)
    # die Rassel der Klapperschlange
    for t, d, g, p in ((27.2, 2.6, .8, .3), (29.5, 1.4, .5, -.5), (31, 2.4, .7, .5), (33, 1.4, .5, -.3), (34, 1.9, .9, .1)): lege(ra, rassel(d, g), s(t), 1, p)
    # ein Atemzug Stille vor dem Raptor: nur das Herz
    lege(hi, herz(.9), s(34, 3.3))
    for i in range(16): lege(hi, tick(.16 + .016 * i, i % 4 == 0), s(0, 4 + i * .5), 1, .3)
    return hi, fl, br, ri, ra


# ---------- Mischung ----------
def mischen(S, ordner, ausgabe):
    ir = raum(3.2, 9); trocken, nass = leer(), leer(); info = {}; L = [(k, st) for k, st in S.items() if st.noten]; t = np.arange(N) / SR
    P = dict(M.PULT); P['orgel'] = (0.075, 0, 1.5, 0.5, ((20, -14), (40, 0), (200, 0), (1500, -3), (20000, -8)))
    with ThreadPoolExecutor(2) as ex: K = list(ex.map(lambda q: q[1].klang(ordner), L))
    for (name, st), x in zip(L, K): g, pan, b, h, eq = P[name]; info[name] = pegel(x); x = breite(klangfarbe(x, *eq), b, pan); x *= g / max(pegel(x), 1e-6); trocken += x; nass += x * h
    code = open(__file__, encoding='utf-8').read(); code = code[code.index('# ---------- Eigene Klänge'):code.index('# ---------- Mischung')]; f = f'{ordner}/eigenes-{hashlib.md5(code.encode()).hexdigest()[:10]}.npy'
    if not os.path.exists(f): np.save(f, np.stack(eigenes()))
    hi, fl, br, ri, ra = np.load(f)
    for x, g, h, eq in ((hi, .58, .2, ((20, -3), (38, 0), (20000, 1))), (fl, .5, .2, ((20, -6), (35, 0), (20000, 0))), (br, .42, .3, ((20, -20), (45, -2), (90, 0), (20000, 0))), (ri, .42, .3, ((20, -30), (120, -4), (300, 0), (20000, 0))), (ra, .5, .3, ((20, -40), (1500, -6), (4000, 0), (20000, 0)))): x = klangfarbe(x, *eq) * g; trocken += x; nass += x * h
    W = klangfarbe(hall(nass, ir) * 1.9, (20, -40), (120, -10), (260, 0), (5000, 1), (20000, -3))
    still = huell(t, (s(34, 3.25), 1), (s(34, 3.45), .35), (s(35) - .02, .2), (s(35), 1)); y = trocken + W * still[:, None]
    # Verlauf: der Anfang leise, mit jeder Schiffsklasse lauter, am lautesten der Schluss
    y *= huell(t, (0, .5), (s(3), .62), (s(4) - .01, .72), (s(4), .8), (s(13, 3), .86), (s(14), .9), (s(19, 2), .86), (s(20), .8), (s(21), .85), (s(22), .95), (s(34, 3), 1), (s(35), 1.08), (s(36), .98), (s(43), 1), (s(47) - .01, 1.02), (s(47), 1.12), (s(50), 1.15), (s(52), 1))[:, None]
    y = klangfarbe(y, (20, -8), (30, 1), (80, 2), (180, 1.5), (350, -.5), (600, -2.5), (1100, -2), (2200, .5), (5000, 2), (12000, 1.5), (20000, 0))
    y *= .74 / np.percentile(np.abs(y), 99.9); y = np.tanh(y * 1.1) / 1.1; y[int(128.4 * SR):] *= np.linspace(1, 0, N - int(128.4 * SR))[:, None] ** 1.6
    wavfile.write(ausgabe, SR, y.astype(np.float32)); return info


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True); I = mischen(partitur(), sys.argv[1], sys.argv[2]); print(' '.join(f'{k}:{v:.3f}' for k, v in I.items()))
