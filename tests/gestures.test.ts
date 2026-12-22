// Gezeichnete Staffelbefehle: Formerkennung
import { describe, expect, it } from 'vitest';
import { distTo, inside, pathLen, recognize, resample, type Pt } from '../src/minigames/gestures';

/** wackliger Finger: feste Zufallsfolge */
const rnd = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; };
const jitter = (p: Pt[], a: number, seed: number): Pt[] => { const r = rnd(seed); return p.map(([x, y]): Pt => [x + r() * a, y + r() * a]); };
const poly = (c: Pt[], n = 14): Pt[] => c.flatMap((q, i): Pt[] => (i ? Array.from({ length: n }, (_, k): Pt => [c[i - 1][0] + ((q[0] - c[i - 1][0]) * (k + 1)) / n, c[i - 1][1] + ((q[1] - c[i - 1][1]) * (k + 1)) / n]) : [q]));
const arc = (r: number, a0: number, a1: number, ry = r): Pt[] => Array.from({ length: 40 }, (_, k): Pt => { const a = a0 + ((a1 - a0) * k) / 39; return [200 + Math.cos(a) * r, 300 + Math.sin(a) * ry]; });

describe('Gesten', () => {
  it('Tippen, Linien und Bögen, Kreise, Zickzack – auch mit wackligem Finger', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const j = (p: Pt[], a = 5) => recognize(jitter(p, a, seed * 77));
      expect(recognize([[100, 100], [103, 101]])).toBe('tipp');
      expect(j(poly([[50, 600], [300, 200]])), `gerade ${seed}`).toBe('linie');
      expect(j(poly([[50, 600], [180, 300], [330, 250]])), `Knick ${seed}`).toBe('linie');
      expect(j(arc(120, 2.6, 6)), `Bogen ${seed}`).toBe('linie');
      expect(j(poly([[60, 600], [120, 450], [220, 420], [300, 250]])), `S-Kurve ${seed}`).toBe('linie');
      // Kreise: ganz, nicht ganz geschlossen, überzogen, oval, andersherum, klein
      expect(j(arc(90, 0, 6.3)), `Kreis ${seed}`).toBe('kreis');
      expect(j(arc(90, 0.4, 5.9)), `offen ${seed}`).toBe('kreis');
      expect(j(arc(70, 1, 8.2)), `überzogen ${seed}`).toBe('kreis');
      expect(j(arc(130, 0, -6.3, 60)), `oval ${seed}`).toBe('kreis');
      expect(j(arc(32, 0, 6.3), 3), `klein ${seed}`).toBe('kreis');
      expect(j(poly([[100, 300], [220, 320], [110, 350], [230, 370]])), `Zickzack ${seed}`).toBe('zickzack');
      expect(j(poly([[100, 300], [150, 400], [170, 300], [220, 400]])), `hochkant ${seed}`).toBe('zickzack');
    }
  });
  it('Abtasten behält Länge und Enden; Punkt im Vieleck; Abstand zur Bahn', () => {
    const p = poly([[0, 0], [100, 0], [100, 100]]), q = resample(p, 10);
    expect(pathLen(q)).toBeCloseTo(200, 0);
    expect(q[0]).toEqual([0, 0]); expect(q.at(-1)![1]).toBeCloseTo(100, 5);
    expect(inside(arc(90, 0, 6.2), 200, 300)).toBe(true);
    expect(inside(arc(90, 0, 6.2), 320, 300)).toBe(false);
    expect(distTo([[0, 0], [100, 0]], 50, 30)).toBeCloseTo(30);
  });
});
