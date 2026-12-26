/**
 * „Stille Fahrt“: Schiffsklassen für den Kampf auf große Entfernung. Alles in Metern und Sekunden. Lage der Türme und Module
 * stammt aus dem Schweren Gefecht (duelShip.ts, duelFoe.ts), die Werte gelten nur hier: Geschosse sind sekundenlang
 * unterwegs, eine Seite des Schilds hält mehrere Salven.
 */
import { DUEL_SHIPS, type DuelShipId } from '../duelShip';
import { FOES } from '../duelFoe';
import type { SysId } from '../duelSim';

export type OwnId = Extract<DuelShipId, 'dragon' | 'cobra' | 'sturmfregatte' | 'klapperschlange'>;
export type ClassId = OwnId | 'wachboot' | 'korvette' | 'fregatte' | 'zerstoerer' | 'versorger' | 'frachter' | 'staffel' | 'boje' | 'depot' | 'wrack' | 'koeder' | 'tor';
export type GunSize = 's' | 'm' | 'l' | 'xl';
/** Geschütz je Größe: Schuss je Salve, Nachladen (s), Schaden, Tempo (m/s), Reichweite (m), Streuung (rad) */
export interface GunDef { name: string; n: number; reload: number; dmg: number; v: number; range: number; spread: number; turn: number; color: string }
export const GUNS4: Record<GunSize, GunDef> = {
  s: { name: 'Leichte Türme', n: 2, reload: 2.4, dmg: 10, v: 1000, range: 3000, spread: 0.034, turn: 1.6, color: '#ffd08a' },
  m: { name: 'Türme', n: 2, reload: 3.2, dmg: 28, v: 1050, range: 4200, spread: 0.03, turn: 1.1, color: '#ffc27a' },
  l: { name: 'Schwere Türme', n: 2, reload: 7, dmg: 84, v: 1150, range: 5600, spread: 0.026, turn: 0.55, color: '#ffa04a' },
  xl: { name: 'Drillingstürme', n: 3, reload: 17, dmg: 88, v: 1200, range: 8200, spread: 0.024, turn: 0.28, color: '#a8dcff' },
};
export interface Mount4 { u: number; v: number; size: GunSize; sys: SysId; /** Mitte und halbe Breite des Schwenkbereichs (rad, 0 = voraus) */ c: number; arc: number; r: number; art: string }
/** Hauptkanonen im Bug: nur nach vorn, aber weit und schwer */
export interface BowDef { name: string; at: [number, number][]; n: number; gap: number; reload: number; dmg: number; v: number; range: number; spread: number; arc: number; color: string }
export interface Class4 {
  id: ClassId; name: string; kind: string; /** Bildname; side: Seite für Gegnerbilder */ art: string; side?: 'heg' | 'pirat'; tint?: 'stahl';
  m: number; /** Länge in der Spielwelt (m): größer als maßstäblich, damit die Schiffe auf Kampfentfernung wuchtig wirken; Treffer rechnen damit */ L: number; /** halbe Breite als Anteil der Länge */ w: number; /** halbe Rumpflänge als Anteil des Bilds */ hl: number; v: number; acc: number; turn: number; loud: number; ear: number;
  hull: number; shield: number; regen: number; sysHp: number; at: Partial<Record<SysId, [number, number]>>; mods?: Partial<Record<SysId, [number, number][]>>;
  /** angekündigte Salve: so lange laden die Rohre sichtbar (s), so viel stärker trifft sie, mit den Drillingstürmen */ salvo?: { sec: number; k: number; xl?: boolean };
  mounts: Mount4[]; bow: BowDef | null; torps: number; crews: number; /** Abstand, den es im Kampf sucht (m) */ pref: number; text: string;
}
const HALF = Math.PI / 2;
const mount = (u: number, v: number, size: GunSize, sys: SysId, r: number, art: string): Mount4 => (Math.abs(u) < 0.02 ? { u, v, size, sys, r, art, c: v < 0.1 ? 0 : Math.PI, arc: 2.5 } : { u, v, size, sys, r, art, c: Math.sign(u) * HALF, arc: 1.3 });
/** Türme eines eigenen Schiffs aus dem Schweren Gefecht; big: L-Türme */
const own = (id: OwnId): Mount4[] => DUEL_SHIPS[id].tur.map((t) => mount(t.u, t.v, t.big ? 'l' : 'm', t.u > 0 ? 'turmR' : 'turmL', DUEL_SHIPS[id].turD * (t.big ? 1.75 : 1) * 0.5, t.big ? 'boson' : 'puls'));
const SIZE_OF: Record<string, GunSize> = { xl: 'xl', lkanone: 'l', zwilling: 'm' };
const heg = (id: 'richtmass' | 'senkblei' | 'urmeter'): Mount4[] => FOES[id].turrets.map((t) => mount(t.u, t.v, SIZE_OF[t.arm] ?? 'm', t.sys, t.r, t.arm === 'xl' ? 'turret-xl' : t.arm === 'lkanone' ? 'turret-lgun' : 'turret-splitter'));
const bow = (id: OwnId, o: Omit<BowDef, 'at'>): BowDef => ({ ...o, at: DUEL_SHIPS[id].slots.flatMap((s) => s.us.map((u): [number, number] => [u, s.v - 0.5])) });
const D = DUEL_SHIPS, F = FOES, body = (id: OwnId) => ({ art: D[id].art, w: D[id].body.hw / D[id].body.hl / 2, hl: D[id].body.hl, at: D[id].body.at });
const hegBody = (id: 'richtmass' | 'senkblei' | 'urmeter') => ({ side: 'heg' as const, art: F[id].art, w: F[id].ship.hw / F[id].ship.hl / 2, hl: F[id].ship.hl, at: F[id].ship.at, mods: F[id].mods });

export const CLASSES: Record<ClassId, Class4> = {
  dragon: { ...body('dragon'), id: 'dragon', name: 'Dragon', kind: 'Korvette', m: 120, L: 430, v: 175, acc: 16, turn: 0.2, loud: 0.8, ear: 1.1, hull: 2050, shield: 330, regen: 7, sysHp: 300, mounts: own('dragon'), torps: 6, crews: 1, pref: 3300,
    bow: bow('dragon', { name: 'Bugkanonen', n: 6, gap: 0.12, reload: 6.5, dmg: 28, v: 1250, range: 4600, spread: 0.024, arc: 0.36, color: '#7ffff0' }), text: 'Schnell und schwer zu entdecken. Sechs Torpedos. Hält im offenen Kampf nicht lange durch' },
  cobra: { ...body('cobra'), id: 'cobra', name: 'Cobra', kind: 'Fregatte', m: 160, L: 480, v: 155, acc: 20, turn: 0.16, loud: 0.88, ear: 1.35, hull: 1900, shield: 400, regen: 9, sysHp: 330, mounts: own('cobra'), torps: 2, crews: 2, pref: 3300,
    bow: bow('cobra', { name: 'Bugkanonen', n: 3, gap: 0.2, reload: 6, dmg: 44, v: 1200, range: 4800, spread: 0.023, arc: 0.34, color: '#a6ff6b' }), text: 'Die besten Empfänger der Flotte und ein starker Schild. Ideal, um vorauszufahren' },
  sturmfregatte: { ...body('sturmfregatte'), id: 'sturmfregatte', name: 'Waran', kind: 'Sturmfregatte', m: 400, L: 780, v: 130, acc: 28, turn: 0.095, loud: 1.05, ear: 1, hull: 4600, shield: 640, regen: 11, sysHp: 900, mounts: own('sturmfregatte'), torps: 3, crews: 2, pref: 4600,
    bow: bow('sturmfregatte', { name: 'Schwere Bugrohre', n: 4, gap: 0.35, reload: 9, dmg: 100, v: 1350, range: 6600, spread: 0.02, arc: 0.3, color: '#ff9a3c' }), text: 'Zwei schwere Bugrohre mit großer Reichweite, dicke Panzerung. Der Rückhalt jeder Gruppe' },
  klapperschlange: { ...body('klapperschlange'), id: 'klapperschlange', name: 'Klapperschlange', kind: 'Zerstörer', m: 906, L: 1250, v: 100, acc: 40, turn: 0.05, loud: 1.3, ear: 0.9, hull: 10500, shield: 1150, regen: 17, sysHp: 2100, mounts: own('klapperschlange'), torps: 0, crews: 3, pref: 5600,
    bow: bow('klapperschlange', { name: 'Hauptkanonen', n: 4, gap: 0.45, reload: 12, dmg: 180, v: 1450, range: 8200, spread: 0.018, arc: 0.26, color: '#ffb46b' }), text: 'Trifft aus acht Kilometern. Weithin zu entdecken, dreht sehr langsam, keine Torpedos' },
  wachboot: { ...hegBody('richtmass'), id: 'wachboot', name: 'Wachboot', kind: 'Wachboot der Hegemonie', m: 95, L: 320, v: 220, acc: 13, turn: 0.32, loud: 0.75, ear: 1, hull: 620, shield: 100, regen: 3, sysHp: 120, mounts: heg('richtmass').filter((_, i) => i % 2 === 0), torps: 0, crews: 1, pref: 2300, bow: null, text: 'Sucht mit Scans nach Eindringlingen. Schwach bewaffnet, holt aber Hilfe' },
  korvette: { ...hegBody('richtmass'), id: 'korvette', name: 'Korvette', kind: 'Korvette der Hegemonie', m: 150, L: 470, v: 165, acc: 17, turn: 0.18, loud: 0.85, ear: 1.1, hull: 1900, shield: 290, regen: 6, sysHp: 330, mounts: heg('richtmass'), torps: 4, crews: 1, pref: 3300, salvo: { sec: 4, k: 1.5 },
    bow: { name: 'Bugkanonen', at: F.richtmass.guns.map(([u, v]) => [u, -v]), n: 4, gap: 0.14, reload: 6, dmg: 36, v: 1200, range: 4500, spread: 0.026, arc: 0.34, color: '#cfe0ff' }, text: 'Schnell, mit Torpedos an Bord' },
  fregatte: { ...hegBody('senkblei'), id: 'fregatte', name: 'Fregatte', kind: 'Fregatte der Hegemonie', m: 420, L: 820, v: 135, acc: 30, turn: 0.085, loud: 1.1, ear: 1, hull: 5000, shield: 600, regen: 10, sysHp: 950, mounts: heg('senkblei'), torps: 4, crews: 2, pref: 4400, salvo: { sec: 6, k: 1.5 },
    bow: { name: 'Schwere Bugkanonen', at: F.senkblei.guns.map(([u, v]) => [u, -v]), n: 4, gap: 0.32, reload: 8, dmg: 92, v: 1300, range: 6200, spread: 0.023, arc: 0.3, color: '#dfe9ff' }, text: 'Schwere Rohre, dicker Schild, dreht wie ein Berg' },
  zerstoerer: { ...hegBody('urmeter'), id: 'zerstoerer', name: 'Zerstörer', kind: 'Zerstörer der Hegemonie', m: 950, L: 1400, v: 85, acc: 44, turn: 0.042, loud: 1.35, ear: 0.95, hull: 11500, shield: 1300, regen: 13, sysHp: 2900, mounts: heg('urmeter'), torps: 0, crews: 3, pref: 6200, salvo: { sec: 8, k: 1.6, xl: true }, bow: null, text: 'Drei Drillingstürme, die acht Kilometer weit reichen, und sechzehn weitere Geschütze' },
  versorger: { id: 'versorger', name: 'Versorger', kind: 'Versorgungsschiff der Hegemonie', side: 'pirat', art: 'cargo', tint: 'stahl', m: 380, L: 760, w: 0.2, hl: 0.46, v: 135, acc: 40, turn: 0.06, loud: 1.5, ear: 0.55, hull: 2800, shield: 160, regen: 3, sysHp: 420, at: { antrieb: [0.5, 0.88], schild: [0.5, 0.5], bug: [0.5, 0.15] }, mounts: [], torps: 0, crews: 1, pref: 0, bow: null, text: 'Unbewaffnet. Trägt Treibstoff und Munition für andere' },
  frachter: { id: 'frachter', name: 'Frachter', kind: 'Handelsschiff', side: 'pirat', art: 'cargo', m: 360, L: 740, w: 0.2, hl: 0.46, v: 125, acc: 40, turn: 0.06, loud: 1.4, ear: 0, hull: 2600, shield: 140, regen: 3, sysHp: 420, at: { antrieb: [0.5, 0.88], schild: [0.5, 0.5], bug: [0.5, 0.15] }, mounts: [], torps: 0, crews: 1, pref: 0, bow: null, text: 'Ein Händler auf der Durchreise. Er beachtet dich nicht' },
  staffel: { id: 'staffel', name: 'Bomberstaffel', kind: 'Vier Bomber der Hegemonie', side: 'heg', art: 'heg-bomber', m: 34, L: 150, w: 0.45, hl: 0.46, v: 330, acc: 6, turn: 0.7, loud: 0.55, ear: 0.7, hull: 420, shield: 0, regen: 0, sysHp: 999, at: { antrieb: [0.5, 0.9] }, mounts: [], torps: 4, crews: 0, pref: 2600, bow: null, text: 'Jeder Bomber trägt einen Torpedo. Deine Türme halten sie auf Abstand' },
  boje: { id: 'boje', name: 'Horchposten', kind: 'Unbemannter Horchposten der Hegemonie', art: 'split-verteidigung-ki', tint: 'stahl', m: 130, L: 420, w: 0.5, hl: 0.48, v: 0, acc: 1, turn: 0, loud: 0.9, ear: 2.1, hull: 900, shield: 0, regen: 0, sysHp: 200, at: { schild: [0.5, 0.5] }, mounts: [], torps: 0, crews: 0, pref: 0, bow: null, text: 'Fängt jedes Signal in weitem Umkreis auf. Kann sich nicht wehren' },
  depot: { id: 'depot', name: 'Depot 8', kind: 'Versorgungsstation der Hegemonie', art: 'split-station-kern-kasten-ki', tint: 'stahl', m: 1500, L: 2600, w: 0.5, hl: 0.48, v: 0, acc: 1, turn: 0, loud: 1.6, ear: 1.4, hull: 15000, shield: 0, regen: 0, sysHp: 3000, at: { schild: [0.5, 0.5] }, mounts: [0, 1, 2, 3].map((i) => { const a = 0.785 + i * HALF; return { u: Math.sin(a) * 0.3, v: -Math.cos(a) * 0.3, size: 'l' as const, sys: 'schild' as const, r: 0.03, art: 'turret-lgun', c: a, arc: 1.9 }; }), torps: 0, crews: 2, pref: 0, bow: null, text: 'Andockringe mit 31 Metern Durchmesser, vier schwere Türme' },
  koeder: { id: 'koeder', name: 'Täuschkörper', kind: 'Sendet das Signal eines großen Schiffs', art: 'split-rakete-ki', m: 12, L: 90, w: 0.12, hl: 0.46, v: 150, acc: 6, turn: 0.5, loud: 1.25, ear: 0, hull: 60, shield: 0, regen: 0, sysHp: 1, at: {}, mounts: [], torps: 0, crews: 0, pref: 0, bow: null, text: 'Sendet das Signal eines Schiffs mit voller Fahrt' },
  tor: { id: 'tor', name: 'Sprungtor', kind: 'Sprungtor', art: 'sprungtor-ki', m: 2000, L: 3000, w: 0.5, hl: 0.48, v: 0, acc: 1, turn: 0, loud: 0, ear: 0, hull: 1e9, shield: 0, regen: 0, sysHp: 1, at: {}, mounts: [], torps: 0, crews: 0, pref: 0, bow: null, text: 'Der Weg nach Hause' },
  wrack: { id: 'wrack', name: 'Altes Wrack', kind: 'Verlassener Rumpf', art: 'wrack-frachter-2', m: 330, L: 640, w: 0.24, hl: 0.46, v: 0, acc: 1, turn: 0, loud: 1, ear: 0, hull: 1e9, shield: 0, regen: 0, sysHp: 1, at: {}, mounts: [], torps: 0, crews: 0, pref: 0, bow: null, text: 'Gibt nur noch Restwärme ab' },
};
export const OWN_IDS: OwnId[] = ['dragon', 'cobra', 'sturmfregatte', 'klapperschlange'];
export const isOwnId = (id: string): id is OwnId => (OWN_IDS as string[]).includes(id);
/** größte Reichweite der Geschütze */
export const reachOf = (c: Class4): number => Math.max(c.bow?.range ?? 0, ...c.mounts.map((m) => GUNS4[m.size].range), 0);
/** Torpedo: langsam, lenkt nach, leise; Türme können ihn abschießen */
export const TORP = { v: 330, turn: 0.34, range: 15000, dmg: 620, hp: 90, reload: 16 };
