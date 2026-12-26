/** Stille Fahrt: gewählter Einsatz und Gruppe (eigene Datei, damit das Menü nicht das ganze Spiel lädt) */
import { MISSIONS, missionOf, type MissionId } from './missions';
import { isOwnId, type OwnId } from './ships';
import { best } from '../records';
import type { Level } from '../common';

const KEY = 'x4-sektorbau-stille';
interface Saved { mission?: MissionId; squad?: OwnId[]; view?: 'feldzug' | 'einzeln'; karte?: boolean; tipps?: string[] }
let mem: Saved | null = null;
function load(): Saved { if (mem) return mem; try { mem = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as Saved; } catch { mem = {}; } return (mem ??= {}); }
function save(q: Saved): void { mem = q; try { globalThis.localStorage?.setItem(KEY, JSON.stringify(q)); } catch { /* Speicher nicht verfügbar */ } }
export const stilleKey = (id: MissionId): string => `stille@${id}`;
export const doneStars = (id: MissionId): number => Math.max(0, ...([1, 2, 3, 4, 5] as Level[]).map((l) => best(stilleKey(id), l)?.stars ?? 0));
/** erster noch nicht geschaffter Einsatz in der empfohlenen Reihenfolge */
export function nextMission(): MissionId { return MISSIONS.find((m) => m.nr < 7 && !doneStars(m.id))?.id ?? 'jagd'; }
/** Seite: Feldzug oder einzelne Einsätze */
export const stilleView = (): 'feldzug' | 'einzeln' => (load().view === 'einzeln' ? 'einzeln' : 'feldzug');
export function setStilleView(v: 'feldzug' | 'einzeln'): void { save({ ...load(), view: v }); }
/** Zielkarte im Einsatz aufgeklappt? */
export const cardWide = (): boolean => !!load().karte;
export function setCardWide(v: boolean): void { save({ ...load(), karte: v }); }
/** Gewohnheit dieses Kommandanten schon einmal beobachtet (gilt für Feldzug und einzelne Einsätze) */
export const knowsChief = (ship: string): boolean => !!load().tipps?.includes(`kom:${ship}`);
/** kurzer Hinweis, der nur beim allerersten Mal kommt: true = jetzt zeigen */
export function firstTime(k: string): boolean { const L = load().tipps ?? []; if (L.includes(k)) return false; save({ ...load(), tipps: [...L, k] }); return true; }
export function stilleMission(): MissionId { const id = load().mission; return id && MISSIONS.some((m) => m.id === id) ? id : nextMission(); }
export function setStilleMission(id: MissionId): void { save({ ...load(), mission: id }); }
/** gespeicherte Gruppe; so viele Schiffe, wie der Einsatz erlaubt */
const FIRST: OwnId[] = ['sturmfregatte', 'cobra', 'klapperschlange'];
export function stilleSquad(id: MissionId = stilleMission()): OwnId[] { const n = missionOf(id).ships, L = (load().squad ?? FIRST).filter(isOwnId); return Array.from({ length: n }, (_, i) => L[i] ?? FIRST[i]); }
export function setStilleShip(slot: number, id: OwnId): void { const L = [0, 1, 2].map((i) => load().squad?.[i] ?? FIRST[i]); L[slot] = id; save({ ...load(), squad: L }); }
