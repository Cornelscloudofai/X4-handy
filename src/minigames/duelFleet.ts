/**
 * Im Spiel heißen sie „Beuteschiff“, im Code Prise/Prize.
 * Der eigene Verband: Prisen (gekaperte Schiffe unter eigener Flagge) und Schulden (wen man ziehen ließ, der kommt
 * vielleicht zurück). Nur Angaben und Speicher; wie eine Prise kämpft, steht in duelAlly.ts.
 */
import type { FoeId } from './duelFoe';
import type { Job } from './duelCrew';

export type PrizeId = 'rate' | 'richtmass' | 'senkblei';
export interface PrizeDef {
  name: string; was: string; text: string; /** Eigenart im Gefecht */ trait: string;
  /** Hülle und Schildseite im Maßstab der eigenen Schiffe, Schaden je Sekunde (Türme), je schwerer Salve */ hull: number; sh: number; tur: number; salvo: number; /** Leute, die sie braucht */ crew: number;
}
export const PRIZES: Record<PrizeId, PrizeDef> = {
  rate: { name: 'Bezahlt', was: 'Letzte Rate', text: 'Den alten Namen haben wir überpinselt. Der Geruch nach Hund bleibt.', trait: 'Schießt alle 13 Sekunden einen Raketenschwarm', hull: 620, sh: 105, tur: 5.5, salvo: 58, crew: 1 },
  richtmass: { name: 'Augenmaß', was: 'Richtmaß', text: 'Alle Skalen an Bord sind auf den Hundertstel genau. Keiner von uns hat sie nachgestellt.', trait: 'Ihre Feuerleitung liest mit: Angriffe des Gegners kündigen sich früher an', hull: 740, sh: 130, tur: 6.5, salvo: 78, crew: 1 },
  senkblei: { name: 'Schwerenot', was: 'Senkblei', text: '420 Meter, gebaut für 180 Leute. Wir sind zu elft.', trait: 'Schwere Seitenbatterien, hält viel aus, braucht aber zwei Leute von dir', hull: 1700, sh: 220, tur: 12, salvo: 125, crew: 2 },
};
export const isPrize = (id: FoeId): id is PrizeId => id in PRIZES;
/** Eigenart je nach Platz des Prisenkommandanten */
export const CAPTAIN: Record<Job, string> = { geschuetz: 'ihre Rohre treffen ein Viertel härter', maschine: 'flickt sie im Gefecht laufend', steuer: 'fliegt sie schneller und lässt ein Drittel der Schüsse vorbeigehen', funk: 'stört: Torpedos und Jäger verlieren dich öfter' };

export interface Prize { id: PrizeId; /** Hülle 0 … 1 */ hull: number; /** überstandene Gefechte unter unserer Flagge */ xp: number }
export interface Fleet { ships: Prize[]; /** Schiff, das mitfliegt */ sail: PrizeId | null; /** Besatzungsplatz, der sie führt */ captain: Job; /** wer uns etwas schuldet */ debts: PrizeId[]; /** verlorene Prisen */ lost: number }
const NONE: Fleet = { ships: [], sail: null, captain: 'steuer', debts: [], lost: 0 };
const KEY = 'x4-sektorbau-duell-verband';
export const FLEET_MAX = 3;
const copy = <T,>(q: T): T => JSON.parse(JSON.stringify(q)) as T;
let mem: Fleet = copy(NONE);
export function fleet(): Fleet { try { const q = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null') as Partial<Fleet> | null; if (q) return { ...copy(NONE), ...q }; if (globalThis.localStorage) return copy(NONE); } catch { /* Speicher nicht verfügbar */ } return copy(mem); }
export function saveFleet(f: Fleet): void { mem = copy(f); try { globalThis.localStorage?.setItem(KEY, JSON.stringify(f)); } catch { /* bleibt bis zum Neuladen */ } }
export const sailing = (f: Fleet = fleet()): Prize | null => f.ships.find((q) => q.id === f.sail) ?? null;
/** Platz für eine Prise dieser Art? (von jeder höchstens eine) */
export const hasRoom = (id: FoeId, f: Fleet = fleet()): boolean => isPrize(id) && f.ships.length < FLEET_MAX && !f.ships.some((q) => q.id === id);

export function takePrize(id: PrizeId, captain: Job): void { const f = fleet(); if (!hasRoom(id, f)) return; f.ships.push({ id, hull: 0.45, xp: 0 }); f.sail = id; f.captain = captain; saveFleet(f); }
export function oweUs(id: PrizeId): void { const f = fleet(); if (!f.debts.includes(id)) f.debts.push(id); saveFleet(f); }
export function setSail(id: PrizeId | null): void { const f = fleet(); f.sail = id && f.ships.some((q) => q.id === id) ? id : null; saveFleet(f); }
/** unterwegs geflickt oder beschädigt (Jagd) */
export function mendPrize(k: number): void { const f = fleet(), s = sailing(f); if (s) { s.hull = Math.max(0.12, Math.min(1, s.hull + k)); saveFleet(f); } }
export function setCaptain(job: Job): void { const f = fleet(); f.captain = job; saveFleet(f); }
export function scrapPrize(id: PrizeId): boolean { const f = fleet(), n = f.ships.length; f.ships = f.ships.filter((q) => q.id !== id); if (f.sail === id) f.sail = null; saveFleet(f); return f.ships.length < n; }
/** nach einem Gefecht: Schäden der mitgeflogenen Prise, wer im Dock liegt, wird geflickt; eingelöste Schuld ist erledigt */
export function fleetAfter(r: { hull: number | null; lost: boolean; paid: PrizeId | null }): void {
  const f = fleet();
  for (const q of f.ships) q.hull = q.id === f.sail && r.hull !== null ? Math.max(0.12, Math.min(1, r.hull + 0.06)) : Math.min(1, q.hull + 0.3);
  const s = sailing(f);
  if (s && r.hull !== null) s.xp++;
  if (r.lost && s) { f.ships = f.ships.filter((q) => q !== s); f.sail = null; f.lost++; }
  if (r.paid) f.debts = f.debts.filter((q) => q !== r.paid);
  saveFleet(f);
}
