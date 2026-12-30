// Werften der Familien (neue Spiele): Auf jeder Helling liegt ein echtes Schiff mit echter Teileliste. Eingebaut wird nur, was im Lager
// der Werft liegt. Ist alles Nötige drin, läuft das Schiff vom Stapel und fliegt los: zur Streife (flotten.ts), zu einem Händler
// (haendler.ts) oder zu einem Käufer im Süden. Wer viele Teile geliefert hat, dessen Name steht im Schiff.
import { NPC_MAP, SECTOR_MAP, gatesOf, marketInfo, sektorKurz } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import { FLOTTE_SOLL, SOLL_REIHE, flottePlatz, stelleEin } from './flotten';
import { neuerHaendler } from './haendler';
import { makeNpc } from './npc';
import { schrottFuhre } from './npcEconomy';
import type { GameState, MarketWare } from './types';
import { emit, log, rand } from './util';

export type Zweck = 'flotte' | 'haendler' | 'ausfuhr';

export interface Bau {
  /** laufende Rumpfnummer der Werft */
  nr: number;
  cls: string;
  zweck: Zweck;
  /** Sektor, dessen Streife das Schiff bekommt */
  fuer?: string;
  seit: number;
  need: Record<string, number>;
  have: Record<string, number>;
  /** davon vom Spieler geliefert (Stück) */
  dein: Record<string, number>;
}
export interface Werft { bau?: Bau; /** Thronwerft: ein Zerstörer auf der zweiten, großen Helling */ gross?: Bau; pause: number; nr: number; gebaut: number }

/** Wer für wen baut; der Tkr-Handelsposten ist selbst eine Werft */
export const WERFTEN: Record<string, { nr: number; fuer: string[]; gross?: string }> = {
  'zhin-werft': { nr: 32, fuer: ['zhin', 'hoa'] },
  tkr: { nr: 117, fuer: ['tkr', 'ravine'] },
  'cascade-werft': { nr: 58, fuer: ['cascade'] },
  'rhy-werft': { nr: 204, fuer: ['rhy', 'ravine'] },
  'zyarth-werft': { nr: 311, fuer: ['zyarth'], gross: 'rattlesnake' },
};
export const istWerft = (key: string): boolean => !!WERFTEN[key];

/** Bauzeit bei vollem Lager (s) */
const ZEIT: Record<string, number> = { S: 25 * 60, M: 55 * 60, L: 30 * 3600, XL: 60 * 3600 };
/** Ohne diese Teile fliegt kein Schiff; alles andere ist Ausstattung und darf beim Stapellauf fehlen */
const PFLICHT = ['hullparts', 'energycells', 'engineparts', 'shieldcomponents', 'weaponscomponents'];
/** Anteil der Hüllenteile, der beim Zuschneiden als Schrott übrig bleibt */
const VERSCHNITT = 0.05;
/** Pause auf der Helling zwischen zwei Schiffen */
const PAUSE = 4 * 60;

export const bauzeit = (b: Bau): number => ZEIT[SHIP_MAP[b.cls].size];
/** Nötig für den Stapellauf? */
export const pflicht = (ware: string): boolean => PFLICHT.includes(ware);

/** Teileliste eines Schiffs an dieser Werft: nur, was sie auch einkauft; was sie sonst noch führt, kommt als Ausstattung in kleinen Mengen dazu */
function teile(key: string, cls: string): Record<string, number> {
  const buys = NPC_MAP[key]?.buys ?? ['hullparts', 'engineparts', 'energycells', 'claytronics', 'microchips', 'scanningarrays', 'siliconwafers'];
  const mat = SHIP_MAP[cls].materials, huelle = mat.hullparts ?? 100, need: Record<string, number> = {};
  const extra: Record<string, number> = { claytronics: huelle / 40, scanningarrays: huelle / 45, microchips: huelle / 30, siliconwafers: huelle / 12, smartchips: huelle / 12, dronecomponents: huelle / 90, plasmaconductors: huelle / 60, fieldcoils: huelle / 60, antimatterconverters: huelle / 18, metallicmicrolattice: huelle / 5, siliconcarbide: huelle / 80, computronicsubstrate: huelle / 260 };
  for (const w of buys) { const n = mat[w] ?? extra[w]; if (n) need[w] = Math.max(1, Math.round(n)); }
  return need;
}

/** Anteil fertig (0…1), nach Wert der eingebauten Teile */
export function fortschritt(b: Bau): number {
  let da = 0, alle = 0;
  for (const w in b.need) { const p = WARES[w].price.avg * (pflicht(w) ? 1 : 0.3); alle += b.need[w] * p; da += Math.min(b.need[w], b.have[w] ?? 0) * p; }
  return alle ? da / alle : 1;
}
/** Was noch eingebaut werden muss, abzüglich dessen, was schon im Lager der Werft liegt; das Dringendste zuerst */
export function fehlt(state: GameState, key: string, b: Bau): { ware: string; n: number; pflicht: boolean }[] {
  return Object.keys(b.need).map((ware) => ({ ware, n: Math.ceil(b.need[ware] - (b.have[ware] ?? 0) - (state.markets[key]?.[ware]?.stock ?? 0)), pflicht: pflicht(ware) }))
    .filter((x) => x.n > 0).sort((a, b) => Number(b.pflicht) - Number(a.pflicht) || b.n * WARES[b.ware].price.avg - a.n * WARES[a.ware].price.avg);
}
/** Anteil des Schiffs, der aus deinen Lieferungen stammt (0…1, nach Wert) */
export function deinAnteil(b: Bau): number {
  let d = 0, alle = 0;
  for (const w in b.need) { const p = WARES[w].price.avg; alle += b.need[w] * p; d += Math.min(b.need[w], b.dein[w] ?? 0) * p; }
  return alle ? d / alle : 0;
}

/** Was die Werft von einer Ware je Stunde verbaut, solange alles da ist */
export function verbaut(state: GameState, key: string, ware: string): number {
  const w = state.werften?.[key];
  return [w?.bau, w?.gross].reduce((a, b) => a + (b?.need[ware] ? (b.need[ware] * 3600) / (bauzeit(b) + PAUSE) : 0), 0);
}

export const werft = (state: GameState, key: string): Werft => ((state.werften ??= {})[key] ??= { pause: 0, nr: WERFTEN[key].nr, gebaut: 0 });

const beginne = (state: GameState, key: string, w: Werft, cls: string, zweck: Zweck, fuer?: string): Bau => ({ nr: w.nr++, cls, zweck, fuer, seit: state.time, need: teile(key, cls), have: {}, dein: {} });

/** Wofür als Nächstes gebaut wird: verlorene Schiffe ersetzen, dann Händler ausrüsten, sonst Aufträge aus dem Süden */
function neuerBau(state: GameState, key: string): Bau {
  const w = werft(state, key), def = WERFTEN[key];
  let cls = rand(state) < 0.5 ? 'tuatara' : 'mamba', zweck: Zweck = 'ausfuhr', fuer: string | undefined;
  const imBau = (sec: string, c: string): number => Object.values(state.werften ?? {}).filter((x) => x.bau?.fuer === sec && x.bau.cls === c).length;
  // Erst die eigenen Sektoren; steht ein anderer fast ohne Streife da, hilft jede Werft aus
  const fehlend = (l: string[], ab: number) => l.map((sec) => {
    const c = SOLL_REIHE(sec).find((x) => flottePlatz(state, sec, x) - imBau(sec, x) > 0), soll = Object.values(FLOTTE_SOLL[sec]).reduce((a, b) => a + b, 0);
    return c && { sec, c, leer: flottePlatz(state, sec) / soll };
  }).filter((x) => !!x).filter((x) => x.leer >= ab).sort((a, b) => b.leer - a.leer)[0];
  const luecke = fehlend(def.fuer, 0) ?? fehlend(Object.keys(FLOTTE_SOLL), 0.5);
  if (luecke) { cls = luecke.c; zweck = 'flotte'; fuer = luecke.sec; }
  else if ((state.haendlerWunsch ?? 0) > 0) { cls = 'boa'; zweck = 'haendler'; state.haendlerWunsch!--; }
  return beginne(state, key, w, cls, zweck, fuer);
}

/** Lieferung des Spielers an eine Werft: zählt für das Schiff, das gerade gebaut wird */
export function beitrag(state: GameState, key: string, ware: string, n: number): void {
  const w = state.werften?.[key];
  for (const b of [w?.bau, w?.gross]) if (b?.need[ware]) {
    const k = Math.min(n, Math.max(0, b.need[ware] - (b.dein[ware] ?? 0)));
    b.dein[ware] = (b.dein[ware] ?? 0) + k;
    n -= k;
  }
}

const TAKT = 10;
export function stepWerften(state: GameState, dt: number): void {
  if (!state.start) return;
  state.werftT = (state.werftT ?? 0) + dt;
  if (state.werftT < TAKT) return;
  const t = state.werftT;
  state.werftT = 0;
  for (const key of Object.keys(WERFTEN)) {
    const m = state.markets[key];
    if (!m) continue;
    const w = werft(state, key), def = WERFTEN[key];
    if (def.gross) { w.gross ??= beginne(state, key, w, def.gross, 'ausfuhr'); if (baue(state, m, w.gross, t)) { stapellauf(state, key, w, w.gross); w.gross = undefined; } }
    if (!w.bau) {
      if ((w.pause -= t) > 0) continue;
      w.bau = neuerBau(state, key);
      // Der erste Rumpf in Zhin stand beim Angriff schon halb fertig da
      if (w.gebaut === 0 && state.time < 60) for (const id in w.bau.need) w.bau.have[id] = Math.floor(w.bau.need[id] * (id === 'hullparts' ? 0.35 : 0.5));
    }
    if (baue(state, m, w.bau, t)) { const b = w.bau; w.bau = undefined; w.pause = PAUSE; stapellauf(state, key, w, b); }
  }
}

/** Teile einbauen, soweit sie da sind; true = das Schiff ist fertig */
function baue(state: GameState, m: Record<string, MarketWare>, b: Bau, t: number): boolean {
  const tempo = t / bauzeit(b);
  let fertig = true;
  for (const id in b.need) {
      const rest = b.need[id] - (b.have[id] ?? 0);
      if (rest <= 0) continue;
      const n = Math.min(rest, b.need[id] * tempo, m[id]?.stock ?? 0);
      if (n > 0) { m[id].stock -= n; b.have[id] = (b.have[id] ?? 0) + n; }
      if (pflicht(id) && b.need[id] - (b.have[id] ?? 0) > 0.01) fertig = false;
    }
    // Ausstattung hält den Stapellauf nicht auf, aber das Schiff wartet wenigstens die Bauzeit ab
  return fertig && state.time - b.seit >= bauzeit(b) * 0.8;
}

export const rumpfName = (key: string, b: Bau): string => `Rumpf ${b.nr}${key === 'zhin-werft' ? '' : ` (${SECTOR_MAP[marketInfo(key).sector].name.split(/['’ ]/)[0]})`}`;

function stapellauf(state: GameState, key: string, w: Werft, b: Bau): void {
  const o = marketInfo(key), anteil = deinAnteil(b), c = SHIP_MAP[b.cls];
  w.gebaut++;
  schrottFuhre(state, o.sector, (b.need.hullparts ?? 0) * VERSCHNITT);
  emit({ type: 'stapellauf', key, sector: o.sector, x: o.x, z: o.z });
  if (b.zweck === 'flotte' && b.fuer) stelleEin(state, b.fuer, { cls: b.cls, name: `Rumpf ${b.nr}`, hp: 1, dein: anteil >= 0.25 || undefined }, { sector: o.sector, x: o.x, z: o.z });
  else if (b.zweck === 'haendler') neuerHaendler(state, { sector: o.sector, x: o.x, z: o.z });
  else {
    // Käufer im Süden: Das Schiff verlässt den Sektor durch das nächste Tor
    const g = gatesOf(o.sector)[0];
    const n = makeNpc(state, { sector: o.sector, kind: 'traffic', tx: g.x * 0.96, tz: g.z * 0.96 });
    n.x = o.x; n.z = o.z; n.exitX = g.x * 0.96; n.exitZ = g.z * 0.96;
    state.npcs.push(n);
  }
  if (anteil >= 0.25) {
    (state.rumpfbuch ??= []).push({ nr: b.nr, werft: key, cls: b.cls, zweck: b.zweck, fuer: b.fuer, t: state.time, anteil });
    if (state.rumpfbuch.length > 40) state.rumpfbuch.shift();
    log(state, `Rumpf ${b.nr} ist in ${sektorKurz(o.sector)} vom Stapel gelaufen (${c.name}). ${Math.round(anteil * 100)} % der Teile kamen von dir, dein Name steht innen am Schott.${b.fuer ? ` Er fliegt jetzt Streife in ${sektorKurz(b.fuer)}.` : ''}`, 'good', true, { kind: 'market', key });
  }
}
export { FLOTTE_SOLL };
