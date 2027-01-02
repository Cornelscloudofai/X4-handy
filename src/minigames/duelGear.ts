/**
 * Schweres Gefecht: die vorhandenen Waffen, Türme und Schilde der Dragon in ihrer schweren Fassung. Namen und Eigenart
 * stammen aus dem Welleneinsatz (loadout.ts), die Zahlen gelten nur hier: eine geladene Salve statt Dauerfeuer.
 */
import { LTURRETS, SHIPS, WEAPONS, loadout, nativeK } from './loadout';
import { DUEL_SHIPS, type DuelShipId, type Special } from './duelShip';
import { specialsOf } from './duelQuests';

/** Wirkung eines Treffers: Schild, Rumpf, Systeme; pierce: Anteil am Schild vorbei; arc: greift auf Nachbarseiten über; ion: legt das getroffene System lahm */
export interface Mod { sh: number; hu: number; sys: number; pierce: number; arc: number; ion?: boolean }
export const PLAIN: Mod = { sh: 1, hu: 1, sys: 1, pierce: 0, arc: 0 };

export type GunId = 'puls' | 'bolzen' | 'stoerblitz' | 'plasma' | 'boson' | 'thermal' | 'schrot' | 'tau' | 'neutron' | 'strahl' | 'blitz' | 'massdriver' | 'schnellplasma' | 'plasmasalve' | 'reisszahn';
export interface Gun extends Mod {
  name: string; short: string; text: string; color: string; icon: 'schild' | 'huelle' | 'system' | 'lanze' | 'streu';
  /** Geschosse je Salve, Abstand zwischen zwei Paaren (s), Gesamtwirkung der Salve (1 = Pulslaser), Schub auf das Ziel */
  n: number; gap: number; tot: number; push: number;
  /** Lade- und Nachladezeit (Faktor), Tempo, Reichweite, Streuung (rad) */
  charge: number; reload: number; v: number; range: number; spread: number;
  /** trifft sofort und schwenkt höchstens so weit (rad) selbst aufs Ziel */
  gimbal?: number;
  /** aus der Nähe stärker, auf Abstand schwächer; geht durch ein Wrack hindurch */ near?: boolean; thru?: boolean;
  /** schwere Hauptbatterie: nur für L-Bugrohre (Waran) */ heavy?: boolean; /** alle Bugrohre feuern gemeinsam, Rohr für Rohr versetzt */ pair?: boolean;
  look: 'flamme' | 'spur' | 'ball' | 'splitter' | 'strahl';
}
const G = (g: Partial<Gun> & Pick<Gun, 'name' | 'short' | 'text' | 'color' | 'icon'>): Gun => ({ ...PLAIN, n: 6, gap: 0.11, tot: 1, push: 1, charge: 1, reload: 1, v: 880, range: 1100, spread: 0.012, look: 'spur', ...g });
export const GUNS: Record<GunId, Gun> = {
  puls: G({ name: 'Pulslaser', short: 'Puls', text: 'bricht Schilde, zehrt an den Nachbarseiten', color: '#7ffff0', icon: 'schild', sh: 1.5, hu: 0.8, sys: 0.9, arc: 0.25, v: 1100 }),
  bolzen: G({ name: 'Bolzenrepetierer', short: 'Bolzen', text: 'reißt offenen Rumpf auf, prallt am Schild ab', color: '#ffd36b', icon: 'huelle', sh: 0.4, hu: 1.45, sys: 1.35, push: 1.6, v: 820 }),
  stoerblitz: G({ name: 'Störblitz', short: 'Störblitz', text: 'Entladung, legt durch die offene Seite Systeme lahm', color: '#a8f4ff', icon: 'system', sh: 0.25, hu: 0.3, sys: 0.2, ion: true, n: 4, gap: 0.12, push: 0.3, range: 520, gimbal: 0.4, look: 'strahl' }),
  plasma: G({ name: 'Plasmakanone', short: 'Plasma', text: 'langsam und wuchtig, 40 % gehen durch den Schild', color: '#a6ff6b', icon: 'huelle', sh: 1, hu: 0.95, pierce: 0.4, n: 2, tot: 1.05, push: 1.7, charge: 1.3, v: 520, look: 'ball' }),
  boson: G({ name: 'Bosonenlanze', short: 'Lanze', text: 'trifft sofort, lädt am längsten', color: '#e0c3ff', icon: 'lanze', sh: 0.75, hu: 1.15, sys: 1.2, n: 2, gap: 0.16, tot: 1.1, push: 1.3, charge: 1.6, reload: 1.15, range: 1000, gimbal: 0.07, look: 'strahl' }),
  thermal: G({ name: 'Thermal-Desintegrator', short: 'Thermal', text: 'drei Viertel gehen am Schild vorbei', color: '#ff9d2e', icon: 'huelle', sh: 0.8, hu: 0.85, sys: 0.6, pierce: 0.75, tot: 0.76, push: 0.8 }),
  schrot: G({ name: 'Schrotbatterie', short: 'Schrot', text: 'verheerend aus nächster Nähe', color: '#ffc070', icon: 'streu', sh: 0.95, hu: 1.1, n: 12, gap: 0.05, push: 1.8, v: 760, range: 520, spread: 0.2, near: true, look: 'splitter' }),
  tau: G({ name: 'Tau-Beschleuniger', short: 'Tau', text: 'dichte Salve auf kurze Entfernung', color: '#ff5a5a', icon: 'streu', sh: 0.95, hu: 1.05, n: 8, gap: 0.07, tot: 1.2, v: 780, range: 340, spread: 0.07 }),
  neutron: G({ name: 'Neutronen-Gatling', short: 'Neutron', text: 'langer Feuerstoß, schnell nachgeladen', color: '#ff8a3d', icon: 'streu', n: 12, gap: 0.09, tot: 0.74, reload: 0.7, charge: 0.85, v: 760, range: 700, spread: 0.06, push: 0.7 }),
  strahl: G({ name: 'Strahlenemitter', short: 'Strahl', text: 'folgt dem Ziel und trifft genau, wenig Wucht', color: '#9ffcff', icon: 'lanze', sh: 1, hu: 0.8, sys: 1.6, n: 16, gap: 0.08, tot: 0.7, push: 0.2, range: 620, gimbal: 0.4, look: 'strahl' }),
  blitz: G({ name: 'Kettenblitz', short: 'Kettenblitz', text: 'springt auch auf Torpedos über', color: '#bfe4ff', icon: 'system', sh: 1.15, hu: 0.55, sys: 0.8, n: 4, gap: 0.12, tot: 0.95, push: 0.4, range: 440, gimbal: 0.45, look: 'strahl' }),
  massdriver: G({ name: 'Mass Driver', short: 'Mass Driver', text: 'sehr schnell, geht durch ein Wrack hindurch', color: '#9fdcff', icon: 'huelle', sh: 0.75, hu: 1.2, sys: 1.5, n: 2, gap: 0.14, tot: 1.05, push: 1.9, charge: 1.15, v: 1800, thru: true }),
  // Hauptbatterie des Warans, wie im Welleneinsatz nur für seine L-Rohre
  reisszahn: G({ name: 'Reißzahn', short: 'Reißzahn', text: 'beide Bugrohre versetzt: der erste Schuss öffnet, der zweite geht hinein', color: '#ff9a3c', icon: 'huelle', heavy: true, pair: true, sh: 1.1, hu: 1.2, sys: 1.35, pierce: 0.12, n: 2, gap: 0.15, tot: 1.12, push: 2.1, charge: 1.05, reload: 0.95, v: 1450, range: 760, spread: 0.004, look: 'flamme' }),
  schnellplasma: G({ name: 'Schnellfeuer-Plasmakanone', short: 'Schnellplasma', text: 'fünf schwere Kugeln im Takt, 40 % gehen durch den Schild', color: '#a6ff6b', icon: 'huelle', heavy: true, pierce: 0.4, hu: 0.9, n: 5, gap: 0.5, tot: 1.05, push: 0.9, charge: 0.85, reload: 0.9, v: 600, look: 'ball' }),
  plasmasalve: G({ name: 'Plasma-Salvenkanone', short: 'Plasmasalve', text: 'drei schwere Kugeln auf einen Schlag, lädt lange nach', color: '#c8ff6b', icon: 'huelle', heavy: true, pierce: 0.4, hu: 1, n: 3, gap: 0.3, tot: 1.4, push: 1.5, charge: 1.35, reload: 1.3, v: 540, look: 'ball' }),
};
export const GUN_IDS = Object.keys(GUNS) as GunId[];
// Name und Farbe sind dieselben wie im Welleneinsatz
for (const id of GUN_IDS) { GUNS[id].name = WEAPONS[id].name; GUNS[id].color = WEAPONS[id].color; }

/** Waffen für die Bugrohre eines Schiffs: die schwere Hauptbatterie passt nur in die L-Rohre des Warans */
export const gunsFor = (ship: DuelShipId): GunId[] => GUN_IDS.filter((id) => !GUNS[id].heavy || SHIPS[ship].gunSize === 'l');
/** Werftwaffe: Waffen, die für dieses Schiff entworfen wurden, richten mehr an (wie im Welleneinsatz) */
export const homeK = (ship: DuelShipId, id: string): number => nativeK(SHIPS[ship], id);

export type TurId = 'schlaechter' | 'flak' | 'hetzer' | 'puls' | 'neutron' | 'tau' | 'strahl' | 'plasma' | 'boson';
/**
 * Turm: feuert in Stößen (n Schuss, Abstand gap), danach Pause cd, bei der Abwehr dcd. dmg und def gelten je Schuss gegen
 * Schiff bzw. Torpedo (ein Torpedo hält 100 aus). guard: gemessener Anteil abgewehrter Torpedos, beide Türme (%)
 */
export interface Tur extends Mod { name: string; text: string; color: string; n: number; gap: number; cd: number; dcd: number; dmg: number; def: number; guard: number; range: number; v: number; spread: number; /** Schwenktempo (rad/s) */ turn: number; beam?: boolean; /** Schneidstrahl: schneidet tiefer, je länger er liegt */ cutter?: boolean; /** Sprengradius des Annäherungszünders */ fuse?: number; look: 'spur' | 'granate' | 'ball' }
const T = (t: Partial<Tur> & Pick<Tur, 'name' | 'text' | 'color' | 'n' | 'cd' | 'dcd' | 'dmg' | 'def' | 'guard'>): Tur => ({ ...PLAIN, sys: 1.5, gap: 0.08, range: 480, v: 860, spread: 0.03, turn: 5, look: 'spur', ...t });
export const TURS: Record<TurId, Tur> = {
  flak: T({ name: 'Flakturm', text: 'Granaten platzen zwischen den Torpedos, beste Abwehr. Schwach gegen das Schiff', color: '#ffb070', n: 4, gap: 0.08, cd: 1.5, dcd: 1.05, dmg: 1.4, def: 30, guard: 90, v: 640, spread: 0.05, fuse: 62, look: 'granate' }),
  hetzer: T({ name: 'Hetzer', text: 'lange, dichte Feuerstöße, schwenkt am schnellsten', color: '#ffc46b', n: 9, gap: 0.05, cd: 1.1, dcd: 0.7, dmg: 0.75, def: 11, guard: 75, v: 960, spread: 0.045, turn: 8 }),
  puls: T({ name: 'Pulsturm', text: 'hält Schilde nieder', color: '#7ffff0', n: 3, gap: 0.12, cd: 1.4, dcd: 0.7, dmg: 2.9, def: 19, guard: 45, sh: 1.6, hu: 0.7, v: 900, spread: 0.02, turn: 6 }),
  neutron: T({ name: 'Neutronen-Gatling-Turm', text: 'dichter Strom, ausgewogen', color: '#ff8a3d', n: 11, gap: 0.055, cd: 1.6, dcd: 0.9, dmg: 0.95, def: 9.3, guard: 65, v: 760, spread: 0.06 }),
  tau: T({ name: 'Tau-Beschleuniger-Turm', text: 'stark, aber nur aus der Nähe', color: '#ff5a5a', n: 5, gap: 0.04, cd: 1.7, dcd: 1, dmg: 3.1, def: 15, guard: 55, range: 330, v: 780, spread: 0.08 }),
  strahl: T({ name: 'Strahlenturm', text: 'trifft immer, zerlegt Systeme', color: '#9ffcff', n: 7, gap: 0.07, cd: 1.5, dcd: 0.9, dmg: 1, def: 10.8, guard: 35, sys: 2.3, beam: true, spread: 0 }),
  plasma: T({ name: 'Plasmaturm', text: 'wuchtig, 40 % durch den Schild, schlechte Abwehr', color: '#a6ff6b', n: 1, cd: 2.2, dcd: 2.1, dmg: 13, def: 70, guard: 20, pierce: 0.4, v: 430, spread: 0.05, turn: 3, look: 'ball' }),
  boson: T({ name: 'Bosonenlanzen-Turm', text: 'seltene, schwere Treffer', color: '#c9d6ff', n: 1, cd: 3, dcd: 2.6, dmg: 16, def: 100, guard: 55, sh: 0.7, hu: 1.2, beam: true, range: 640, spread: 0, turn: 2.4 }),
  schlaechter: T({ name: 'Schlächter', text: 'Schneidstrahl: eine Sekunde am Ziel, schneidet immer tiefer. Nur aus der Nähe', color: '#ff8a3a', n: 14, gap: 0.07, cd: 2, dcd: 2.2, dmg: 1.5, def: 7.6, guard: 45, sh: 0.9, hu: 1.25, sys: 2, beam: true, cutter: true, range: 380, spread: 0, turn: 2.6 }),
};
export const TUR_IDS = Object.keys(TURS) as TurId[];
/** Türme für eine Turmgruppe: schwere Plätze (L) nehmen die L-Türme des Welleneinsatzes, die übrigen die M-Türme */
export const bigGroup = (ship: DuelShipId, g: number): boolean => DUEL_SHIPS[ship].tur.some((t) => t.g === g && t.big);
/** Rohre unter Panzerplatten: der Schlächter hat ein ganzes Gehäuse und passt dort nicht hinein */
export const wingGroup = (ship: DuelShipId, g: number): boolean => DUEL_SHIPS[ship].tur.some((t) => t.g === g && t.wing);
export const tursFor = (ship: DuelShipId, g: number): TurId[] => (wingGroup(ship, g) ? ['plasma', 'boson', 'tau', 'neutron'] : bigGroup(ship, g) ? ['schlaechter', 'plasma', 'boson', 'tau', 'neutron'] : TUR_IDS.filter((id) => id !== 'schlaechter'));
export const turName = (ship: DuelShipId, g: number, id: TurId): string => (bigGroup(ship, g) && id in LTURRETS ? LTURRETS[id as keyof typeof LTURRETS].name : TURS[id].name);
// ---------- Raketen und Torpedos ----------

/** Raketenarten wie im Welleneinsatz; ein Druck auf die Taste startet eine Salve, danach lädt der Werfer nach */
export type MisId = 'lenk' | 'schwer' | 'schwarm' | 'stoer';
export interface Fish extends Mod { name: string; short: string; text: string; color: string; /** je Start, Nachladen (s), Vorrat an Starts */ n: number; cd: number; stock: number; dmg: number; v0: number; v: number; acc: number; turn: number; push: number; size: number; /** Fächer beim Start (rad) */ fan: number; /** legt alle Systeme so lange lahm (s), den Antrieb etwas länger */ jam?: number }
const F = (f: Partial<Fish> & Pick<Fish, 'name' | 'short' | 'text' | 'color' | 'n' | 'cd' | 'stock' | 'dmg'>): Fish => ({ ...PLAIN, v0: 150, v: 420, acc: 420, turn: 2.2, push: 0.8, size: 26, fan: 0.35, ...f });
export const FISH: Record<MisId | 'torpedo', Fish> = {
  lenk: F({ name: 'Lenkrakete', short: 'Lenkraketen', text: 'zwei Raketen, treffen auch weit draußen sicher', color: '#ffb070', n: 2, cd: 8, stock: 8, dmg: 34, sh: 0.8 }),
  schwer: F({ name: 'Schwere Rakete', short: 'Schwere', text: 'eine einzelne, langsam, reißt den Rumpf auf', color: '#ff8a4a', n: 1, cd: 11, stock: 6, dmg: 88, sh: 0.6, hu: 1.25, sys: 1.4, v: 290, acc: 260, turn: 1.3, push: 1.4, size: 32, fan: 0 }),
  schwarm: F({ name: 'Schwarmrakete', short: 'Schwarm', text: 'sechs kleine Köpfe, stark auf eine offene Seite', color: '#ffd27a', n: 6, cd: 9, stock: 7, dmg: 16, sh: 0.4, hu: 1.15, v: 520, acc: 700, turn: 3.6, push: 0.4, size: 17, fan: 1.1 }),
  stoer: F({ name: 'Störrakete', short: 'Störrakete', text: 'sehr schnell, legt Antrieb und alle Systeme lahm: niemand entkommt. Kaum Schaden', color: '#8fe0ff', n: 1, cd: 20, stock: 4, dmg: 12, sh: 1, hu: 0.4, sys: 0.2, v0: 380, v: 980, acc: 1500, turn: 6, push: 0.3, jam: 3.5, fan: 0, size: 24 }),
  torpedo: F({ name: 'Torpedo', short: 'Torpedo', text: 'langsam und schwer: der härteste einzelne Schlag', color: '#ffb070', n: 1, cd: 20, stock: 5, dmg: 250, sh: 0.9, sys: 1.2, v0: 110, v: 270, acc: 110, turn: 0.7, push: 1.2, size: 42, fan: 0 }),
};
export const MIS_IDS: MisId[] = ['lenk', 'schwer', 'schwarm', 'stoer'];

/** Auftrag beider Türme */
export type Order = 'abwehr' | 'nieder' | 'system';
export const ORDERS: Order[] = ['abwehr', 'nieder', 'system'];
export const ORDER_NAME: Record<Order, string> = { abwehr: 'Abwehr', nieder: 'Niederhalten', system: 'Systeme' };
export const ORDER_TEXT: Record<Order, string> = { abwehr: 'Türme fangen Torpedos schon weit draußen ab', nieder: 'ihre getroffene Schildseite lädt nicht nach', system: 'Türme beschießen Systeme durch die offene Seite' };

export type DuelShield = 'leicht' | 'schwer';
export const SHIELD_K: Record<DuelShield, { name: string; text: string; cap: number; regen: number; wait: number }> = {
  leicht: { name: 'Leichter Schild', text: 'lädt früh und schnell nach', cap: 1, regen: 1, wait: 1 },
  schwer: { name: 'Schwerer Schild', text: 'hält die Hälfte mehr aus, lädt spät und langsam', cap: 1.5, regen: 0.6, wait: 1.45 },
};

export interface DuelGear { /** fehlt: Dragon */ ship?: DuelShipId; /** je Waffenplatz */ guns: GunId[]; /** je Turmgruppe */ tur: TurId[]; shield: DuelShield; missile: MisId; /** gewählte Fähigkeit (fehlt: die des Schiffs) */ special?: Special }
export const DEFAULT_GEAR: DuelGear = { ship: 'dragon', guns: ['puls', 'bolzen', 'stoerblitz'], tur: ['flak', 'flak'], shield: 'leicht', missile: 'lenk' };
/** Grundausstattung je Schiff */
export const START: Record<DuelShipId, DuelGear> = {
  dragon: DEFAULT_GEAR,
  mamba: { ship: 'mamba', guns: ['puls', 'bolzen'], tur: [], shield: 'leicht', missile: 'lenk' },
  balaur: { ship: 'balaur', guns: ['puls', 'bolzen'], tur: [], shield: 'leicht', missile: 'lenk' },
  chimera: { ship: 'chimera', guns: ['puls', 'plasma', 'bolzen'], tur: [], shield: 'leicht', missile: 'lenk' },
  klapperschlange: { ship: 'klapperschlange', guns: ['massdriver', 'plasmasalve'], tur: ['hetzer', 'boson', 'puls', 'flak'], shield: 'schwer', missile: 'lenk' },
  cobra: { ship: 'cobra', guns: ['puls', 'plasma', 'bolzen'], tur: ['flak', 'puls'], shield: 'schwer', missile: 'lenk' },
  sturmfregatte: { ship: 'sturmfregatte', guns: ['reisszahn', 'plasmasalve'], tur: ['hetzer', 'schlaechter', 'flak', 'puls'], shield: 'schwer', missile: 'lenk' },
};
/** gleiche Waffen auf mehreren Plätzen feuern gemeinsam: etwas stärkere Salve */
export const twin = (g: DuelGear, id: GunId): number => 1 + 0.08 * (Math.max(1, g.guns.filter((q) => q === id).length) - 1);

const KEY = 'x4-sektorbau-duell-waffen', KEY_SHIP = 'x4-sektorbau-duell-schiff';
const keyOf = (ship: DuelShipId) => (ship === 'dragon' ? KEY : `${KEY}-${ship}`);
/** gewähltes Schiff; ohne Wahl das eingebaute, wenn es im Duell fliegt, sonst die Dragon */
export function duelShip(): DuelShipId {
  try { const q = globalThis.localStorage?.getItem(KEY_SHIP); if (q && q in DUEL_SHIPS) return q as DuelShipId; } catch { /* Voreinstellung */ }
  return 'dragon';
}
export function setDuelShip(id: DuelShipId): void { try { globalThis.localStorage?.setItem(KEY_SHIP, id); } catch { /* Speicher nicht verfügbar */ } }
/** Ausrüstung eines Schiffs: gespeicherte Wahl, sonst Türme, Schild und Raketen wie im Hangar des Welleneinsatzes */
export function duelGear(ship: DuelShipId = duelShip()): DuelGear {
  const lo = loadout(), own = lo.ship === ship, S = START[ship], t = own && lo.turret in TURS ? (lo.turret as TurId) : null;
  const base: DuelGear = { ship, guns: [...S.guns], tur: S.tur.map((q, i) => (t && tursFor(ship, i).includes(t) ? t : q)), shield: own ? lo.shield : S.shield, missile: own && lo.missile ? lo.missile : S.missile };
  try {
    const q = JSON.parse(globalThis.localStorage?.getItem(keyOf(ship)) ?? 'null') as Partial<DuelGear> | null;
    if (!q) return base;
    q.guns?.forEach((g, i) => { if (i < base.guns.length && gunsFor(ship).includes(g)) base.guns[i] = g; });
    q.tur?.forEach((g, i) => { if (i < base.tur.length && tursFor(ship, i).includes(g)) base.tur[i] = g; });
    if (q.shield && q.shield in SHIELD_K) base.shield = q.shield;
    if (q.missile && MIS_IDS.includes(q.missile)) base.missile = q.missile;
    if (q.special && specialsOf(ship).includes(q.special)) base.special = q.special;
  } catch { /* Voreinstellung */ }
  return base;
}
/** Plätze: g… Waffenplatz, t… Turmgruppe */
export type GearSlot = `g${number}` | `t${number}` | 'shield' | 'missile' | 'beute' | 'special';
export function setDuelGear(slot: GearSlot, id: string, ship: DuelShipId = duelShip()): DuelGear {
  const g = duelGear(ship), i = Number(slot[1]);
  if (/^g\d$/.test(slot) && i < g.guns.length && gunsFor(ship).includes(id as GunId)) g.guns[i] = id as GunId;
  else if (/^t\d$/.test(slot) && i < g.tur.length && tursFor(ship, i).includes(id as TurId)) g.tur[i] = id as TurId;
  else if (slot === 'shield' && id in SHIELD_K) g.shield = id as DuelShield;
  else if (slot === 'missile' && MIS_IDS.includes(id as MisId)) g.missile = id as MisId;
  else if (slot === 'special' && specialsOf(ship).includes(id as Special)) g.special = id as Special;
  try { globalThis.localStorage?.setItem(keyOf(ship), JSON.stringify(g)); } catch { /* Speicher nicht verfügbar */ }
  return g;
}
