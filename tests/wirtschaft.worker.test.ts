// Arbeiter für scripts/wirtschaft.mjs: lässt die NPC-Wirtschaft ohne Spieler laufen und misst Herstellung, Bestände und was der
// Handelsposten von selbst dazugibt oder verbraucht. Läuft nur, wenn WIRTSCHAFT gesetzt ist.
// @ts-expect-error – Node-Typen sind im Projekt nicht eingebunden (läuft nur unter vitest/Node)
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SECTOR_MAP } from '../src/data/sectors';
import { stepMarkets } from '../src/engine/economy';
import { stepNpcs } from '../src/engine/npc';
import { stepNpcEconomy } from '../src/engine/npcEconomy';
import { stepWarenfluss } from '../src/engine/warenfluss';
import { newGame } from '../src/engine/state';

declare const process: { env: Record<string, string | undefined> };
const o = process.env.WIRTSCHAFT ? (JSON.parse(process.env.WIRTSCHAFT) as { seeds: number[]; tage: number; kauf: string[]; ab: number; out: string }) : null;

it.skipIf(!o)('Wirtschaft messen', () => {
  const erg: unknown[] = [];
  for (const seed of o!.seeds) {
    const s = newGame(seed, 'zhin'), dt = 5;
    const plus: Record<string, number> = {}, minus: Record<string, number> = {}, made: Record<string, number> = {}, leer: Record<string, number> = {}, gekauft: Record<string, number> = {};
    const fuell: Record<string, number[]> = {};
    let made0: Record<string, Record<string, number>> = {};
    const posten = Object.keys(s.markets).filter((k) => SECTOR_MAP[k]);
    for (let t = 0; t < o!.tage * 86400; t += dt) {
      s.time += dt;
      stepNpcs(s, dt);
      stepNpcEconomy(s, dt);
      stepWarenfluss(s, dt);
      if (t === o!.ab * 86400) made0 = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(s.npcEco!).map(([k, e]) => [k, e.made ?? {}]))));
      const vor = posten.map((k) => Object.fromEntries(Object.entries(s.markets[k]).map(([id, m]) => [id, m.stock])));
      stepMarkets(s, dt);
      if (t >= o!.ab * 86400) posten.forEach((k, i) => { for (const id in s.markets[k]) { const d = s.markets[k][id].stock - vor[i][id]; if (d > 0) plus[id] = (plus[id] ?? 0) + d; else minus[id] = (minus[id] ?? 0) - d; } });
      // Ein Spieler, der alles aufkauft (zeigt, ob die Kette trotzdem weiterläuft)
      if (t % 1800 === 0) for (const id of o!.kauf) for (const k of posten) { const m = s.markets[k][id]; if (m) { gekauft[id] = (gekauft[id] ?? 0) + (t >= o!.ab * 86400 ? m.stock : 0); m.stock = 0; } }
      if (t % 3600 === 0 && t >= o!.ab * 86400) for (const k of Object.keys(s.markets)) for (const id of Object.keys(s.markets[k])) {
        const f = s.markets[k][id].stock / s.markets[k][id].cap; (fuell[k + ':' + id] ??= []).push(f); if (f < 0.02) leer[k + ':' + id] = (leer[k + ':' + id] ?? 0) + 1;
      }
    }
    for (const [k, e] of Object.entries(s.npcEco!)) for (const [id, n] of Object.entries(e.made ?? {})) made[id] = (made[id] ?? 0) + n - (made0[k]?.[id] ?? 0);
    erg.push({ seed, plus, minus, made, gekauft, leer, util: Object.fromEntries(Object.entries(s.npcEco!).map(([k, e]) => [k, e.util])), mod: Object.fromEntries(Object.entries(s.npcEco!).map(([k, e]) => [k, e.prod])), fuell: Object.fromEntries(Object.entries(fuell).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length])), npcs: s.npcs.length });
  }
  writeFileSync(o!.out, JSON.stringify(erg));
}, 600_000);
