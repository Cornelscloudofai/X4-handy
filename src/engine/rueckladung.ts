// Rückladung: Ein Frachter mit fester Strecke fliegt nicht leer zurück, wenn sich unterwegs etwas lohnt. Er schaut beim letzten Käufer
// und bei dessen Nachbarn im selben Sektor, ob es etwas gibt, das zu Hause mehr bringt – und nimmt es nur mit, wenn der Umweg klein bleibt.
import { NPC_MAP, SECTOR_MAP, marketInfo } from '../data/sectors';
import { SHIP_MAP, amDock } from '../data/ships';
import { UNTRADED_WARES, WARES } from '../data/wares';
import { buyableStock, factoryReserve, ladungsFaktor, manufactured, marketRoom, priceAt, roomAt, spendable, stationRates } from './economy';
import { isLive, knows, seenPrice, seenStock } from './intel';
import { flugzeit } from './flug';
import { marketKey, stationById, travelDistance, type Place } from './logistics';
import { lohnendeMenge } from './menge';
import { relationBonus, zuliefererRabatt } from './trading';
import type { GameState, Ship, TradeEndpoint, TradeJob } from './types';

/** Darunter lohnt das Einladen nicht */
const MIN_SPANNE = 0.06;
const umkreis = (sec: string): string[] => [sec, ...SECTOR_MAP[sec].npcStations.map((n) => n.id)];
const ziel = (key: string): TradeEndpoint => (SECTOR_MAP[key] ? { kind: 'market', sector: key } : { kind: 'market', sector: NPC_MAP[key].sector, market: key });

/** Bestes Geschäft für den Rückweg einer Strecke; null = leer zurück */
export function rueckJob(state: GameState, s: Ship): TradeJob | null {
  const r = s.route;
  if (!r) return null;
  const c = SHIP_MAP[s.cls], heim = r.from.kind === 'station' ? stationById(state, r.from.id) : undefined;
  const start: Place = { sector: s.sector, x: s.x, z: s.z }, ende: Place | null = r.from.kind === 'station' ? heim ?? null : marketInfo(marketKey(r.from));
  if (!ende) return null;
  const direkt = travelDistance(start, ende), dock = amDock(c);
  let best: { job: TradeJob; wert: number } | null = null;
  for (const q of umkreis(s.sector)) {
    const m = state.markets[q];
    if (!m || !knows(state, q)) continue;
    const pq = marketInfo(q), npc = NPC_MAP[q], hin = travelDistance(start, pq);
    // Verkäufer liegt nicht am Weg
    if (hin > Math.max(25, direkt * 0.4)) continue;
    for (const w in m) {
      if (w === r.ware || UNTRADED_WARES.has(w) || WARES[w].storage !== c.storage || (npc && !npc.makes?.includes(w))) continue;
      const stock = seenStock(state, q, w) ?? 0, p = seenPrice(state, q, w), passt = c.capacity / WARES[w].volume;
      const da = Math.min(passt, (isLive(state, q) ? buyableStock(state, q, w) : stock - factoryReserve(state, q, w)) * 0.8, p ? spendable(state, 50_000) / p : 0);
      if (!p || da < Math.min(passt * 0.25, 1500 / WARES[w].volume)) continue;
      const kauf = (n: number): number => n * p * (1 - zuliefererRabatt(state, q)) * (state.start && manufactured(w) ? ladungsFaktor(w, stock, m[w].cap, -n) : 1);
      const pruefe = (to: TradeEndpoint, po: Place, n: number, erloes: number): void => {
        const kosten = kauf(n), g = erloes - kosten, umweg = flugzeit(c, hin) + flugzeit(c, travelDistance(pq, po)) + flugzeit(c, travelDistance(po, ende)) - flugzeit(c, direkt) + dock * 2;
        if (n < Math.min(passt * 0.25, 1500 / WARES[w].volume) || g < kosten * MIN_SPANNE) return;
        // Der Umweg darf die feste Strecke nicht aufhalten: Er muss je Minute mindestens halb so viel bringen wie sie
        const uebl = (s.fahrten?.length ? s.fahrten.reduce((a, b) => a + b, 0) / s.fahrten.length : 0) / Math.max(120, flugzeit(c, direkt) * 2 + dock * 2);
        const wert = g - Math.max(0, uebl) * 0.5 * umweg;
        if (wert > 0 && (!best || wert > best.wert)) best = { wert, job: { ware: w, amount: n, from: ziel(q), to, stage: 'pickup', manual: true, rueck: true } };
      };
      for (const v of umkreis(ende.sector)) {
        const mv = state.markets[v]?.[w];
        if (v === q || !mv || !knows(state, v) || (NPC_MAP[v] && !NPC_MAP[v].buys.includes(w))) continue;
        const pv = seenPrice(state, v, w), sv = seenStock(state, v, w) ?? 0, kann = Math.min(da, isLive(state, v) ? marketRoom(state, v, w) : mv.cap - sv);
        const n = Math.floor(pv && state.start ? lohnendeMenge(w, { stand: stock, cap: m[w].cap, faktor: (p * (1 - zuliefererRabatt(state, q))) / priceAt(w, stock / m[w].cap) }, { stand: sv, cap: mv.cap, faktor: (pv * (1 + relationBonus(state, v))) / priceAt(w, sv / mv.cap) }, kann) : kann);
        if (pv) pruefe(ziel(v), marketInfo(v), n, n * pv * (1 + relationBonus(state, v)) * (state.start && manufactured(w) ? ladungsFaktor(w, sv, mv.cap, n) : 1));
      }
      // Was die eigene Station verarbeitet und bald braucht, zählt so viel wie sein üblicher Preis
      if (heim) {
        const rate = stationRates(heim)[w], n = Math.floor(Math.min(da, roomAt(heim, w, 'market')));
        if (rate && rate.use > rate.prod && (heim.inventory[w] ?? 0) < rate.use * 3) pruefe({ kind: 'station', id: heim.id }, heim, n, n * WARES[w].price.avg * 1.05);
      }
    }
  }
  return (best as { job: TradeJob } | null)?.job ?? null;
}
