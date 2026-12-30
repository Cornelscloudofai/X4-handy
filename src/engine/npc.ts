// NPC-Verkehr: Händler besuchen deine Stationen, Kuriere liefern Aufträge,
// Hintergrundverkehr belebt die Sektoren.
import { NPC_MAP, SECTOR_MAP, gatesOf, sector } from '../data/sectors';
import { MODULE_MAP } from '../data/modules';
import { ladeZeit } from '../data/ships';
import { WARES, inputsPerHour } from '../data/wares';
import { BUILD_TOLERANCE, buildMissing, spendable, addWare, applyMarketTrade, buildRoom, hasDockFor, marketPrice, marketRoom, pendingNeeds, receiveWare, roomAt, stationWares, tradeRule, buyableStock } from './economy';
import { contractDeliver } from './contracts';
import { endOf, recordFlow } from './flows';
import { dockPoint, incoming, prioNeeds, sellableStock, stationById, surplus, wanted } from './logistics';
import type { GameState, NpcShip } from './types';
import { emit, pick, rand, randRange, weightedPick } from './util';
import { book } from './ledger';

const NPC_CAPACITY = 6000; // m³, typischer M-Frachter

/** Markt-Schlüssel → Endpunkt für die Warenflüsse */
function marketEnd(state: GameState, key: string) {
  const sec = SECTOR_MAP[key] ? key : NPC_MAP[key]?.sector ?? key;
  return endOf(state, key === sec ? { kind: 'market', sector: sec } : { kind: 'market', sector: sec, market: key });
}

/**
 * Günstigste Bezugsquelle eines NPC-Händlers im Sektor: Handelsposten oder eine NPC-Fabrik, die die Ware herstellt –
 * gekauft wird direkt beim Hersteller, der Handelsposten ist nur einer von mehreren Märkten.
 */
/**
 * Günstigster Anbieter einer Ware im Sektor. min: Menge, die der Händler mindestens laden will – Anbieter, die das
 * schaffen, gehen vor (sonst wählte er z. B. eine Hütte mit wenigen freien Hüllenteilen, weil sie etwas billiger ist,
 * fände dort zu wenig und käme nie, obwohl der Handelsposten Tausende hat).
 */
export function npcSource(state: GameState, sec: string, id: string, min = 0): { key: string; price: number; stock: number } | null {
  let best: { key: string; price: number; stock: number } | null = null, enough = false;
  for (const k of [sec, ...sector(sec).npcStations.filter((n) => n.makes?.includes(id)).map((n) => n.id)]) {
    const stock = buyableStock(state, k, id);
    if (stock < 1) continue;
    const price = marketPrice(state, k, id), ok = stock >= min;
    if (!best || (ok && !enough) || (ok === enough && (price < best.price || (price === best.price && stock > best.stock)))) { best = { key: k, price, stock }; enough = ok; }
  }
  return best;
}

/** Bester Abnehmer eines NPC-Händlers im Sektor: Handelsposten oder NPC-Station, die die Ware ankauft */
export function npcSink(state: GameState, sec: string, id: string): { key: string; price: number; room: number } | null {
  let best: { key: string; price: number; room: number } | null = null;
  for (const k of [sec, ...sector(sec).npcStations.filter((n) => n.buys.includes(id)).map((n) => n.id)]) {
    const room = marketRoom(state, k, id);
    if (room < 1 || !state.markets[k]?.[id]) continue;
    const price = marketPrice(state, k, id);
    if (!best || price > best.price) best = { key: k, price, room };
  }
  return best;
}
const NPC_SPEED = 2.0;

function spawnPoint(state: GameState, sectorId: string): { x: number; z: number } {
  const gates = gatesOf(sectorId);
  const ts = sector(sectorId).tradeStation;
  if (gates.length && rand(state) < 0.6) {
    const g = pick(state, gates);
    return { x: g.x * 0.96, z: g.z * 0.96 };
  }
  return { x: ts.x + randRange(state, -3, 3), z: ts.z + randRange(state, -3, 3) };
}

export function makeNpc(state: GameState, partial: Partial<NpcShip> & Pick<NpcShip, 'sector' | 'kind' | 'tx' | 'tz'>): NpcShip {
  const start = spawnPoint(state, partial.sector);
  const exit = spawnPoint(state, partial.sector);
  return {
    id: 'npc-' + state.nextId++,
    x: start.x,
    z: start.z,
    heading: Math.atan2(partial.tz - start.z, partial.tx - start.x),
    station: '',
    ware: '',
    amount: 0,
    phase: 'in',
    timer: 0,
    exitX: exit.x,
    exitZ: exit.z,
    speed: NPC_SPEED * randRange(state, 0.85, 1.2),
    hue: Math.floor(rand(state) * 360),
    ...partial,
  };
}

/** Fehlt auf der Bauliste noch Material, und ist das Geld dafür nicht reichlich da? Dann geht der Bau vor */
function bauGehtVor(state: GameState, st: GameState['stations'][number]): boolean {
  let kosten = 0;
  for (const [id, n] of Object.entries(buildMissing(st))) kosten += n * WARES[id].price.avg;
  return kosten > 0 && kosten * 2 + 100_000 > spendable(state, 100_000);
}
/** Waren, die schon stehende Module verbrauchen, und eigene Kauforders */
function laufend(st: GameState['stations'][number]): Set<string> {
  const out = new Set(Object.keys(st.trade).filter((id) => st.trade[id].buy));
  for (const m of st.modules) { const w = MODULE_MAP[m.def]?.ware; if (w) for (const i of WARES[w].inputs) out.add(i.ware); }
  return out;
}

/**
 * Knappes Geld: Würde das Auffüllen eines Lagers mehr als ein Zehntel des Guthabens kosten, kauft die Station nur so viel, wie ihre
 * Hallen in der nächsten Stunde verbrauchen. Sonst wäre nach dem ersten eigenen Bau das ganze Geld in Rohstoffen gebunden.
 * Wer selbst eine Kauforder mit Preis oder Füllstand gesetzt hat, bekommt, was er bestellt hat.
 */
function sparsam(state: GameState, st: GameState['stations'][number], id: string, want: number, bau: number, preis: number): number {
  const rule = st.trade[id];
  if (rule?.price != null || rule?.fill != null || (want - bau) * preis <= state.credits * 0.1) return want;
  let stunde = 0;
  for (const m of st.modules) { const w = MODULE_MAP[m.def]?.ware; if (w) stunde += inputsPerHour(w).find((i) => i.ware === id)?.amount ?? 0; }
  if (!stunde) return want;
  return Math.min(want, Math.max(0, stunde + (pendingNeeds(st)[id] ?? 0) - (st.inventory[id] ?? 0) - incoming(state, st.id, id)) + bau);
}

function trySpawnTrader(state: GameState, sectorId: string): void {
  // Ohne Dock beliefern NPC-Händler nur das Baulager (sofern die Station Zukauf erlaubt)
  const stations = state.stations.filter((s) => s.sector === sectorId && (hasDockFor(s, 'M') || (s.autoBuyBuild !== false && (s.build || s.queue.length))));
  if (!stations.length) return;
  const offers: { item: { st: string; ware: string; kind: 'buyer' | 'seller'; amount: number; market: string; price?: number }; w: number }[] = [];
  for (const st of stations) {
    const dock = hasDockFor(st, 'M'), schonGebraucht = bauGehtVor(state, st) ? laufend(st) : null;
    for (const id of stationWares(st)) {
      const w = WARES[id];
      const units = NPC_CAPACITY / w.volume;
      // Ware für aktive Aufträge wird nicht an NPC-Händler verkauft
      // Option der Station: erst die eigene Lieferreihenfolge versorgen, dann an NPC-Händler verkaufen
      const held = st.prioBeforeNpc && prioNeeds(state, st, id, units);
      const have = held ? 0 : surplus(state, st, id) - contractNeed(state, id);
      // Verkauf an den bestzahlenden Markt im Sektor (Handelsposten oder NPC-Station)
      const sink = npcSink(state, sectorId, id);
      // Verkaufsorder: Händler kaufen nur, wenn sie die Ware anderswo mindestens zum Mindestpreis loswerden
      const ask = tradeRule(st, id).sellPrice;
      const sell = dock && sink && (ask == null || sink.price >= ask) ? Math.min(have, units, sink.room) : 0;
      const sellBonus = ask != null && sink ? 1 + (sink.price - ask) / w.price.avg * 4 : 1;
      if (sink && sell >= Math.min(units * 0.25, 200)) offers.push({ item: { st: st.id, ware: id, kind: 'buyer', amount: sell, market: sink.key, price: ask }, w: sell * sink.price * sellBonus });
      const want = wanted(state, st, id, false, true);
      const bRoom = buildRoom(st, id, undefined, true);
      // Rohstoffe für eine Halle, die noch gebaut wird, warten, bis ihr Baumaterial bezahlt ist
      const need = dock && (!schonGebraucht || schonGebraucht.has(id)) ? want : Math.min(want, bRoom);
      // Bezug beim günstigsten Anbieter (Hersteller oder Handelsposten); eine Kauforder der Station legt den Preis fest –
      // liegt der Einkauf darüber, kommt kein Händler, liegt er darunter, kommen sie umso lieber
      // Kleine Restmengen fürs Baulager werden auch geliefert
      const minBuy = bRoom > BUILD_TOLERANCE ? Math.min(units * 0.25, 200, bRoom) : Math.min(units * 0.25, 200);
      // Anbieter, bei dem mindestens diese Menge zu haben ist (Baulager: auch den ganzen Bestand)
      const src = npcSource(state, sectorId, id, bRoom > BUILD_TOLERANCE ? minBuy : minBuy * 2);
      const limit = tradeRule(st, id).price;
      if (!src || (limit != null && src.price > limit)) continue;
      const pay = limit ?? src.price;
      // Kleine Mengen fürs Baulager dürfen den Bestand ganz leeren, sonst höchstens die Hälfte
      const buy = Math.min(sparsam(state, st, id, need, bRoom, pay), units, Math.max(src.stock * 0.5, Math.min(src.stock, bRoom)), spendable(state, 100_000) / pay);
      const bonus = limit != null ? 1 + (limit - src.price) / w.price.avg * 4 : 1;
      if (buy >= minBuy) offers.push({ item: { st: st.id, ware: id, kind: 'seller', amount: buy, market: src.key, price: limit }, w: buy * w.price.avg * 0.8 * bonus });
    }
  }
  const o = weightedPick(state, offers);
  if (!o) return;
  const st = stationById(state, o.st)!;
  const dp = dockPoint(st, 'npc' + state.nextId);
  state.npcs.push(makeNpc(state, { sector: sectorId, kind: o.kind, tx: dp.x, tz: dp.z, station: st.id, ware: o.ware, amount: o.amount, market: o.market, price: o.price }));
}

function contractNeed(state: GameState, wareId: string): number {
  let n = 0;
  for (const c of state.contracts) if (c.status === 'active' && c.ware === wareId) n += Math.max(0, c.amount - c.delivered);
  return n;
}

function spawnTraffic(state: GameState, sectorId: string): void {
  const ts = SECTOR_MAP[sectorId].tradeStation;
  const gates = gatesOf(sectorId);
  const toTrade = rand(state) < 0.6 || gates.length < 2;
  const target = toTrade ? { x: ts.x + randRange(state, -4, 4), z: ts.z + randRange(state, -4, 4) } : pick(state, gates);
  state.npcs.push(makeNpc(state, { sector: sectorId, kind: 'traffic', tx: target.x, tz: target.z }));
}

/** Kurier bringt Ware von einer Station zu einem Auftrag */
export function spawnCourier(state: GameState, stationId: string, contractId: number, wareId: string, amount: number): void {
  const st = stationById(state, stationId)!;
  const c = state.contracts.find((x) => x.id === contractId)!;
  let tx: number, tz: number;
  if (c.sector === st.sector) {
    const ts = SECTOR_MAP[c.sector].tradeStation;
    tx = ts.x; tz = ts.z;
  } else {
    const g = gatesOf(st.sector).sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
    tx = g.x; tz = g.z;
  }
  const npc = makeNpc(state, { sector: st.sector, kind: 'courier', tx, tz, station: st.id, ware: wareId, amount, contract: contractId });
  npc.x = st.x; npc.z = st.z;
  npc.speed = 3.2;
  npc.hue = 170;
  state.npcs.push(npc);
}

function moveNpc(n: NpcShip, tx: number, tz: number, dt: number): boolean {
  const dx = tx - n.x, dz = tz - n.z;
  const d = Math.hypot(dx, dz);
  const step = n.speed * dt;
  if (d > 1e-6) {
    const target = Math.atan2(dz, dx);
    let diff = target - n.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    n.heading += diff * Math.min(1, dt * 3);
  }
  if (d <= step) { n.x = tx; n.z = tz; return true; }
  n.x += (dx / d) * step;
  n.z += (dz / d) * step;
  return false;
}

function npcTrade(state: GameState, n: NpcShip): void {
  const st = stationById(state, n.station);
  if (!st) return;
  if (n.kind === 'buyer') {
    // Inzwischen braucht eine Station der Lieferreihenfolge die Ware: der Händler zieht ohne Kauf weiter
    if (st.prioBeforeNpc && prioNeeds(state, st, n.ware, NPC_CAPACITY / WARES[n.ware].volume)) return;
    const key = n.market && state.markets[n.market]?.[n.ware] ? n.market : n.sector;
    // Verkaufsorder: Der Händler zahlt den Mindestpreis der Station – sofern er beim Abnehmer nicht weniger bekommt
    if (n.price != null && marketPrice(state, key, n.ware) < n.price) return;
    // Nur, was wirklich frei ist: Ware, die ein eigener Transporter schon abholen will, bleibt liegen
    const qty = Math.min(n.amount, sellableStock(st, n.ware), surplus(state, st, n.ware), marketRoom(state, key, n.ware) + (key === n.sector ? n.amount * 0.1 : 0));
    if (qty < 1) return;
    addWare(st, n.ware, -qty);
    let value: number;
    if (n.price != null) {
      const m = state.markets[key][n.ware];
      m.stock = Math.min(m.cap, m.stock + qty);
      value = qty * n.price;
      book(state, value, 'station', `Verkaufsorder ${WARES[n.ware].name}: NPC-Händler kauft an ${st.name}`, { kind: 'station', id: st.id }, qty);
      state.totals.sold += value;
    } else value = applyMarketTrade(state, key, n.ware, qty, { who: `NPC-Händler holt bei ${st.name}`, cat: 'station', link: { kind: 'station', id: st.id } });
    recordFlow(state, endOf(state, { kind: 'station', id: st.id }), marketEnd(state, key), n.ware, qty, 'npc');
    st.income += value;
    emit({ type: 'sale', station: st.id, sector: st.sector, x: st.x, z: st.z, value });
  } else if (n.kind === 'seller') {
    const key = n.market && state.markets[n.market]?.[n.ware] ? n.market : n.sector;
    const srcPrice = marketPrice(state, key, n.ware);
    // Kauforder: Der Händler liefert nur, wenn er beim Einkauf nicht mehr zahlt als die Station bietet
    if (n.price != null && srcPrice > n.price) return;
    const price = n.price ?? srcPrice;
    const room = hasDockFor(st, 'M') ? roomAt(st, n.ware, 'market') : buildRoom(st, n.ware, undefined, true);
    const qty = Math.min(n.amount, room, buyableStock(state, key, n.ware), spendable(state, 20_000) / price);
    if (qty < 1) return;
    // Ein Preis für die ganze Ladung: der zugesagte bzw. der Preis beim Einkauf
    state.markets[key][n.ware].stock -= qty;
    const cost = qty * price;
    book(state, -cost, 'station', `${n.price != null ? 'Kauforder' : 'Einkauf'} ${WARES[n.ware].name}: NPC-Händler liefert an ${st.name}`, { kind: 'station', id: st.id }, qty);
    state.totals.bought += cost;
    receiveWare(state, st, n.ware, qty, 'market');
    recordFlow(state, marketEnd(state, key), endOf(state, { kind: 'station', id: st.id }), n.ware, qty, 'npc');
    st.expenses += cost;
    emit({ type: 'sale', station: st.id, sector: st.sector, x: st.x, z: st.z, value: -cost });
  }
}

/** Frachter einer NPC-Fabrik am Ziel: Handelsposten/Fabrik bekommt die Ladung, eine eigene Station kauft zum Preis ihrer Kauforder */
function deliverHaul(state: GameState, n: NpcShip): void {
  const st = stationById(state, n.station);
  if (!st) {
    const m = state.markets[n.station]?.[n.ware];
    if (m) m.stock = Math.min(m.cap, m.stock + n.amount);
    return;
  }
  const price = n.price ?? marketPrice(state, n.sector, n.ware);
  const qty = Math.max(0, Math.min(n.amount, roomAt(st, n.ware, 'market'), state.credits / price));
  if (qty >= 1) {
    const cost = qty * price;
    book(state, -cost, 'station', `Kauforder ${WARES[n.ware].name}: Fabrikfrachter liefert an ${st.name}`, { kind: 'station', id: st.id }, qty);
    state.totals.bought += cost;
    st.expenses += cost;
    receiveWare(state, st, n.ware, qty, 'market');
    if (n.home) recordFlow(state, marketEnd(state, n.home), endOf(state, { kind: 'station', id: st.id }), n.ware, qty, 'npc');
    emit({ type: 'sale', station: st.id, sector: st.sector, x: st.x, z: st.z, value: -cost });
  }
  // Was nicht mehr passt, geht zurück ins Fabriklager
  const rest = n.amount - Math.max(0, qty);
  const back = n.home ? state.markets[n.home]?.[n.ware] : undefined;
  if (rest > 0 && back) back.stock = Math.min(back.cap, back.stock + rest);
}

export function stepNpcs(state: GameState, dt: number): void {
  for (const secId of state.sectors) {
    state.npcTimer[secId] = (state.npcTimer[secId] ?? 30) - dt;
    if (state.npcTimer[secId] > 0) continue;
    const here = state.npcs.filter((n) => n.sector === secId);
    const traders = here.filter((n) => n.kind === 'buyer' || n.kind === 'seller').length;
    const stations = state.stations.filter((s) => s.sector === secId).length;
    if (traders < 1 + stations * 2) trySpawnTrader(state, secId);
    if (here.filter((n) => n.kind === 'traffic').length < 5) spawnTraffic(state, secId);
    state.npcTimer[secId] = randRange(state, 50, 110) / Math.max(1, Math.sqrt(stations));
  }
  const gone = new Set<string>();
  for (const n of state.npcs) {
    if (n.phase === 'in') {
      if (moveNpc(n, n.tx, n.tz, dt)) {
        if (n.kind === 'traffic') { n.phase = 'docked'; n.timer = randRange(state, 20, 90); }
        else if (n.kind === 'courier') {
          if (n.contract != null) {
            const { used } = contractDeliver(state, n.contract, n.ware, n.amount);
            state.totals.delivered += used;
          }
          gone.add(n.id);
        } else { n.phase = 'docked'; n.timer = 15 + ladeZeit(n.amount * WARES[n.ware].volume); }
      }
    } else if (n.phase === 'docked') {
      n.timer -= dt;
      if (n.timer <= 0) {
        if (n.kind === 'buyer' || n.kind === 'seller') npcTrade(state, n);
        // Frachter einer NPC-Fabrik: Ladung am Ziel (Fabrik oder Handelsposten) abgeben
        if (n.kind === 'haul') deliverHaul(state, n);
        n.phase = 'out';
      }
    } else if (moveNpc(n, n.exitX, n.exitZ, dt)) gone.add(n.id);
  }
  if (gone.size) state.npcs = state.npcs.filter((n) => !gone.has(n.id));
  // Aufräumen: NPCs in Sektoren ohne Baurecht entfernen
  if (state.npcs.length > 200) state.npcs.splice(0, state.npcs.length - 200);
}
