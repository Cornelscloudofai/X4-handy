"""Turmplätze und Umriss der großen Schiffe für das Spiel: python turmplaetze.py <ordner mit waran.png, klapperschlange.png, raptor.png>

Liest die Sockel aus schau/gelesen.js und den Umriss aus den neuen Bildern (schiff_oben.py) und schreibt src/data/turmplaetze.ts.
So stimmen Spiel, Drehseite und Modell immer überein; nach jeder Änderung an Sockeln oder Bildern neu laufen lassen.
"""
import json
import os
import re
import sys
import numpy as np
from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))
RAHMEN = dict(waran=(1024, 1024, 512), klapperschlange=(1254, 1254, 627), raptor=(1254, 5016, 2508))  # wie in schiff_oben.py
ZEILEN = 96
text = open(f'{HIER}/../schau/gelesen.js').read()
aus = []
for n, (B, H, mitte) in RAHMEN.items():
    d = json.loads(re.search(rf'^  {n}: (\{{.*\}}),$', text, re.M).group(1))
    f = lambda v: round(v / H, 4) + 0.0
    plaetze = [[f(p[0] - 512), f(p[1] - mitte), f(p[3] * 8 / 3), round(p[4]) if len(p) > 4 else 0] for p in d['sockel']]
    a = np.asarray(Image.open(f'{sys.argv[1]}/{n}.png').convert('RGBA'))[..., 3] > 110
    h, b = a.shape
    x = np.abs(np.arange(b) + 0.5 - b / 2)
    breit = np.where(a, x, 0).max(1) / h
    umriss = [round(float(z.max()), 4) for z in np.array_split(breit, ZEILEN)]
    lage = lambda q: [round((q[0] - 512) / H, 4), round((q[1] - mitte) / H, 4)]
    aus.append(f"  {n}: {{\n    plaetze: {json.dumps(plaetze, separators=(', ', ': '))},\n    umriss: {json.dumps(umriss)},\n"
               f"    rohre: {json.dumps([lage(q) for q in d['kanonen']])},\n    duesen: {json.dumps([lage(q) for q in d['duesen']])},\n  }},")
    print(n, len(plaetze), 'Plätze,', sum(abs(p[3]) > 110 for p in plaetze), 'am Bauch, größte halbe Breite', max(umriss))
kopf = '''// Von scripts/modelle/werkzeug/turmplaetze.py aus den 3D-Modellen gelesen, nicht von Hand ändern.
// Alle Maße als Anteil der Bildhöhe, gemessen von der Bildmitte (Bug oben).
// plaetze: quer, längs, Durchmesser des Turms, Kippwinkel (0 = oben, 90 = linke Bordwand, 180 = Bauch)
// umriss: halbe Rumpfbreite in 96 Streifen vom Bug zum Heck; rohre, duesen: quer, längs
export type GrossId = 'waran' | 'klapperschlange' | 'raptor';
export const GROSS: Record<GrossId, { plaetze: [number, number, number, number][]; umriss: number[]; rohre: [number, number][]; duesen: [number, number][] }> = {
'''
open(f'{HIER}/../../../src/data/turmplaetze.ts', 'w').write(kopf + '\n'.join(aus) + '''
};
/** Turm am Bauch: im Bild von oben verborgen, seine Schüsse kommen unter dem Rumpfrand hervor */
export const amBauch = (kipp: number): boolean => Math.abs(kipp) > 110;
/**
 * Wie weit ein Schuss eines Bauchturms noch unter dem Rumpf fliegt, bis er am Rand herauskommt (Anteil der Bildhöhe).
 * u, v: Turmplatz; dx, dy: Richtung in Schiffslage (Bug = −y, Länge 1)
 */
export function bisZumRand(id: GrossId, u: number, v: number, dx: number, dy: number): number {
  const U = GROSS[id].umriss, n = U.length;
  for (let t = 0; t < 1; t += 0.003) {
    const i = Math.floor((v + dy * t + 0.5) * n);
    if (i < 0 || i >= n || Math.abs(u + dx * t) > U[i]) return t;
  }
  return 1;
}
''')
