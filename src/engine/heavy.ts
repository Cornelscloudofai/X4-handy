// Großschiffe auf der Sektorkarte: die Gegner des Schweren Gefechts als einzelne Schiffe in der Welt. Jedes stört die
// Wirtschaft auf seine Art, bis man es stellt, bezahlt oder es von selbst abzieht:
//
//   Letzte Rate   liegt vor einem Sprungtor und kassiert Zoll von jedem eigenen Frachter
//   Xenon P       jagt Frachter und Miner, einen nach dem anderen
//   Kha’ak        frisst ein Rohstofffeld leer und vertreibt die Miner
//   Richtmaß      vermisst eine Station; kommt sie mit den Daten durchs Tor, folgt Stunden später die Senkblei
//   Senkblei      liegt vor der Station und beschlagnahmt Ware
//
// Eigene Kampfschiffe greifen ein Großschiff nur auf ausdrücklichen Befehl an. Sind sie in Schussweite, entscheidet der
// Spieler: selbst fliegen (Schweres Gefecht, mit genau diesem Schiff und seiner Hülle) oder den Angriff freigeben
// (Abrechnung nach Kampfwert in battle.ts). Der Simulator bleibt davon unberührt: eigene Besatzung, eigenes Dock.
import { SECTOR_MAP, gatesOf } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import type { Job } from '../minigames/duelCrew';
import { PRIZES, type Prize, type PrizeId } from '../minigames/duelFleet';
import { FOES, GROUP, canScene, oddsOf, squadOf, type RoamId as FoeId, type Group } from '../minigames/duelFoe';
import { NO_PAST, type DuelPast } from '../minigames/duelMemory';
import type { DuelShipId } from '../minigames/duelShip';
import type { SysId } from '../minigames/duelSim';
import type { TaleId } from '../data/tales';
import type { DuelReport, DuelWorld } from '../minigames/duelWorld';
import type { StilleCfg } from '../minigames/common';
import { isOwnId, type OwnId } from '../minigames/stille/ships';
import { FIGHT_R, addWreck, hostileHp, hullOf, shipDown } from './battle';
import { addWare, freeUnits } from './economy';
import { hostileState, type Hostile } from './hostiles';
import { INCIDENT_CHAPTER } from './incidents';
import { book } from './ledger';
import { moveAlong, stationById } from './logistics';
import { newShip } from './state';
import { storyOf } from './story';
import { disableShip } from './tow';
import type { GameState, LogLink, Ship } from './types';
import { emit, log, normalSpeed } from './util';
import { hasYard } from './yard';

export interface Big {
  id: FoeId; level: 1 | 2 | 3 | 4 | 5;
  /** ausgefallene Systeme und Torpedos aus einem abgebrochenen Gefecht */ scars: SysId[]; torps?: number;
  /** Jäger, Bomber, Boote in seiner Begleitung */ wing: Group;
  /** Ort, an dem es arbeitet: Tor, Feld oder Station */ at: { x: number; z: number; gate?: string; field?: string; station?: string; name?: string };
  /** Fortschritt der Vermessung (0 … 1); läuft danach mit den Daten zum Tor */ work: number; run?: boolean;
  /** Zeit bis zur nächsten Handlung (s) */ tick: number;
  /** kassiert oder beschlagnahmt: Wert in Credits und Ware */ took: number; goods: Record<string, number>; hits: number;
  /** wann ein Schiff zuletzt dran war */ seen: Record<string, number>;
  /** Folgen der Szene: Messung geblendet (halbes Tempo), Kopfgeld (Faktor) */ slow?: boolean; purse?: number;
  /** die eigenen Kapitäne dürfen angreifen */ free?: boolean; /** eigene Schiffe sind in Schussweite (Meldung schon erfolgt) */ met?: boolean;
}
export interface HeavyState {
  /** nächste Prüfung; Begegnungen und Siege */ next: number; n: number; won: number; last?: FoeId;
  /** die Senkblei ist unterwegs zu dieser Station */ due?: { at: number; station: string };
  /** Besatzung und Gedächtnis der Richtmaß im großen Spiel (der Simulator hat seine eigene) */ past: DuelPast;
  /** wer uns etwas schuldet */ debts: PrizeId[];
  /** bis dahin lässt er sich nicht blicken */ away: Partial<Record<FoeId, number>>;
  /** Erzählung: was noch zu sehen ist, was schon lief (mit Zeitpunkt und Lage), was gewählt wurde */ tale?: TaleState;
}
export interface TaleSeen { t: number; station: string; name: string; work: number }
export interface TaleState { queue: { id: TaleId; s: TaleSeen }[]; seen: Partial<Record<TaleId, TaleSeen>>; picks: Partial<Record<TaleId, string>> }

/** Zeit bis zum ersten Großschiff und danach zwischen zweien (s Spielzeit) */
export const FIRST_BIG = 40 * 60;
export const BIG_GAP: [number, number] = [2.5 * 3600, 4.5 * 3600];
/** so lange bleibt es, wenn niemand etwas tut */
export const STAY: Record<FoeId, number> = { rate: 2.5 * 3600, xenon: 1.6 * 3600, khaak: 3 * 3600, richtmass: 4 * 3600, senkblei: 2.5 * 3600 };
/** Zoll: Anteil am Warenwert, Grenzen, Reichweite (km), Sperre je Schiff (s) */
export const TOLL = { share: 0.06, min: 400, max: 15_000, r: 20, again: 40 * 60 };
/** Xenon P: Pause zwischen zwei Treffern (s) und so viele höchstens, dann zieht er ab */
export const PREY = { pause: 14 * 60, max: 4 };
/** Senkblei: Anteil der beiden wertvollsten Waren, den sie alle 20 Minuten holt */
export const SEIZE = 0.08;
/** Vermessen einer Station (s); danach Flug zum Tor */
export const SURVEY = 100 * 60;
/** Kampfwert für die Abrechnung auf der Karte (Stufe 1, ohne Begleitung) */
export const BIG_POWER: Record<FoeId, number> = { rate: 480, khaak: 520, xenon: 560, richtmass: 680, senkblei: 2700 };
export const BIG_BOUNTY: Record<FoeId, number> = { rate: 30_000, khaak: 45_000, xenon: 45_000, richtmass: 90_000, senkblei: 260_000 };
const BIG_SCRAP: Record<FoeId, number> = { rate: 450, khaak: 180, xenon: 520, richtmass: 600, senkblei: 2600 };
const BIG_SPEED: Record<FoeId, number> = { rate: 1.7, khaak: 2.6, xenon: 1.8, richtmass: 1.3, senkblei: 0.9 };
/** Abstand zur Station, von der sie etwas will (km) */
const BERTH = 15;

/** eigene Schiffsklassen, die man im Schweren Gefecht selbst fliegt */
export const DUEL_CLS: Record<string, DuelShipId> = { mamba: 'mamba', dragon: 'dragon', cobra: 'cobra', sturmfregatte: 'sturmfregatte', balaur: 'balaur', chimera: 'chimera', rattlesnake: 'klapperschlange' };
export const PRIZE_CLS: Record<PrizeId, string> = { rate: 'beute_rate', richtmass: 'beute_richtmass', senkblei: 'beute_senkblei' };

export function heavyState(state: GameState): HeavyState {
  return (state.heavy ??= { next: state.time + FIRST_BIG, n: 0, won: 0, past: JSON.parse(JSON.stringify(NO_PAST)) as DuelPast, debts: [], away: {} });
}
export const bigs = (state: GameState): Hostile[] => hostileState(state).list.filter((h) => h.big);
export const bigById = (state: GameState, id: number): Hostile | undefined => hostileState(state).list.find((h) => h.id === id && h.big);
export const bigName = (id: FoeId): string => FOES[id].name;
/** mit Artikel am Satzanfang bzw. im Satz */
export const theBig = (id: FoeId, start = false): string => (id === 'xenon' ? (start ? 'Der Xenon P' : 'der Xenon P') : `${start ? 'Die' : 'die'} ${FOES[id].name}`);
const linkOf = (h: Hostile): LogLink => ({ kind: 'hostile', id: h.id });
const secName = (id: string): string => SECTOR_MAP[id]?.name ?? id;

/** Kantors Platz: „den Handelsposten“, „dem Tor nach Tkr“, „Station Alpha“ */
const spot = (at: Big['at'], art: 'den' | 'dem'): string => (at.gate ? `${art === 'den' ? 'das' : art} Tor nach ${secName(at.gate)}` : at.name ?? `${art} Handelsposten`);

function hash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 2654435761) ^ Math.imul((b | 0) + 0x9e3779b9, 1597334677)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Abwesenheit: Während die verpasste Zeit nachgeholt wird, ruhen Großschiffe (niemand könnte sie stellen); ihre Fristen
 * verschieben sich um dieselbe Zeit
 */
let asleep = false;
export function sleepBigs<T>(state: GameState, seconds: number, run: () => T): T {
  asleep = true;
  try { return run(); } finally {
    asleep = false; const v = heavyState(state); v.next += seconds; if (v.due) v.due.at += seconds;
    for (const h of bigs(state)) { h.until += seconds; for (const k in h.big!.seen) h.big!.seen[k] += seconds; }
  }
}

// ---------- Erzählung ----------

export function taleState(state: GameState): TaleState { return (heavyState(state).tale ??= { queue: [], seen: {}, picks: {} }); }
/** Teil der Geschichte vormerken: jeder läuft höchstens einmal, die Oberfläche spielt ihn ab, sobald nichts offen ist */
function tell(state: GameState, id: TaleId, h: Hostile): void {
  const t = taleState(state), st = stationById(state, h.big!.at.station ?? '') ?? state.stations[0];
  if (!st || t.seen[id] || t.queue.some((q) => q.id === id)) return;
  t.queue.push({ id, s: { t: state.time, station: st.id, name: st.name, work: h.big!.work } });
}
/** nächster Teil; gilt damit als gesehen */
export function takeTale(state: GameState): { id: TaleId; s: TaleSeen } | null {
  const t = heavyState(state).tale, q = t?.queue.shift(); if (!t || !q) return null;
  t.seen[q.id] = q.s; return q;
}
/** Wahl in einer Szene: gilt einmal und wirkt auf das Spiel. Liefert den Satz für die Meldung */
export function talePick(state: GameState, id: TaleId, pick: string): string {
  const t = taleState(state), v = heavyState(state); if (t.picks[id]) return '';
  t.picks[id] = pick;
  const h = bigs(state).find((q) => q.big!.id === 'richtmass'), b = h?.big, st = stationById(state, t.seen[id]?.station ?? '') ?? state.stations[0];
  if (id === 'messung' && b) {
    if (pick === 'anruf') { b.purse = 1.5; b.work = Math.min(0.95, b.work + 0.1); return 'Kerra zahlt für die Richtmaß das Anderthalbfache.'; }
    if (pick === 'blenden') { b.slow = true; b.wing[0] += 2; return 'Die Vermessung dauert doppelt so lange. Zwei Jäger decken die Richtmaß.'; }
    b.scars = [...new Set<SysId>([...b.scars, 'schild'])]; return 'Der Takt ihres Schildgenerators ist bekannt.';
  }
  if (id === 'gemessen') {
    if (pick === 'schweissen') return 'Die Lagertore sind zu. Die Senkblei bekommt nur halb so viel.';
    if (st) for (let i = 1; i <= 2; i++) { const s = newShip(state, 'mamba', st); s.name = `Zhin ${i}`; state.ships.push(s); }
    return `Zhin 1 und Zhin 2 warten bei ${st?.name ?? 'der Station'}.`;
  }
  if (id === 'aufgehalten') {
    if (pick === 'antworten') { if (st) v.due = { at: state.time + 8 * 3600, station: st.id }; return 'HG-1 schickt jemanden nachsehen.'; }
    v.away.richtmass = Math.max(v.away.richtmass ?? 0, state.time + 16 * 3600); return 'HG-1 sucht die Richtmaß.';
  }
  return '';
}

// ---------- Auftauchen ----------

const isCargo = (s: Ship): boolean => { const r = SHIP_MAP[s.cls].role; return (r === 'trader' || r === 'miner') && !s.disabled; };
/** eigene Schiffe, mit denen man es stellen kann */
export const flyable = (state: GameState): Ship[] => state.ships.filter((s) => DUEL_CLS[s.cls] && !s.disabled);
/** Die Hegemonie zeigt sich erst, wenn es eine eigene Werft zu sehen gibt */
const pastChapter = (state: GameState, id: string): boolean => { const i = storyOf(state).findIndex((m) => m.id === id); return i >= 0 && (state.story?.index ?? 99) > i; };

const wingFor = (id: FoeId, level: number): Group => {
  const g = id === 'senkblei' ? squadOf(id) : FOES[id].group;
  return level <= 1 ? [0, 0, 0] : level === 2 ? [Math.min(2, g[0]), 0, 0] : level === 3 ? [g[0], 0, 0] : level === 4 ? [...FOES[id].group] : [g[0] + 2, g[1], g[2]];
};

/** Ziel und Ort für diesen Gegner in diesem Sektor; null, wenn es dort nichts zu holen gibt */
function placeFor(state: GameState, id: FoeId, sector: string, pick: number): Big['at'] | null {
  const sec = SECTOR_MAP[sector];
  if (!sec) return null;
  if (id === 'rate') {
    // dort, wo die meisten eigenen Schiffe hinwollen: Sprungtor, Handelsposten oder eigene Station (die eigenen Leute kommen
    // immer wieder heim, darum zählen sie halb, auch wenn gerade keiner fliegt)
    const to = (f: (p: Ship['path'][number]) => boolean) => state.ships.filter((s) => isCargo(s) && s.path.some((p) => p.sector === sector && f(p))).length, T = sec.tradeStation;
    const near = (x: number, z: number, d: number) => { const k = 1 - d / Math.max(d + 1, Math.hypot(x, z)); return { x: x * k, z: z * k }; };
    const spots: { n: number; at: Big['at'] }[] = [
      ...gatesOf(sector).map((g) => ({ n: to((p) => p.gateTo === g.to), at: { ...near(g.x, g.z, 14), gate: g.to } })),
      { n: to((p) => Math.hypot(p.x - T.x, p.z - T.z) < 12), at: near(T.x, T.z, 9) },
      ...state.stations.filter((q) => q.sector === sector).map((q) => ({ n: to((p) => Math.hypot(p.x - q.x, p.z - q.z) < 12) + 0.5 * state.ships.filter((s) => isCargo(s) && s.home === q.id).length, at: { ...near(q.x, q.z, 13), station: q.id, name: q.name } })),
    ];
    return spots.sort((p, q) => q.n - p.n)[0].at;
  }
  if (id === 'khaak') {
    const f = sec.fields.filter((q) => !q.legacy).map((q) => ({ q, n: state.ships.filter((s) => s.miningField === q.id).length })).sort((a, b) => b.n - a.n)[0];
    return f?.n ? { x: f.q.x, z: f.q.z, field: f.q.id } : null;
  }
  if (id === 'richtmass' || id === 'senkblei') {
    const st = state.stations.filter((q) => q.sector === sector).sort((a, b) => b.modules.length - a.modules.length)[0];
    if (!st) return null;
    const a = Math.atan2(-st.z, -st.x) + (pick - 0.5) * 2;
    return { x: st.x + Math.cos(a) * BERTH, z: st.z + Math.sin(a) * BERTH, station: st.id };
  }
  return { x: 0, z: 0 };
}

/** Großschiff erscheinen lassen: kommt durch ein Tor oder vom Sektorrand (feste Werte für Tests und Probe) */
export function spawnBig(state: GameState, id: FoeId, sector: string, o: { level?: number; at?: Big['at'] } = {}): Hostile | null {
  const v = heavyState(state), hs = hostileState(state);
  const at = o.at ?? placeFor(state, id, sector, hash(v.n, state.seed ^ 0x2b1d)); if (!at) return null;
  v.n++; v.last = id;
  const min = id === 'senkblei' ? 2 : 1, level = Math.max(min, Math.min(5, o.level ?? 1 + Math.floor(v.won / 2))) as Big['level'];
  const gates = gatesOf(sector).filter((g) => g.to !== at.gate), g = gates[Math.floor(hash(v.n, state.seed ^ 0x77e1) * gates.length)];
  const a = Math.atan2(at.z, at.x) || hash(v.n, 5) * 6.28, from = g ? { x: g.x, z: g.z } : { x: Math.cos(a) * 160, z: Math.sin(a) * 160 };
  const wing = wingFor(id, level), power = Math.round(BIG_POWER[id] * (1 + 0.14 * (level - 1)) + (wing[0] + wing[1] * 1.5 + wing[2] * 3) * 55);
  const h: Hostile = {
    id: state.nextId++, foe: id === 'xenon' ? 'xenon' : id === 'khaak' ? 'khaak' : id === 'rate' ? 'pirates' : 'heg', sector, x: from.x, z: from.z, heading: Math.atan2(at.z - from.z, at.x - from.x),
    path: [{ sector, x: at.x, z: at.z }], n: 1, power, phase: 'hunt', until: state.time + STAY[id], replan: 0,
    big: { id, level, scars: [], wing, at, work: 0, tick: 0, took: 0, goods: {}, hits: 0, seen: {} },
  };
  hs.list.push(h);
  const st = at.station ? stationById(state, at.station)?.name : '', S = secName(sector);
  log(state, {
    rate: `Letzte Rate in ${S}: Kantor hält auf ${spot(at, 'den')} zu. Er wird Zoll verlangen.`,
    xenon: `Xenon P in ${S}: ein einzelnes Schiff, keine Kennung. Frachter und Miner dort sind in Gefahr.`,
    khaak: `Kha’ak in ${S}: Knistern auf allen Kanälen. Eine Korvette fliegt ein Rohstofffeld an.`,
    richtmass: `Unbekannte Korvette in ${S}. Sie sendet nichts und hält auf ${st} zu.`,
    senkblei: `Fregatte Senkblei in ${S}, 420 Meter. Ihr Kurs führt zu ${st}.`,
  }[id], 'warn', true, linkOf(h));
  normalSpeed(state);
  return h;
}

/** je Schritt: Ist es Zeit für ein Großschiff? Immer nur eines zugleich */
export function stepBigSpawn(state: GameState): void {
  const v = heavyState(state);
  if (asleep || bigs(state).length) return;
  if (v.due && state.time >= v.due.at) {
    const st = stationById(state, v.due.station); v.due = undefined; v.next = state.time + BIG_GAP[1];
    if (st) { const a = Math.atan2(-st.z, -st.x) + 0.6; spawnBig(state, 'senkblei', st.sector, { at: { x: st.x + Math.cos(a) * BERTH, z: st.z + Math.sin(a) * BERTH, station: st.id } }); return; }
  }
  if (state.time < v.next) return;
  const r = (k: number) => hash(v.n * 17 + k, state.seed ^ Math.floor(state.time / 60));
  if ((state.story?.index ?? 99) < INCIDENT_CHAPTER) { v.next = state.time + 20 * 60; return; }
  const cargo = state.ships.filter(isCargo), armed = flyable(state).length > 0, secs = [...new Set(cargo.map((s) => s.sector))].filter((id) => SECTOR_MAP[id]);
  // ohne eigenes Kampfschiff kommt nur Kantor, und der nur halb so oft
  v.next = state.time + (BIG_GAP[0] + (BIG_GAP[1] - BIG_GAP[0]) * r(1)) * (armed ? 1 : 2);
  const opts: { id: FoeId; sector: string; w: number }[] = [];
  for (const s of secs) {
    const n = cargo.filter((q) => q.sector === s).length;
    if (cargo.length >= 3 && !s.startsWith('f-')) opts.push({ id: 'rate', sector: s, w: n });
    if (!armed) continue;
    opts.push({ id: 'xenon', sector: s, w: n * (s === 'ravine' ? 1.6 : 0.7) }, { id: 'khaak', sector: s, w: n * (s.startsWith('f-') ? 1.6 : 0.7) });
  }
  if (armed && pastChapter(state, 'yard')) for (const s of new Set(state.stations.map((q) => q.sector))) opts.push({ id: 'richtmass', sector: s, w: 3 });
  const can = opts.filter((q) => (v.away[q.id] ?? 0) < state.time && placeFor(state, q.id, q.sector, 0.5)), other = can.filter((q) => q.id !== v.last), list = other.length ? other : can;
  let x = r(2) * list.reduce((a, q) => a + q.w, 0);
  for (const q of list) if ((x -= q.w) <= 0) { spawnBig(state, q.id, q.sector); return; }
}

// ---------- was es auf der Karte tut ----------

/** eigene Kampfschiffe, die es auf Befehl angreifen und in Schussweite sind */
export const attackersAt = (state: GameState, h: Hostile): Ship[] => state.ships.filter((s) => SHIP_MAP[s.cls].combat && !s.disabled && hullOf(s) > 0 && !s.repair && s.combat?.kind === 'attack' && s.combat.hostile === h.id && s.sector === h.sector && Math.hypot(s.x - h.x, s.z - h.z) <= FIGHT_R);

const value = (ware: string, n: number): number => n * (WARES[ware]?.price.avg ?? 0);
function leaveBy(h: Hostile): void {
  const g = [...gatesOf(h.sector)].sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0], k = 175 / Math.max(1, Math.hypot(h.x, h.z));
  h.path = [{ sector: h.sector, x: g ? g.x : h.x * k, z: g ? g.z : h.z * k }];
}
/** zieht ab (durch das nächste Tor) */
export function sendAway(h: Hostile): void { h.phase = 'leave'; h.fighting = false; h.big!.free = false; leaveBy(h); }

function act(state: GameState, h: Hostile, dt: number): void {
  const b = h.big!, S = secName(h.sector);
  b.tick -= dt;
  if (b.id === 'rate') {
    if (b.tick > 0) return;
    b.tick = 2;
    for (const s of state.ships) {
      if (!isCargo(s) || s.sector !== h.sector || !s.path.length || Math.hypot(s.x - h.x, s.z - h.z) > TOLL.r || state.time - (b.seen[s.id] ?? -1e9) < TOLL.again) continue;
      const want = Math.round(Math.max(TOLL.min, Math.min(TOLL.max, s.cargo ? value(s.cargo.ware, s.cargo.amount) * TOLL.share : 0)) / 10) * 10, pay = Math.min(want, Math.max(0, Math.floor(state.credits)));
      b.seen[s.id] = state.time; if (pay <= 0) continue;
      b.took += pay; b.hits++;
      book(state, -pay, 'other', `Zoll an die Letzte Rate: ${s.name}`, { kind: 'ship', id: s.id });
      log(state, `Kantor kassiert ${pay.toLocaleString('de-DE')} Cr Zoll von ${s.name}.${b.hits === 1 ? ' „Quittung gibt es keine.“' : ''}`, 'warn', b.hits === 1, linkOf(h));
    }
  } else if (b.id === 'xenon') {
    if (b.tick > 0) return;
    const t = b.hits >= PREY.max ? undefined : state.ships.filter((s) => isCargo(s) && s.sector === h.sector && !b.seen[s.id]).sort((p, q) => Math.hypot(p.x - h.x, p.z - h.z) - Math.hypot(q.x - h.x, q.z - h.z))[0];
    h.target = t?.id;
    if (!t) { if (!h.path.length) { const a = hash(h.id, Math.floor(state.time / 60)) * 6.28; h.path = [{ sector: h.sector, x: Math.cos(a) * 90, z: Math.sin(a) * 90 }]; } moveAlong(h, BIG_SPEED.xenon * 0.7, dt); return; }
    h.path = [{ sector: h.sector, x: t.x, z: t.z }]; moveAlong(h, BIG_SPEED.xenon * 1.7, dt);
    if (Math.hypot(t.x - h.x, t.z - h.z) > 3) return;
    if (!b.hits) normalSpeed(state);
    b.seen[t.id] = state.time; b.hits++; b.tick = PREY.pause; if (b.hits >= PREY.max) h.until = Math.min(h.until, state.time + 20 * 60); h.target = undefined; h.path = [];
    emit({ type: 'boom', sector: h.sector, x: t.x, z: t.z, big: true });
    const big = SHIP_MAP[t.cls].size === 'L' || SHIP_MAP[t.cls].size === 'XL';
    let lost = '';
    if (t.cargo) { const n = t.cargo.amount * 0.6; b.took += value(t.cargo.ware, n); lost = `, ${Math.round(n).toLocaleString('de-DE')} ${WARES[t.cargo.ware].name} verloren`; t.cargo.amount -= n; }
    if (big) disableShip(state, t, `wurde vom Xenon P zusammengeschossen${lost}`);
    else { t.hp = Math.min(hullOf(t), 0.35); log(state, `Xenon P trifft ${t.name} in ${S}${lost}. Das Schiff fliegt noch, muss aber repariert werden.`, 'bad', true, linkOf(h)); }
  } else if (b.id === 'khaak') {
    // springt im Feld umher; der Vorrat schwindet schneller, als er nachwächst
    if (b.at.field && state.start) { const fs = (state.fieldStock ??= {}); fs[b.at.field] = Math.max(0, (fs[b.at.field] ?? 1) - (0.75 * dt) / 3600); }
    if (b.tick > 0) return;
    b.tick = 45;
    // wird es angegriffen, bleibt es, wo es ist
    if (state.ships.some((s) => s.combat?.kind === 'attack' && s.combat.hostile === h.id && s.sector === h.sector && Math.hypot(s.x - h.x, s.z - h.z) < 40)) return;
    const a = hash(h.id, Math.floor(state.time)) * 6.28, d = 4 + 9 * hash(Math.floor(state.time), h.id); h.heading = a + 1.57; h.x = b.at.x + Math.cos(a) * d; h.z = b.at.z + Math.sin(a) * d;
    const t = state.ships.find((s) => isCargo(s) && s.phase === 'mining' && s.miningField === b.at.field && s.sector === h.sector && state.time - (b.seen[s.id] ?? -1e9) > 25 * 60);
    if (!t) return;
    b.seen[t.id] = state.time; b.hits++; if (t.cargo) { b.took += value(t.cargo.ware, t.cargo.amount * 0.5); t.cargo.amount *= 0.5; } t.hp = Math.max(0.3, hullOf(t) - 0.25);
    log(state, `Kha’ak-Strahl streift ${t.name} im Feld in ${S}: die halbe Ladung ist weg.`, 'bad', b.hits === 1, linkOf(h));
  } else if (b.id === 'richtmass') {
    const st = stationById(state, b.at.station ?? '');
    if (b.run) {
      moveAlong(h, BIG_SPEED.richtmass * 0.42, dt); if (h.path.length) return;
      surveyDone(state, h); hostileState(state).list.splice(hostileState(state).list.indexOf(h), 1); return;
    }
    if (!st) { sendAway(h); return; }
    h.heading = Math.atan2(st.z - h.z, st.x - h.x); b.work = Math.min(1, b.work + (dt / SURVEY) * (b.slow ? 0.5 : 1));
    if (b.work < 1) return;
    b.run = true; leaveBy(h); normalSpeed(state);
    log(state, `Die Richtmaß hat ${st.name} vermessen und nimmt Kurs auf das nächste Tor. Kommt sie durch, sind die Daten weg.`, 'warn', true, linkOf(h));
  } else {
    const st = stationById(state, b.at.station ?? ''); if (!st) { sendAway(h); return; }
    h.heading = Math.atan2(st.z - h.z, st.x - h.x);
    if (b.tick > 0) return;
    b.tick = 20 * 60;
    const v = heavyState(state), top = Object.entries(st.inventory).filter(([w, n]) => n >= 20 && WARES[w]).sort((p, q) => value(q[0], q[1]) - value(p[0], p[1])).slice(0, 2), txt: string[] = [];
    for (const [w, n] of top) { const k = Math.floor(n * SEIZE * (v.tale?.picks.gemessen === 'schweissen' ? 0.5 : 1)); if (!k) continue; addWare(st, w, -k); b.goods[w] = (b.goods[w] ?? 0) + k; b.took += value(w, k); txt.push(`${k.toLocaleString('de-DE')} ${WARES[w].name}`); }
    if (txt.length) { b.hits++; log(state, `Senkblei beschlagnahmt in ${st.name}: ${txt.join(' und ')}. Eine Quittung liegt bei.`, 'bad', true, linkOf(h)); }
  }
}
/** Sie ist mit den Maßen durch: die Senkblei macht sich auf den Weg */
function surveyDone(state: GameState, h: Hostile): void {
  const v = heavyState(state), st = stationById(state, h.big!.at.station ?? ''); if (!st) return;
  v.due = { at: state.time + (2 + 2 * hash(h.id, state.seed)) * 3600, station: st.id };
  tell(state, 'gemessen', h);
  log(state, `Die Richtmaß ist mit den Maßen von ${st.name} durchs Tor. Auf Kanal 9 fällt zum ersten Mal ein anderer Name: Senkblei.`, 'bad', true, { kind: 'station', id: st.id });
}

/** ein Großschiff einen Takt weiterführen */
export function stepBig(state: GameState, h: Hostile, dt: number): void {
  if (asleep) return;
  const b = h.big!, list = hostileState(state).list;
  if (h.phase === 'leave') { if (moveAlong(h, BIG_SPEED[b.id] * 1.3, dt) || !h.path.length) { const i = list.indexOf(h); if (i >= 0) list.splice(i, 1); } return; }
  // eigene Schiffe in Schussweite: Zeit auf normal, der Spieler entscheidet
  const near = attackersAt(state, h);
  if (near.length && !b.met) { b.met = true; normalSpeed(state); log(state, `${near.map((s) => s.name).join(', ')} in Schussweite: ${bigName(b.id)}. Selbst fliegen oder die Kapitäne kämpfen lassen?`, 'warn', true, linkOf(h)); }
  if (!near.length) { b.met = undefined; b.free = undefined; }
  if (h.fighting) return;
  if (hostileHp(h) < h.power) h.hp = Math.min(h.power, hostileHp(h) + (h.power * dt) / (150 * 60));
  if (h.phase === 'hunt') {
    if (near.length) return;
    moveAlong(h, BIG_SPEED[b.id], dt);
    if (h.path.length) return;
    h.phase = 'attack'; b.tick = b.id === 'senkblei' ? 6 * 60 : 0;
    if (b.id === 'richtmass') tell(state, 'messung', h); else if (b.id === 'senkblei') tell(state, 'depot', h);
    const st = stationById(state, b.at.station ?? '')?.name ?? '';
    log(state, { rate: `Kantor liegt vor ${spot(b.at, 'dem')}. Jeder Frachter zahlt, solange er dort liegt.`, xenon: `Der Xenon P sucht in ${secName(h.sector)} nach Zielen.`, khaak: 'Die Kha’ak-Korvette liegt im Feld. Der Vorrat schwindet, solange sie dort ist.', richtmass: `Die Richtmaß liegt fünfzehn Kilometer vor ${st} und tastet sie mit Messstrahlen ab.`, senkblei: `Die Senkblei liegt vor ${st}. In sechs Minuten holt sie die erste Ladung.` }[b.id], 'warn', true, linkOf(h));
    return;
  }
  if (state.time >= h.until && !b.run) { const S = secName(h.sector); log(state, { rate: `Kantor hat genug: Die Letzte Rate verlässt ${S}${b.took ? ` mit ${b.took.toLocaleString('de-DE')} Cr Zoll` : ''}.`, xenon: `Der Xenon P verlässt ${S}.`, khaak: `Die Kha’ak-Korvette ist aus ${S} verschwunden.`, richtmass: `Die Richtmaß verlässt ${S}.`, senkblei: `Die Senkblei legt ab${b.took ? `, mit Ware für ${Math.round(b.took).toLocaleString('de-DE')} Cr` : ''}.` }[b.id], 'info', true, { kind: 'sector', id: h.sector }); sendAway(h); return; }
  act(state, h, dt);
}

/** was es gerade tut (Karte, Lagewand) */
export function bigDoing(state: GameState, h: Hostile): string {
  const b = h.big!, st = stationById(state, b.at.station ?? '')?.name ?? 'die Station', t = h.target ? state.ships.find((s) => s.id === h.target)?.name : '';
  if (h.phase === 'leave') return 'zieht ab';
  if (h.fighting) return `im Gefecht, Hülle ${Math.round((hostileHp(h) / h.power) * 100)} %`;
  if (h.phase === 'hunt') return { rate: `hält auf ${spot(b.at, 'den')} zu`, xenon: 'fliegt ein', khaak: 'fliegt ein Rohstofffeld an', richtmass: `hält auf ${st} zu`, senkblei: `hält auf ${st} zu` }[b.id];
  return { rate: `kassiert Zoll vor ${spot(b.at, 'dem')}${b.took ? `, bisher ${b.took.toLocaleString('de-DE')} Cr` : ''}`, xenon: t ? `jagt ${t}` : 'sucht nach Zielen', khaak: `leert ein Feld${b.at.field && state.start ? `, noch ${Math.round((state.fieldStock?.[b.at.field] ?? 1) * 100)} % Vorrat` : ''}`, richtmass: b.run ? 'flieht mit den Daten zum Tor' : `vermisst ${st}, ${Math.round(b.work * 100)} %`, senkblei: `beschlagnahmt Ware in ${st}` }[b.id];
}

// ---------- Umgang mit ihm ----------

type Res = { ok: boolean; msg: string };
/** Ablöse, für die Kantor abzieht */
export const ransomOf = (h: Hostile): number => Math.round((18_000 * h.big!.level + h.big!.took * 0.5) / 1000) * 1000;
export function payOff(state: GameState, id: number): Res {
  const h = bigById(state, id); if (!h || h.big!.id !== 'rate' || h.phase === 'leave') return { ok: false, msg: 'Er ist schon weg.' };
  const n = ransomOf(h); if (state.credits < n) return { ok: false, msg: 'So viel Geld ist nicht da.' };
  book(state, -n, 'other', 'Ablöse an Bo Kantor', { kind: 'sector', id: h.sector });
  heavyState(state).away.rate = state.time + 8 * 3600; sendAway(h);
  log(state, `Bo Kantor hat ${n.toLocaleString('de-DE')} Cr bekommen und zieht ab. „Ein Vergnügen, mit euch Geschäfte zu machen.“`, 'info', false, { kind: 'sector', id: h.sector });
  return { ok: true, msg: 'Kantor zieht ab und lässt sich vorerst nicht mehr blicken.' };
}
/** Kapitäne kämpfen allein (Abrechnung auf der Karte) */
export function freeFire(state: GameState, id: number): Res {
  const h = bigById(state, id), a = h ? attackersAt(state, h) : []; if (!h || !a.length) return { ok: false, msg: 'Kein Kampfschiff in Schussweite.' };
  h.big!.free = true; return { ok: true, msg: `${a.map((s) => s.name).join(', ')}: Feuer frei.` };
}

/** Was die übrigen eigenen Kampfschiffe an Begleitung binden: S einen Jäger, M ein Boot oder zwei Jäger, L alles */
export function bindWings(wing: Group, helpers: Ship[]): { left: Group; bound: number } {
  const w: Group = [...wing], n0 = w[0] + w[1] + w[2];
  for (const s of helpers) {
    const z = SHIP_MAP[s.cls].size;
    if (z === 'L' || z === 'XL') { w[0] = w[1] = w[2] = 0; break; }
    if (z === 'M' && w[2]) w[2]--; else for (let k = 0; k < (z === 'M' ? 2 : 1); k++) { if (w[0]) w[0]--; else if (w[1]) w[1]--; }
  }
  return { left: w, bound: n0 - w[0] - w[1] - w[2] };
}
/** Aufstellung, wenn dieses Schiff die Führung übernimmt */
export function lineUp(state: GameState, h: Hostile, me: Ship): { ally: Ship | undefined; helpers: Ship[]; left: Group; bound: number; odds: ReturnType<typeof oddsOf> } {
  const near = attackersAt(state, h).filter((s) => s !== me), ally = near.filter((s) => s.prize).sort((p, q) => SHIP_MAP[q.cls].combat!.power * hullOf(q) - SHIP_MAP[p.cls].combat!.power * hullOf(p))[0], helpers = near.filter((s) => s !== ally);
  const { left, bound } = bindWings(h.big!.wing, helpers), n = left[0] + left[1] * 1.5 + left[2] * 3;
  return { ally, helpers, left, bound, odds: oddsOf(DUEL_CLS[me.cls] ?? 'dragon', h.big!.id, n >= 4 ? GROUP : 0, !!ally) };
}
const NAMES_OF = (g: Group, id: FoeId): string => [FOES[id].wing, FOES[id].bomber, FOES[id].boot].map((W, i) => [g[i], W] as const).filter(([n]) => n).map(([n, W]) => `${n} ${n > 1 || W.kind === 'jaeger' ? W.plural : W.name}`).join(', ');
export const wingText = NAMES_OF;

/** alles, was das Schwere Gefecht über die Lage wissen muss */
export function duelWorld(state: GameState, h: Hostile, me: Ship): DuelWorld {
  const b = h.big!, v = heavyState(state), L = lineUp(state, h, me), ship = DUEL_CLS[me.cls], scene = b.id === 'richtmass' && b.run && canScene(ship, 'tor') ? 'tor' : 'offen';
  const ally: Prize | null = L.ally ? { id: L.ally.prize!.id, hull: hullOf(L.ally), xp: L.ally.prize!.xp } : null, hull = hullOf(me), ids = { me: me.id, ally: L.ally?.id, helpers: L.helpers.map((s) => s.id) };
  return {
    ship, shipName: me.name, past: v.past, odds: L.odds, ally, captain: L.ally?.prize!.captain ?? 'steuer', debts: v.debts.filter((q) => q !== b.id),
    room: b.id in PRIZES && !state.ships.some((s) => s.prize?.id === b.id) && state.stations.length > 0,
    place: secName(h.sector), note: L.bound ? `${L.helpers.map((s) => s.name).join(', ')} ${L.helpers.length === 1 ? 'bindet' : 'binden'} ${L.bound === 1 ? 'einen' : L.bound} Begleiter.` : '',
    setup: {
      foe: b.id, scene, foeHull: hostileHp(h) / h.power, foeScars: b.scars, ...(b.torps !== undefined ? { foeTorps: b.torps } : {}), wing: L.left[0], bombers: L.left[1], boots: L.left[2],
      carry: { hull, sys: { bug: 1, turmL: 1, turmR: 1, antrieb: 1, schild: 1 }, kits: 2, mis: 1, torp: ship === 'dragon' ? 5 : 0, hurt: [false, false, false, false] },
    },
    done: (r) => settleBig(state, h.id, ids, r),
  };
}

// ---------- Folgen ----------

const cr = (n: number): string => `${Math.round(n).toLocaleString('de-DE')} Cr`;
/** Geld und Ware, die er mitgenommen hatte, kommen zurück */
function recover(state: GameState, h: Hostile): [string, string][] {
  const b = h.big!, out: [string, string][] = [];
  if (b.id === 'rate' && b.took) { book(state, b.took, 'other', 'Zollkasse der Letzten Rate', { kind: 'sector', id: h.sector }); out.push(['Zollkasse', `${cr(b.took)} zurück, abgezählt und mit Namen versehen`]); }
  const st = stationById(state, b.at.station ?? '') ?? state.stations[0], back: string[] = [];
  if (st) for (const [w, n] of Object.entries(b.goods)) { const k = Math.min(n, Math.floor(freeUnits(st, w))); if (k > 0) { addWare(st, w, k); back.push(`${k.toLocaleString('de-DE')} ${WARES[w].name}`); } }
  if (back.length) out.push(['Beschlagnahmte Ware', `${back.join(', ')} wieder in ${st!.name}`]);
  b.took = 0; b.goods = {};
  return out;
}
function drop(state: GameState, h: Hostile): void { const l = hostileState(state).list, i = l.indexOf(h); if (i >= 0) l.splice(i, 1); h.fighting = false; }
export function bountyOf(h: Hostile): number { return Math.round((BIG_BOUNTY[h.big!.id] * (h.big!.purse ?? 1) * (1 + 0.2 * (h.big!.level - 1))) / 1000) * 1000; }
/** besiegt: Kopfgeld, Dank der Familie, Rückgabe */
function beaten(state: GameState, h: Hostile, share: number): [string, string][] {
  const v = heavyState(state), n = Math.round(bountyOf(h) * share), fac = SECTOR_MAP[h.sector]?.faction, out: [string, string][] = [];
  v.won++;
  if (h.big!.id === 'richtmass') tell(state, 'aufgehalten', h); else if (h.big!.id === 'senkblei') tell(state, 'depotfrei', h);
  if (n) { book(state, n, 'reward', `Kopfgeld: ${bigName(h.big!.id)}`, { kind: 'sector', id: h.sector }); out.push(['Kopfgeld', cr(n)]); }
  if (fac && state.rep[fac] < 30) { state.rep[fac] = Math.min(30, state.rep[fac] + 1); out.push(['Ruf', `+1 in ${secName(h.sector)}`]); }
  return [...out, ...recover(state, h)];
}
/** auf der Karte zerstört (battle.ts): Kopfgeld und Wrack, aber kein Beuteschiff */
export function bigDown(state: GameState, h: Hostile, by: string): void {
  drop(state, h); emit({ type: 'boom', sector: h.sector, x: h.x, z: h.z, big: true });
  addWreck(state, h.sector, h.x, h.z, bigName(h.big!.id), BIG_SCRAP[h.big!.id]);
  const L = beaten(state, h, 1);
  log(state, `${theBig(h.big!.id, true)} ist zerstört${by ? ` (${by})` : ''}. ${L.map(([a, t]) => `${a}: ${t}`).join('. ')}.`, 'good', true, { kind: 'sector', id: h.sector });
}
/** Bauteile eines ausgeschlachteten Schiffs für die eigene Werft; ohne Werft bleibt der Rumpf als Wrack liegen */
function breakUp(state: GameState, h: Hostile): string {
  const yard = state.stations.filter(hasYard).sort((p, q) => Number(q.sector === h.sector) - Number(p.sector === h.sector))[0], M = SHIP_MAP[PRIZE_CLS[h.big!.id as PrizeId]].materials;
  if (!yard) { addWreck(state, h.sector, h.x, h.z, bigName(h.big!.id), BIG_SCRAP[h.big!.id]); return 'Ohne eigene Werft bleibt der Rumpf hier liegen. Er lässt sich bergen.'; }
  const got: string[] = [];
  for (const [w, n] of Object.entries(M)) { if (w === 'energycells') continue; const k = Math.min(Math.round(n * 0.4), Math.floor(freeUnits(yard, w))); if (k > 0) { addWare(yard, w, k); got.push(`${k.toLocaleString('de-DE')} ${WARES[w].name}`); } }
  return got.length ? `${yard.name}: ${got.join(', ')}` : `${yard.name} hat keinen Platz für die Bauteile.`;
}

/** Ergebnis des selbst geflogenen Gefechts eintragen; Zeilen für die Auswertung */
export function settleBig(state: GameState, id: number, ids: { me: string; ally?: string; helpers: string[] }, r: DuelReport): [string, string][] {
  const h = bigById(state, id), v = heavyState(state), me = state.ships.find((s) => s.id === ids.me), ally = state.ships.find((s) => s.id === ids.ally), out: [string, string][] = [];
  v.past = r.past;
  if (r.paid) v.debts = v.debts.filter((q) => q !== r.paid);
  if (!h) return out;
  const b = h.big!, S = secName(h.sector), hold = (s: Ship) => { s.combat = s.home ? { kind: 'guard', station: s.home } : { kind: 'move', sector: s.sector, x: s.x, z: s.z }; s.engage = undefined; s.path = []; s.timer = 0; if (hullOf(s) < 0.95 && s.home) s.repair = true; };
  // eigene Schiffe
  if (ally?.prize && r.ally) { ally.prize.xp++; if (r.ally.lost) shipDown(state, ally, h); else ally.hp = Math.max(0.05, Math.min(1, r.ally.hull)); }
  if (me) {
    if (r.how === 'verloren') { out.push(SHIP_MAP[me.cls].size === 'L' ? [me.name, `treibt kampfunfähig in ${S} und wartet auf den Schlepper`] : [me.name, `ist in ${S} zerstört worden, das Wrack lässt sich bergen`]); shipDown(state, me, h); }
    else { me.hp = Math.max(0.05, Math.min(1, r.hull)); if (me.hp >= 1) me.hp = undefined; out.push([me.name, me.hp !== undefined && me.hp < 0.95 ? `${Math.round(me.hp * 100)} % Hülle, Reparatur ${stationById(state, me.home) ? `in ${stationById(state, me.home)!.name} aus Hüllenteilen` : 'braucht eine Heimatstation'}` : 'ohne Schäden']); }
  }
  // alle Beteiligten fliegen nach Hause, Beschädigte in die Reparatur
  for (const q of [me, ally, ...ids.helpers.map((k) => state.ships.find((s) => s.id === k))]) if (q && state.ships.includes(q) && !q.disabled) hold(q);
  // Der Gegner nimmt seine Schäden mit
  h.hp = Math.max(1, h.power * r.foe.hull); b.scars = r.foe.scars; b.torps = r.foe.torps; b.free = false; h.fighting = false;
  for (let k = Math.min(r.wings, 20); k > 0; k--) { if (b.wing[0]) b.wing[0]--; else if (b.wing[1]) b.wing[1]--; else if (b.wing[2]) b.wing[2]--; }
  if (r.how === 'abgebrochen' || r.how === 'verloren') {
    b.met = undefined;
    log(state, `${r.how === 'verloren' ? `Gefecht verloren: ${theBig(b.id, true)}` : `Abgedreht: ${theBig(b.id, true)}`} bleibt in ${S}, mit ${Math.round(r.foe.hull * 100)} % Hülle.`, r.how === 'verloren' ? 'bad' : 'info', false, linkOf(h));
    out.push([bigName(b.id), `bleibt in ${S}, Hülle ${Math.round(r.foe.hull * 100)} %`]);
    return out;
  }
  if (r.through || r.how === 'entkommen') {
    drop(state, h);
    if (b.id === 'richtmass' && b.run) { surveyDone(state, h); out.push(['Die Maße deiner Station', 'sind mit ihr entkommen. Die Senkblei wird kommen']); }
    else { v.won++; v.away[b.id] = state.time + 6 * 3600; if (b.id === 'richtmass') { tell(state, 'abgebrochen', h); out.push(['Vermessung', `bei ${Math.round(b.work * 100)} % abgebrochen, die Daten sind wertlos`]); } else if (b.took && b.id === 'rate') out.push(['Zollkasse', `${cr(b.took)} sind mit ihm weg`]); log(state, `${theBig(b.id, true)} ist aus ${S} geflohen.`, 'good', true, { kind: 'sector', id: h.sector }); }
  } else if (r.how === 'loesegeld') {
    drop(state, h); v.won++; v.away.rate = state.time + 8 * 3600; const n = 25_000 * b.level;
    book(state, n, 'reward', 'Lösegeld von Bo Kantor', { kind: 'sector', id: h.sector }); out.push(['Lösegeld', cr(n)], ...recover(state, h));
    log(state, `Kantor hat sich freigekauft und verlässt ${S}.`, 'good', true, { kind: 'sector', id: h.sector });
  } else {
    drop(state, h);
    if (r.how === 'zerstoert') { addWreck(state, h.sector, h.x, h.z, bigName(b.id), BIG_SCRAP[b.id]); out.push(...beaten(state, h, 1), ['Wrack', `${BIG_SCRAP[b.id].toLocaleString('de-DE')} Hüllenteile Schrott, auf der Karte zu bergen`]); }
    else {
      out.push(...beaten(state, h, r.deal === 'frei' ? 0 : 1));
      if (r.deal === 'prise' && b.id in PRIZES) { const p = capture(state, h, b.id as PrizeId, r.captain ?? 'steuer', me); if (p) out.unshift([`Beuteschiff: ${p.name}`, `steht jetzt in deiner Flotte und fliegt zur Reparatur nach ${stationById(state, p.home)?.name ?? 'Hause'}`]); }
      else if (r.deal === 'frei' && b.id in PRIZES) { if (!v.debts.includes(b.id as PrizeId)) v.debts.push(b.id as PrizeId); v.away[b.id] = state.time + 12 * 3600; }
      else if (b.id in PRIZES) out.push(['Ausgeschlachtet', breakUp(state, h)]);
    }
    if (b.id === 'richtmass') out.push(['Vermessung', 'Die Aufzeichnungen sind bei uns gelandet. Niemand kommt nach.']);
    log(state, `${theBig(b.id, true)} ist besiegt${me ? ` (${me.name})` : ''}. ${out.filter(([a]) => /Kopfgeld|Beuteschiff|Zollkasse|Ware/.test(a)).map(([a, t]) => `${a}: ${t}`).join('. ')}`.replace(/([^.])$/, '$1.'), 'good', true, { kind: 'sector', id: h.sector });
  }
  return out;
}
/** schwere eigene Schiffe, mit denen man sich anschleichen kann */
export const canSneak = (s: Ship): boolean => isOwnId(DUEL_CLS[s.cls] ?? '');
const SNEAK_FOE: Partial<Record<FoeId, 'korvette' | 'fregatte'>> = { richtmass: 'korvette', senkblei: 'fregatte' };
/** Lage für die Stille Fahrt: dieses Schiff führt, bis zu zwei weitere schwere Schiffe in Schussweite fahren mit */
export function stilleLage(state: GameState, h: Hostile, me: Ship): StilleCfg | null {
  const cls = SNEAK_FOE[h.big!.id]; if (!cls || !canSneak(me)) return null;
  const b = h.big!, more = attackersAt(state, h).filter((s) => s !== me && canSneak(s) && !s.prize).slice(0, 2), all = [me, ...more], n = b.wing[0] + b.wing[1] + b.wing[2] * 2, skies = ['tief', 'schleier', 'mond', 'eis', 'glut', 'riese'] as const, k = [...h.sector].reduce((a, c) => a + c.charCodeAt(0), 0);
  return { mission: 'lage', squad: all.map((s) => DUEL_CLS[s.cls] as OwnId), lage: { names: all.map((s) => s.name), hulls: all.map(hullOf), foe: { cls, name: bigName(b.id), hull: hostileHp(h) / h.power, scars: b.scars }, guards: Math.min(3, Math.ceil(n / 2)), sky: skies[k % skies.length], place: secName(h.sector), after: (r) => settleOthers(state, h, more.map((s) => s.id), r) } };
}
/** Stille Fahrt mit mehreren echten Schiffen: Schäden und Verluste der Begleiter eintragen */
export function settleOthers(state: GameState, h: Hostile, ids: string[], r: { hull: number; lost: boolean }[]): [string, string][] {
  const out: [string, string][] = [];
  ids.forEach((k, i) => { const s = state.ships.find((q) => q.id === k), q = r[i]; if (!s || !q) return; if (q.lost) { out.push([s.name, SHIP_MAP[s.cls].size === 'L' ? 'treibt kampfunfähig und wartet auf den Schlepper' : 'ist zerstört worden, das Wrack lässt sich bergen']); shipDown(state, s, h); return; } s.hp = q.hull >= 1 ? undefined : q.hull; if (q.hull < 0.95 && s.home) s.repair = true; out.push([s.name, `${Math.round(q.hull * 100)} % Hülle`]); });
  return out;
}
/** erobertes Schiff in die eigene Flotte übernehmen */
export function capture(state: GameState, h: { sector: string; x: number; z: number }, id: PrizeId, captain: Job, by?: Ship): Ship | null {
  const home = (by && stationById(state, by.home)) ?? state.stations[0]; if (!home) return null;
  const p = newShip(state, PRIZE_CLS[id], home, { sector: h.sector, x: h.x, z: h.z });
  p.name = PRIZES[id].name; p.hp = 0.45; p.prize = { id, captain, xp: 0 }; p.repair = true; p.status = `Fliegt zur Reparatur nach ${home.name}`;
  state.ships.push(p); return p;
}
