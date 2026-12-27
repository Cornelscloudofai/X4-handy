#!/usr/bin/env python3
"""
Musik zum Trailer „Schweres Gefecht“, komplett im Code geschrieben: Partitur, eigene Klänge und Mischung.
    python3 musik.py <arbeitsordner> <ausgabe.wav> [--stimmen]
Orchesterklänge: MuseScore General (Streicher aus VSCO 2 CE) und Fluid R3, beide frei (MIT, Teile gemeinfrei):
    apt-get install fluidsynth musescore-general-soundfont-lossless fluid-soundfont-gm; pip install numpy scipy

90 Schläge je Minute, ein Schlag = 16 Filmbilder, ein Takt = 64 Bilder. Zwei Gedanken tragen das Stück:
das Ticken (die Richtmaß misst, immer gleich, nie schneller) und das Cello-Thema C–G–As–G–F–Es–D–C (wir).
Im Kampf übernehmen Hörner, Geigen und Chor das Thema, das Ticken geht im Schlagwerk unter – und ist am Ende wieder da.
"""
import hashlib, os, subprocess, sys, warnings
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.fft import irfft, next_fast_len, rfft
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d

warnings.filterwarnings('ignore')
SR, BPM = 48000, 90.0
BEAT, BAR = 60 / BPM, 240 / BPM
TAKTE = 38
DAUER = TAKTE * BAR + 0.6
MS, FL = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2', '/usr/share/sounds/sf2/FluidR3_GM.sf2'
rnd = np.random.default_rng(1851)
TON = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'H': 11, 'B': 10}


def n(s):
    """„Es3“ → Tonnummer (deutsche Namen: H, B, As, Es, Cis …; C4 = 60)"""
    k = s[0]; r = s[1:-1]; v = TON[k]
    if r in ('s', 'es'): v -= 1
    elif r == 'is': v += 1
    return 12 * (int(s[-1]) + 1) + v


# ---------- Stimmen des Orchesters ----------
class Stimme:
    """Noten in Schlägen ab Filmbeginn; laut: Verlauf der Lautstärke (Schlag, 0 … 127) über den Atem-Regler (nur Expr-Klänge)"""
    alle = []

    def __init__(self, name, prog, sf=MS, wackel=0.012):
        self.name, self.prog, self.sf, self.wackel, self.noten, self.laut = name, prog, sf, wackel, [], []; self.rnd = np.random.default_rng(sum(map(ord, name)))
        Stimme.alle.append(self)

    def ton(self, t, d, p, v=90):
        for q in p if isinstance(p, (list, tuple)) else [p]:
            q = n(q) if isinstance(q, str) else q
            w = self.rnd.normal(0, self.wackel)
            self.noten.append((max(0, t + w), max(0.04, d), int(q), int(np.clip(v + self.rnd.normal(0, 3), 1, 127))))

    def linie(self, t, L, v=90, ueber=0.06):
        """gebundene Linie: [(Ton, Schläge) …]"""
        for p, d in L:
            if p: self.ton(t, d + ueber, p, v)
            t += d

    def verlauf(self, *L): self.laut += L

    def midi(self, pfad):
        E = []
        for t, d, p, v in self.noten: E += [(t, 2, bytes([0x90, p, v])), (t + d, 1, bytes([0x80, p, 0]))]
        if self.laut:
            L = sorted(self.laut); T = np.arange(L[0][0], L[-1][0] + 0.01, 0.0625); W = np.interp(T, [q[0] for q in L], [q[1] for q in L])
            E += [(max(0, t - 0.01), 0, bytes([0xB0, 2, int(np.clip(w, 0, 127))])) for t, w in zip(T, W)]
        else: E.append((0, 0, bytes([0xB0, 2, 100])))
        bank, prog = self.prog; tr = 9 if bank == 128 else 0
        E = sorted(E, key=lambda e: (e[0], e[1])); out = bytearray(b'\x00\xff\x51\x03' + int(6e7 / BPM).to_bytes(3, 'big'))
        if tr == 0: out += bytes([0, 0xB0, 0, bank, 0, 0xB0, 32, 0])
        out += bytes([0, 0xC0 | tr, prog]); last = 0
        def lang(x):
            r = [x & 127]; x >>= 7
            while x: r.insert(0, (x & 127) | 128); x >>= 7
            return bytes(r)
        for t, _, m in E:
            k = round(t * 480); out += lang(max(0, k - last)) + bytes([m[0] | tr]) + m[1:]; last = max(last, k)
        out += lang(480) + b'\xff\x2f\x00'
        open(pfad, 'wb').write(b'MThd\0\0\0\6\0\0\0\1' + (480).to_bytes(2, 'big') + b'MTrk' + len(out).to_bytes(4, 'big') + bytes(out))

    def klang(self, ordner):
        """rechnet die Stimme; unveränderte Stimmen kommen aus dem Arbeitsordner"""
        m = f'{ordner}/{self.name}.mid'; self.midi(m); k = hashlib.md5(open(m, 'rb').read() + self.sf.encode()).hexdigest()[:10]; w = f'{ordner}/{self.name}-{k}.wav'
        if not os.path.exists(w):
            subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.8', '-r', str(SR), '-o', 'synth.midi-bank-select=mma', '-o', 'synth.polyphony=512', '-T', 'wav', '-O', 'float', '-F', w + '.neu', self.sf, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); os.replace(w + '.neu', w)
        _, x = wavfile.read(w); x = np.asarray(x, np.float32); N = int(DAUER * SR); y = np.zeros((N, 2), np.float32); y[:min(N, len(x))] = x[:N]; return y


T = lambda takt, schlag=0.0: takt * 4 + schlag  # Takt (ab 0), Schlag → Schläge ab Anfang

# Einsätze der Teile (Takte): Weite 0, Anruf 4, Erste Salve 8, Treffer 16, Aufbäumen 20, Alle Gegner 22, Entscheidung 28, Einschlag 30, Titel 32, Nachspiel 35
def partitur():
    S = {}
    def st(name, *a, **k): S[name] = Stimme(name, *a, **k); return S[name]
    cello, tremH, tremT = st('cello', (17, 42)), st('trem-hoch', (21, 44)), st('trem-tief', (41, 44))
    vl1, vl2, vla, vc, kb = st('geigen1', (21, 49)), st('geigen2', (26, 49)), st('bratschen', (31, 49)), st('celli', (41, 49)), st('baesse', (51, 49))
    o1, o2, o3, o4 = st('ost-geigen', (25, 48)), st('ost-bratschen', (30, 48)), st('ost-celli', (40, 48)), st('ost-baesse', (50, 48))
    zp = st('zupf', (40, 45)); zb = st('zupf-bass', (50, 45)); fs = st('ost-fluid', (0, 48), sf=FL)
    hrn, hr2, pos, tub, trp, blech = st('hoerner', (17, 60)), st('hoerner2', (0, 60), sf=FL), st('posaunen', (17, 57)), st('tuba', (17, 58)), st('trompeten', (17, 56)), st('blech', (18, 61))
    chor, chr2 = st('chor', (17, 52)), st('chor2', (0, 52), sf=FL)
    pno, pau, tai, gr, bk, rev = st('klavier', (0, 0)), st('pauken', (0, 47)), st('taiko', (0, 116)), st('gran-cassa', (8, 116)), st('orch-schlag', (128, 48)), st('umkehr', (0, 119))
    tai2 = st('taiko2', (0, 116), sf=FL); snr = st('ruehr', (128, 48))

    # ---- A: Weite (0–3) ----
    pno.ton(T(0, 2), 6, ['C1', 'C2'], 58); pno.ton(T(1), 6, ['C1', 'C2'], 70); pno.ton(T(2), 6, ['As1', 'As2'], 62); pno.ton(T(3), 6, ['G1', 'G2'], 64); pno.ton(T(3, 3), 2, 'G4', 42)
    cello.linie(T(1), [('C3', 3), ('G3', 1), ('As3', 2), ('G3', 1), ('F3', 1), ('Es3', 3), ('D3', 1), ('C3', 3.5)], 96)
    cello.verlauf((T(1), 40), (T(1, 2), 78), (T(1, 3.6), 84), (T(2), 90), (T(2, 3), 74), (T(3), 86), (T(3, 3), 70), (T(4), 62), (T(4, 3.5), 8), (T(4, 3.8), 0))
    tremH.ton(T(2), 8, ['C6', 'G5'], 70); tremH.ton(T(4), 8, ['C6', 'Des6'], 70); tremH.ton(T(6), 7, ['C6', 'D6', 'G5'], 80)
    tremH.verlauf((T(2), 0), (T(3, 2), 30), (T(4), 26), (T(5), 44), (T(6), 50), (T(7, 2.9), 112), (T(7, 3), 0))

    # ---- B: Anruf (4–7): Akkorde wachsen, Puls darunter, ein Schlag Stille vor der Salve ----
    for t, d, B, C, V in [(4, 4, 'C2', ['G2', 'C3'], ['Es3', 'G3']), (5, 4, 'As1', ['As2', 'Es3'], ['C4', 'Es4']), (6, 4, 'F1', ['F2', 'C3'], ['As3', 'C4']), (7, 1.5, 'G1', ['G2', 'D3'], ['C4', 'D4']), (7.375, 1.45, 'G1', ['G2', 'D3'], ['H3', 'D4'])]:
        kb.ton(T(t), d + 0.05, B, 90); vc.ton(T(t), d + 0.05, C, 88); vla.ton(T(t), d + 0.05, V, 86)
    for x in (kb, vc, vla): x.verlauf((T(4), 20), (T(5), 56), (T(6), 66), (T(7), 84), (T(7, 2.9), 122), (T(7, 3), 0))
    for i in range(28):  # Puls in Achteln ab Takt 4, Mitte
        t = T(4, 2) + i * 0.5
        if t < T(7, 3): p = ['C2', 'As1', 'F1', 'G1'][min(3, int(t // 4) - 4)]; v = 38 + 2.4 * i + (12 if i % 4 == 0 else 0); o4.ton(t, 0.22, p, v); o3.ton(t, 0.2, n(p) + 12, v - 6); zb.ton(t, 0.3, p, v)
    hrn.linie(T(6), [('C4', 2), ('Des4', 2), ('D4', 2.9)], 90, 0.02); hrn.verlauf((T(6), 0), (T(6, 2), 46), (T(7), 60), (T(7, 2.9), 118), (T(7, 3), 0))
    pos.ton(T(7), 2.9, ['G2', 'D3'], 95); pos.verlauf((T(7), 10), (T(7, 2.9), 120), (T(7, 3), 0))
    pau.ton(T(7), 0.2, 'G2', 40); [pau.ton(T(7) + i * 0.125, 0.12, 'G2', 34 + i * 3.6) for i in range(23)]

    # ---- C: Erste Salve (8–15) ----
    MUST = [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 3, 2, 1, 0]
    AKK = {'Cm': ['C4', 'Es4', 'G4', 'As4'], 'As': ['C4', 'Es4', 'As4', 'B4'], 'Fm': ['C4', 'F4', 'As4', 'C5'], 'Gs': ['C4', 'D4', 'G4', 'As4'], 'G': ['H3', 'D4', 'G4', 'As4'], 'Es': ['B3', 'Es4', 'G4', 'B4'], 'B': ['B3', 'D4', 'F4', 'B4'], 'Dm': ['D4', 'F4', 'A4', 'B4'], 'Bd': ['D4', 'F4', 'B4', 'C5'], 'Gm': ['D4', 'G4', 'B4', 'D5'], 'A': ['Cis4', 'E4', 'A4', 'B4']}
    BASS = {'Cm': 'C2', 'As': 'As1', 'Fm': 'F1', 'Gs': 'G1', 'G': 'G1', 'Es': 'Es2', 'B': 'B1', 'Dm': 'D2', 'Bd': 'B1', 'Gm': 'G1', 'A': 'A1'}
    def treiben(takt, akk, k=1.0, bis=16, ab=0, hoch=True):
        """Sechzehntel in den Bratschen, Bässe im Muster 3+3+2"""
        for i in range(ab, bis):
            p = n(AKK[akk][MUST[i]]); a = i in (0, 3, 6, 8, 11, 14); v = (102 if a else 74) * k; t = T(takt) + i * 0.25
            o2.ton(t, 0.17, p, v); o1.ton(t, 0.17, p + (12 if hoch else 0), v - 8); fs.ton(t, 0.16, p, v - 6); zp.ton(t, 0.2, p - 12, v - 4)
            if a: b = n(BASS[akk]); o4.ton(t, 0.36, b, 116 * k); o3.ton(t, 0.34, [b + 12, b + 19] if i in (0, 8) else b + 12, 112 * k); zb.ton(t, 0.4, b, 108 * k)
    def trommeln(takt, k=1.0, wirbel=False, bis=16):
        for i, v in {0: 126, 3: 96, 6: 104, 8: 122, 11: 92, 14: 100}.items():
            if i >= bis: continue
            t = T(takt) + i * 0.25; tai.ton(t, 0.8, 'C2' if i in (0, 8) else 'E2', v * k); tai2.ton(t + 0.01, 0.8, 'A1' if i in (0, 8) else 'D2', (v - 8) * k)
            if i in (0, 8): gr.ton(t, 1.5, 'C2', 124 * k)
        if wirbel:
            for i in range(12, 16): tai.ton(T(takt) + i * 0.25, 0.3, 'G2', (70 + 12 * (i - 12)) * k); tai2.ton(T(takt) + i * 0.25 + 0.125, 0.3, 'A2', (58 + 12 * (i - 12)) * k)
    folge = ['Cm', 'Cm', 'As', 'As', 'Fm', 'Fm', 'Gs', 'G']
    for i, a in enumerate(folge):
        takt = 8 + i
        if takt == 11: treiben(takt, a, 0.96, bis=12); trommeln(takt, 0.95, bis=12)
        elif takt == 12: treiben(takt, a, 0.62, ab=1, hoch=False); tai.ton(T(12), 2, 'C2', 127); gr.ton(T(12), 3, 'C2', 127)
        else: treiben(takt, a, 0.95 + 0.01 * i); trommeln(takt, 1, wirbel=takt in (9, 13, 15))
    for t, d, P, H in [(8, 3.4, ['C2', 'G2', 'C3'], ['G3', 'C4']), (10, 3.4, ['As1', 'Es2', 'As2'], ['Es3', 'C4']), (12, 3.8, ['F1', 'C2', 'F2'], ['C3', 'As3']), (14, 3.4, ['G1', 'D2', 'G2'], ['D3', 'C4']), (15, 3.6, ['G1', 'D2', 'G2'], ['D3', 'H3'])]:
        tub.ton(T(t), d, P[0], 118); pos.ton(T(t), d, P[1:], 120); blech.ton(T(t), d, P[1:] + H, 112)
        for x, a, b in ((tub, 118, 84), (pos, 124, 80), (blech, 112, 60)): x.verlauf((T(t) - 0.05, a), (T(t, d * 0.55), b), (T(t, d - 0.1), a * (0.9 if t == 15 else 0.7)), (T(t, d), 0))
    hr = [(8, [(None, 2), ('C4', 2)]), (9, [('G4', 3), ('F4', 1)]), (10, [('Es4', 3), ('C4', 1)]), (11, [('As4', 2), ('G4', 0.95)]), (12, [('F4', 3.9)]), (13, [('C5', 2), ('As4', 2)]), (14, [('C5', 2), ('H4', 2)]), (15, [('D5', 3.7)])]
    for t, L in hr: hrn.linie(T(t), L, 112); hr2.linie(T(t), L, 104)
    hrn.verlauf((T(8, 1.9), 96), (T(9), 112), (T(9, 3.5), 96), (T(10), 108), (T(11, 2.9), 104), (T(11, 3), 0), (T(12), 60), (T(12, 3.5), 104), (T(13), 116), (T(15), 118), (T(15, 3.6), 127), (T(15, 3.8), 0))
    vl1.linie(T(13), [('C6', 2), ('As5', 2), ('C6', 2), ('H5', 2), ('D6', 3.7)], 104); vl2.linie(T(13), [('C5', 2), ('As4', 2), ('C5', 2), ('H4', 2), ('D5', 3.7)], 104)
    for x in (vl1, vl2): x.verlauf((T(13), 78), (T(14), 98), (T(15), 104), (T(15, 3.6), 124), (T(15, 3.75), 0))
    for t in (8, 10, 13, 15): bk.ton(T(t), 3, 59, 112); bk.ton(T(t), 3, 57, 100)

    # ---- D: Treffer (16–19): alles weg, dann Cello und Klavier allein ----
    pno.ton(T(16), 7, ['C1', 'Des1', 'C2', 'Ges1'], 120); gr.ton(T(16), 4, 'C2', 127); tai.ton(T(16), 3, 'A1', 127); bk.ton(T(16), 4, 59, 120); tub.ton(T(16), 2.8, 'C2', 120); pos.ton(T(16), 2.8, ['C2', 'Des2', 'Ges2'], 120); blech.ton(T(16), 2.4, ['C2', 'Ges2', 'C3', 'Des3'], 116)
    for x in (tub, pos, blech): x.verlauf((T(16) - 0.05, 120), (T(16, 1), 60), (T(16, 2.8), 0))
    pno.ton(T(17), 6, ['C2', 'G2'], 62); pno.ton(T(17, 2), 3, 'Es4', 44); pno.ton(T(18), 6, ['As1', 'Es2'], 60); pno.ton(T(18, 2), 3, 'C4', 44); pno.ton(T(19), 5, ['G1', 'D2'], 66); pno.ton(T(19, 2), 2, 'H3', 48)
    cello.linie(T(17), [('G3', 3), ('C4', 1), ('As3', 2), ('G3', 1), ('F3', 1), ('G3', 2), ('As3', 1), ('H3', 1), ('C4', 1.5)], 100)
    cello.verlauf((T(17) - 0.05, 30), (T(17, 2), 84), (T(18), 98), (T(18, 3), 80), (T(19), 88), (T(19, 3.5), 112), (T(20, 1), 80), (T(20, 1.6), 0))
    vla.ton(T(17), 4, ['Es3', 'G3'], 70); vla.ton(T(18), 4, ['C3', 'Es3', 'As3'], 70); vla.ton(T(19), 4, ['D3', 'G3', 'H3'], 74); vla.verlauf((T(17) - 0.05, 0), (T(17, 3), 34), (T(18, 2), 40), (T(19), 44), (T(19, 3.9), 78), (T(20), 74))

    # ---- E: Aufbäumen (20–21) ----
    for t, a, k in ((20, 'As', 0.62), (21, 'B', 0.82)): treiben(t, a, k, bis=12 if t == 21 else 16)
    vla.ton(T(20), 4, ['C4', 'Es4'], 90); vla.ton(T(21), 2.9, ['D4', 'F4'], 96); vc.ton(T(20), 4, ['As2', 'Es3'], 90); vc.ton(T(21), 2.9, ['B2', 'F3'], 96); kb.ton(T(20), 4, 'As1', 92); kb.ton(T(21), 2.9, 'B1', 98)
    for x in (vla, vc, kb): x.verlauf((T(20), 74), (T(21), 98), (T(21, 2.9), 126), (T(21, 3), 0))
    lauf = [('As4', .5), ('B4', .5), ('C5', .5), ('D5', .5), ('Es5', .5), ('F5', .5), ('G5', .5), ('As5', .5), ('B5', 1), ('C6', 1), ('D6', .92)]
    vl1.linie(T(20), lauf, 100); vl2.linie(T(20), [(n(p) - 12, d) for p, d in lauf], 100)
    for x in (vl1, vl2): x.verlauf((T(20), 50), (T(21), 92), (T(21, 2.85), 127), (T(21, 2.95), 0))
    hrn.linie(T(20), [('Es4', 2), ('As4', 2), ('B4', 2), ('D5', .92)], 106); hrn.verlauf((T(20), 40), (T(21), 90), (T(21, 2.85), 127), (T(21, 2.95), 0)); hr2.linie(T(21), [('B4', 2), ('D5', .92)], 100)
    pos.ton(T(20), 3.9, ['As2', 'Es3'], 100); pos.ton(T(21), 2.9, ['B2', 'F3'], 108); tub.ton(T(20), 3.9, 'As1', 100); tub.ton(T(21), 2.9, 'B1', 108)
    for x in (pos, tub): x.verlauf((T(20), 34), (T(21), 84), (T(21, 2.85), 126), (T(21, 2.95), 0))
    for i in range(28):  # Trommeln: Viertel, Achtel, Sechzehntel
        t = i * 0.25
        if t < 2 and i % 4: continue
        if t < 4 and i % 2: continue
        if t < 7: tai.ton(T(20) + t, 0.4, 'C2' if i % 4 == 0 else 'G2', 56 + 2.5 * i); tai2.ton(T(20) + t, 0.4, 'A1' if i % 4 == 0 else 'E2', 50 + 2.5 * i); snr.ton(T(20) + t, 0.2, 38, 20 + 3.1 * i)
    for i in range(24): snr.ton(T(21) + i * 0.125, 0.1, 38, 26 + 3.4 * i); pau.ton(T(21) + i * 0.125, 0.12, 'B1', 30 + 3.8 * i)

    # ---- F: Alle Gegner (22–27), Höhepunkt (28–29,5) ----
    for i, a in enumerate(['Cm', 'As', 'Es', 'B', 'Dm', 'Bd', 'Gm', 'A']):
        takt = 22 + i; b = 8 if takt == 29 else 16; treiben(takt, a, 1.02, bis=b); trommeln(takt, 1.0, wirbel=takt in (23, 25, 27), bis=b)
    THEMA = [('C4', 2), ('G4', 2), ('As4', 2), ('G4', 1), ('F4', 1), ('G4', 2), ('Es4', 1), ('F4', 1), ('D4', 1), ('F4', 1), ('B4', 2), ('A4', 2), ('D5', 2), ('B4', 2), ('A4', 1), ('G4', 1), ('B4', 2), ('D5', 2), ('Cis5', 1), ('E5', .92)]
    hrn.linie(T(22), THEMA, 120); hr2.linie(T(22), THEMA, 112); vl1.linie(T(22), [(n(p) + 24, d) for p, d in THEMA], 116); vl2.linie(T(22), [(n(p) + 12, d) for p, d in THEMA], 116); trp.linie(T(26), THEMA[11:], 112)
    chr2.linie(T(22), [(n(p), d) for p, d in THEMA], 104)
    for x, a in ((hrn, 118), (vl1, 104), (vl2, 108)): x.verlauf((T(22) - 0.05, a), (T(25), a - 6), (T(26), a), (T(28), a + 4), (T(29, 1.9), 127), (T(29, 1.97), 0))
    trp.verlauf((T(26) - 0.05, 84), (T(28), 100), (T(29, 1.9), 116), (T(29, 1.97), 0))
    HARM = [(22, 4, 'C2', ['G2', 'C3'], ['C3', 'G3', 'C4', 'Es4']), (23, 4, 'As1', ['Es2', 'As2'], ['C3', 'Es3', 'As3', 'C4']), (24, 4, 'Es2', ['B2', 'Es3'], ['Es3', 'G3', 'B3', 'Es4']), (25, 4, 'B1', ['F2', 'B2'], ['D3', 'F3', 'B3', 'D4']), (26, 4, 'D2', ['A2', 'D3'], ['D3', 'A3', 'D4', 'F4']), (27, 4, 'B1', ['F2', 'B2'], ['D3', 'F3', 'B3', 'D4']), (28, 4, 'G1', ['D2', 'G2'], ['D3', 'G3', 'B3', 'D4']), (29, 1.92, 'A1', ['E2', 'A2'], ['E3', 'A3', 'Cis4', 'E4'])]
    for t, d, B, P, C in HARM:
        tub.ton(T(t), d - 0.08, B, 116); pos.ton(T(t), d - 0.08, P, 118); blech.ton(T(t), d - 0.08, P + C[1:3], 108); chor.ton(T(t), d, C, 112); chr2.ton(T(t), d, C[:3], 92); vla.ton(T(t), d, C[1:], 104); vc.ton(T(t), d, [C[0], n(C[0]) - 12 if n(C[0]) > 50 else C[1]], 104); kb.ton(T(t), d, B, 112)
        for x, a, b in ((tub, 118, 92), (pos, 122, 92), (blech, 104, 72)): x.verlauf((T(t) - 0.04, a), (T(t, d * 0.5), b), (T(t, d - 0.1), b + 8))
    for x in (tub, pos, blech): x.verlauf((T(29, 1.97), 0))
    for x, a in ((chor, 108), (vla, 106), (vc, 110), (kb, 112)): x.verlauf((T(22) - 0.05, a - 6), (T(26), a), (T(28), a + 8), (T(29, 1.88), 126), (T(29, 1.97), 0))
    for t in (22, 24, 26, 28): bk.ton(T(t), 3, 59, 118); bk.ton(T(t), 3, 57, 108)
    # Atemholen: nur ein hoher Ton bleibt stehen
    tremH.ton(T(29, 2), 2, ['E6', 'A5'], 80); tremH.verlauf((T(29, 1.9), 0), (T(29, 2.1), 40), (T(29, 3.95), 78), (T(30), 0))

    # ---- G: Einschlag (30–31) ----
    gr.ton(T(30), 4, 'C2', 127); tai.ton(T(30), 3, 'A1', 127); tai2.ton(T(30), 3, 'G1', 127); bk.ton(T(30), 4, 59, 124); bk.ton(T(30), 4, 57, 120)
    tub.ton(T(30), 6, 'D2', 124); pos.ton(T(30), 6, ['D2', 'A2', 'D3'], 124); blech.ton(T(30), 6, ['D2', 'A2', 'D3', 'A3', 'D4'], 118); chor.ton(T(30), 7.6, ['D3', 'A3', 'D4', 'F4'], 118); chr2.ton(T(30), 7.6, ['D3', 'A3', 'D4', 'A4'], 104); hrn.ton(T(30), 6, ['D4', 'A4'], 120); vl1.ton(T(30), 7, ['D6', 'A5'], 110); vl2.ton(T(30), 7, ['F5', 'D5'], 110); vla.ton(T(30), 7, ['A3', 'D4', 'F4'], 108); vc.ton(T(30), 7, ['D2', 'A2', 'D3'], 110); kb.ton(T(30), 7, 'D2', 116)
    for x, a in ((tub, 124), (pos, 126), (blech, 120), (hrn, 122), (chor, 120), (vl1, 112), (vl2, 112), (vla, 110), (vc, 116), (kb, 120)): x.verlauf((T(30) - 0.05, a), (T(30, 3), a * 0.72), (T(31, 2), a * 0.42), (T(31, 3.8), 10))
    for t, v in ((30.5, 100), (30.75, 84), (31, 116), (31.375, 90), (31.5, 104)): tai.ton(T(t), 1, 'C2', v); tai2.ton(T(t), 1, 'A1', v - 6); gr.ton(T(t), 2, 'C2', v - 4)

    # ---- H: Titel (32–34): leere Quinte, drei Schläge für die drei Worte ----
    for x in (tub, pos, blech, hrn, chor, vl1, vl2, vla, vc, kb): x.verlauf((T(32) - 0.06, 10), (T(32) - 0.04, 122), (T(32, 3), 92), (T(33, 3), 84), (T(34), 88), (T(34, 2), 52), (T(35), 0))
    tub.ton(T(32), 11, 'D2', 122); pos.ton(T(32), 11, ['D2', 'A2', 'D3'], 122); blech.ton(T(32), 10, ['D2', 'A2', 'D3', 'A3'], 116); hrn.linie(T(32), [('D4', 2), ('A4', 2), ('B4', 2), ('A4', 1), ('G4', 1), ('A4', 4)], 118); hr2.linie(T(32), [('D4', 2), ('A4', 2), ('B4', 2), ('A4', 1), ('G4', 1), ('A4', 3.5)], 108)
    chor.ton(T(32), 4, ['D3', 'A3', 'D4', 'A4'], 116); chor.ton(T(33), 4, ['D3', 'B3', 'D4', 'G4'], 114); chor.ton(T(34), 4, ['D3', 'A3', 'D4', 'F4'], 112); chr2.ton(T(32), 4, ['D3', 'A3', 'D4'], 100); chr2.ton(T(33), 4, ['D3', 'G3', 'D4'], 98); chr2.ton(T(34), 3.5, ['D3', 'A3', 'D4'], 94)
    vl1.linie(T(32), [('D6', 2), ('A6', 2), ('B6', 2), ('A6', 1), ('G6', 1), ('A6', 4)], 106); vl2.linie(T(32), [('D5', 2), ('A5', 2), ('B5', 2), ('A5', 1), ('G5', 1), ('A5', 4)], 106); vla.ton(T(32), 11, ['D4', 'A4'], 104); vc.ton(T(32), 11, ['D2', 'A2', 'D3'], 108); kb.ton(T(32), 11, 'D2', 114)
    for t, v in ((32, 127), (33, 108), (33.5, 112), (34, 126)): gr.ton(T(t), 3, 'C2', v); tai.ton(T(t), 2, 'A1', v); tai2.ton(T(t), 2, 'G1', v); bk.ton(T(t), 3, 59, v - (6 if t in (32, 34) else 34)); pno.ton(T(t), 4, ['D1', 'D2'], v - 12)

    # ---- I: Nachspiel (35–37,6): das Ticken ist wieder da, ein halber Ton reibt ----
    pno.ton(T(35), 6, ['D1', 'D2'], 74); pno.ton(T(36), 5, ['Es1', 'Es2'], 78); cello.linie(T(35, 1), [('D3', 3), ('A3', 1), ('B3', 2.3)], 96); cello.verlauf((T(35, 1) - 0.05, 20), (T(35, 3), 70), (T(36, 1), 78), (T(36, 2.2), 0))
    tremT.ton(T(35, 2), 9, ['D2', 'Es2'], 90); tremT.verlauf((T(35, 2) - 0.05, 0), (T(36, 2), 60), (T(37, 1.9), 118), (T(37, 2.05), 0)); tremH.ton(T(36, 2), 4, ['Es6', 'D6'], 90); tremH.verlauf((T(36, 1.9), 0), (T(37, 1.9), 110), (T(37, 2.05), 0))
    pos.ton(T(36, 2), 4, ['D2', 'Es2', 'A2'], 116); tub.ton(T(36, 2), 4, 'D2', 116); blech.ton(T(36, 2), 4, ['D2', 'Es2', 'A2'], 110)
    for x in (pos, tub, blech): x.verlauf((T(36, 1.95), 104), (T(37), 60), (T(37, 1.9), 126), (T(37, 2.05), 0))
    gr.ton(T(36, 2), 3, 'C2', 122); tai.ton(T(36, 2), 2, 'A1', 122)
    for t, v in ((7, 90), (15, 84), (21, 96), (31.5, 96)): rev.ton(T(t, 1 if t != 31.5 else 0), 2, 60, v)
    return S


# ---------- Eigene Klänge ----------
N = int(DAUER * SR)
def leer(): return np.zeros((N, 2), np.float32)
def lege(y, x, t, g=1.0, pan=0.0):
    a = int(t * SR); x = np.asarray(x, np.float32)
    if a < 0: x = x[-a:]; a = 0
    e = min(N, a + len(x))
    if e <= a: return
    if x.ndim == 1: x = np.stack([x * np.cos((pan + 1) * np.pi / 4) * 1.414, x * np.sin((pan + 1) * np.pi / 4) * 1.414], 1)
    y[a:e] += g * x[:e - a]
def zeit(d): return np.arange(int(d * SR)) / SR
def huell(t, *L): return np.interp(t, [q[0] for q in L], [q[1] for q in L]).astype(np.float32)
def saege(f, ph=0.0):
    """Sägezahn ohne harte Kanten (PolyBLEP); f: Verlauf in Hertz"""
    dt = f / SR; p = (np.cumsum(dt) + ph) % 1; y = 2 * p - 1
    a = p < dt; q = p[a] / dt[a]; y[a] -= q + q - q * q - 1; a = p > 1 - dt; q = (p[a] - 1) / dt[a]; y[a] -= q * q + q + q + 1; return y.astype(np.float32)
def filtern(x, lp=None, hp=None, steil=2.0, W=2048):
    """wandernder Tief- und Hochpass: lp/hp Zahl oder Verlauf je Abtastwert"""
    H = W // 4; pad = np.pad(x, (W, W)); K = 1 + (len(pad) - W) // H; w = np.hanning(W + 1)[:W].astype(np.float32); idx = np.arange(W)[None] + H * np.arange(K)[:, None]
    F = np.fft.rfft(pad[idx] * w, axis=1); f = np.fft.rfftfreq(W, 1 / SR)[None]; mid = np.clip(H * np.arange(K) + W // 2 - W, 0, len(x) - 1); G = np.ones((K, f.shape[1]), np.float32)
    for c, s in ((lp, 1), (hp, -1)):
        if c is None: continue
        c = np.full(K, float(c)) if np.isscalar(c) else np.asarray(c)[mid]; r = (f / c[:, None] + 1e-6) ** (2 * steil * s); G *= 1 / np.sqrt(1 + r)
    Y = np.fft.irfft(F * G, W, axis=1) * w; o = np.zeros(len(pad), np.float32); np.add.at(o, idx.ravel(), Y.ravel().astype(np.float32)); return o[W:W + len(x)] / 1.5
def rauschen(d): return rnd.standard_normal(int(d * SR)).astype(np.float32) * 0.3

def wucht(g=1.0, d=3.0, tief=33.0):
    """tiefer Schlag: Sinus, der abstürzt, dazu Fell und Luft"""
    t = zeit(d); f = tief * (1 + 3.2 * np.exp(-t * 26) + 0.55 * np.exp(-t * 5)); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.5) * huell(t, (0, 0), (0.003, 1), (d - 0.2, 1), (d, 0))
    k = filtern(rauschen(d), lp=np.maximum(140, 6500 * np.exp(-t * 16)).astype(np.float32)) * np.exp(-t * 7) * 2.2
    return np.tanh((s * 1.25 + k * 0.8) * 1.5) * 0.8 * g
def metall(g=1.0, f0=410.0, d=2.6, saat=3):
    """Hammer auf Stahl: verstimmte Teiltöne"""
    r = np.random.default_rng(saat); t = zeit(d); y = np.zeros_like(t)
    for i, m in enumerate([1, 1.51, 2.32, 2.91, 3.77, 4.62, 5.4, 6.83, 8.2]): y += np.sin(2 * np.pi * f0 * m * (1 + 0.004 * r.normal()) * t + r.uniform(0, 6)) * np.exp(-t * (2.0 + 1.5 * i)) / (1 + 0.35 * i)
    k = filtern(rauschen(d), hp=1800.0) * np.exp(-t * 60) * 3; return (y * 0.35 + k) * g * huell(t, (0, 0), (0.0015, 1), (d, 1))
def tick(g=1.0, hoch=True):
    """Metronom der Richtmaß: Holz mit einem harten Kern aus Metall"""
    d = 0.22; t = zeit(d); f = 1870 if hoch else 1405; y = np.sin(2 * np.pi * f * t) * np.exp(-t * 70) + 0.5 * np.sin(2 * np.pi * f * 2.71 * t) * np.exp(-t * 120) + 0.35 * np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t * 55); k = filtern(rauschen(d), hp=3500.0) * np.exp(-t * 240) * 2; return (y * 0.6 + k) * g * huell(t, (0, 0), (0.0006, 1), (d, 0))
def braam(ton, d, g=1.0, auf=2600.0, reib=None):
    """breites, knurrendes Blech aus Sägezähnen; öffnet sich mit dem Schlag und schließt sich wieder"""
    t = zeit(d); f0 = 440 * 2 ** ((n(ton) - 69) / 12); L = np.zeros_like(t, dtype=np.float32); R = L.copy()
    for okt, a in ((0.5, 0.7), (1, 1), (2, 0.55), (3, 0.22)):
        for j, det in enumerate((-11, -5, 4, 12)):
            f = f0 * okt * 2 ** (det / 1200) * (1 - 0.018 * np.exp(-t * 16)) * (1 + 0.0016 * np.sin(2 * np.pi * (4.1 + j * 0.3) * t)); s = saege(f, rnd.uniform()) * a
            if j % 2: L += s
            else: R += s
    if reib:
        fr = 440 * 2 ** ((n(reib) - 69) / 12)
        for det in (-6, 7): s = saege(fr * 2 ** (det / 1200) * np.ones_like(t), rnd.uniform()) * 0.7; L += s; R += s * 0.9
    c = (170 + auf * np.minimum(1, t / 0.09) ** 1.5 * np.exp(-t * 1.35)).astype(np.float32); e = huell(t, (0, 0), (0.02, 1), (d * 0.35, 0.8), (d * 0.75, 0.42), (d, 0)); knurr = 1 + 0.22 * np.sin(2 * np.pi * 27 * t) * np.exp(-t * 1.2)
    return np.stack([np.tanh(filtern(x, lp=c, steil=1.6) * 0.42 * knurr) * e for x in (L, R)], 1) * g
def anstieg(d, g=1.0, ton='C3'):
    """steigende Fläche aus Rauschen und gleitenden Sägezähnen, reißt am Ende ab"""
    t = zeit(d); k = t / d; e = (k ** 2.4) * huell(t, (0, 1), (d - 0.012, 1), (d, 0)); o = []
    for s in (0, 1):
        x = filtern(rauschen(d), lp=(400 * (24 ** k)).astype(np.float32), hp=(120 * (16 ** k)).astype(np.float32)) * 1.3; f0 = 440 * 2 ** ((n(ton) - 69) / 12)
        for det in (-14, 3, 11): x = x + 0.13 * saege(f0 * 2 ** (k * 1.5 + (det + s * 5) / 1200), rnd.uniform())
        o.append(x * e)
    return np.stack(o, 1) * g
def sog(d, g=1.0):
    """umgekehrter Schlag: saugt auf den Einsatz zu"""
    t = zeit(d); o = [filtern(rauschen(d), lp=(300 + 7000 * (t / d) ** 3).astype(np.float32)) * (t / d) ** 3.2 for _ in (0, 1)]; return np.stack(o, 1) * g
def herz(g=1.0):
    y = np.zeros(int(0.7 * SR), np.float32)
    for a, k in ((0, 1), (0.21, 0.7)): t = zeit(0.42); f = 40 + 46 * np.exp(-t * 24); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * huell(t, (0, 0), (0.008, 1), (0.42, 0.6)); i = int(a * SR); y[i:i + len(s)] += s * k
    return y * g
def flaeche(t0, t1, ton, L, lp, g=1.0):
    """liegender tiefer Grundton; L: Lautstärke, lp: Helligkeit über die Zeit (s ab t0)"""
    d = t1 - t0; t = zeit(d); f0 = 440 * 2 ** ((n(ton) - 69) / 12); o = []
    for s in (0, 1): x = sum(saege(f0 * m * 2 ** ((det + 4 * s) / 1200) * np.ones_like(t), rnd.uniform()) * a for m, a, det in ((1, 1, -6), (1, 0.9, 7), (2, 0.4, 3), (3, 0.12, -4))); o.append(filtern(x, lp=huell(t, *lp), steil=1.7) * huell(t, *L) * 0.5)
    return np.stack(o, 1) * g


def eigenes():
    """alle selbst erzeugten Klänge, auf Busse verteilt"""
    ti, hi, fl, br, ri = leer(), leer(), leer(), leer(), leer(); s = lambda takt, schlag=0.0: takt * BAR + schlag * BEAT
    # Ticken: Viertel, vor der Salve Achtel; im stillen Schlag ganz allein; im Kampf nur zu ahnen
    for i in range(4, 12): lege(ti, tick(0.30 + 0.02 * (i - 4), i % 4 == 0), i * BEAT, 1, 0.25)
    for i in range(12, 24): lege(ti, tick(0.5 + 0.02 * (i - 12), i % 4 == 0), i * BEAT, 1, 0.25)
    for i in range(48, 62): lege(ti, tick(0.62 + 0.03 * (i - 48), i % 8 == 0), i * BEAT / 2, 1, 0.25)
    lege(ti, tick(1.5, True), s(7, 3), 1, 0.0); lege(ti, tick(1.4, True), s(11, 3), 1, 0.0); lege(ti, tick(1.5, True), s(21, 3), 1, 0.0); lege(ti, tick(1.0, False), s(29, 2), 1, 0.0); lege(ti, tick(1.4, True), s(29, 3), 1, 0.0)
    for i in range(34, 40): lege(ti, tick(0.42 + 0.03 * (i - 34), i % 2 == 0), 2 * i * BEAT, 1, 0.25)
    for i in range(138, 150): lege(ti, tick(0.4 + 0.075 * (i - 138), i % 4 == 0), i * BEAT, 1, 0.2 * (1 - (i - 138) / 12))
    lege(ti, tick(1.6, True), s(37, 3), 1, 0.0)  # ganz am Ende, ins Schwarze
    # Schläge
    for t, g in ((8, 1.15), (10, .8), (12, 1.05), (14, .8), (16, 1.3), (22, 1.2), (24, .85), (26, .95), (28, .9), (30, 1.4), (31, .8), (32, 1.3), (33, .7), (33.5, .75), (34, 1.1), (36.5, 1.0)): lege(hi, wucht(g, 3.4 if g > 1 else 2.2, 33 if t < 26 else 36.7), s(t))
    lege(hi, wucht(0.35, 3), s(1)); lege(hi, wucht(0.4, 3), s(2)); lege(hi, wucht(0.45, 3), s(3)); lege(hi, wucht(0.55, 3), s(4)); lege(hi, wucht(0.5, 2.5), s(6)); lege(hi, wucht(0.5, 3), s(35)); lege(hi, wucht(0.35, 2.4), s(17)); lege(hi, wucht(0.35, 2.4), s(18)); lege(hi, wucht(0.45, 2.4), s(19)); lege(hi, wucht(0.6, 2), s(20)); lege(hi, wucht(0.7, 2), s(21))
    # Hammer auf Stahl: Gegenschlag auf der Drei
    for t in (*range(8, 11), *range(13, 16), *range(22, 29)): lege(hi, metall(0.42, 392 if t % 2 else 415, saat=t), s(t, 2), 1, -0.2); lege(hi, metall(0.2, 640, 1.5, saat=t + 50), s(t, 3.5), 1, 0.3)
    for t, g in ((8, .6), (16, .7), (22, .7), (30, .8), (32, .7), (34, .55)): lege(hi, metall(g, 220, 4.0, saat=7), s(t), 1, 0.05)
    # Grundton
    lege(fl, flaeche(0, s(8), 'C1', ((0, 0), (3, .5), (s(4), .55), (s(7), .8), (s(7, 2.95), 1), (s(7, 3), 0)), ((0, 90), (s(4), 210), (s(7), 420), (s(7, 3), 1500)), 0.42), 0)
    lege(fl, flaeche(0, s(4), 'C1', ((0, 0), (0.3, .7), (1.5, .4), (s(1), .9), (s(1.4), .35), (s(2), .8), (s(2.4), .3), (s(3), .8), (s(4), 0)), ((0, 70), (s(4), 110)), 0.5), s(16)); lege(fl, flaeche(0, s(1.72), 'As0', ((0, .4), (s(1.7), 1), (s(1.72), 0)), ((0, 160), (s(1.7), 2400)), 0.4), s(20))
    lege(fl, flaeche(0, s(2.7), 'D1', ((0, 0), (1, .5), (s(1.5), .7), (s(2.48), 1), (s(2.5), 0)), ((0, 80), (s(1.5), 260), (s(2.5), 1900)), 0.45), s(35))
    lege(fl, flaeche(0, s(3), 'D1', ((0, .9), (s(1), .6), (s(3), 0)), ((0, 900), (s(3), 90)), 0.35), s(32))
    # Blech aus Sägezähnen
    for t, p, d, g in ((8, 'C2', 3.6, 1), (10, 'As1', 3.2, .8), (12, 'F1', 3.4, .9), (14, 'G1', 3.2, .8), (22, 'C2', 3, .85), (24, 'Es2', 2.6, .6), (26, 'D2', 2.8, .8), (28, 'G1', 2.6, .7), (30, 'D2', 5, 1.15), (32, 'D2', 6, 1.05), (34, 'D2', 5, .7)): lege(br, braam(p, d, g), s(t))
    lege(br, braam('C2', 4.4, 1.15, 3200, 'Des2'), s(16)); lege(br, braam('D2', 2.72, 1.1, 3400, 'Es2'), s(36.5))
    # Anlauf auf die großen Einsätze
    lege(ri, anstieg(s(2.72), 0.6, 'C2'), s(5.03)); lege(ri, anstieg(s(1), 0.5, 'G2'), s(15) - 0.02); lege(ri, anstieg(s(1.75), 0.8, 'As1'), s(20)); lege(ri, anstieg(s(1.5), 0.5, 'G2'), s(28)); lege(ri, anstieg(s(1), 0.7, 'D2'), s(36.5) - 0.0)
    for t in (8, 12, 22, 30): lege(ri, sog(0.9, 0.0 if t in (8, 22) else 0.5), s(t) - 0.9)
    lege(ri, sog(1.4, 0.45), s(32) - 1.4); lege(ri, sog(1.6, 0.5), s(16) - 1.6)
    # Herzschlag: nach dem Treffer und im Atemholen vor dem Ende
    for t in (17.0, 17.5, 18.0, 18.5, 19.0, 19.375, 19.75): lege(hi, herz(0.8), s(t))
    lege(hi, herz(1.1), s(29.5) + 0.02); lege(hi, herz(1.2), s(29.75) + 0.02)
    # Pfeifen im Ohr nach dem Treffer
    d = 6.0; t = zeit(d); p = (np.sin(2 * np.pi * 3520 * t) + 0.5 * np.sin(2 * np.pi * 3527 * t)) * np.exp(-t * 0.55) * huell(t, (0, 0), (0.35, 1), (d, 0)); lege(fl, p * 0.035, s(16) + 0.1)
    return ti, hi, fl, br, ri


# ---------- Raum und Mischung ----------
def raum(d=3.4, saat=5):
    """Nachhall eines großen Saals: Höhen verklingen schneller, Tiefen bleiben schlank"""
    r = np.random.default_rng(saat); t = zeit(d); o = []
    for s in (0, 1):
        y = np.zeros_like(t)
        for f1, f2, rt in ((90, 250, 2.1), (250, 900, 3.0), (900, 3000, 2.5), (3000, 9000, 1.5)): y += filtern(r.standard_normal(len(t)).astype(np.float32), lp=float(f2), hp=float(f1), steil=2.5) * 10 ** (-3 * t / rt)
        y *= huell(t, (0, 0), (0.022, 0), (0.05, 1), (d - 0.3, 1), (d, 0))
        for _ in range(9): i = int(r.uniform(0.012, 0.085) * SR); y[i] += r.uniform(-5, 5)
        o.append(y / np.sqrt(np.sum(y * y)))
    return np.stack(o, 1)
def hall(x, ir): m = next_fast_len(len(x) + len(ir), real=True); return irfft(rfft(x.astype(np.float32), m, axis=0, workers=4) * rfft(ir.astype(np.float32), m, axis=0, workers=4), m, axis=0, workers=4)[:len(x)]
def klangfarbe(x, *L):
    """Entzerrer über das ganze Stück: (Hertz, dB) als Stützpunkte, dazwischen weich"""
    m = next_fast_len(len(x) + SR // 4, real=True); F = rfft(x.astype(np.float32), m, axis=0, workers=4); f = np.fft.rfftfreq(m, 1 / SR); g = np.interp(np.log2(np.maximum(f, 5)), [np.log2(q[0]) for q in L], [q[1] for q in L]); return irfft(F * (10 ** (g / 20)).astype(np.float32)[:, None], m, axis=0, workers=4)[:len(x)]
def breite(x, b=1.0, pan=0.0):
    m, s = (x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2 * b; return np.stack([(m + s) * (1 - max(0, pan)), (m - s) * (1 + min(0, pan))], 1)
def pegel(x): q = x[np.max(np.abs(x), 1) > 1e-4]; return float(np.sqrt(np.mean(q ** 2) + 1e-12)) if len(q) else 0.0

TIEFWEG = ((20, -40), (60, -18), (110, -3), (180, 0), (20000, 0))
#        Name: Pegel, Seite, Breite, Hall, Klangfarbe
PULT = {
    'cello': (0.115, 0.12, 0.6, 0.55, ((20, -30), (55, -4), (120, 1), (2500, 1), (6000, 2), (20000, 0))), 'trem-hoch': (0.045, -0.15, 1.3, 0.6, ((20, -40), (300, -12), (900, 0), (9000, 2), (20000, 0))), 'trem-tief': (0.08, 0.1, 1.1, 0.35, ((20, -20), (60, 0), (20000, 2))),
    'geigen1': (0.085, -0.28, 1.1, 0.42, ((20, -40), (200, -9), (500, -1), (3500, 1), (8000, 3), (20000, 1))), 'geigen2': (0.08, -0.05, 1.2, 0.42, ((20, -40), (180, -9), (400, 0), (8000, 3), (20000, 1))), 'bratschen': (0.07, 0.12, 1.1, 0.4, ((20, -40), (120, -8), (300, 0), (20000, 1))), 'celli': (0.085, 0.25, 1.0, 0.32, ((20, -30), (60, -5), (110, 0), (20000, 1))), 'baesse': (0.10, 0.12, 0.6, 0.2, ((20, -14), (40, 0), (220, 0), (20000, 2))),
    'ost-geigen': (0.055, -0.3, 1.1, 0.24, ((20, -40), (250, -8), (700, 0), (5000, 3), (20000, 2))), 'ost-bratschen': (0.075, 0.1, 1.1, 0.22, ((20, -40), (160, -8), (400, 0), (4000, 3), (20000, 2))), 'ost-celli': (0.105, 0.22, 0.9, 0.18, ((20, -30), (70, -3), (150, 0), (2500, 3), (20000, 2))), 'ost-baesse': (0.115, 0.1, 0.5, 0.12, ((20, -12), (45, 0), (160, 0), (1500, 3), (20000, 0))), 'ost-fluid': (0.05, -0.1, 1.3, 0.24, ((20, -40), (200, -8), (600, 0), (5000, 3), (20000, 0))), 'zupf': (0.03, 0.15, 1.1, 0.2, ((20, -40), (150, -4), (3000, 4), (20000, 0))), 'zupf-bass': (0.045, 0.05, 0.6, 0.12, ((20, -14), (60, 0), (1800, 4), (20000, -4))),
    'hoerner': (0.125, -0.18, 1.0, 0.45, ((20, -40), (110, -6), (250, 1), (1800, 2), (6000, 2), (20000, 0))), 'hoerner2': (0.075, 0.05, 1.3, 0.5, ((20, -40), (110, -6), (250, 0), (3000, 2), (20000, 0))), 'posaunen': (0.13, 0.15, 0.9, 0.28, ((20, -30), (55, -3), (120, 1), (1800, 3), (5000, 3), (20000, 0))), 'tuba': (0.10, 0.05, 0.5, 0.2, ((20, -18), (40, 0), (200, 1), (20000, 0))), 'trompeten': (0.07, 0.2, 1.0, 0.45, ((20, -40), (250, -6), (600, 0), (20000, 1))), 'blech': (0.085, 0.0, 1.4, 0.3, ((20, -30), (60, -4), (140, 0), (2000, 3), (20000, 1))),
    'chor': (0.15, 0.0, 1.5, 0.6, ((20, -40), (110, -9), (260, 0), (2500, 3), (7000, 4), (20000, 2))), 'chor2': (0.09, 0.0, 1.6, 0.65, ((20, -40), (110, -9), (260, 0), (3000, 3), (20000, 2))),
    'klavier': (0.075, -0.05, 1.1, 0.5, ((20, -10), (35, 0), (300, 0), (4000, 2), (20000, 0))), 'pauken': (0.10, 0.1, 0.9, 0.3, ((20, -20), (50, 0), (20000, 1))), 'taiko': (0.17, -0.08, 1.2, 0.24, ((20, -10), (45, 2), (110, 3), (400, -1), (3000, 4), (20000, 2))), 'taiko2': (0.13, 0.12, 1.3, 0.28, ((20, -10), (50, 2), (400, -1), (3000, 4), (20000, 2))), 'gran-cassa': (0.15, 0.0, 0.8, 0.25, ((20, -4), (40, 2), (120, 0), (20000, 0))), 'orch-schlag': (0.085, 0.0, 1.5, 0.35, ((20, -40), (200, -10), (700, 0), (20000, 0))), 'umkehr': (0.08, 0.0, 1.5, 0.3, TIEFWEG), 'ruehr': (0.05, -0.05, 0.8, 0.3, ((20, -40), (150, -6), (400, 0), (20000, 0))),
}


def mischen(S, ordner, ausgabe, einzeln=False):
    ir = raum(); trocken, nass = leer(), leer(); info = {}
    L = [(k, st) for k, st in S.items() if st.noten]
    with ThreadPoolExecutor(4) as ex: K = list(ex.map(lambda q: q[1].klang(ordner), L))
    for (name, st), x in zip(L, K):
        g, pan, b, h, eq = PULT[name]; p = pegel(x); info[name] = p; x = breite(klangfarbe(x, *eq), b, pan); x *= g / max(pegel(x), 1e-6)
        if einzeln: wavfile.write(f'{ordner}/m-{name}.wav', SR, x)
        trocken += x; nass += x * h
    # eigene Klänge nur neu rechnen, wenn sich ihr Abschnitt in dieser Datei geändert hat
    code = open(__file__, encoding='utf-8').read(); code = code[code.index('# ---------- Eigene Klänge'):code.index('# ---------- Raum und Mischung')]; f = f"{ordner}/eigenes-{hashlib.md5(code.encode()).hexdigest()[:10]}.npy"
    if not os.path.exists(f): np.save(f, np.stack(eigenes()))
    ti, hi, fl, br, ri = np.load(f)
    for x, g, h, eq in ((ti, 0.62, 0.55, ((20, -40), (300, -6), (800, 0), (20000, 0))), (hi, 0.62, 0.16, ((20, -3), (38, 0), (20000, 1))), (fl, 0.5, 0.2, ((20, -6), (35, 0), (20000, 0))), (br, 0.44, 0.3, ((20, -20), (45, -2), (90, 0), (300, 0), (1800, 3), (20000, 0))), (ri, 0.42, 0.35, TIEFWEG)):
        x = klangfarbe(x, *eq) * g; trocken += x; nass += x * h
    s = lambda takt, schlag=0.0: takt * BAR + schlag * BEAT; t = np.arange(N) / SR
    W = hall(nass, ir) * 1.9; W = klangfarbe(W, (20, -40), (120, -10), (260, 0), (5000, 1), (20000, -3))
    # in den stillen Schlägen soll auch der Saal fast schweigen
    still = np.ones(N, np.float32)
    for a, b in ((s(7, 3), s(8)), (s(11, 3), s(12)), (s(21, 3), s(22))): still *= huell(t, (a - 0.001, 1), (a + 0.12, 0.42), (b - 0.02, 0.26), (b, 1))
    y = trocken + W * still[:, None]
    # nach dem Treffer in Takt 16 klingt alles wie unter Wasser und taucht langsam auf
    a, e = int(s(16, 0.35) * SR), int(s(18) * SR); lp = huell(np.arange(e - a) / SR, (0, 420), (s(1), 900), (s(1.6), 6000), (s(2), 20000))
    for c in (0, 1): y[a:e, c] = filtern(y[a:e, c], lp=lp, steil=1.4) * np.linspace(1, 1, e - a)
    # Gesamtverlauf: der Anfang bleibt leise, der Schluss des Kampfes ist die lauteste Stelle
    y *= huell(t, (0, 0.42), (s(3), 0.42), (s(4), 0.52), (s(6), 0.62), (s(7), 0.72), (s(7, 3), 0.8), (s(8) - 0.01, 0.8), (s(8), 0.8), (s(16) - 0.01, 0.84), (s(16), 0.95), (s(16, 2), 0.7), (s(17), 0.5), (s(19), 0.55), (s(20), 0.68), (s(21, 3), 0.9), (s(22), 0.9), (s(28), 0.94), (s(29, 2), 1.0), (s(30), 1.05), (s(32), 0.98), (s(34), 0.85), (s(35), 0.45), (s(36, 1.9), 0.55), (s(36.5), 0.95))[:, None]
    y = klangfarbe(y, (20, -8), (30, 1), (80, 2.5), (180, 2), (350, 0), (600, -3), (1100, -2.5), (2200, 0), (5000, 1.5), (12000, 1), (20000, 0))
    y *= 0.74 / np.percentile(np.abs(y), 99.9); y = np.tanh(y * 1.1) / 1.1  # weiche Sättigung hält den Klang zusammen
    # Begrenzer mit Vorausschau
    q = np.max(np.abs(y), 1); w = int(0.004 * SR); from_ = maximum_filter1d(q, 2 * w + 1); g = np.minimum(1, 0.89 / np.maximum(from_, 1e-6)); r = np.exp(-1 / (0.08 * SR)); h = np.ones(N, np.float32); z = 1.0
    for i in range(0, N, 16): v = g[i:i + 16].min(); z = min(v, 1 - (1 - z) * r ** 16); h[i:i + 16] = z
    k = np.hanning(2 * w + 1); h = np.convolve(np.pad(h, w, mode='edge'), k / k.sum(), 'valid'); y *= h[:, None]
    y[int(s(37, 3) * SR + 0.35 * SR):] *= np.linspace(1, 0, N - int(s(37, 3) * SR + 0.35 * SR))[:, None] ** 2
    wavfile.write(ausgabe, SR, (np.clip(y, -1, 1) * 32767 * 65536).astype(np.int32)); return info


if __name__ == '__main__':
    ordner, ausgabe = sys.argv[1], sys.argv[2]; os.makedirs(ordner, exist_ok=True); S = partitur(); I = mischen(S, ordner, ausgabe, '--stimmen' in sys.argv)
    print(' '.join(f'{k}:{v:.3f}' for k, v in I.items()))
