/**
 * „Stille Fahrt“: Schiffsklassen für den Kampf auf große Entfernung. Alles in Metern und Sekunden. Lage der Türme und Module
 * stammt aus dem Schweren Gefecht (duelShip.ts, duelFoe.ts), die Werte gelten nur hier: Geschosse sind sekundenlang
 * unterwegs, eine Seite des Schilds hält mehrere Salven.
 */
import type { GrossId } from '../../data/turmplaetze';
import { DUEL_SHIPS, ROHR, type DuelShipId } from '../duelShip';
import { SHIPS } from '../loadout';
import { FOES } from '../duelFoe';
import type { SysId } from '../duelSim';

export type OwnId = Extract<DuelShipId, 'dragon' | 'cobra' | 'sturmfregatte' | 'klapperschlange'>;
export type ClassId = OwnId | 'wachboot' | 'korvette' | 'fregatte' | 'zerstoerer' | 'versorger' | 'frachter' | 'staffel' | 'boje' | 'depot' | 'wrack' | 'koeder' | 'tor' | 'xenonp' | 'xenonk' | 'kristall' | 'brut' | 'rate' | 'kanone' | 'traeger';
/** Volk eines Gegners: Danach richtet sich, was er bemerkt (sim.ts) und welche Farbe seine Schilde haben */
export type Folk = 'heg' | 'xenon' | 'khaak' | 'pirat';
export type GunSize = 's' | 'm' | 'l' | 'xl';
/** Geschütz je Größe: Schuss je Salve, Nachladen (s), Schaden, Tempo (m/s), Reichweite (m), Streuung (rad) */
export interface GunDef { name: string; n: number; reload: number; dmg: number; v: number; range: number; spread: number; turn: number; color: string }
export const GUNS4: Record<GunSize, GunDef> = {
  s: { name: 'Leichte Türme', n: 2, reload: 2.4, dmg: 10, v: 1000, range: 3000, spread: 0.034, turn: 1.6, color: '#ffd08a' },
  m: { name: 'Türme', n: 2, reload: 3.2, dmg: 28, v: 1050, range: 4200, spread: 0.03, turn: 1.1, color: '#ffc27a' },
  l: { name: 'Schwere Türme', n: 2, reload: 7, dmg: 84, v: 1150, range: 5600, spread: 0.026, turn: 0.55, color: '#ffa04a' },
  xl: { name: 'Drillingstürme', n: 3, reload: 17, dmg: 88, v: 1200, range: 8200, spread: 0.024, turn: 0.28, color: '#a8dcff' },
};
export interface Mount4 { u: number; v: number; size: GunSize; sys: SysId; /** Mitte und halbe Breite des Schwenkbereichs (rad, 0 = voraus) */ c: number; arc: number; /** Sockelhalbmesser (Anteil des Schiffsbilds) */ r: number; art: string; /** Mündung: Abstand vom Drehpunkt (Anteil des Schiffsbilds) */ tip: number; /** Rohr unter einer Panzerplatte: Umriss der Platte, die darüber liegt */ cover?: [number, number][]; /** Turm am Bauch: von oben verborgen, Schüsse kommen unter dem Rumpfrand hervor (Umriss dieses Schiffs) */ belly?: GrossId }
/** Hauptkanonen im Bug: nur nach vorn, aber weit und schwer */
export interface BowDef { name: string; at: [number, number][]; n: number; gap: number; reload: number; dmg: number; v: number; range: number; spread: number; arc: number; color: string }
export interface Class4 {
  id: ClassId; name: string; kind: string; /** Bildname; side: Seite für Gegnerbilder */ art: string; side?: Folk; tint?: 'stahl'; /** fremdes Volk (sonst Hegemonie) */ folk?: Folk;
  m: number; /** Länge in der Spielwelt (m): größer als maßstäblich, damit die Schiffe auf Kampfentfernung wuchtig wirken; Treffer rechnen damit */ L: number; /** halbe Breite als Anteil der Länge */ w: number; /** halbe Rumpflänge als Anteil des Bilds */ hl: number; v: number; acc: number; turn: number; loud: number; ear: number;
  hull: number; shield: number; regen: number; sysHp: number; at: Partial<Record<SysId, [number, number]>>; mods?: Partial<Record<SysId, [number, number][]>>;
  /** angekündigte Salve: so lange laden die Rohre sichtbar (s), so viel stärker trifft sie, mit den Drillingstürmen */ salvo?: { sec: number; k: number; xl?: boolean };
  mounts: Mount4[]; bow: BowDef | null; torps: number; crews: number; /** Abstand, den es im Kampf sucht (m) */ pref: number; text: string;
}
const HALF = Math.PI / 2;
/** Rohrlänge ab Drehpunkt in Sockelhalbmessern, gemessen an den Turmbildern */
const TIP: Record<string, number> = { puls: 2.5, hetzer: 2.3, schlaechter: 1.15, 'turret-splitter': 2.1, 'turret-lgun': 2.85, 'turret-xl': 2.3, 'xenon:turret-m': 2.9, 'xenon:turret-plasma': 3.2, 'khaak:turret-laser': 1.7 };
const mount = (u: number, v: number, size: GunSize, sys: SysId, r: number, art: string): Mount4 => ({ u, v, size, sys, r, art, tip: r * (TIP[art] ?? 2), ...(Math.abs(u) < 0.02 ? { c: v < 0.1 ? 0 : Math.PI, arc: 2.5 } : { c: Math.sign(u) * HALF, arc: 1.3 }) });
/**
 * Türme eines eigenen Schiffs: Plätze aus dem Schweren Gefecht, Bilder und Größe wie im Welleneinsatz (nie größer als der Sockel im
 * Schiffsbild). big: L-Türme; an der Klapperschlange sitzen sie in der Bordwand, ihre Rohre kommen unter der Kante hervor
 */
const own = (id: OwnId): Mount4[] => { const D = DUEL_SHIPS[id], W = SHIPS[id], m = Math.min(D.turD, W.turretD ?? 1) / 2, l = Math.min(D.turD * 1.75, W.turretDL ?? 1) / 2; return D.tur.map((t) => { const sys = t.u > 0 ? 'turmR' : 'turmL'; if (t.wing) return { ...mount(t.u, t.v, 'l', sys, ROHR.len / 8, 'rohr'), tip: ROHR.len * (1 - ROHR.root), cover: t.wing.cover }; return { ...(t.belly && W.modell ? { belly: W.modell } : {}), ...mount(t.u, t.v, t.big ? 'l' : 'm', sys, t.big ? l : m, t.big ? 'schlaechter' : W.groupDefault?.M === 'hetzer' ? 'hetzer' : 'puls') }; }); };
const SIZE_OF: Record<string, GunSize> = { xl: 'xl', lkanone: 'l', zwilling: 'm' };
const heg = (id: 'richtmass' | 'senkblei' | 'urmeter'): Mount4[] => FOES[id].turrets.map((t) => mount(t.u, t.v, SIZE_OF[t.arm] ?? 'm', t.sys, t.r, t.arm === 'xl' ? 'turret-xl' : t.arm === 'lkanone' ? 'turret-lgun' : 'turret-splitter'));
const bow = (id: OwnId, o: Omit<BowDef, 'at'>): BowDef => ({ ...o, at: DUEL_SHIPS[id].slots.flatMap((s) => s.us.map((u): [number, number] => [u, s.v - 0.5])) });
const D = DUEL_SHIPS, F = FOES, body = (id: OwnId) => ({ art: D[id].art, w: D[id].body.hw / D[id].body.hl / 2, hl: D[id].body.hl, at: D[id].body.at });
const hegBody = (id: 'richtmass' | 'senkblei' | 'urmeter') => ({ side: 'heg' as const, art: F[id].art, w: F[id].ship.hw / F[id].ship.hl / 2, hl: F[id].ship.hl, at: F[id].ship.at, mods: F[id].mods });

/** Rumpf und Bauteile fremder Schiffe aus dem Schweren Gefecht */
const alien = (id: 'xenon' | 'khaak' | 'rate') => ({ side: F[id].side as Folk, folk: F[id].side as Folk, art: F[id].art, w: F[id].ship.hw / F[id].ship.hl / 2, hl: F[id].ship.hl, at: F[id].ship.at });
/** Turmsockel des Xenon K im Bild (1 254 Punkte): acht große, vierzehn mittlere */
const XK = { L: [[439, 380], [801, 380], [440, 707], [802, 708], [497, 213], [750, 213], [462, 896], [780, 897]], M: [[400, 247], [843, 250], [310, 372], [938, 372], [282, 548], [973, 548], [290, 708], [962, 708], [355, 890], [898, 892], [627, 370], [627, 525], [627, 690], [627, 860]] } as const;

export const CLASSES: Record<ClassId, Class4> = {
  dragon: { ...body('dragon'), id: 'dragon', name: 'Dragon', kind: 'Korvette', m: 120, L: 430, v: 250, acc: 16, turn: 0.26, loud: 0.8, ear: 1.1, hull: 2050, shield: 330, regen: 7, sysHp: 300, mounts: own('dragon'), torps: 6, crews: 1, pref: 3300,
    bow: bow('dragon', { name: 'Bugkanonen', n: 6, gap: 0.12, reload: 6.5, dmg: 28, v: 1250, range: 4600, spread: 0.024, arc: 0.36, color: '#7ffff0' }), text: 'Schnell und schwer zu entdecken. Sechs Torpedos. Hält im offenen Kampf nicht lange durch' },
  cobra: { ...body('cobra'), id: 'cobra', name: 'Cobra', kind: 'Fregatte', m: 160, L: 480, v: 225, acc: 20, turn: 0.21, loud: 0.88, ear: 1.35, hull: 1900, shield: 400, regen: 9, sysHp: 330, mounts: own('cobra'), torps: 2, crews: 2, pref: 3300,
    bow: bow('cobra', { name: 'Bugkanonen', n: 3, gap: 0.2, reload: 6, dmg: 44, v: 1200, range: 4800, spread: 0.023, arc: 0.34, color: '#a6ff6b' }), text: 'Die besten Empfänger der Flotte und ein starker Schild. Ideal, um vorauszufahren' },
  sturmfregatte: { ...body('sturmfregatte'), id: 'sturmfregatte', name: 'Waran', kind: 'Sturmfregatte', m: 400, L: 780, v: 155, acc: 28, turn: 0.105, loud: 1.05, ear: 1, hull: 4100, shield: 570, regen: 11, sysHp: 900, mounts: own('sturmfregatte'), torps: 3, crews: 2, pref: 4600,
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
  depot: { id: 'depot', name: 'Depot 8', kind: 'Versorgungsstation der Hegemonie', art: 'split-station-kern-kasten-ki', tint: 'stahl', m: 1500, L: 2600, w: 0.5, hl: 0.48, v: 0, acc: 1, turn: 0, loud: 1.6, ear: 1.4, hull: 15000, shield: 0, regen: 0, sysHp: 3000, at: { schild: [0.5, 0.5] }, mounts: [0, 1, 2, 3].map((i) => { const a = 0.785 + i * HALF; return { u: Math.sin(a) * 0.3, v: -Math.cos(a) * 0.3, size: 'l' as const, sys: 'schild' as const, r: 0.03, art: 'turret-lgun', tip: 0.085, c: a, arc: 1.9 }; }), torps: 0, crews: 2, pref: 0, bow: null, text: 'Andockringe mit 31 Metern Durchmesser, vier schwere Türme' },
  koeder: { id: 'koeder', name: 'Täuschkörper', kind: 'Sendet das Signal eines großen Schiffs', art: 'split-rakete-ki', m: 12, L: 90, w: 0.12, hl: 0.46, v: 150, acc: 6, turn: 0.5, loud: 1.25, ear: 0, hull: 60, shield: 0, regen: 0, sysHp: 1, at: {}, mounts: [], torps: 0, crews: 0, pref: 0, bow: null, text: 'Sendet das Signal eines Schiffs mit voller Fahrt' },
  xenonp: { ...alien('xenon'), id: 'xenonp', name: 'Xenon P', kind: 'Korvette der Xenon', m: 138, L: 470, v: 140, acc: 18, turn: 0.15, loud: 0.9, ear: 1, hull: 2000, shield: 230, regen: 6, sysHp: 420, mounts: [-0.125, 0.008].map((v, i) => ({ ...mount(0, v, 'm', i ? 'turmR' : 'turmL', 1.4 / 88, 'xenon:turret-m'), c: 0, arc: 3 })), torps: 0, crews: 1, pref: 3000, salvo: { sec: 4, k: 1.6 },
    bow: { name: 'Bugspitze', at: [[0, -0.49]], n: 4, gap: 0.13, reload: 7, dmg: 36, v: 1500, range: 4700, spread: 0.022, arc: 0.3, color: '#ff8a7a' }, text: 'Gibt nie auf, flieht nie. Treffer bringen seine Salve nicht aus dem Takt' },
  xenonk: { id: 'xenonk', name: 'Xenon K', kind: 'Großkampfschiff der Xenon', side: 'xenon', folk: 'xenon', art: 'boss', m: 1700, L: 1500, w: 0.366, hl: 0.485, v: 80, acc: 46, turn: 0.04, loud: 1.4, ear: 1, hull: 13500, shield: 900, regen: 9, sysHp: 2600, at: { bug: [0.5, 0.14], turmL: [0.27, 0.42], turmR: [0.73, 0.42], antrieb: [0.5, 0.92], schild: [0.5, 0.58] },
    mounts: [...XK.L.map(([x, y]) => mount(x / 1254 - 0.5, y / 1254 - 0.5, 'l', x < 627 ? 'turmL' : 'turmR', 3 / 159.8, 'xenon:turret-plasma')), ...XK.M.map(([x, y]) => mount(x / 1254 - 0.5, y / 1254 - 0.5, 'm', x < 627 ? 'turmL' : 'turmR', 1.6 / 159.8, 'xenon:turret-m'))], torps: 0, crews: 2, pref: 3600, bow: null, text: 'Zweiundzwanzig Geschütze. Schläft, bis jemand es weckt' },
  kristall: { ...alien('khaak'), id: 'kristall', name: 'Kha’ak-Korvette', kind: 'Korvette der Kha’ak', m: 60, L: 380, v: 235, acc: 9, turn: 0.4, loud: 0.8, ear: 1, hull: 1700, shield: 260, regen: 7, sysHp: 320, mounts: [], torps: 0, crews: 1, pref: 2600, salvo: { sec: 3, k: 1.4 },
    bow: { name: 'Kristalle', at: [[0, -0.34], [-0.108, -0.205], [0.108, -0.205]], n: 3, gap: 0.16, reload: 6.5, dmg: 46, v: 2600, range: 4200, spread: 0.016, arc: 0.36, color: '#d09aff' }, text: 'Springt hinter dein Heck, sobald sie bedrängt wird' },
  brut: { id: 'brut', name: 'Brutschiff', kind: 'Brutschiff der Kha’ak', side: 'khaak', folk: 'khaak', art: 'khaak:boss', m: 1900, L: 1800, w: 0.42, hl: 0.489, v: 0, acc: 1, turn: 0, loud: 1.4, ear: 1.1, hull: 15500, shield: 1150, regen: 12, sysHp: 3000, at: { schild: [0.5, 0.5], turmL: [0.24, 0.5], turmR: [0.76, 0.5] },
    mounts: ([[-0.288, -0.004], [0.288, -0.004], [-0.255, -0.262], [0.255, -0.262], [-0.255, 0.255], [0.255, 0.255]] as const).map(([u, v], i) => mount(u, v, 'l', u < 0 ? 'turmL' : 'turmR', i < 2 ? 0.044 : 0.034, 'khaak:turret-laser')), torps: 0, crews: 2, pref: 4000, bow: null, text: 'Liegt fest im Eis und brütet. Ist es wach, schickt es Schwärme' },
  rate: { ...alien('rate'), id: 'rate', name: 'Letzte Rate', kind: 'Piratenfregatte', m: 150, L: 520, v: 180, acc: 16, turn: 0.18, loud: 0.95, ear: 0.9, hull: 3100, shield: 320, regen: 7, sysHp: 420, mounts: F.rate.turrets.map((t) => mount(t.u, t.v, 'm', t.sys, t.r, 'pirat:turret')), torps: 4, crews: 1, pref: 3200, salvo: { sec: 5, k: 1.5 },
    bow: { name: 'Bugrohr', at: [[0, -0.485]], n: 4, gap: 0.16, reload: 7, dmg: 46, v: 1200, range: 4800, spread: 0.026, arc: 0.34, color: '#ffc08a' }, text: 'Bo Kantor, neunzehn Mann und ein Hund. Feilscht, bevor es teuer wird' },
  kanone: { id: 'kanone', name: 'Kanonenboot', kind: 'Kanonenboot der Piraten', side: 'pirat', folk: 'pirat', art: 'kanone', m: 120, L: 400, w: 0.3, hl: 0.485, v: 190, acc: 13, turn: 0.22, loud: 0.85, ear: 0.85, hull: 1650, shield: 190, regen: 4, sysHp: 280, at: { bug: [0.5, 0.18], antrieb: [0.5, 0.88], schild: [0.5, 0.52] }, mounts: [], torps: 2, crews: 1, pref: 2700, salvo: { sec: 4, k: 1.4 },
    bow: { name: 'Drillingskanone', at: [[-0.0625, -0.487], [0, -0.487], [0.0625, -0.487]], n: 6, gap: 0.12, reload: 6, dmg: 24, v: 1100, range: 3900, spread: 0.032, arc: 0.34, color: '#ffc08a' }, text: 'Drei Rohre im Bug, dünne Platten' },
  traeger: { id: 'traeger', name: 'Schuldturm', kind: 'Träger der Piraten', side: 'pirat', folk: 'pirat', art: 'pirat:boss', m: 1100, L: 1250, w: 0.2, hl: 0.494, v: 85, acc: 42, turn: 0.05, loud: 1.4, ear: 0.9, hull: 7600, shield: 620, regen: 9, sysHp: 1500, at: { bug: [0.5, 0.12], turmL: [0.42, 0.45], turmR: [0.6, 0.45], antrieb: [0.5, 0.9], schild: [0.5, 0.62] },
    mounts: ([[532, 346], [750, 345], [531, 563], [749, 562], [532, 784], [748, 783]] as const).map(([x, y]) => mount(x / 1254 - 0.5, y / 1254 - 0.5, 'm', x < 627 ? 'turmL' : 'turmR', 0.028, 'pirat:turret-flak')), torps: 0, crews: 2, pref: 4600, bow: null, text: 'Startet Raketenboote. Aus der Nähe fast wehrlos' },
  tor: { id: 'tor', name: 'Sprungtor', kind: 'Sprungtor', art: 'sprungtor-ki', m: 2000, L: 3000, w: 0.5, hl: 0.48, v: 0, acc: 1, turn: 0, loud: 0, ear: 0, hull: 1e9, shield: 0, regen: 0, sysHp: 1, at: {}, mounts: [], torps: 0, crews: 0, pref: 0, bow: null, text: 'Der Weg nach Hause' },
  wrack: { id: 'wrack', name: 'Altes Wrack', kind: 'Verlassener Rumpf', art: 'wrack-frachter-2', m: 330, L: 640, w: 0.24, hl: 0.46, v: 0, acc: 1, turn: 0, loud: 1, ear: 0, hull: 1e9, shield: 0, regen: 0, sysHp: 1, at: {}, mounts: [], torps: 0, crews: 0, pref: 0, bow: null, text: 'Gibt nur noch Restwärme ab' },
};
/** Schwarm der Kha’ak und Jäger der Piraten: Regeln wie die Bomberstaffel, eigene Bilder */
export const SWARM: Partial<Class4> = { name: 'Kha’ak-Schwarm', kind: 'Vier Kha’ak-Jäger', side: 'khaak', folk: 'khaak', art: 'ka', L: 160, w: 0.3, hl: 0.479, v: 350, text: 'Vier Jäger aus dem Brutschiff. Jeder wirft einmal und kehrt zurück' }, WING: Partial<Class4> = { name: 'Raketenboote', kind: 'Vier Raketenboote', side: 'pirat', folk: 'pirat', art: 'rakete', L: 170, w: 0.3, hl: 0.47, v: 310, text: 'Kantors Raketenboote. Jedes trägt einen Torpedo' };
export const OWN_IDS: OwnId[] = ['dragon', 'cobra', 'sturmfregatte', 'klapperschlange'];
export const isOwnId = (id: string): id is OwnId => (OWN_IDS as string[]).includes(id);
/** größte Reichweite der Geschütze */
export const reachOf = (c: Class4): number => Math.max(c.bow?.range ?? 0, ...c.mounts.map((m) => GUNS4[m.size].range), 0);
/** Torpedo: langsam, lenkt nach, leise; Türme können ihn abschießen */
export const TORP = { v: 330, turn: 0.34, range: 15000, dmg: 620, hp: 90, reload: 16 };
