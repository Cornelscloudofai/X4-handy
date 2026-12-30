// Arbeiter für scripts/bergbau.mjs: Wie viele Miner braucht eine Fabrik, und was verdient ein freier Miner, der verkauft?
// Läuft nur, wenn BERGBAU gesetzt ist.
// @ts-expect-error – Node-Typen sind im Projekt nicht eingebunden (läuft nur unter vitest/Node)
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { WARES } from '../src/data/wares';
import { setSectorOrder, setShipHome, setTradeRule } from '../src/engine/actions';
import { ABBAU, fieldLevel } from '../src/engine/fleet';
import { signalState } from '../src/engine/signale';
import { step } from '../src/engine/sim';
import { newGame, newShip } from '../src/engine/state';

declare const process: { env: Record<string, string | undefined> };
interface Lauf { art: 'fabrik' | 'frei'; cls: string; n: number; module?: number; ware?: string; produkt?: string; stunden: number; vorlauf: number; seed: number; abbau?: Partial<typeof ABBAU> }
const o = process.env.BERGBAU ? (JSON.parse(process.env.BERGBAU) as { laeufe: Lauf[]; out: string }) : null;

it.skipIf(!o)('Bergbau messen', () => {
  const erg: unknown[] = [];
  for (const l of o!.laeufe) {
    Object.assign(ABBAU, l.abbau);
    const produkt = l.produkt ?? 'refinedmetals', roh = WARES[produkt].inputs.find((x) => WARES[x.ware].mined)?.ware ?? 'ore';
    const s = newGame(l.seed, 'mining'), st = s.stations[0], dt = 10;
    delete s.guide;
    signalState(s).uhr = 1e9;
    s.ships = [];
    s.credits = 1e8;
    for (let t = 0; t < l.vorlauf * 3600; t += dt) step(s, dt);
    if (l.art === 'fabrik') {
      for (const def of [...Array<string>(l.module!).fill(`prod_${produkt}`), 'pier_l', 'storage_solid_l', 'storage_container_l']) st.modules.push({ uid: s.nextId++, def, t: 0, running: false, stall: '', util: 0 });
      // Nur die eigenen Miner zählen: kein Zukauf durch NPC-Händler
      setTradeRule(s, st.id, roh, { buy: false });
      s.fieldStock = {};
    }
    for (let i = 0; i < l.n; i++) s.ships.push(newShip(s, l.cls, st));
    if (l.art === 'frei') for (const x of s.ships) { setShipHome(s, x.id, ''); setSectorOrder(s, x.id, { sector: 'zhin', ware: l.ware! }); }
    // Einschwingen: die erste Stunde zählt nicht (Feld voll, Schiffe starten gleichzeitig)
    const reihe: number[] = [], feld: number[] = [];
    let vor = 0;
    for (let h = 0; h < l.stunden; h++) {
      for (let t = 0; t < 3600; t += dt) {
        if (l.art === 'fabrik') { st.inventory.energycells = 3000; st.inventory[produkt] = 0; s.contracts = []; }
        step(s, dt);
      }
      const jetzt = l.art === 'fabrik' ? s.totals.produced[produkt] ?? 0 : s.ships.reduce((a, x) => a + x.earned, 0);
      reihe.push(jetzt - vor); vor = jetzt;
      feld.push(fieldLevel(s, `zhin-${l.art === 'fabrik' ? roh : l.ware}`));
    }
    const w = WARES[produkt], voll = l.art === 'fabrik' ? (l.module! * w.batch * 3600) / w.cycle : 1;
    erg.push({ ...l, reihe: reihe.map((x) => x / voll), feld });
  }
  writeFileSync(o!.out, JSON.stringify(erg));
}, 900_000);
