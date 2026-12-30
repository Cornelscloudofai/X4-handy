// Arbeiter für scripts/verdienst.mjs: ein gedachter Spieler handelt mit seinen Frachtern immer nach dem besten Geschäft, das der Flugplan
// ihm zeigt. Misst den Verdienst je Stunde und die Gewinnspannen. Läuft nur, wenn VERDIENST gesetzt ist.
// @ts-expect-error – Node-Typen sind im Projekt nicht eingebunden (läuft nur unter vitest/Node)
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SECTORS, marketInfo } from '../src/data/sectors';
import { SHIP_MAP } from '../src/data/ships';
import { WARES } from '../src/data/wares';
import { applyMarketTrade, buyableStock, marketPrice, marketRoom, stepMarkets } from '../src/engine/economy';
import { abnehmer, dauer, geschaefte, ortZiel, type Geschaeft } from '../src/engine/fahrt';
import { stepNpcs } from '../src/engine/npc';
import { stepNpcEconomy } from '../src/engine/npcEconomy';
import { stepWarenfluss } from '../src/engine/warenfluss';
import { stepPhenomena } from '../src/engine/phenomena';
import { newGame, newShip } from '../src/engine/state';

declare const process: { env: Record<string, string | undefined> };
const o = process.env.VERDIENST ? (JSON.parse(process.env.VERDIENST) as { seeds: number[]; stunden: number; vorlauf: number; schiffe: number; cls: string; geld: number; weit: boolean; werte?: Record<string, number>; out: string }) : null;

it.skipIf(!o)('Verdienst messen', () => {
  const erg: unknown[] = [];
  if (o!.werte) Object.assign(SHIP_MAP[o!.cls], o!.werte);
  for (const seed of o!.seeds) {
    const s = newGame(seed, 'trading'), dt = 5;
    delete s.guide;
    if (o!.weit) s.sectors = SECTORS.map((x) => x.id);
    const welt = (): void => { s.time += dt; stepPhenomena(s); stepNpcs(s, dt); stepNpcEconomy(s, dt); stepWarenfluss(s, dt); stepMarkets(s, dt); };
    for (let t = 0; t < o!.vorlauf * 3600; t += dt) welt();
    s.credits = o!.geld;
    s.ships = Array.from({ length: o!.schiffe }, () => newShip(s, o!.cls, s.stations[0]));
    const wissen = (): void => { for (const k in s.markets) (s.intel ??= {})[k] = { t: s.time, stock: Object.fromEntries(Object.entries(s.markets[k]).map(([i, m]) => [i, m.stock])) }; };
    type Fahrt = { g: Geschaeft; n: number; kosten: number; kauf: number; ende: number; geladen: boolean };
    const plan: (Fahrt | null)[] = s.ships.map(() => null), warte = s.ships.map(() => 0);
    const stunde: number[] = [], fahrten: { m: number; w: number; t: number; ware: string; g: number; voll: number; sek: number; soll: number; ek: number; vk: number; von: string; nach: string; rest: boolean }[] = [];
    for (let t = 0; t < o!.stunden * 3600; t += dt) {
      welt();
      s.ships.forEach((sh, i) => {
        const p = plan[i];
        if (!p) {
          if ((warte[i] -= dt) > 0) return;
          wissen();
          // Nicht zweimal dasselbe Ziel: Der Spieler verteilt seine Schiffe
          const g = geschaefte(s, sh).find((x) => !plan.some((q) => q && q.g.ware === x.ware && q.g.nach === x.nach));
          if (!g) { warte[i] = 120; return; }
          const d = g.r.sek;
          plan[i] = { g, n: g.r.n, kosten: 0, kauf: s.time + d * 0.4, ende: s.time + d, geladen: false };
          // wie im Spiel angemeldet, damit andere Händler damit rechnen
          sh.job = { ware: g.ware, amount: g.r.n, from: ortZiel(g.von), to: ortZiel(g.nach), stage: 'pickup' }; sh.cargo = null;
        } else if (!p.geladen && s.time >= p.kauf) {
          p.n = Math.floor(Math.min(p.n, buyableStock(s, p.g.von, p.g.ware), s.credits / marketPrice(s, p.g.von, p.g.ware)));
          if (p.n < 1) { plan[i] = null; sh.job = null; return; }
          p.kosten = applyMarketTrade(s, p.g.von, p.g.ware, -p.n); p.geladen = true;
          sh.job!.stage = 'deliver'; sh.cargo = { ware: p.g.ware, amount: p.n };
        } else if (p.geladen && s.time >= p.ende) {
          const n = Math.min(p.n, marketRoom(s, p.g.nach, p.g.ware));
          if (n < 1) { p.ende += 300; return; }
          const erl = applyMarketTrade(s, p.g.nach, p.g.ware, n);
          const k = (p.kosten * n) / p.n;
          const h = Math.floor(t / 3600);
          stunde[h] = (stunde[h] ?? 0) + erl - k;
          fahrten.push({ m: erl / k - 1, w: k, t, ware: p.g.ware, g: erl - k, voll: (n * WARES[p.g.ware].volume) / SHIP_MAP[sh.cls].capacity, sek: p.g.r.sek, soll: (p.g.r.gewinn * n) / p.g.r.n, ek: k / ((p.g.r.kosten * n) / p.g.r.n) - 1, vk: erl / ((p.g.r.erloes * n) / p.g.r.n) - 1, von: p.g.von, nach: p.g.nach, rest: p.n > n + 1 });
          const q = marketInfo(p.g.nach); sh.sector = q.sector; sh.x = q.x; sh.z = q.z;
          p.n -= n; p.kosten -= k;
          if (p.n < 1) { plan[i] = null; sh.job = null; sh.cargo = null; return; }
          // Passt nicht alles hinein, geht der Rest wie im Spiel zum besten anderen Abnehmer
          wissen(); sh.cargo = { ware: p.g.ware, amount: p.n };
          const rest = abnehmer(s, sh, p.g.ware, p.g.nach).filter((x) => !x.eigen && x.menge >= p.n)[0];
          if (rest) { p.g = { ...p.g, nach: rest.ort }; sh.job!.to = ortZiel(rest.ort); p.ende += dauer(s, sh, null, rest.ort, false, p.n * WARES[p.g.ware].volume); } else p.ende += 300;
        }
      });
    }
    // Spannen, die gerade zu haben sind: beste Fahrt je Ware
    wissen();
    const jetzt = geschaefte(s, s.ships[0]).map((g) => ({ ware: g.ware, von: g.von, nach: g.nach, m: g.r.erloes / Math.max(1, g.r.kosten) - 1, h: (g.r.gewinn * 3600) / (g.r.sek + 60) }));
    erg.push({ seed, credits: s.credits - o!.geld, stunde: Array.from({ length: o!.stunden }, (_, i) => Math.round(stunde[i] ?? 0)), fahrten, jetzt });
  }
  writeFileSync(o!.out, JSON.stringify(erg));
}, 600_000);
