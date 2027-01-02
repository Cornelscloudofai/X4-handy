#!/usr/bin/env python3
"""
Tonspur zum Flottenfilm: Schüsse, Triebwerke, Vorbeiflüge und Musik.
    python3 ton.py <klang.json> <musik.wav> <ausgabe.wav>      (klang.json schreibt dreh.mjs mit KLANG=… KLANG_BIS=3899)
Jeder Schuss im Bild hat seinen eigenen Ton: Waffe, Entfernung (leiser und dumpfer) und Seite stammen aus der Szene.
"""
import importlib.util, json, os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d, maximum_filter1d

hier = os.path.dirname(os.path.abspath(__file__)); spec = importlib.util.spec_from_file_location('musik', f'{hier}/musik.py'); W = importlib.util.module_from_spec(spec); spec.loader.exec_module(W)
SR, N, zeit, huell, filtern, leer, lege, rauschen = W.SR, W.N, W.zeit, W.huell, W.filtern, W.leer, W.lege, W.M.rauschen
plan = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"""
import {{ FLOTTE, STARTER, DAUER, kameraBei, weltpunkt }} from '{hier}/plan.js'; import {{ SCHIFFE, CM }} from '{hier}/../schau/daten.js';
const schiffe = Object.keys(FLOTTE).map((n) => {{ const s = SCHIFFE[n], [x0, y0, x1, y1] = s.kasten; return {{ n, cm: CM[n], min: weltpunkt(n, [x0, y0, -100]), max: weltpunkt(n, [x1, y1, 100]), heck: weltpunkt(n, [512, y1, 0]) }}; }});
console.log(JSON.stringify({{ weg: [...Array(DAUER * 30)].map((_, i) => kameraBei(i / 30)), schiffe, starter: STARTER.map(([t, n, y, s]) => ({{ t, ort: weltpunkt('raptor', [400, y, 32]) }})) }}))"""]))
rnd = np.random.default_rng(77)


# ---------- Waffen: je vier leicht verschiedene Schüsse ----------
def fall(t, hoch, tief, schnell): return np.sin(2 * np.pi * np.cumsum(tief + (hoch - tief) * np.exp(-t * schnell)) / SR)
def schuss(art, r):
    z = r.uniform(.94, 1.06)
    if art == 'kanone': t = zeit(.5); return fall(t, 420 * z, 52, 30) * np.exp(-t * 9) + filtern(rauschen(.5), lp=(5200 * np.exp(-t * 18) + 300).astype(np.float32)) * np.exp(-t * 13) * 2.4
    if art in ('neutron', 'l-neutron'):
        g = art[0] == 'l'; d = .34 if g else .16; t = zeit(d); return (fall(t, 300 * z * (.7 if g else 1), 70 if g else 105, 45) * np.exp(-t * (13 if g else 30)) + filtern(rauschen(d), hp=500.0, lp=5200.0) * np.exp(-t * (30 if g else 55)) * 2) * (1 if g else .55)
    if art == 'flak': t = zeit(.3); return fall(t, 520 * z, 88, 50) * np.exp(-t * 17) * .8 + filtern(rauschen(.3), hp=900.0) * np.exp(-t * 48) * 1.9
    if art == 'puls': t = zeit(.26); return (fall(t, 1500 * z, 210, 20) + .4 * fall(t, 3020 * z, 420, 20)) * np.exp(-t * 15) * huell(t, (0, 0), (.004, 1), (.26, 1)) * .55
    if art in ('tau', 'l-tau'): g = art[0] == 'l'; d = .75 if g else .4; t = zeit(d); return fall(t, 900 * z, 45 if g else 70, 38) * np.exp(-t * (5.5 if g else 10)) * 1.1 + filtern(rauschen(d), hp=2200.0) * np.exp(-t * 42) * 2.4 + .25 * np.sin(2 * np.pi * 1240 * z * t) * np.exp(-t * 14)
    if art in ('plasma', 'l-plasma'): g = art[0] == 'l'; d = 1.3 if g else .7; t = zeit(d); return fall(t, (260 if g else 420) * z, 44 if g else 74, 7) * (1 + .35 * np.sin(2 * np.pi * 31 * t)) * np.exp(-t * (2.6 if g else 5)) * huell(t, (0, 0), (.015, 1), (d, 1)) + filtern(rauschen(d), lp=1400.0) * np.exp(-t * 8) * 1.2
    if art == 'l-boson':
        t = zeit(1.6); o = sum(np.sin(2 * np.pi * f * z * t + i) / (1 + i * .5) for i, f in enumerate((92, 184.6, 277, 741, 1483))); return (o * .5 + filtern(rauschen(1.6), hp=1600.0) * .6) * huell(t, (0, 0), (.06, 1), (1.1, .8), (1.6, 0)) * (1 + .3 * np.sin(2 * np.pi * 47 * t))
    t = zeit(1.5); return filtern(rauschen(1.5), lp=(900 + 4200 * np.exp(-t * 2)).astype(np.float32), hp=160.0) * huell(t, (0, 0), (.05, 1), (.3, .7), (1.5, 0)) * 2 + fall(t, 200, 46, 16) * np.exp(-t * 7)  # Rakete

LAUT = {'kanone': 1, 'neutron': .8, 'l-neutron': 1.3, 'flak': .9, 'puls': .8, 'tau': 1.1, 'l-tau': 1.6, 'plasma': 1.1, 'l-plasma': 1.8, 'l-boson': 1.5, 'rakete': 1.3}
WEIT = [0, 25, 60, 130, 280, 600, 1300]  # Entfernungsklassen in Metern: jede klingt dumpfer als die davor
def schuesse(liste):
    y = leer(); lager = {}
    for e in liste:
        k = int(np.searchsorted(WEIT, e['d'], 'right')) - 1; nr = int(rnd.integers(4)); q = (e['art'], k, nr)
        if q not in lager: lager[q] = filtern(schuss(e['art'], np.random.default_rng(nr + 9 * k)).astype(np.float32), lp=float(15000 * .58 ** k))
        g = LAUT[e['art']] * (1 / (1 + (e['d'] / (14 + 9 * e['r'])) ** 1.05)) ** .8
        lege(y, lager[q], e['t'] + min(.12, e['d'] / 9000), g, float(np.clip(e['x'] * .7, -.85, .85)))
    return y


# ---------- Triebwerke und Vorbeiflüge ----------
def triebwerke():
    """jedes Schiff brummt an seinem Heck; große Schiffe tiefer. Dazu Fahrtwind, wenn die Kamera dicht und schnell an einem Rumpf entlangfliegt"""
    y = leer(); O = np.array([w['ort'] for w in plan['weg']]); Z = np.array([w['ziel'] for w in plan['weg']]); blick = Z - O; blick /= np.linalg.norm(blick, axis=1)[:, None]; rechts = np.cross(blick, (0, 1, 0)); rechts /= np.linalg.norm(rechts, axis=1)[:, None]
    t30, T = np.arange(len(O)) / 30, np.arange(N) / SR; tempo = np.linalg.norm(np.gradient(O, 1 / 30, axis=0), axis=1); wind = np.zeros(len(O)); wseite = np.zeros(len(O))
    for i, s in enumerate(plan['schiffe']):
        cm = s['cm']; d = np.linalg.norm(O - s['heck'], axis=1); R = 2.2 * cm + 6; g = np.interp(T, t30, gaussian_filter1d((1 / (1 + (d / R) ** 1.3)), 6)); g[g < .004] = 0
        seite = np.interp(T, t30, gaussian_filter1d(np.einsum('ij,ij->i', s['heck'] - O, rechts) / np.maximum(d, 1), 6)) * .6; da = np.where(g > 0)[0]
        if len(da):
            a, e = da[0], da[-1] + 1; n = e - a; f = 74 / (1 + cm / 14); u = np.arange(n) / SR; x = filtern(rnd.standard_normal(n).astype(np.float32) * .3, lp=float(900 / (1 + cm / 20)), hp=28.0) * 2.6
            for m, w in ((1, .5), (1.007, .5), (2.01, .28), (3.02, .14)): x = x + w * np.sin(2 * np.pi * f * m * u + 3 * np.sin(2 * np.pi * .13 * u + i)).astype(np.float32)
            x *= g[a:e] * (1 + .12 * np.sin(2 * np.pi * (5 + i * .7) * u)); p = (seite[a:e] + 1) * np.pi / 4; y[a:e, 0] += x * np.cos(p) * 1.2; y[a:e, 1] += x * np.sin(p) * 1.2
        # Abstand zum Kasten um das Schiff
        lo, hi = np.minimum(s['min'], s['max']), np.maximum(s['min'], s['max']); naechst = np.clip(O, lo, hi); ab = np.linalg.norm(O - naechst, axis=1) + 1.2 * cm ** .6 + 2; w = np.minimum(1.4, tempo / ab / 2.6) ** 1.6; wind = np.maximum(wind, w)
        wseite += w * np.einsum('ij,ij->i', (lo + hi) / 2 - O, rechts) / (np.linalg.norm((lo + hi) / 2 - O, axis=1) + 1)
    wind = gaussian_filter1d(wind, 4); g = np.interp(T, t30, wind).astype(np.float32); p = (np.interp(T, t30, np.tanh(gaussian_filter1d(wseite, 8))) * .6 + 1) * np.pi / 4
    x = filtern(rnd.standard_normal(N).astype(np.float32) * .3, lp=(260 + 2600 * np.minimum(1, g)).astype(np.float32), hp=90.0) * g * 1.5; y[:, 0] += x * np.cos(p); y[:, 1] += x * np.sin(p)
    for s in plan['starter']:  # Jäger starten aus der Halle
        d = 4.5; t = zeit(d); i = min(len(O) - 1, int((s['t'] + 1) * 30)); k = 1 / (1 + np.linalg.norm(O[i] - s['ort']) / 260); x = filtern(rauschen(d), lp=(300 + 4200 * huell(t, (0, 0), (.7, 1), (4.5, .1))).astype(np.float32), hp=70.0) * huell(t, (0, 0), (.5, 1), (1.6, .8), (4.5, 0)) * 2 + .5 * np.sin(2 * np.pi * np.cumsum(70 + 130 * huell(t, (0, 0), (1, 1), (4.5, .4))) / SR) * huell(t, (0, 0), (.4, 1), (4.5, 0))
        lege(y, x.astype(np.float32), s['t'], float(k), -.2)
    for t0 in (87.6, 88.15):  # Startsignal in der Halle
        t = zeit(.5); lege(y, (np.sign(np.sin(2 * np.pi * 311 * t)) * .1 + .3 * np.sin(2 * np.pi * 311 * t) + .2 * np.sin(2 * np.pi * 415 * t)) * huell(t, (0, 0), (.03, 1), (.4, 1), (.5, 0)) * .22, t0, 1, .2)
    return y


def presse(y, schwelle, staerke, halt=.12):
    """Kompressor: viele Schüsse zugleich sollen nicht lauter sein als einer, sondern dichter"""
    h = maximum_filter1d(np.max(np.abs(y), 1), int(.006 * SR))[::32]; z, r = 0.0, np.exp(-32 / (halt * SR)); o = np.empty(len(h), np.float32)
    for i, v in enumerate(h): z = max(float(v), z * r); o[i] = z
    g = np.where(o > schwelle, (np.maximum(o, 1e-9) / schwelle) ** (1 / staerke - 1), 1); return y * np.interp(np.arange(len(y)), np.arange(len(g)) * 32, g).astype(np.float32)[:, None], o


if __name__ == '__main__':
    ereignisse = json.load(open(sys.argv[1])); _, mus = wavfile.read(sys.argv[2]); ir = W.raum(2.2, 21)
    s = schuesse(ereignisse); s, stand = presse(s, .55, 3.2); s += W.klangfarbe(W.hall(s, ir), (20, -40), (150, -8), (400, 0), (20000, -4)) * .5
    b = triebwerke(); b, _ = presse(b, .6, 3)
    weich = np.interp(np.arange(N), np.arange(len(stand)) * 32, 1 - .30 * np.clip(gaussian_filter1d(stand, int(.05 * SR / 32)) / .8, 0, 1)).astype(np.float32)[:, None]  # Musik weicht den Schüssen ein wenig aus
    ende = huell(np.arange(N) / SR, (0, 0), (.5, 1), (127.8, 1), (129.7, 0))[:, None]
    fx = (s * .50 + b * .34) * ende * huell(np.arange(N) / SR, (0, 1), (117, 1), (119, .72), (130, .6))[:, None]; y = mus * .92 * weich + fx
    y = np.tanh(y * 1.05) / 1.05; q = np.max(np.abs(y), 1); w = int(.004 * SR); g = np.minimum(1, .87 / np.maximum(maximum_filter1d(q, 2 * w + 1), 1e-6)); r = np.exp(-1 / (.08 * SR)); h = np.ones(N, np.float32); v = 1.0
    for i in range(0, N, 16): u = g[i:i + 16].min(); v = min(u, 1 - (1 - v) * r ** 16); h[i:i + 16] = v
    k = np.hanning(2 * w + 1); y *= np.convolve(np.pad(h, w, mode='edge'), k / k.sum(), 'valid')[:, None]
    wavfile.write(sys.argv[3], SR, (np.clip(y, -1, 1) * 32767).astype(np.int16))
    dB = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9); print('Sekunde: Musik / Schüsse / Triebwerke in dB'); print(' | '.join(f'{a}: {dB(mus[a * SR:(a + 5) * SR]):.0f} / {dB(s[a * SR:(a + 5) * SR] * .5):.0f} / {dB(b[a * SR:(a + 5) * SR] * .34):.0f}' for a in range(0, 130, 5)))
