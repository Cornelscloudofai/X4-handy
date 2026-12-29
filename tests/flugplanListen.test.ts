import { describe, expect, it } from 'vitest';
import { SECTOR_MAP } from '../src/data/sectors';
import { WARES } from '../src/data/wares';
import { angebote, jeSektor, ordneOrte, ordneWaren } from '../src/engine/angebote';
import { geschaefte, ortPlatz } from '../src/engine/fahrt';
import { newGame } from '../src/engine/state';
import type { GameState, Ship } from '../src/engine/types';
import { verteile, type Platz, type PlatzSchild } from '../src/ui/schildPlatz';

function spiel(): { s: GameState; x: Ship } {
  const s = newGame(7, 'trading');
  return { s, x: s.ships.find((y) => y.cls === 'tuatara') ?? s.ships[0] };
}

describe('Waren im Flugplan ordnen', () => {
  it('ordnet nach dem, was die Zeile anzeigt', () => {
    const { s, x } = spiel();
    const minute = ordneWaren(s, x, 'minute', true)[0].zeilen, fahrt = ordneWaren(s, x, 'fahrt', true)[0].zeilen;
    expect(minute.length).toBeGreaterThan(3);
    expect(minute.map((z) => z.jeMin)).toEqual([...minute.map((z) => z.jeMin)].sort((a, b) => b - a));
    expect(fahrt.map((z) => z.g!.r.gewinn)).toEqual([...fahrt.map((z) => z.g!.r.gewinn)].sort((a, b) => b - a));
  });
  it('zeigt von A bis Z alle Waren, die ins Schiff passen, jede einmal', () => {
    const { s, x } = spiel();
    const l = ordneWaren(s, x, 'name', true).flatMap((g) => g.zeilen), namen = l.map((z) => WARES[z.ware].name);
    expect(namen).toEqual([...namen].sort((a, b) => a.localeCompare(b, 'de')));
    expect(new Set(namen).size).toBe(namen.length);
    expect(l.some((z) => !z.g)).toBe(true);
    const art = ordneWaren(s, x, 'art', true);
    expect(art.flatMap((g) => g.zeilen).length).toBe(l.length);
    for (const g of art) expect(new Set(g.zeilen.map((z) => WARES[z.ware].group)).size).toBe(1);
  });
  it('„Nähe“ zeigt zuerst Fahrten, die ganz im eigenen Sektor bleiben', () => {
    const { s, x } = spiel();
    const g = ordneWaren(s, x, 'nah', true), hier = g.find((y) => y.titel.startsWith('Hier in'))!;
    expect(g[0]).toBe(hier);
    for (const z of hier.zeilen) for (const o of [z.g!.von, z.g!.nach]) expect(ortPlatz(s, o)!.sector).toBe(x.sector);
    const nachbarn = [x.sector, ...SECTOR_MAP[x.sector].links];
    for (const z of g.find((y) => y.titel === 'Einen Sektor weiter')?.zeilen ?? []) for (const o of [z.g!.von, z.g!.nach]) expect(nachbarn).toContain(ortPlatz(s, o)!.sector);
    const alle = g.flatMap((y) => y.zeilen.map((z) => z.ware));
    expect(new Set(alle).size).toBe(alle.length);
    expect(alle.length).toBe(geschaefte(s, x, true).length);
  });
});

describe('Orte im Flugplan ordnen', () => {
  it('Preis, Gewinn und Nähe', () => {
    const { s, x } = spiel();
    // Ware mit den meisten Verkäufern
    const kaufen = (ware: string): ReturnType<typeof angebote> => angebote(s, x, { ware, von: null, nach: [], oft: true }, 'kauf');
    const ware = geschaefte(s, x, true).map((g) => g.ware).sort((a, b) => kaufen(b).length - kaufen(a).length)[0], f = { ware, von: null, nach: [], oft: true }, kauf = kaufen(ware);
    const preis = ordneOrte(s, kauf, 'preis', 'kauf', x.sector)[0].zeilen.filter((a) => !a.q.eigen).map((a) => a.q.preis);
    expect(preis.length).toBeGreaterThan(1);
    expect(preis).toEqual([...preis].sort((a, b) => a - b));
    const verk = angebote(s, x, { ...f, von: kauf[0].q.ort }, 'verkauf'), gewinn = ordneOrte(s, verk, 'gewinn', 'verkauf', x.sector)[0].zeilen.map((a) => a.gewinn ?? -Infinity);
    expect(gewinn).toEqual([...gewinn].sort((a, b) => b - a));
    expect(verk.some((a) => a.q.ort === kauf[0].q.ort)).toBe(false);
    const nah = ordneOrte(s, verk, 'nah', 'verkauf', x.sector), sek = jeSektor(s, verk, 'verkauf', x.sector);
    expect(nah.map((g) => g.zeilen[0].sector)[0]).toBe(sek[0].sector);
    for (const g of nah) expect(new Set(g.zeilen.map((a) => a.sector)).size).toBe(1);
    expect(sek.reduce((n, a) => n + a.n, 0)).toBe(verk.length);
  });
});

describe('Schilder auf der Karte', () => {
  const B = { l: 0, o: 60, r: 412, u: 560 };
  const schild = (i: number, x: number, y: number, mehr: Partial<PlatzSchild> = {}): PlatzSchild => ({ id: 's' + i, x, y, mass: { gross: [128, 48], klein: [74, 26] }, rang: i, muss: true, abstand: 15, ...mehr });
  // Pseudozufall mit festem Start: jede Lage ist wiederholbar
  const zufall = (n: number): (() => number) => () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648);
  const decken = (a: Platz, b: Platz): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const pruefe = (m: Map<string, Platz>): void => {
    const l = [...m.values()].filter((p) => p.form === 'gross' || p.form === 'klein');
    l.forEach((a, i) => l.slice(i + 1).forEach((b) => expect(decken(a, b)).toBe(false)));
    for (const p of l) { expect(p.x).toBeGreaterThanOrEqual(B.l); expect(p.y).toBeGreaterThanOrEqual(B.o); expect(p.x + p.w).toBeLessThanOrEqual(B.r); expect(p.y + p.h).toBeLessThanOrEqual(B.u); }
  };
  it('überdecken sich nie, auch wenn viele dicht beieinander liegen und die Karte wandert', () => {
    for (let start = 1; start <= 60; start++) {
      const z = zufall(start), n = 4 + (start % 14), eng = 60 + (start % 5) * 80;
      const list = Array.from({ length: n }, (_, i) => schild(i, 206 + (z() - 0.5) * eng, 300 + (z() - 0.5) * eng));
      let alt = verteile(list, B);
      pruefe(alt);
      for (let k = 0; k < 12; k++) { for (const s of list) { s.x += 7; s.y -= 5; } alt = verteile(list, B, alt); pruefe(alt); }
    }
  });
  it('das beste Angebot steht immer ganz da, kein Ort verschwindet ohne Punkt', () => {
    const list = Array.from({ length: 16 }, (_, i) => schild(i + 1, 180 + (i % 4) * 12, 280 + Math.floor(i / 4) * 12)), m = verteile(list, B);
    expect(m.get('s1')!.form).toBe('gross');
    for (const p of m.values()) expect(p.form).not.toBe('weg');
  });
  it('ein angetippter Punkt klappt auch im dichtesten Gedränge auf', () => {
    for (let i = 2; i <= 16; i++) {
      const list = Array.from({ length: 16 }, (_, k) => schild(k + 1, 180 + (k % 4) * 12, 280 + Math.floor(k / 4) * 12));
      list[i - 1].rang = -1;
      const m = verteile(list, B);
      expect(m.get('s' + i)!.form).toBe('gross');
      pruefe(m);
    }
  });
  it('mit genug Platz stehen alle Schilder ausgeschrieben da und bleiben beim Schieben an ihrer Seite', () => {
    const list = [schild(1, 90, 150), schild(2, 300, 170), schild(3, 100, 400), schild(4, 300, 420)], m = verteile(list, B);
    for (const p of m.values()) expect(p.form).toBe('gross');
    for (const s of list) { s.x += 6; s.y += 4; }
    const n = verteile(list, B, m);
    for (const [id, p] of n) expect(p.seite).toBe(m.get(id)!.seite);
  });
});
