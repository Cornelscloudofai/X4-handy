import { describe, expect, it } from 'vitest';
import { rucklerBild, rucklerStart, rucklerText, rucklerZahl } from '../src/minigames/ruckler';
import { malprobe, probenStand } from '../src/render/malproben';
import LISTE from '../src/render/malproben.json';

const lauf = (bilder: number[]) => { rucklerStart(0); let t = 0; for (const ms of bilder) { t += ms; rucklerBild(t, ms, 2, 5, () => 'Akt 2'); } };
const ruhig = (n: number) => Array.from({ length: n }, () => 16.7);

describe('Ruckler-Bericht', () => {
  it('schreibt nur Bilder mit, die deutlich länger brauchen, mit Zeit und Stelle', () => {
    lauf([...ruhig(120), 90, ...ruhig(60)]);
    expect(rucklerZahl()).toBe(1);
    expect(rucklerText('Test')).toContain('0:02 · 90 ms (Logik 2, Zeichnen 5, sonst 83) · Akt 2');
  });
  it('zählt weder den Anlauf noch die Lücke nach dem Wegwischen der App', () => {
    lauf([80, 80, ...ruhig(60), 8000, ...ruhig(20)]);
    expect(rucklerZahl()).toBe(0);
  });
});
describe('Malproben', () => {
  it('jede Formart steht einmal in der Liste und hat Lage, Umriss und Befehl', () => {
    const l = LISTE as unknown as { k: string; t: number[]; b: number[]; c: unknown[] }[];
    expect(new Set(l.map((p) => p.k)).size).toBe(l.length);
    for (const p of l) { expect(p.t).toHaveLength(6); expect(p.b).toHaveLength(4); expect(p.c.length).toBeGreaterThan(0); }
  });
  it('ohne Browser ist nichts vorzuzeichnen', () => { expect(malprobe()).toBe(true); expect(probenStand()).toBeLessThanOrEqual(1); });
});
