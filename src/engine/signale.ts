// Signale (neue Spiele): Dinge, die nicht auf der Karte stehen, bis jemand nachsieht. Ein Teil ist echt aus der Wirtschaft entstanden: Die Kisten
// eines überfallenen Händlers, die Rettungskapsel eines Streifenschiffs. In der Nähe eigener Schiffe und Stationen erscheint ein „?“; wer
// hinfliegt, erlebt eine Begegnung (data/begegnungen.ts) und entscheidet.
import { SECTOR_MAP, SECTOR_RADIUS, gatesOf, insideHex, sektorKurz } from '../data/sectors';
import { offen } from './guide';
import type { GameState, Ship } from './types';
import { log } from './util';

export type SignalArt = 'container' | 'havarie' | 'kapsel' | 'falle' | 'schmuggler' | 'logbuch' | 'ader' | 'boje' | 'spaeher' | 'fahrgast';
export interface Signal {
  id: number; sector: string; x: number; z: number; art: SignalArt; bis: number;
  /** Nah genug gewesen: Man weiß, was es ist */
  erkannt?: boolean;
  /** Verlorene Ladung bzw. verlorenes Schiff, aus dem das Signal entstanden ist */
  ware?: string; n?: number; name?: string; nach?: string;
}
export interface SignalState { list: Signal[]; uhr: number; zuletzt: SignalArt[]; erlebt: number; /** gefundene Seiten im Logbuch der „Morgenrot“ */ log: number; /** Minispiel, das aus einer Begegnung folgt */ spiel?: { game: 'pipes' | 'ore'; art: SignalArt; name?: string; sector: string; key?: string } }

/** So weit reicht die Ortung eigener Schiffe, Stationen und des selbst geflogenen Schiffs (km) */
const SICHT_SCHIFF = 45, SICHT_STATION = 70, SICHT_HAND = 75;
/** Aus dieser Nähe erkennt man, was es ist, und kann hinfunken (km) */
export const NAH = 5;
const JE_SEKTOR = 2, GESAMT = 5;
const ERSTES = 4 * 60, ABSTAND = 7 * 60;

export const signalState = (state: GameState): SignalState => (state.signale ??= { list: [], uhr: ERSTES, zuletzt: [], erlebt: 0, log: 0 });
const zufall = (state: GameState, k: number): number => { const x = Math.sin((state.nextId * 7 + k) * 12.9898 + (state.seed % 997) * 3.7 + Math.floor(state.time / 60) * 0.713) * 43758.5453; return x - Math.floor(x); };

/** Freier Platz: weit genug weg von Stationen, Toren und Rand */
function platz(state: GameState, sec: string, um: { x: number; z: number }, von: number, bis: number): { x: number; z: number } | null {
  const s = SECTOR_MAP[sec], weg = [s.tradeStation, ...s.npcStations, ...gatesOf(sec), ...state.stations.filter((x) => x.sector === sec)];
  for (let i = 0; i < 14; i++) {
    const a = zufall(state, i * 3 + 1) * Math.PI * 2, r = von + (bis - von) * zufall(state, i * 3 + 2), x = um.x + Math.cos(a) * r, z = um.z + Math.sin(a) * r;
    if (insideHex(x, z, SECTOR_RADIUS * 0.88) && weg.every((q) => Math.hypot(q.x - x, q.z - z) > 14)) return { x, z };
  }
  return null;
}

/** Ein Signal setzen; `extra` macht aus einem echten Verlust ein Fundstück */
export function neuesSignal(state: GameState, art: SignalArt, sector: string, ort: { x: number; z: number }, dauer = 35 * 60, extra: Partial<Signal> = {}): Signal {
  const s: Signal = { id: state.nextId++, sector, x: ort.x, z: ort.z, art, bis: state.time + dauer, ...extra };
  const st = signalState(state);
  st.list.push(s);
  if (st.list.length > GESAMT + 3) st.list.shift();
  return s;
}
const beiMir = (state: GameState, sec: string): boolean => state.ships.some((x) => x.sector === sec) || state.stations.some((x) => x.sector === sec);

/** Händler überfallen: Seine Kisten treiben noch eine Weile herum */
export function treibgut(state: GameState, sector: string, x: number, z: number, ware: string, n: number, name: string, nach: string): void {
  if (bereit(state) && beiMir(state, sector) && n >= 5) neuesSignal(state, 'container', sector, { x: x + 2, z: z + 1 }, 45 * 60, { ware, n: Math.floor(n * 0.6), name, nach });
}
/** Streifenschiff verloren: Die Besatzung sitzt in der Kapsel */
export function kapsel(state: GameState, sector: string, x: number, z: number, name: string): void {
  if (bereit(state) && beiMir(state, sector) && !signalState(state).list.some((s) => s.art === 'kapsel')) neuesSignal(state, 'kapsel', sector, { x: x - 3, z: z + 2 }, 40 * 60, { name });
}

const bereit = (state: GameState): boolean => !!state.start && offen(state, 'mehr');
const HAEUFIG: [SignalArt, number][] = [['havarie', 3], ['container', 2], ['fahrgast', 3], ['boje', 2], ['logbuch', 2], ['ader', 2], ['falle', 2], ['schmuggler', 2], ['spaeher', 1.5]];

export function stepSignale(state: GameState, dt: number): void {
  if (!bereit(state)) return;
  const st = signalState(state);
  // Was der Spieler gerade ansteuert, erlischt ihm nicht vor der Nase. Vergisst er es aber, soll sein Schiff nicht ewig dort warten
  const gewollt = new Set(state.ships.map((s) => s.anflug?.signal));
  st.list = st.list.filter((s) => s.bis + (gewollt.has(s.id) ? 1200 : 0) > state.time);
  for (const s of st.list) if (!s.erkannt && state.ships.some((x) => x.sector === s.sector && Math.hypot(x.x - s.x, x.z - s.z) < NAH && (state.steuer?.ship === x.id || x.anflug?.signal === s.id))) s.erkannt = true;
  st.uhr -= dt * (state.steuer ? 1.6 : 1);
  if (st.uhr > 0) return;
  st.uhr = ABSTAND * (0.7 + 0.7 * zufall(state, 90));
  if (st.list.length >= GESAMT) return;
  // Dort, wo der Spieler ist: beim selbst geflogenen Schiff, sonst bei irgendeinem eigenen Schiff
  const hand = state.ships.find((s) => s.id === state.steuer?.ship), um: Ship | undefined = hand ?? state.ships[Math.floor(zufall(state, 91) * state.ships.length)];
  if (!um || st.list.filter((s) => s.sector === um.sector).length >= JE_SEKTOR) return;
  const p = platz(state, um.sector, um, 22, hand ? 60 : 40);
  if (!p) return;
  const w = HAEUFIG.filter(([a]) => !st.zuletzt.includes(a) && !(a === 'logbuch' && st.log >= 5) && !(a === 'ader' && !SECTOR_MAP[um.sector].fields.length));
  let r = zufall(state, 92) * w.reduce((a, x) => a + x[1], 0);
  const art = w.find((x) => (r -= x[1]) <= 0)?.[0] ?? w[0][0];
  st.zuletzt = [...st.zuletzt, art].slice(-4);
  neuesSignal(state, art, um.sector, p);
  if (!st.erlebt && st.list.length === 1) log(state, `Unbekanntes Signal in ${sektorKurz(um.sector)}. Flieg hin oder schick ein Schiff, dann weißt du, was es ist.`, 'info', true, { kind: 'sector', id: um.sector });
}

/** Zu sehen ist ein Signal nur, wo man Ohren hat */
export function sichtbar(state: GameState, s: Signal): boolean {
  if (s.erkannt) return true;
  return state.ships.some((x) => x.sector === s.sector && Math.hypot(x.x - s.x, x.z - s.z) < (state.steuer?.ship === x.id ? SICHT_HAND : SICHT_SCHIFF))
    || state.stations.some((x) => x.sector === s.sector && Math.hypot(x.x - s.x, x.z - s.z) < SICHT_STATION);
}
export const signaleIn = (state: GameState, sec: string): Signal[] => (state.signale?.list ?? []).filter((s) => s.sector === sec && sichtbar(state, s));

/** Ein Schiff liegt längsseits: geschickt und angekommen, oder selbst hingeflogen */
export function amSignal(state: GameState, s: Signal): Ship | undefined {
  return state.ships.find((x) => x.sector === s.sector && Math.hypot(x.x - s.x, x.z - s.z) < NAH && (state.steuer?.ship === x.id || (x.anflug?.signal === s.id && x.anflug.warten)));
}
export function erledigt(state: GameState, s: Signal): void {
  const st = signalState(state);
  st.list = st.list.filter((x) => x.id !== s.id);
  st.erlebt++;
}
export const SIGNAL_NAME: Record<SignalArt, string> = {
  container: 'Treibende Kisten', havarie: 'Havarierter Frachter', kapsel: 'Rettungskapsel', falle: 'Notruf', schmuggler: 'Schiff ohne Kennung',
  logbuch: 'Altes Wrack', ader: 'Heller Brocken', boje: 'Verlassene Datenboje', spaeher: 'Xenon-Späher', fahrgast: 'Raumtaxi mit Defekt',
};
