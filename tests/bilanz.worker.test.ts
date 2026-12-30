// Arbeiter für scripts/bilanz.mjs: Was wird hergestellt, was wird verbraucht, wo steht eine Halle still und warum?
// Läuft nur, wenn BILANZ gesetzt ist.
// @ts-expect-error – Node-Typen sind im Projekt nicht eingebunden (läuft nur unter vitest/Node)
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { NPC_STATIONS, SECTORS } from '../src/data/sectors';
import { EINWOHNER } from '../src/data/sortiment';
import { WARES } from '../src/data/wares';
import { step } from '../src/engine/sim';
import { newGame } from '../src/engine/state';
import { leute, verbrauch } from '../src/engine/verbrauch';
import { verbaut } from '../src/engine/werften';

declare const process: { env: Record<string, string | undefined> };
const o = process.env.BILANZ ? (JSON.parse(process.env.BILANZ) as { seeds: number[]; stunden: number; vorlauf: number; out: string }) : null;

it.skipIf(!o)('Bilanz messen', () => {
  const erg: unknown[] = [];
  for (const seed of o!.seeds) {
    const s = newGame(seed, 'trading');
    delete s.guide;
    s.sectors = SECTORS.map((x) => x.id);
    s.ships = [];
    const hallen: Record<string, { n: number; u: number; voll: number; fehlt: Record<string, number> }> = {};
    let proben = 0;
    const made0: Record<string, number> = {};
    for (let t = 0; t < (o!.vorlauf + o!.stunden) * 3600; t += 10) {
      if (t === o!.vorlauf * 3600) for (const [k, e] of Object.entries(s.npcEco!)) for (const w in e.made ?? {}) made0[`${k}:${w}`] = e.made![w];
      step(s, 10);
      if (t < o!.vorlauf * 3600 || t % 600) continue;
      proben++;
      for (const n of NPC_STATIONS) {
        const e = s.npcEco?.[n.id], m = s.markets[n.id];
        if (!e || !m) continue;
        for (const w in e.prod) {
          const h = (hallen[`${n.id}:${w}`] ??= { n: 0, u: 0, voll: 0, fehlt: {} });
          h.n = e.prod[w];
          h.u += e.util[w] ?? 0;
          if ((m[w]?.stock ?? 0) > (m[w]?.cap ?? 1) * 0.9) h.voll++;
          for (const i of WARES[w].inputs) if ((m[i.ware]?.stock ?? 0) < i.amount) h.fehlt[i.ware] = (h.fehlt[i.ware] ?? 0) + 1;
        }
      }
    }
    for (const h of Object.values(hallen)) { h.u /= proben; h.voll /= proben; for (const w in h.fehlt) h.fehlt[w] /= proben; }
    // je Ware: volle Leistung, wirklich hergestellt, Bewohner und Werften, Fabriken bei voller Leistung
    const ware: Record<string, { voll: number; made: number; leute: number; werft: number; fabrik: number; lager: number[] }> = {};
    const w0 = (id: string) => (ware[id] ??= { voll: 0, made: 0, leute: 0, werft: 0, fabrik: 0, lager: [] });
    for (const [k, e] of Object.entries(s.npcEco!)) for (const w in e.prod) {
      const d = WARES[w], je = (e.prod[w] * 3600) / d.cycle;
      w0(w).voll += je * d.batch * (w === 'energycells' ? (e.sun ?? 100) / 100 : 1);
      w0(w).made += ((e.made?.[w] ?? 0) - (made0[`${k}:${w}`] ?? 0)) / o!.stunden;
      for (const i of d.inputs) w0(i.ware).fabrik += je * i.amount;
    }
    for (const k in s.markets) for (const w in s.markets[k]) { w0(w).leute += verbrauch(s, k, w); w0(w).werft += verbaut(s, k, w); if (SECTORS.some((x) => x.id === k)) w0(w).lager.push(s.markets[k][w].stock / s.markets[k][w].cap); }
    erg.push({ hallen, ware, satt: Object.fromEntries(Object.keys(EINWOHNER).map((k) => [k, leute(s, k).satt])), haendler: s.haendler?.length ?? 0 });
  }
  writeFileSync(o!.out, JSON.stringify(erg));
}, 3_600_000);
