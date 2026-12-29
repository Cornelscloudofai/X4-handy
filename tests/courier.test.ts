import { describe, expect, it } from 'vitest';
import { newGame } from '../src/engine/state';
import { step } from '../src/engine/sim';
import { COURIER_BONUS, contractDeliver, generateCourier, isDelivery, wareSellers } from '../src/engine/contracts';
import { buyOrder, cancelJob, courierOrder, moveOrderUp, removeOrder, setTraderMode } from '../src/engine/actions';
import { marketPrice } from '../src/engine/economy';
import { SHIP_MAP } from '../src/data/ships';
import { WARES } from '../src/data/wares';

describe('Lieferaufträge nach Bedarf', () => {
  it('entstehen, wo eine Station dringend Ware braucht und viel zahlt – und anderswo ist sie günstiger zu haben', () => {
    const s = newGame(7, 'trading');
    const cls = SHIP_MAP[s.ships[0].cls];
    let n = 0;
    for (let i = 0; i < 30; i++) {
      const c = generateCourier(s);
      if (!c) continue;
      n++;
      expect(isDelivery(c)).toBe(true);
      expect(c.source).toBeUndefined();
      const w = WARES[c.ware];
      expect(w.storage).toBe(cls.storage);
      expect(c.amount).toBeLessThanOrEqual(cls.capacity / w.volume + 0.01);
      expect(c.size).toBe(cls.size);
      // Ziel: knapp und teuer
      const m = s.markets[c.market!][c.ware];
      expect(m.stock / m.cap).toBeLessThanOrEqual(0.5);
      const price = marketPrice(s, c.market!, c.ware);
      expect(price).toBeGreaterThanOrEqual(w.price.avg);
      expect(c.reward / (c.amount * price)).toBeGreaterThanOrEqual(1 + COURIER_BONUS[0] - 0.01);
      expect(c.reward / (c.amount * price)).toBeLessThanOrEqual(1 + COURIER_BONUS[1] + 0.01);
      // Es gibt einen Verkäufer, bei dem sich der Einkauf lohnt
      const cheap = wareSellers(s, c.ware, c.market)[0];
      expect(cheap.price).toBeLessThan(price * 0.86);
    }
    expect(n).toBeGreaterThan(20);
  });

  it('Schiff schicken: kauft beim gewählten Verkäufer, liefert ab, Lohn zählt als Ertrag des Schiffs', () => {
    const s = newGame(7, 'trading');
    const c = generateCourier(s)!;
    s.contracts.push(c);
    const ship = s.ships[0];
    const r = courierOrder(s, ship.id, c.id);
    expect(r.ok, r.msg).toBe(true);
    expect(c.status).toBe('active');
    const before = s.credits;
    for (let t = 0; t < 3 * 3600 && c.status === 'active'; t += 30) step(s, 30);
    expect(c.status).toBe('done');
    expect(c.paid).toBeCloseTo(c.reward, 0);
    // Gewinn beim Spieler und in der Schiffsbilanz
    expect(s.credits).toBeGreaterThan(before);
    expect(ship.earned).toBeGreaterThan(0);
  }, 60000);

  it('Lohn wird anteilig mit jeder Lieferung gezahlt', () => {
    const s = newGame(7, 'trading');
    const c = generateCourier(s)!;
    c.status = 'active';
    s.contracts.push(c);
    const before = s.credits;
    const half = Math.floor(c.amount / 2);
    const r = contractDeliver(s, c.id, c.ware, half);
    expect(r.used).toBe(half);
    expect(r.pay).toBeCloseTo((c.reward * half) / c.amount, 3);
    expect(s.credits - before).toBeCloseTo(r.pay, 3);
    const r2 = contractDeliver(s, c.id, c.ware, c.amount);
    expect(c.status).toBe('done');
    expect(s.credits - before).toBeCloseTo(c.reward, 3);
    expect(r.pay + r2.pay).toBeCloseTo(c.reward, 3);
  });

  it('neue Spiele bekommen Lieferaufträge', () => {
    const s = newGame(3, 'mining');
    step(s, 6 * 3600);
    expect(s.contracts.filter((c) => isDelivery(c)).length).toBeGreaterThan(0);
  }, 60000);

  it('einmaliger Einkauf: Transporter kauft beim Handelsposten und bringt die Ware zur Station', () => {
    const s = newGame(7, 'trading');
    const st = s.stations[0];
    const r = buyOrder(s, s.ships[0].id, st.id, 'energycells', 500, { kind: 'market', sector: 'zhin' });
    expect(r.ok, r.msg).toBe(true);
    const before = s.credits;
    for (let t = 0; t < 3600 && (st.inventory.energycells ?? 0) < 1; t += 30) step(s, 30);
    expect(st.inventory.energycells ?? 0).toBeGreaterThan(400);
    expect(s.credits).toBeLessThan(before + 1);
  }, 60000);

  it('Auftragslohn zählt als Verkaufserlös (Kapitelziel „Verkaufe Waren für …“)', () => {
    const s = newGame(7, 'trading');
    const c = generateCourier(s)!;
    c.status = 'active';
    s.contracts.push(c);
    const sold = s.totals.sold;
    contractDeliver(s, c.id, c.ware, c.amount);
    expect(s.totals.sold - sold).toBeCloseTo(c.reward, 3);
  });

  it('Warteschlange: Befehle umsortieren, streichen, laufende Fahrt vor dem Beladen abbrechen', () => {
    const s = newGame(7, 'trading');
    const sh = s.ships[0];
    const st = s.stations[0];
    sh.job = { ware: 'energycells', amount: 100, from: { kind: 'market', sector: 'zhin' }, to: { kind: 'station', id: st.id }, stage: 'pickup' };
    sh.phase = 'toTarget';
    buyOrder(s, sh.id, st.id, 'energycells', 500, { kind: 'market', sector: 'zhin' });
    buyOrder(s, sh.id, st.id, 'hullparts', 50, { kind: 'market', sector: 'zhin' });
    expect(sh.orders!.map((o) => o.ware)).toEqual(['energycells', 'hullparts']);
    expect(moveOrderUp(s, sh.id, 1).ok).toBe(true);
    expect(sh.orders!.map((o) => o.ware)).toEqual(['hullparts', 'energycells']);
    expect(removeOrder(s, sh.id, 0).ok).toBe(true);
    expect(sh.orders!.map((o) => o.ware)).toEqual(['energycells']);
    expect(cancelJob(s, sh.id).ok).toBe(true);
    expect(sh.job).toBeNull();
    // Beladen: nicht mehr abbrechbar
    sh.job = { ware: 'energycells', amount: 100, from: { kind: 'market', sector: 'zhin' }, to: { kind: 'station', id: st.id }, stage: 'deliver' };
    sh.cargo = { ware: 'energycells', amount: 100 };
    expect(cancelJob(s, sh.id).ok).toBe(false);
  });

  it('Versorgungslinie zum Auftragsziel erfüllt den Auftrag in mehreren Flügen', () => {
    const s = newGame(7, 'trading');
    const st = s.stations[0];
    const sh = s.ships[0];
    // Auftrag über mehr als eine Ladung an den Zhin-Handelsposten, Ware liegt im eigenen Lager
    const c = { id: s.nextId++, sector: 'zhin', ware: 'graphene', amount: 1500, delivered: 0, reward: 300_000, rep: 1, deadline: s.time + 10 * 3600, duration: 10 * 3600, status: 'active' as const, title: 'Test: Graphen' };
    s.contracts.push(c);
    st.inventory.graphene = 2000;
    const r = setTraderMode(s, sh.id, 'route', { from: { kind: 'station', id: st.id }, to: { kind: 'market', sector: 'zhin' }, ware: 'graphene' });
    expect(r.ok, r.msg).toBe(true);
    const sold = s.totals.sold;
    for (let t = 0; t < 4 * 3600 && c.status === 'active'; t += 30) step(s, 30);
    expect(c.status).toBe('done');
    expect(c.delivered).toBe(1500);
    expect(s.totals.sold - sold).toBeGreaterThanOrEqual(300_000);
  }, 60000);

  it('Route mit gleichem Start und Ziel wartet und gibt kein Geld aus', () => {
    const s = newGame(7, 'trading');
    s.ships.splice(1);
    const sh = s.ships[0];
    delete sh.sectorOrder;
    const zhin = { kind: 'market' as const, sector: 'zhin' };
    expect(setTraderMode(s, sh.id, 'route', { from: { ...zhin }, to: { ...zhin }, ware: 'energycells' }).ok).toBe(true);
    const before = s.credits;
    for (let t = 0; t < 600; t += 5) step(s, 5);
    expect(s.credits).toBe(before);
    expect(sh.status).toContain('Wähle Start und Ziel');
    // sobald ein anderes Ziel feststeht, fährt es los
    sh.route!.to = { kind: 'market', sector: 'zhin', market: 'zhin-silizium' };
    for (let t = 0; t < 600; t += 5) step(s, 5);
    expect(sh.trips).toBeGreaterThan(0);
    // Die nächste Ladung kann schon bezahlt und unterwegs sein
    expect(s.credits + (sh.einkauf ?? 0)).toBeGreaterThan(before);
  }, 30000);
});
