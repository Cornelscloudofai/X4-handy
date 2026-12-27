#!/usr/bin/env python3
"""
Musik zum Trailer „Schweres Gefecht – Fünf Gegner“, komplett im Code geschrieben: Partitur, eigene Klänge und Mischung.
    python3 musik.py <arbeitsordner> <ausgabe.wav>
Orchesterklänge: MuseScore General (Streicher aus VSCO 2 CE) und Fluid R3, beide frei (MIT, Teile gemeinfrei); Werkzeug aus ../duell/musik.py.

120 Schläge je Minute, ein Schlag = 12 Filmbilder, ein Takt = 48 Bilder = 2 s. Ein Gedanke aus fünf Tönen, D–A–B–F–E, zieht durch fünf Welten
und klingt in jeder anders: Eis = Glas und hohe Streicher, Schrott = verzerrte Gitarre und Eisen, Auge = streng gerechnete Folge aus Pulswellen,
Kristall = Chor und rückwärts laufende Klänge, Sturm = Taiko, Orgel und tiefes Blech. Im Finale spielen alle zusammen, vor der Sonne kippt Moll nach Dur.
"""
import hashlib, importlib.util, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d

hier = os.path.dirname(os.path.abspath(__file__)); spec = importlib.util.spec_from_file_location('grund', f'{hier}/../duell/musik.py'); M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M)
SR, FL = M.SR, M.FL; SCHLAEGE = 207; M.BPM = 120.0; M.BEAT, M.BAR = 0.5, 2.0; M.DAUER = SCHLAEGE * 0.5 + 0.5; N = M.N = int(M.DAUER * SR); n, zeit, huell, saege, filtern, leer, lege, wucht, metall, braam, anstieg, sog, herz, klangfarbe, breite, pegel, hall, raum = (getattr(M, k) for k in 'n zeit huell saege filtern leer lege wucht metall braam anstieg sog herz klangfarbe breite pegel hall raum'.split())
rnd = np.random.default_rng(505); hz = lambda p: 440 * 2 ** (((n(p) if isinstance(p, str) else p) - 69) / 12)

# Einsätze (Schläge): Stick 0, Flug 16, Eis 28, Schrott 52, Auge 76, Kristall 100, Sturm 124, Stille 152, fünf Treffer 156, Sonne 180, Titel 188, Schwarz 204
RIFF = [0, None, 0, 3, None, 0, 6, None, 0, None, 5, 0, None, 7, 3, 5]  # Halbtöne über D, Sechzehntel; der Tritonus bringt die Unruhe
THEMA = [('D4', 1.5), ('A4', 1.5), ('B4', 1), ('F4', 1.5), ('E4', 2.5)]  # fünf Töne für fünf Gegner (B = deutsches B)
hoch = lambda L, k: [(n(p) + k if p else None, d) for p, d in L]


def partitur():
    S = {}
    def st(name, *a, **k): S[name] = M.Stimme(name, *a, **k); return S[name]
    pno, cel, glo, vib, har = st('klavier', (0, 0)), st('celesta', (0, 8)), st('glocken', (0, 9)), st('vibra', (0, 11)), st('harfe', (0, 46))
    rohr, org = st('roehren', (0, 14)), st('orgel', (0, 19)); git, git2, bas = st('gitarre', (0, 30), sf=FL), st('gitarre2', (0, 29), sf=FL), st('zupfbass', (0, 34), sf=FL)
    tremH, tremT = st('trem-hoch', (21, 44)), st('trem-tief', (41, 44)); vl1, vl2, vla, vc, kb = st('geigen1', (21, 49)), st('geigen2', (26, 49)), st('bratschen', (31, 49)), st('celli', (41, 49)), st('baesse', (51, 49))
    o1, o2, o3, o4 = st('ost-geigen', (25, 48)), st('ost-bratschen', (30, 48)), st('ost-celli', (40, 48)), st('ost-baesse', (50, 48))
    hrn, hr2, pos, tub, trp, blech = st('hoerner', (17, 60)), st('hoerner2', (0, 60), sf=FL), st('posaunen', (17, 57)), st('tuba', (17, 58)), st('trompeten', (17, 56)), st('blech', (18, 61))
    chor, chr2, glas = st('chor', (17, 52)), st('chor2', (0, 52), sf=FL), st('glaschor', (0, 91), sf=FL)
    pau, tai, tai2, gr, bk = st('pauken', (0, 47)), st('taiko', (0, 116)), st('taiko2', (0, 116), sf=FL), st('gran-cassa', (8, 116)), st('orch-schlag', (128, 48)); trom = st('trommelsatz', (128, 16), sf=FL)
    def schwelle(X, *L):
        for x in X: x.verlauf(*L)
    def riff(t0, takte, inst, okt=0, v=100, ab=0, bis=16, hell=None):
        for k in range(takte):
            for i in range(ab if k == 0 else 0, bis if k == takte - 1 else 16):
                if RIFF[i] is None: continue
                p = n('D2') + RIFF[i] + okt; t = t0 + 4 * k + i * 0.25; a = v if i in (0, 3, 6, 10, 13) else v - 26
                for x in inst: x.ton(t, 0.2, p, a)
    def schlag(t, v=127, becken=True, lang=3):
        gr.ton(t, lang, 'C2', v); tai.ton(t, 2, 'A1', v); tai2.ton(t + 0.01, 2, 'G1', v - 6)
        if becken: bk.ton(t, 3, 59, v - 10); bk.ton(t, 3, 57, v - 18)

    # ---- Stick (0–15): fast nichts, zwei tiefe Töne; der Schuss auf 15 gehört dem Spiel ----
    pno.ton(0, 6, ['D1', 'D2'], 62); pno.ton(8, 5, ['B0', 'B1'], 66); pno.ton(4, 3, 'A4', 34); pno.ton(6, 3, 'B4', 32); pno.ton(12, 2, 'E4', 38)
    tremH.ton(4, 11, ['A5', 'E6'], 70); tremH.verlauf((4, 0), (10, 36), (14.7, 104), (14.95, 0)); tremT.ton(8, 6.8, ['D2', 'A2'], 80); tremT.verlauf((8, 0), (14.8, 112), (14.95, 0))
    for i in range(12): o3.ton(9 + i * 0.5, 0.2, 'D3', 30 + 6 * i)

    # ---- Flug (16–27): das Riff bricht los, jede Welt färbt zwei Schläge ----
    riff(16, 3, (o3, o4), 0, 116); riff(16, 3, (o2,), 12, 108); riff(16, 3, (o1,), 24, 98); schlag(16)
    for t, B in ((16, 'D2'), (20, 'B1'), (24, 'G1')): tub.ton(t, 2.6, B, 118); pos.ton(t, 2.6, [n(B) + 7, n(B) + 12], 118); blech.ton(t, 2.4, [n(B) + 12, n(B) + 19], 108); schwelle((tub, pos, blech), (t - 0.05, 120), (t + 1.4, 74), (t + 2.5, 0))
    for i, p in enumerate(['D6', 'A6', 'B6', 'F6', 'E6', 'A6', 'D7', 'A6']): glo.ton(16 + i * 0.25, 1, p, 96); cel.ton(16 + i * 0.25, 1, p, 100)
    for i in range(8): git.ton(18 + i * 0.25, 0.16, ['D2', 'A2'], 112 if i % 3 == 0 else 84)
    chor.ton(22, 2, ['D4', 'F4', 'A4'], 112); chr2.ton(22, 2, ['D4', 'A4'], 104); schwelle((chor,), (21.9, 90), (23.9, 118), (24.1, 0)); org.ton(24, 3.4, ['G1', 'G2', 'D3', 'B3'], 112); hrn.linie(24, [('B4', 1.5), ('A4', 1.5), ('Cis5', .9)], 116); hrn.verlauf((23.9, 100), (26.8, 127), (27, 0))
    for i in range(12): tai.ton(24 + i * 0.25, 0.4, 'C2' if i % 3 == 0 else 'G2', 84 + 3 * i)

    # ---- Eis (28–51): Glas. Der Gedanke als Uhrwerk, darunter lange hohe Streicher ----
    schlag(28, 118); rohr.ton(28, 6, 'D4', 96); tremH.ton(28, 8, ['D6', 'A6'], 80); tremH.ton(36, 8, ['D6', 'B5'], 80); tremH.ton(44, 7.4, ['Cis6', 'A5'], 84); tremH.verlauf((27.9, 90), (30, 50), (36, 56), (43.5, 78), (45.2, 40), (48.6, 40), (51, 116), (51.4, 0))
    UHR = {28: 'D5 A5 E6 A5 F6 E6 A5 D6', 32: 'D5 B5 F6 B5 E6 F6 B5 D6', 36: 'G5 B5 D6 B5 E6 D6 B5 G6', 40: 'A5 Cis6 E6 Cis6 A6 E6 Cis6 A5', 44: 'A5 Cis6 E6 Cis6 A6 E6 Cis6 A5'}
    for t, L in UHR.items():
        L = L.split()
        for i in range(16 if t < 44 else 4): p = L[i % 8]; v = 88 if i % 4 == 0 else 62; cel.ton(t + i * 0.25, 0.8, p, v + 6); (vib if i % 2 else glo).ton(t + i * 0.25, 1.4, n(p) - (12 if i % 2 else 0), v)
    for t, d, P in ((28, 4, ['D2', 'A2']), (32, 4, ['B1', 'F2']), (36, 4, ['G1', 'D2']), (40, 4, ['A1', 'E2'])): kb.ton(t, d, P[0], 88); vc.ton(t, d, P[1], 82)
    schwelle((kb, vc), (27.9, 70), (36, 66), (43.6, 96), (44.2, 0)); vl1.linie(32, hoch(THEMA, 24), 90); vl1.linie(40, [('A6', 2), ('G6', 1), ('E6', 1)], 92); vl1.verlauf((31.9, 30), (34, 74), (39.5, 40), (42, 88), (44, 96), (44.4, 0))
    for t in range(36, 44): o4.ton(t, 0.3, 'G1' if t < 40 else 'A1', 96); o4.ton(t + 0.5, 0.25, 'G1' if t < 40 else 'A1', 70); o3.ton(t + 0.75, 0.2, 'D3' if t < 40 else 'E3', 74); pno.ton(t, 0.8, ['G1', 'G2'] if t < 40 else ['A1', 'A2'], 70)
    for t in (45.2, 46.4, 47.6): glo.ton(t, 3, 'E6', 60); vib.ton(t + 0.5, 3, 'Cis5', 54)  # Zeitlupe: nur noch einzelne Tropfen
    vc.ton(48.6, 2.4, ['A2', 'E3'], 96); vla.ton(48.6, 2.4, ['A3', 'Cis4'], 96); schwelle((vc, vla), (48.5, 10), (50.95, 124), (51.1, 0))
    for i in range(10): pau.ton(48.6 + i * 0.25, 0.2, 'A1', 40 + 8 * i)
    schlag(51, 122, True, 2)

    # ---- Schrott (52–75): Gitarre, Bass, Eisen. Laut und dreckig ----
    def bande(t0, takte, grund, bis=16):
        for k in range(takte):
            B = n(grund[k % len(grund)])
            for i in range(bis if k == takte - 1 else 16):
                t = t0 + 4 * k + i * 0.25; off = {0: 0, 2: 0, 3: 3, 5: 0, 6: 6, 8: 0, 10: 5, 11: 0, 13: 3, 14: 5}.get(i)
                bas.ton(t, 0.22, B + (off or 0) - (12 if B > 40 else 0), 116 if off is not None else 84)
                if off is not None: git.ton(t, 0.24 if i not in (0, 8) else 0.5, [B + off, B + off + 7, B + off + 12], 118 if i in (0, 6, 8) else 98)
                if i in (0, 8): git2.ton(t, 1.6, [B, B + 7], 104)
    bande(52, 2, ['D2', 'D2']); bande(60, 1, ['F2'], 8); schlag(52, 127)
    hrn.linie(56, THEMA[:3], 116); hr2.linie(56, THEMA[:3], 108); hrn.linie(60, [('C5', 1), ('A4', 0.95)], 118); hrn.verlauf((55.9, 104), (60, 116), (61.9, 122), (62, 0)); trp.linie(52, [(None, 2), ('D5', .5), ('F5', .5), ('E5', 1)], 104); trp.verlauf((53.9, 100), (56, 40), (56.2, 0))
    # Haken: fliegt (62), fasst (63), ruckt (64)
    git.ton(62, 0.9, ['D2', 'A2'], 80); bk.ton(63, 2, 57, 84); schlag(64, 127); git.ton(64, 3.8, ['B1', 'F2', 'B2'], 124); git2.ton(64, 3.8, ['B1', 'F2'], 118); tub.ton(64, 3.4, 'B1', 118); pos.ton(64, 3.4, ['F2', 'B2'], 118); schwelle((tub, pos), (63.95, 122), (65.4, 84), (67.6, 120), (67.9, 0)); trp.linie(65, [('D5', 1), ('F5', 1), ('E5', .9)], 108); trp.verlauf((64.9, 96), (67.8, 122), (68, 0))
    bande(68, 2, ['G2', 'B1']); schlag(68, 120); hrn.linie(68, [('D5', 1.5), ('B4', 1.5), ('G4', 1), ('F4', 1.5), ('E4', 1), ('F4', 1.4)], 116); hrn.verlauf((67.95, 112), (75.6, 120), (75.8, 0)); hr2.linie(68, [('D4', 3), ('G4', 1), ('F4', 3.8)], 106)
    for t0 in (*range(52, 62, 4), 68, 72):  # Fässer und Bleche
        for i, v in {0: 122, 3: 92, 4: 60, 6: 112, 8: 118, 11: 96, 12: 70, 14: 112, 15: 90}.items():
            if t0 + i * 0.25 < 62 or t0 >= 68: tai2.ton(t0 + i * 0.25, 0.5, 'D2' if i in (0, 8) else 'A2', v); trom.ton(t0 + i * 0.25, 0.4, 41 if i % 3 == 0 else 45, v - 14)
    for i in range(8): trom.ton(74 + i * 0.25, 0.3, 45 if i % 2 else 41, 70 + 7 * i)

    # ---- Auge (76–99): die Maschine. Orchester nur als harte Kanten ----
    schlag(76, 120, False)
    for t0, B in ((76, 'D2'), (80, 'Es2'), (84, 'D2')):
        for i in range(16 if t0 < 84 else 24):
            if (i * 7) % 16 in (0, 5, 7, 12, 14): o4.ton(t0 + i * 0.25, 0.14, B, 112); o3.ton(t0 + i * 0.25, 0.14, n(B) + 12, 104)
    for t in (76, 78, 80, 82): blech.ton(t, 0.3, ['D3', 'As3'], 104); pos.ton(t, 0.3, ['D2', 'As2'], 112)
    pos.ton(84, 5.8, ['D2', 'Es2'], 104); tub.ton(84, 5.8, 'D2', 104); schwelle((pos, tub), (75.9, 116), (82.5, 116), (83.9, 20), (86, 60), (89.6, 122), (89.9, 0)); blech.verlauf((75.9, 116), (83, 116), (83.5, 0))
    for t, v in ((90, 112), (91, 116), (92, 120), (93, 127)): schlag(t, v, t in (90, 93)); tub.ton(t, 0.8, 'D2', 120); pos.ton(t, 0.7, ['D2', 'As2', 'D3'], 122)
    schwelle((tub, pos), (89.95, 122), (93.8, 110), (94, 0)); pno.ton(93, 5, ['D1', 'Es1', 'As1'], 120)
    schlag(96, 127); tub.ton(96, 3.9, 'D2', 124); pos.ton(96, 3.9, ['D2', 'As2', 'Es3'], 124); blech.ton(96, 3.9, ['D3', 'Es3', 'As3'], 118); chor.ton(96, 3.9, ['D3', 'Es3', 'As3'], 118); schwelle((tub, pos, blech, chor), (95.95, 126), (97.2, 70), (99.6, 127), (99.9, 0))
    for i in range(16): pau.ton(96 + i * 0.25, 0.2, 'D2', 50 + 5 * i)

    # ---- Kristall (100–123): Chor, Harfe, Glas; der Puls schwebt ----
    chr2.ton(100, 7, ['D4', 'F4', 'A4'], 92); chor.ton(100, 7, ['D4', 'A4', 'E5'], 90); chor.ton(107, 5, ['B3', 'F4', 'A4', 'D5'], 100); chor.ton(112, 4, ['G3', 'D4', 'B4', 'E5'], 104); chor.ton(116, 1, ['A3', 'E4', 'Cis5'], 104); chor.ton(117, 3, ['B3', 'F4', 'D5'], 108); chor.ton(121, 2.9, ['A3', 'E4', 'Cis5', 'A5'], 112); chor.verlauf((99.9, 0), (102, 66), (106, 84), (107, 90), (111.4, 122), (112, 116), (114, 80), (116.9, 116), (117.1, 70), (119.9, 118), (120.1, 30), (121, 124), (123.6, 90), (123.9, 0))
    glas.ton(100, 7, ['D5', 'A5'], 84); glas.ton(107, 5, ['F5', 'B5'], 90); glas.ton(112, 5, ['E5', 'B5'], 92); glas.ton(117, 4, ['D5', 'As5'], 92); glas.ton(121, 3, ['Cis5', 'A5'], 92)
    for t0, L in ((100, 'D4 A4 E5 F5 A5 E6'), (104, 'C4 A4 E5 F5 A5 E6'), (107, 'B3 F4 A4 D5 F5 A5 D6 A6'), (112, 'G3 D4 B4 E5 G5 B5 E6 B6'), (117, 'B3 F4 As4 D5 F5 As5 D6 F6'), (121, 'A3 E4 A4 Cis5 E5 A5 Cis6 E6 A6')):
        for i, p in enumerate(L.split()): har.ton(t0 + i * 0.125, 3, p, 96 - 3 * i); cel.ton(t0 + 1 + i * 0.25, 1.5, p, 60)
    kb.ton(100, 7, 'D2', 90); kb.ton(107, 5, 'B1', 96); kb.ton(112, 5, 'G1', 96); kb.ton(117, 4, 'B1', 96); kb.ton(121, 2.9, 'A1', 100); kb.verlauf((99.9, 0), (101, 70), (107, 84), (111.8, 112), (114, 74), (120, 104), (121, 110), (123.8, 118), (123.9, 0))
    vl1.linie(107, [('D6', 1.5), ('A6', 1.5), ('B6', 1), ('F6', 1), ('E6', 3)], 96); vl1.verlauf((106.9, 40), (110, 84), (112, 100), (114.5, 60), (115, 0)); schlag(112, 116); schlag(117, 104, True); schlag(121, 124)
    vl2.linie(121, [('A5', .5), ('H5', .5), ('Cis6', .5), ('D6', .5), ('E6', .9)], 104); vl2.verlauf((120.9, 70), (123.7, 122), (123.9, 0))

    # ---- Sturm (124–151): jeder Blitz ein Schlag; dann das volle Gewicht der Fregatte ----
    for t, v in ((124, 127), (126, 112), (128, 122), (130, 127), (131, 104), (132, 122), (134, 124), (135, 116)): schlag(t, v, v > 120); org.ton(t, 1.4 if t not in (130, 135) else 0.9, ['D1', 'D2', 'A2'], 116); pno.ton(t, 2, ['D1', 'D2'], v - 14)
    org.ton(128, 7.8, ['D2', 'A2', 'D3', 'F3'], 100); org.ton(132, 3.8, ['B1', 'F3', 'B3'], 104); tub.linie(124, [('D2', 4), ('D2', 4), ('B1', 3.8)], 112); pos.ton(128, 4, ['D2', 'A2'], 108); pos.ton(132, 3.8, ['B1', 'F2', 'B2'], 112); schwelle((tub, pos), (123.95, 124), (125.5, 50), (128, 110), (130, 74), (132, 116), (134, 90), (135.8, 122), (136, 116))
    def sturm(t0, B, v=1.0, bis=16):
        for i, k in {0: 127, 2: 70, 3: 104, 6: 118, 8: 124, 10: 76, 11: 104, 12: 88, 14: 116, 15: 96}.items():
            if i < bis: tai.ton(t0 + i * 0.25, 0.7, 'C2' if i in (0, 6, 8, 14) else 'F2', k * v); tai2.ton(t0 + i * 0.25 + 0.01, 0.7, 'A1' if i in (0, 8) else 'D2', (k - 10) * v)
        for i in range(bis):
            if RIFF[i] is not None: p = n(B) + RIFF[i]; o4.ton(t0 + i * 0.25, 0.2, p, 110 * v); o3.ton(t0 + i * 0.25, 0.2, p + 12, 104 * v); o2.ton(t0 + i * 0.25, 0.18, p + 24, 92 * v)
        gr.ton(t0, 2, 'C2', 124); tub.ton(t0, bis / 4 - 0.1, B, 116); pos.ton(t0, bis / 4 - 0.1, [n(B) + 7, n(B) + 12], 116); org.ton(t0, bis / 4 - 0.05, [n(B) - 12, B, n(B) + 7], 100)
    sturm(136, 'D2'); sturm(140, 'B1'); sturm(144, 'G1', 1, 8); hrn.linie(136, THEMA, 122); hr2.linie(136, THEMA, 114); chor.ton(136, 4, ['D3', 'A3', 'D4', 'F4'], 112); chor.ton(140, 4, ['D3', 'F3', 'B3', 'D4'], 114); chor.ton(144, 2, ['D3', 'G3', 'B3', 'D4'], 116); schwelle((hrn, chor), (135.95, 116), (143.9, 124), (145.9, 124)); hrn.linie(144, [('B4', 1), ('D5', 1)], 122)
    for t, p, v in ((146, 'A1', 118), (147, 'A1', 120), (148, 'B1', 123), (149, 'Cis2', 127)): schlag(t, v); tub.ton(t, 0.85 if t < 149 else 2.8, p, 122); pos.ton(t, 0.85 if t < 149 else 2.8, [n(p) + 7, n(p) + 12], 122); hrn.ton(t, 0.9 if t < 149 else 2.8, [n(p) + 24, n(p) + 31], 122); chor.ton(t, 0.9 if t < 149 else 2.8, [n(p) + 19, n(p) + 24, n(p) + 31], 118)
    schwelle((tub, pos), (143.95, 118), (149, 124), (150, 90), (151.8, 40), (151.95, 0)); schwelle((hrn, chor), (149, 126), (150, 96), (151.8, 40), (151.95, 0))

    # ---- Stille (152–155): ein Ton bleibt stehen ----
    tremH.ton(152, 4, ['A6', 'E6'], 70); tremH.verlauf((151.8, 0), (152.2, 26), (155.6, 58), (155.9, 0)); cel.ton(152, 3, 'A5', 60); cel.ton(154, 3, 'E6', 54)

    # ---- Fünf Treffer (156–179): alles zusammen; der Gedanke Ton für Ton breit ausgespielt ----
    AK = [(156, 4, 'D2', ['A2', 'D3'], ['D3', 'A3', 'D4', 'F4']), (160, 4, 'B1', ['F2', 'B2'], ['D3', 'F3', 'B3', 'D4']), (164, 2.6, 'F1', ['C2', 'F2'], ['C3', 'F3', 'A3', 'C4']), (168, 4, 'C2', ['G2', 'C3'], ['C3', 'E3', 'G3', 'C4']), (172, 4, 'B1', ['F2', 'B2'], ['D3', 'F3', 'B3', 'D4']), (176, 3.9, 'C2', ['G2', 'C3'], ['E3', 'G3', 'C4', 'E4'])]
    for t, d, B, P, C in AK:
        schlag(t, 127, True, 4); tub.ton(t, d - 0.08, B, 122); pos.ton(t, d - 0.08, P, 124); blech.ton(t, d - 0.08, P + C[1:3], 116); chor.ton(t, d, C, 118); chr2.ton(t, d, C[:3], 100); vla.ton(t, d, C[1:], 110); vc.ton(t, d, [C[0], n(C[0]) + 7], 110); kb.ton(t, d, B, 116); org.ton(t, d, [B, P[0], C[0], C[2]], 104)
        for i in range(int(d * 4)):
            if RIFF[i % 16] is not None: p = n(B) + RIFF[i % 16] * (1 if t < 172 else 0) + (0 if t < 172 else [0, 7, 12][i % 3]); o4.ton(t + i * 0.25, 0.2, n(B), 108); o3.ton(t + i * 0.25, 0.2, p + 12, 108); o2.ton(t + i * 0.25, 0.18, p + 24, 104); o1.ton(t + i * 0.25, 0.18, p + 36, 96)
        for i, v in {0: 127, 3: 108, 6: 116, 8: 124, 11: 108, 14: 118}.items():
            if i < d * 4: tai.ton(t + i * 0.25, 0.7, 'C2' if i in (0, 8) else 'E2', v); tai2.ton(t + i * 0.25, 0.7, 'A1' if i in (0, 8) else 'D2', v - 8)
        schwelle((tub, pos, blech), (t - 0.04, 124), (t + d * 0.5, 96), (t + d - 0.12, 116)); schwelle((chor, vla, vc, kb), (t - 0.04, 118), (t + d * 0.6, 108), (t + d - 0.1, 122))
    MEL = [('D4', 2), ('A4', 2), ('B4', 3), ('A4', 1), ('C5', 2.6), (None, 1.4), ('G4', 1), ('C5', 1), ('E5', 2), ('D5', 3), ('F5', 1), ('E5', 2), ('G5', 1.9)]
    hrn.linie(156, MEL, 124); hr2.linie(156, MEL, 116); vl1.linie(156, hoch(MEL, 24), 118); vl2.linie(156, hoch(MEL, 12), 118); trp.linie(168, MEL[6:], 114); schwelle((hrn, vl1, vl2), (155.95, 120), (166.5, 122), (166.62, 0), (167.9, 0), (167.95, 120), (179.8, 127), (179.95, 118)); trp.verlauf((167.95, 104), (179.8, 122), (179.95, 116))
    schwelle((tub, pos, blech, chor, vla, vc, kb), (166.6, 0), (167.9, 0))
    for i in range(16): snare = 38; trom.ton(176 + i * 0.25, 0.2, snare, 50 + 5 * i); pau.ton(176 + i * 0.25, 0.2, 'C2', 60 + 4 * i)

    # ---- Sonne (180–187): D-Dur, weit und warm; Titel (188–203): der Gedanke in Dur, dann ausklingen ----
    AK2 = [(180, 4, 'D2', ['A2', 'D3'], ['Fis3', 'A3', 'D4', 'Fis4']), (184, 2, 'G1', ['D2', 'G2'], ['G3', 'H3', 'D4', 'G4']), (186, 2, 'A1', ['E2', 'A2'], ['A3', 'Cis4', 'E4', 'A4']), (188, 4, 'D2', ['A2', 'D3'], ['Fis3', 'A3', 'D4', 'Fis4']), (192, 2, 'B1', ['F2', 'B2'], ['F3', 'B3', 'D4', 'F4']), (194, 2, 'C2', ['G2', 'C3'], ['G3', 'C4', 'E4', 'G4']), (196, 8, 'D2', ['A2', 'D3'], ['Fis3', 'A3', 'D4', 'A4'])]
    for t, d, B, P, C in AK2:
        w = t < 188; tub.ton(t, d, B, 110 if w else 122); pos.ton(t, d, P, 106 if w else 122); chor.ton(t, d, C, 108 if w else 118); chr2.ton(t, d, C[:3], 96); vla.ton(t, d, C[:3], 104); vc.ton(t, d, [P[1], C[0]], 106); kb.ton(t, d, B, 112); vl2.ton(t, d, [n(C[3]) + 12, n(C[1]) + 12], 106); org.ton(t, d, [B, P[0], C[0]], 88 if w else 104)
        if not w: blech.ton(t, d, P + C[1:3], 116)
    MEL2 = [('D4', 1.5), ('A4', 1.5), ('H4', 1), ('D5', 2), ('Cis5', 2), ('D4', 1.5), ('A4', 1.5), ('H4', 1), ('B4', 1), ('F5', 1), ('E5', 2), ('Fis5', 6)]
    hrn.linie(180, MEL2, 118); hr2.linie(180, MEL2, 110); vl1.linie(180, hoch(MEL2, 24), 112); trp.linie(188, MEL2[5:], 116)
    schwelle((tub, pos, chor, vla, vc, kb, hrn, vl1, vl2), (180, 104), (184, 98), (187.8, 122), (188, 124), (195.8, 120), (196, 126), (198, 104), (201, 64), (204, 10), (205, 0)); blech.verlauf((187.95, 124), (195.9, 116), (196, 124), (199, 80), (203, 0)); trp.verlauf((187.95, 112), (196, 122), (199, 84), (203, 0))
    for t, v in ((180, 116), (188, 127), (190, 122), (192, 112), (194, 116), (196, 127)): schlag(t, v, True, 4); pno.ton(t, 5, ['D1', 'D2'] if t in (180, 188, 196) else ['A1', 'A2'], v - 14)
    for i in range(8): tai.ton(186 + i * 0.25, 0.4, 'C2' if i % 2 == 0 else 'G2', 70 + 7 * i); tai2.ton(194 + i * 0.25, 0.4, 'A1' if i % 2 == 0 else 'E2', 70 + 7 * i)
    for t0 in (180, 184, 188, 196):
        for i, p in enumerate('D4 A4 D5 Fis5 A5 D6 Fis6 A6'.split()): har.ton(t0 + i * 0.125, 4, p, 90); glo.ton(t0 + 1 + i * 0.25, 2, n(p), 56 if t0 < 196 else 48)
    rohr.ton(188, 6, 'D4', 108); rohr.ton(196, 7, 'D4', 104)
    return S


# ---------- Eigene Klänge ----------
def puls(p, d, breit=0.5, lp=3000.0, g=1.0, abf=9.0):
    """Pulswelle wie aus einem alten Rechner"""
    t = zeit(d); f = hz(p) * np.ones_like(t); x = saege(f, 0.0) - saege(f, breit); return filtern(x, lp=(200 + lp * np.exp(-t * abf)).astype(np.float32), steil=1.6) * huell(t, (0, 0), (0.002, 1), (d * 0.6, 0.6), (d, 0)) * g
def kick(g=1.0): t = zeit(0.34); f = 46 + 190 * np.exp(-t * 34); return np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8) * huell(t, (0, 0), (0.001, 1), (0.34, 0)) * 1.8) * g
def klatsch(g=1.0, f=1400.0, d=0.3): t = zeit(d); return (filtern(M.rauschen(d), lp=f * 5, hp=f * 0.6) * np.exp(-t * 17) * 2.6 + np.sin(2 * np.pi * 185 * t) * np.exp(-t * 26) * 0.8) * huell(t, (0, 0), (0.001, 1), (d, 0)) * g
def hihat(g=1.0, d=0.06): t = zeit(d); return filtern(M.rauschen(d), hp=7500.0) * np.exp(-t * 60) * 3 * g * huell(t, (0, 0), (0.001, 1), (d, 0))
def grollbass(p, d, g=1.0, lp=600.0):
    """zwei gegeneinander verstimmte Sägezähne, die schweben"""
    t = zeit(d); o = []
    for s in (0, 1): x = sum(saege(hz(p) * 2 ** (c / 1200) * np.ones_like(t), rnd.uniform()) for c in (-17 + 5 * s, 0, 14 - 4 * s)); o.append(np.tanh(filtern(x, lp=(lp * (0.6 + 0.4 * np.sin(2 * np.pi * 2 * t))).astype(np.float32), steil=1.8) * 0.8) * huell(t, (0, 0), (0.01, 1), (max(0.02, d - 0.03), 1), (d, 0)))
    return np.stack(o, 1) * 0.5 * g
def glasklang(p, d=3.0, g=1.0):
    """angeriebenes Glas"""
    t = zeit(d); f = hz(p); return sum(np.sin(2 * np.pi * f * m * t + 0.3 * np.sin(2 * np.pi * (4 + i) * t)) * np.exp(-t * (0.8 + 0.9 * i)) / (1 + i) for i, m in enumerate((1, 2.756, 5.404, 8.93))) * huell(t, (0, 0), (0.004, 1), (d, 0)) * 0.4 * g
def rueck(x): return x[::-1].copy()
def donner(d=5.0, g=1.0, saat=1):
    """Donner: grollt in mehreren Wellen nach"""
    r = np.random.default_rng(saat); t = zeit(d); e = np.exp(-t * 1.1) + sum(a * np.exp(-((t - c) / 0.22) ** 2) for a, c in zip(r.uniform(0.2, 0.6, 5), r.uniform(0.3, d * 0.7, 5))); o = []
    for _ in (0, 1): x = filtern(r.standard_normal(len(t)).astype(np.float32), lp=(90 + 2600 * np.exp(-t * 5)).astype(np.float32), hp=24.0); o.append(np.tanh(x * e * 1.6) * huell(t, (0, 0), (0.004, 1), (d - 0.5, 0.6), (d, 0)))
    return np.stack(o, 1) * g
def wind(d, g=1.0, saat=3):
    r = np.random.default_rng(saat); t = zeit(d); o = [filtern(r.standard_normal(len(t)).astype(np.float32), lp=(500 + 420 * np.sin(2 * np.pi * 0.31 * t + s) + 260 * np.sin(2 * np.pi * 0.83 * t)).astype(np.float32), hp=140.0) for s in (0, 1.4)]; return np.stack(o, 1) * g


def eigenes():
    s = lambda b: b * 0.5; kk, sy, ba, hi, fl, ri, br = (leer() for _ in range(7))  # Kick, Folgen, Bass, Schläge, Flächen, Anläufe, Sägezahnblech
    # Stick: Herzschlag, die Ladung steigt von 3 bis 14,4 hinauf
    for b, g in ((0, .7), (4, .6), (8, .7), (10, .7), (12, .8), (13, .8), (14, .9)): lege(hi, herz(g), s(b))
    d = s(11.6); t = zeit(d); k = t / d; f = hz('D2') * 2 ** (2.6 * k ** 1.5); x = sum(saege((f * 2 ** (c / 1200)).astype(np.float64), 0.1 * i) for i, c in enumerate((-9, 0, 8))); x = filtern(x, lp=(180 * 2 ** (5.4 * k ** 1.4)).astype(np.float32)) * (0.15 + 0.85 * k ** 1.6) * huell(t, (0, 0), (0.3, 1), (d - 0.02, 1), (d, 0)) * (1 + 0.25 * np.sin(2 * np.pi * np.cumsum(4 + 22 * k ** 2) / SR)); lege(ri, x * 0.32, s(3)); lege(ri, anstieg(s(6), 0.55, 'D2'), s(8.95))
    # Trommelmaschine und Bass
    def treib(a, e, kick_=1.0, kl=0.8, hh=0.5, haelfte=False):
        for i in range(int((e - a) * 4)):
            b = a + i / 4; q = i % 16
            if (q in (0, 10) if haelfte else q % 4 == 0): lege(kk, kick(kick_), s(b))
            if (q == 8 if haelfte else q in (4, 12)): lege(kk, klatsch(kl), s(b), 1, 0.05)
            if hh: lege(kk, hihat(hh * (1 if q % 4 == 2 else 0.45)), s(b), 1, 0.3 if q % 2 else -0.3)
    treib(16, 27.5, 1.1, .9, .6); treib(29, 44, .6, .35, .28, True); treib(52, 62, 1, .8, .5); treib(68, 76, 1, .85, .5); treib(76, 90, 1.15, 1, .75); treib(136, 146, 1, .8, .4); treib(156, 166.5, 1.1, .95, .6); treib(168, 180, 1.1, .95, .6); treib(188, 196, .9, .7, .4, True)
    def bass(a, e, L, g=1.0, lp=600.0):
        b = a; i = 0
        while b < e: p = L[int((b - a) // 4) % len(L)]; r = RIFF[i % 16]; r is not None and lege(ba, grollbass(n(p) + r, 0.13 if i % 16 not in (0, 8) else 0.24, g * (1.1 if i % 4 == 0 else 0.85), lp), s(b)); b += 0.25; i += 1
    bass(16, 28, ['D2', 'B1', 'G1'], 1, 900); bass(136, 146, ['D2', 'B1', 'G1'], .7, 420); bass(156, 166.5, ['D2', 'B1', 'F1'], 1, 800); bass(168, 172, ['C2'], 1, 800)
    for b, p, d in ((28, 'D1', 4), (32, 'B0', 4), (36, 'G1', 4), (40, 'A1', 4), (100, 'D1', 7), (107, 'B0', 5), (112, 'G1', 5), (117, 'B0', 3.8), (121, 'A1', 2.8), (172, 'B1', 4), (176, 'C2', 4), (180, 'D2', 4), (184, 'G1', 2), (186, 'A1', 2), (188, 'D2', 4), (192, 'B1', 2), (194, 'C2', 2), (196, 'D2', 7)): t = zeit(s(d)); lege(ba, np.sin(2 * np.pi * hz(p) * (2 if n(p) < 28 else 1) * t) * huell(t, (0, 0), (0.05, .8), (s(d) * .7, .6), (s(d), 0)) * 0.75, s(b))
    # Eis: Glas, Echo im Raum, Risse
    for i, (b, p) in enumerate(((28, 'D6'), (30, 'A6'), (31.5, 'E6'), (33, 'F6'), (35, 'B5'), (36, 'G6'), (38.5, 'D6'), (40, 'A6'), (42, 'Cis6'), (45.2, 'A6'), (46.4, 'E6'), (47.6, 'Cis7'))):
        for e in range(4): lege(sy, glasklang(p, 2.6, 0.30 * 0.55 ** e), s(b + e * 0.75), 1, (0.6 if (e + i) % 2 else -0.6))
    for b in (28, 36, 43.75, 51): r = np.random.default_rng(int(b)); [lege(sy, klatsch(0.05 + 0.3 * r.uniform(), 3000 + 3000 * r.uniform(), 0.05), s(b) + 0.32 * r.uniform() ** 2, 1, r.uniform(-1, 1)) for _ in range(16)]
    lege(ri, rueck(glasklang('A5', 1.7, 0.8)), s(51) - 1.7)
    # Schrott: Eisen auf dem Gegenschlag, Kette
    for b in (*range(52, 62, 2), *range(68, 76, 2)): lege(hi, metall(0.5, 300 if b % 4 else 262, 1.4, int(b)), s(b + 1), 1, -0.3); lege(hi, metall(0.24, 700, 0.7, b + 9), s(b + 1.75), 1, 0.45); lege(hi, metall(0.2, 940, 0.5, b + 5), s(b + 0.75), 1, 0.2)
    for i in range(26): lege(hi, metall(0.06 + 0.10 * (i / 26), 1500 + 500 * ((i * 7) % 5) / 5, 0.12, i), s(62) + i * 0.019 + 0.0006 * i * i, 1, -0.6 + 1.2 * i / 26)  # Kette läuft aus
    lege(hi, metall(1.0, 190, 3.5, 4), s(63), 1, 0.3); lege(hi, metall(1.2, 128, 4, 7), s(64)); lege(hi, wucht(1.2, 3, 36.7), s(64)); lege(br, braam('B1', 3.4, 1.0, 3000), s(64))
    # Auge: gerechnete Folge, jede halbe Sekunde ein Rucken, Störungen
    FOLGE = [0, 12, 7, 12, 6, 12, 3, 12, 0, 12, 8, 12, 6, 13, 3, 1]
    for i in range(56):
        b = 76 + i / 4; k = 1 if b < 84 else 1.15; lege(sy, puls(n('D3') + FOLGE[i % 16] + (1 if 80 <= b < 84 else 0), 0.12, 0.5 if i % 32 < 16 else 0.2, 2600 + 1800 * ((i % 8) / 8), 0.34 * k), s(b), 1, -0.5 if i % 2 else 0.5)
        if i % 2 == 0: lege(ba, grollbass('D2' if not 80 <= b < 84 else 'Es2', 0.16, 0.9, 700 + 400 * (i % 6 == 0)), s(b))
    r = np.random.default_rng(8)
    for b in range(76, 84): lege(sy, puls(86 + int(r.integers(0, 14)), 0.05, 0.1, 9000, 0.4, 2), s(b), 1, 0); lege(sy, puls(98 + int(r.integers(0, 10)), 0.03, 0.1, 9000, 0.25, 2), s(b) + 0.07, 1, 0.3)
    for b in (80.24, 81.24, 83.7, 165.4, 166.2): lege(sy, np.repeat(rnd.uniform(-1, 1, 400), 26)[: int(0.2 * SR)].astype(np.float32) * 0.35, s(b))
    d = s(2.9); t = zeit(d); lege(sy, sum(np.sin(2 * np.pi * f * t) * a for f, a in ((58, 1), (116.5, .5), (174, .3))) * np.exp(-t * 1.9) * 0.6, s(93.05))  # Strom fällt ab
    for b in (94.5, 95.25): lege(sy, puls('D5', 0.09, 0.5, 5000, 0.3, 3), s(b)); lege(sy, puls('As5', 0.09, 0.5, 5000, 0.22, 3), s(b) + 0.11)
    lege(br, braam('D2', 4.0, 1.25, 3800, 'Es2'), s(96)); lege(hi, wucht(1.4, 3.4, 36.7), s(96))
    # Kristall: alles, was hier anschlägt, kommt rückwärts
    for b, p in ((102, 'E5'), (104, 'A5'), (106, 'D6'), (109, 'F5'), (111, 'B5'), (114, 'B5'), (115.5, 'E6'), (116.9, 'D6'), (119, 'F5'), (120.9, 'A5'), (123.4, 'Cis6')): lege(ri, rueck(glasklang(p, 1.4, 0.5)), s(b) - 1.4, 1, 0.5 if int(b) % 2 else -0.5); lege(ri, rueck(glasklang(n(p) - 12, 1.1, 0.35)), s(b) - 1.1, 1, -0.4)
    for b in (102.5, 105.5, 108, 110, 113.5, 115, 118.5): lege(hi, rueck(wucht(0.45, 0.8, 40)), s(b) - 0.8); lege(hi, wucht(0.4, 1.4, 40), s(b))
    lege(ri, anstieg(s(4), 0.5, 'B1'), s(107.95)); lege(hi, wucht(1.1, 3, 36.7), s(112)); lege(ri, sog(0.5, 0.9), s(117) - 0.5); lege(hi, wucht(0.9, 2.4, 36.7), s(117)); lege(hi, wucht(1.2, 3, 36.7), s(121)); lege(br, braam('A1', 2.6, .8), s(121)); r = np.random.default_rng(21); [lege(sy, glasklang(84 + int(r.integers(0, 24)), 0.9, 0.16), s(121) + 0.9 * r.uniform() ** 1.6, 1, r.uniform(-1, 1)) for _ in range(34)]
    # Sturm: Wind, Donner auf jedem Blitz
    lege(fl, wind(s(28), 0.32) * huell(zeit(s(28)), (0, 0), (0.6, 1), (s(12), .7), (s(20), .4), (s(27.5), .3), (s(28), 0))[:, None], s(124))
    for i, (b, g) in enumerate(((124, 1), (126, .8), (128, 1), (130, 1), (131, .6), (132, .9), (134, 1), (135, .7), (144, .7), (147, .6), (150, .7), (172, .6), (174, .6), (176, .5))): lege(fl, donner(3.4, 0.62 * g, 40 + i), s(b) + 0.02, 1); b < 136 and lege(hi, wucht(1.1 * g, 2.4, 32.7), s(b))
    for b in (146, 147, 148): lege(hi, wucht(.9, 1.2, 36.7), s(b))
    lege(hi, wucht(1.4, 3.6, 32.7), s(149)); lege(br, braam('A1', 3.4, 1.1), s(149)); lege(br, braam('D2', 3, .8), s(124)); lege(br, braam('D2', 3, .8), s(130)); lege(br, braam('B1', 2.6, .8), s(132)); lege(br, braam('D2', 2.4, .7), s(136))
    # Stille und Anlauf
    for b in (152, 153.6): lege(hi, herz(1.1), s(b))
    lege(ri, sog(1.1, 0.8), s(156) - 1.1)
    # Fünf Treffer: jede Welt meldet sich noch einmal mit ihrem Klang
    for b, p, g in ((156, 'D2', 1.1), (160, 'B1', 1), (164, 'F1', 1), (168, 'C2', 1), (172, 'B1', 1.25), (176, 'C2', .9)): lege(hi, wucht(1.35, 3.0, 36.7), s(b)); lege(br, braam(p, 1.9 if b not in (172,) else 3, g, 3000), s(b)); b < 172 and lege(ri, sog(0.5, 0.45), s(b + 4) - 0.5)
    for i, p in enumerate(('D7', 'A6', 'B6', 'F6', 'E6')): lege(sy, glasklang(p, 2, 0.4), s(156 + i * 0.25), 1, 0.4)
    lege(hi, metall(0.9, 150, 3.2, 7), s(160)); [lege(hi, metall(0.4, 300, 1.2, int(b)), s(b), 1, -0.3) for b in (161, 162.75, 163)]
    for i in range(10): lege(sy, puls(n('F3') + FOLGE[i], 0.12, 0.3, 4200, 0.45), s(164 + i / 4), 1, -0.4 if i % 2 else 0.4)
    r = np.random.default_rng(22); [lege(sy, glasklang(82 + int(r.integers(0, 26)), 0.9, 0.2), s(168) + 1.1 * r.uniform() ** 1.5, 1, r.uniform(-1, 1)) for _ in range(40)]
    lege(ri, anstieg(s(8), 0.75, 'C2'), s(171.97))
    # Sonne und Titel
    for b, g in ((180, 1.0), (188, 1.5), (190, 1.2), (196, 1.3)): lege(hi, wucht(g, 4, 36.7), s(b))
    lege(br, braam('D2', 4.4, 1.0, 2800), s(188)); lege(br, braam('D2', 5.5, .9, 2400), s(196)); lege(ri, sog(1.4, 0.7), s(188) - 1.4); lege(ri, anstieg(s(2), 0.4, 'A2'), s(193.97))
    d = s(24); t = zeit(d); lege(fl, np.stack([sum(saege(hz(p) * 2 ** ((c + 3 * q) / 1200) * np.ones_like(t), rnd.uniform()) for p, c in (('D3', -8), ('A3', 6), ('D4', -5), ('Fis4', 7))) for q in (0, 1)], 1) * 0.05 * huell(t, (0, 0), (1.5, .8), (s(8), 1), (s(17), .8), (d, 0))[:, None], s(180))
    return kk, sy, ba, hi, fl, ri, br


# ---------- Mischung ----------
#        Name: Pegel, Seite, Breite, Hall, Klangfarbe
HELL, STREI, TIEF = ((20, -40), (250, -10), (700, 0), (6000, 2), (20000, 1)), ((20, -40), (170, -9), (420, 0), (4500, 3), (20000, 1)), ((20, -14), (45, 0), (200, 0), (1800, 3), (20000, 0))
PULT = {
    'celesta': (0.085, -0.25, 1.3, 0.55, HELL), 'glocken': (0.06, 0.3, 1.3, 0.6, HELL), 'vibra': (0.055, 0.1, 1.4, 0.6, HELL), 'harfe': (0.07, -0.2, 1.3, 0.55, ((20, -40), (120, -6), (500, 0), (20000, 2))), 'roehren': (0.055, 0.15, 1, 0.7, HELL), 'orgel': (0.085, 0, 1.4, 0.45, ((20, -10), (40, 0), (300, -1), (3000, 2), (20000, 0))),
    'gitarre': (0.115, -0.3, 1.4, 0.1, ((20, -40), (90, -6), (180, 0), (700, -2), (2600, 3), (6500, 0), (12000, -14))), 'gitarre2': (0.07, 0.35, 1.4, 0.14, ((20, -40), (90, -6), (200, 0), (2600, 2), (7000, -2), (12000, -14))), 'zupfbass': (0.10, 0, 0.4, 0.04, ((20, -14), (45, 0), (300, 0), (2000, 3), (20000, -4))), 'glaschor': (0.05, 0, 1.6, 0.6, HELL), 'trommelsatz': (0.07, 0.1, 1.2, 0.18, ((20, -14), (70, 0), (3000, 3), (20000, 2))),
}
for k in ('klavier', 'pauken', 'taiko', 'taiko2', 'gran-cassa', 'orch-schlag', 'trem-hoch', 'trem-tief', 'geigen1', 'geigen2', 'bratschen', 'celli', 'baesse', 'ost-geigen', 'ost-bratschen', 'ost-celli', 'ost-baesse', 'hoerner', 'hoerner2', 'posaunen', 'tuba', 'trompeten', 'blech', 'chor', 'chor2'): PULT.setdefault(k, M.PULT[k])


def mischen(S, ordner, ausgabe):
    ir = raum(2.6, 9); trocken, nass = leer(), leer(); info = {}; L = [(k, st) for k, st in S.items() if st.noten]; t = np.arange(N) / SR; s = lambda b: b * 0.5
    with ThreadPoolExecutor(4) as ex: K = list(ex.map(lambda q: q[1].klang(ordner), L))
    for (name, st), x in zip(L, K): g, pan, b, h, eq = PULT[name]; info[name] = pegel(x); x = breite(klangfarbe(x, *eq), b, pan); x *= g / max(pegel(x), 1e-6); trocken += x; nass += x * h
    code = open(__file__, encoding='utf-8').read(); code = code[code.index('# ---------- Eigene Klänge'):code.index('# ---------- Mischung')] + str(RIFF); f = f"{ordner}/eigenes-{hashlib.md5(code.encode()).hexdigest()[:10]}.npy"
    if not os.path.exists(f): np.save(f, np.stack(eigenes()))
    kk, sy, ba, hi, fl, ri, br = np.load(f)
    # der Bass weicht der großen Trommel aus: Das Stück atmet im Takt
    q = np.abs(kk).max(1); q = maximum_filter1d(q, int(0.03 * SR)); r = np.exp(-1 / (0.11 * SR)); e = np.zeros(N, np.float32); z = 0.0
    for i in range(0, N, 32): z = max(float(q[i]), z * r ** 32); e[i:i + 32] = z
    duck = (1 - 0.55 * np.clip(e, 0, 1))[:, None]
    for x, g, h, eq in ((kk, 0.44, 0.06, ((20, -6), (40, 0), (20000, 1))), (sy, 0.62, 0.38, ((20, -40), (140, -8), (400, 0), (20000, 1))), (ba * duck, 0.46, 0.05, ((20, -8), (36, 0), (20000, 0))), (hi, 0.5, 0.2, ((20, -3), (38, 0), (20000, 1))), (fl, 0.5, 0.25, ((20, -8), (40, 0), (20000, 0))), (ri, 0.44, 0.4, ((20, -40), (60, -12), (140, 0), (20000, 0))), (br, 0.42, 0.25, ((20, -20), (45, -2), (90, 0), (1800, 3), (20000, 0)))): x = klangfarbe(x, *eq) * g; trocken += x; nass += x * h
    W = klangfarbe(hall(nass, ir) * 1.7, (20, -40), (130, -12), (300, 0), (5000, 1), (20000, -3)); still = np.ones(N, np.float32)
    for a, b in ((14.95, 16), (93.4, 96), (152.2, 156), (166.62, 168)): still *= huell(t, (s(a) - 0.001, 1), (s(a) + 0.1, 0.4), (s(b) - 0.02, 0.25), (s(b), 1))
    y = trocken + W * still[:, None]
    # Zeitlupe im Eis: alles wie durch dickes Glas, bis die Zeit weiterläuft
    a, e = int(s(45) * SR), int(s(48.8) * SR); lp = huell(np.arange(e - a) / SR, (0, 16000), (0.2, 900), (1.4, 700), (1.9, 16000))
    for c in (0, 1): y[a:e, c] = filtern(y[a:e, c], lp=lp, steil=1.4)
    # Das Auge fällt aus: Das Bild reißt ab, der Ton auch
    y *= huell(t, (s(166.6), 1), (s(166.6) + 0.012, 0.0), (s(168) - 0.02, 0.0), (s(168), 1))[:, None]
    # Gesamtverlauf
    y *= huell(t, (0, 0.55), (s(8), 0.6), (s(14.9), 0.85), (s(15), 0.3), (s(15.9), 0.3), (s(16), 1.15), (s(27.9), 1.15), (s(28), 0.8), (s(36), 0.76), (s(51), 0.86), (s(52), 1.05), (s(75.9), 1.1), (s(76), 1.3), (s(89.9), 1.4), (s(90), 1.05), (s(96), 0.95), (s(99.9), 0.95), (s(100), 0.7), (s(112), 0.85), (s(123), 0.88), (s(124), 0.95), (s(136), 0.95), (s(149), 1.0), (s(152), 0.8), (s(155.9), 0.6), (s(156), 1.04), (s(172), 1.06), (s(180), 0.86), (s(187.9), 0.92), (s(188), 1.05), (s(196), 1.0), (s(203), 0.8), (s(207), 0.7))[:, None]
    y = klangfarbe(y, (20, -8), (30, 0), (80, 1.5), (180, 1), (350, -1), (600, -2.5), (1100, -1), (2200, 1.5), (5000, 3.5), (12000, 3), (20000, 0))
    y *= 0.74 / np.percentile(np.abs(y), 99.9); y = np.tanh(y * 1.15) / 1.15; q = np.max(np.abs(y), 1); w = int(0.004 * SR); m = maximum_filter1d(q, 2 * w + 1); g = np.minimum(1, 0.89 / np.maximum(m, 1e-6)); r = np.exp(-1 / (0.08 * SR)); h = np.ones(N, np.float32); z = 1.0
    for i in range(0, N, 16): v = g[i:i + 16].min(); z = min(v, 1 - (1 - z) * r ** 16); h[i:i + 16] = z
    k = np.hanning(2 * w + 1); y *= np.convolve(np.pad(h, w, mode='edge'), k / k.sum(), 'valid')[:, None]; a = int(s(203) * SR); y[a:] *= np.linspace(1, 0, N - a)[:, None] ** 1.6
    wavfile.write(ausgabe, SR, (np.clip(y, -1, 1) * 32767 * 65536).astype(np.int32)); return info


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True); I = mischen(partitur(), sys.argv[1], sys.argv[2]); print(' '.join(f'{k}:{v:.3f}' for k, v in I.items()))
