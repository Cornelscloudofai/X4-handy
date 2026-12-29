import { describe, expect, it } from 'vitest';
import { buyShip } from '../src/engine/actions';
import { buildDemand } from '../src/engine/economy';
import { step } from '../src/engine/sim';
import { newGame } from '../src/engine/state';

describe('Kleine Restmengen für einen Bau', () => {
  // Gefunden am 29.12.2026: Der Graphenhalle fehlten 0,95 Einheiten. Der Transporter bezahlte sie bei jeder Fahrt und lud sie nie ein
  it('der Transporter lädt auch weniger als eine ganze Einheit ein und bringt sie zur Baustelle', () => {
    const s = newGame(21, 'zhin'), st = s.stations[0];
    s.credits = 5e6;
    st.autoBuyBuild = true;
    st.queue = [];
    st.build = { def: 'prod_graphene', remaining: 400, total: 400, paid: 0, used: {} };
    st.build.used = { ...buildDemand(st) };
    st.build.used.energycells -= 0.95;
    expect(buildDemand(st).energycells).toBeCloseTo(0.95, 3);
    buyShip(s, 'tuatara', st.id);
    const schiff = s.ships.at(-1)!;
    Object.assign(schiff, { sector: st.sector, phase: 'idle', path: [], cargo: null, job: null, orders: [{ ware: 'energycells', amount: 0.95, from: { kind: 'market', sector: 'zhin' }, to: { kind: 'station', id: st.id }, stage: 'pickup' }] });
    let geladen = 0;
    for (let t = 0; t < 7200 && (st.build as unknown); t += 5) { step(s, 5); if (schiff.cargo?.ware === 'energycells') geladen = schiff.cargo.amount; }
    expect(geladen).toBeCloseTo(0.95, 2);
    expect(st.build).toBeNull();
  });
});
