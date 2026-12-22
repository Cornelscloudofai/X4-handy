/**
 * Schweres Gefecht: die vorhandenen Waffen, Türme und Schilde der Dragon in ihrer schweren Fassung. Namen und Eigenart
 * stammen aus dem Welleneinsatz (loadout.ts), die Zahlen gelten nur hier: eine geladene Salve statt Dauerfeuer.
 */
import { loadout } from './loadout';

/** Wirkung eines Treffers: Schild, Rumpf, Systeme; pierce: Anteil am Schild vorbei; arc: greift auf Nachbarseiten über; ion: legt das getroffene System lahm */
export interface Mod { sh: number; hu: number; sys: number; pierce: number; arc: number; ion?: boolean }
export const PLAIN: Mod = { sh: 1, hu: 1, sys: 1, pierce: 0, arc: 0 };

export type GunId = 'puls' | 'bolzen' | 'stoerblitz' | 'plasma' | 'boson' | 'thermal' | 'schrot' | 'tau' | 'neutron' | 'strahl' | 'blitz' | 'massdriver' | 'torpedo';
export interface Gun extends Mod {
  name: string; short: string; text: string; color: string; icon: 'schild' | 'huelle' | 'system' | 'lanze' | 'streu';
  /** Geschosse je Salve, Abstand zwischen zwei Paaren (s), Gesamtwirkung der Salve (1 = Pulslaser), Schub auf das Ziel */
  n: number; gap: number; tot: number; push: number;
  /** Lade- und Nachladezeit (Faktor), Tempo, Reichweite, Streuung (rad) */
  charge: number; reload: number; v: number; range: number; spread: number;
  /** trifft sofort und schwenkt höchstens so weit (rad) selbst aufs Ziel */
  gimbal?: number;
  /** aus der Nähe stärker, auf Abstand schwächer; geht durch ein Wrack hindurch */ near?: boolean; thru?: boolean;
  look: 'flamme' | 'spur' | 'ball' | 'splitter' | 'strahl';
}
const G = (g: Partial<Gun> & Pick<Gun, 'name' | 'short' | 'text' | 'color' | 'icon'>): Gun => ({ ...PLAIN, n: 6, gap: 0.11, tot: 1, push: 1, charge: 1, reload: 1, v: 880, range: 1100, spread: 0.012, look: 'spur', ...g });
export const GUNS: Record<GunId, Gun> = {
  puls: G({ name: 'Pulslaser', short: 'Puls', text: 'bricht Schilde, zehrt an den Nachbarseiten', color: '#7ffff0', icon: 'schild', sh: 1.5, hu: 0.8, sys: 0.9, arc: 0.25, v: 1100 }),
  bolzen: G({ name: 'Bolzenrepetierer', short: 'Bolzen', text: 'reißt offenen Rumpf auf, prallt am Schild ab', color: '#ffd36b', icon: 'huelle', sh: 0.4, hu: 1.45, sys: 1.35, push: 1.6, v: 820 }),
  // eigene Farbe: das blasse Blau der Entladung sähe aus wie die Geschosse der Richtmaß
  stoerblitz: G({ name: 'Störblitz', short: 'Störblitz', text: 'legt durch die offene Seite Systeme lahm', color: '#b98cff', icon: 'system', sh: 0.25, hu: 0.3, sys: 0.2, ion: true, push: 0.5, look: 'ball' }),
  plasma: G({ name: 'Plasmakanone', short: 'Plasma', text: 'langsam und wuchtig, 40 % gehen durch den Schild', color: '#a6ff6b', icon: 'huelle', sh: 1, hu: 0.95, pierce: 0.4, n: 2, tot: 1.05, push: 1.7, charge: 1.3, v: 520, look: 'ball' }),
  boson: G({ name: 'Bosonenlanze', short: 'Lanze', text: 'trifft sofort, lädt am längsten', color: '#e0c3ff', icon: 'lanze', sh: 0.75, hu: 1.15, sys: 1.2, n: 2, gap: 0.16, tot: 1.1, push: 1.3, charge: 1.6, reload: 1.15, range: 1000, gimbal: 0.07, look: 'strahl' }),
  thermal: G({ name: 'Thermal-Desintegrator', short: 'Thermal', text: 'drei Viertel gehen am Schild vorbei', color: '#ff9d2e', icon: 'huelle', sh: 0.8, hu: 0.85, sys: 0.6, pierce: 0.75, tot: 0.76, push: 0.8, look: 'flamme' }),
  schrot: G({ name: 'Schrotbatterie', short: 'Schrot', text: 'verheerend aus nächster Nähe', color: '#ffc070', icon: 'streu', sh: 0.95, hu: 1.1, n: 12, gap: 0.05, push: 1.8, v: 760, range: 520, spread: 0.2, near: true, look: 'splitter' }),
  tau: G({ name: 'Tau-Beschleuniger', short: 'Tau', text: 'dichte Salve auf kurze Entfernung', color: '#ff5a5a', icon: 'streu', sh: 0.95, hu: 1.05, n: 8, gap: 0.07, tot: 1.2, v: 780, range: 340, spread: 0.07 }),
  neutron: G({ name: 'Neutronen-Gatling', short: 'Neutron', text: 'langer Feuerstoß, schnell nachgeladen', color: '#ff8a3d', icon: 'streu', n: 12, gap: 0.09, tot: 0.74, reload: 0.7, charge: 0.85, v: 760, range: 700, spread: 0.06, push: 0.7 }),
  strahl: G({ name: 'Strahlenemitter', short: 'Strahl', text: 'folgt dem Ziel und trifft genau, wenig Wucht', color: '#9ffcff', icon: 'lanze', sh: 1, hu: 0.8, sys: 1.6, n: 16, gap: 0.08, tot: 0.7, push: 0.2, range: 620, gimbal: 0.4, look: 'strahl' }),
  blitz: G({ name: 'Kettenblitz', short: 'Kettenblitz', text: 'springt auch auf Torpedos über', color: '#bfe4ff', icon: 'system', sh: 1.15, hu: 0.55, sys: 0.8, n: 4, gap: 0.12, tot: 0.95, push: 0.4, range: 440, gimbal: 0.45, look: 'strahl' }),
  massdriver: G({ name: 'Mass Driver', short: 'Mass Driver', text: 'sehr schnell, geht durch ein Wrack hindurch', color: '#9fdcff', icon: 'huelle', sh: 0.75, hu: 1.2, sys: 1.5, n: 2, gap: 0.14, tot: 1.05, push: 1.9, charge: 1.15, v: 1800, thru: true }),
  torpedo: G({ name: 'Torpedo', short: 'Torpedo', text: 'ein einziger je Gefecht: großer Schaden, langsam', color: '#ffb070', icon: 'huelle', sh: 0.9, hu: 1, sys: 1.2, n: 1, tot: 2.1, push: 1.4, charge: 1.2, look: 'flamme' }),
};
export const GUN_IDS: GunId[] = (Object.keys(GUNS) as GunId[]).filter((g) => g !== 'torpedo');

export type TurId = 'flak' | 'hetzer' | 'puls' | 'neutron' | 'tau' | 'strahl' | 'plasma' | 'boson';
export interface Tur extends Mod { name: string; text: string; color: string; /** Takt (s) und Schaden gegen das Schiff */ cd: number; dmg: number; range: number; v: number; beam?: boolean; /** Abwehr: Takt, Trefferquote, Schaden am Torpedo */ def: [number, number, number] }
const T = (t: Partial<Tur> & Pick<Tur, 'name' | 'text' | 'color' | 'cd' | 'dmg' | 'def'>): Tur => ({ ...PLAIN, sys: 1.7, range: 460, v: 900, ...t });
export const TURS: Record<TurId, Tur> = {
  flak: T({ name: 'Flakturm', text: 'beste Torpedoabwehr, schwach gegen das Schiff', color: '#ffb070', cd: 1.7, dmg: 4.5, def: [0.4, 0.75, 46] }),
  hetzer: T({ name: 'Hetzer', text: 'schnelle Abwehr, ordentlich gegen Systeme', color: '#ffd9a0', cd: 1.3, dmg: 4.5, def: [0.3, 0.6, 32] }),
  puls: T({ name: 'Pulsturm', text: 'hält Schilde nieder', color: '#7ffff0', cd: 1.6, dmg: 6, sh: 1.6, hu: 0.7, def: [0.42, 0.5, 30] }),
  neutron: T({ name: 'Neutronen-Gatling-Turm', text: 'ausgewogen', color: '#ff8a3d', cd: 1.7, dmg: 6.5, def: [0.36, 0.45, 28] }),
  tau: T({ name: 'Tau-Beschleuniger-Turm', text: 'stark, aber nur aus der Nähe', color: '#ff5a5a', cd: 2, dmg: 11, range: 310, def: [0.6, 0.35, 32] }),
  strahl: T({ name: 'Strahlenturm', text: 'trifft immer, zerlegt Systeme', color: '#9ffcff', cd: 1.8, dmg: 5, sys: 2.5, beam: true, def: [0.5, 0.8, 24] }),
  plasma: T({ name: 'Plasmaturm', text: 'wuchtig, 40 % durch den Schild, schlechte Abwehr', color: '#a6ff6b', cd: 3, dmg: 13, pierce: 0.4, v: 480, def: [1.1, 0.25, 70] }),
  boson: T({ name: 'Bosonenlanzen-Turm', text: 'seltene, schwere Treffer', color: '#c9d6ff', cd: 3.4, dmg: 14, sh: 0.7, hu: 1.2, beam: true, range: 620, def: [1.4, 0.5, 100] }),
};
export const TUR_IDS = Object.keys(TURS) as TurId[];
/** Auftrag beider Türme */
export type Order = 'abwehr' | 'nieder' | 'system';
export const ORDERS: Order[] = ['abwehr', 'nieder', 'system'];
export const ORDER_NAME: Record<Order, string> = { abwehr: 'Abwehr', nieder: 'Niederhalten', system: 'Systeme' };
export const ORDER_TEXT: Record<Order, string> = { abwehr: 'Türme schießen Torpedos ab', nieder: 'ihre getroffene Schildseite lädt nicht nach', system: 'Türme beschießen Systeme durch die offene Seite' };

export type DuelShield = 'leicht' | 'schwer';
export const SHIELD_K: Record<DuelShield, { name: string; text: string; cap: number; regen: number; wait: number }> = {
  leicht: { name: 'Leichter Schild', text: 'lädt früh und schnell nach', cap: 1, regen: 1, wait: 1 },
  schwer: { name: 'Schwerer Schild', text: 'hält die Hälfte mehr aus, lädt spät und langsam', cap: 1.5, regen: 0.6, wait: 1.45 },
};

export interface DuelGear { /** drei Waffenpaare, außen nach innen */ guns: [GunId, GunId, GunId]; /** Türme links, rechts */ tur: [TurId, TurId]; shield: DuelShield }
export const DEFAULT_GEAR: DuelGear = { guns: ['puls', 'bolzen', 'stoerblitz'], tur: ['flak', 'flak'], shield: 'leicht' };
/** zwei bzw. drei gleiche Paare feuern gemeinsam: etwas stärkere Salve */
export const twin = (g: DuelGear, id: GunId): number => 1 + 0.08 * (Math.max(1, g.guns.filter((q) => q === id).length) - 1);

const KEY = 'x4-sektorbau-duell-waffen';
/** Ausrüstung fürs Duell: gespeicherte Wahl, sonst Türme und Schild der eingebauten Dragon und drei vielseitige Paare */
export function duelGear(): DuelGear {
  const lo = loadout(), own = lo.ship === 'dragon', t = own && lo.turret in TURS ? (lo.turret as TurId) : DEFAULT_GEAR.tur[0];
  const base: DuelGear = { guns: [...DEFAULT_GEAR.guns], tur: [t, t], shield: own ? lo.shield : 'leicht' };
  try {
    const q = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null') as Partial<DuelGear> | null;
    if (!q) return base;
    q.guns?.forEach((g, i) => { if (i < 3 && GUN_IDS.includes(g)) base.guns[i] = g; });
    q.tur?.forEach((g, i) => { if (i < 2 && g in TURS) base.tur[i] = g; });
    if (q.shield && q.shield in SHIELD_K) base.shield = q.shield;
  } catch { /* Voreinstellung */ }
  return base;
}
/** Platz weiterschalten: 0–2 Waffenpaare, 3–4 Türme links und rechts, 5 Schild */
export function cycleGear(slot: number, dir: number): DuelGear {
  const g = duelGear(), step = <A>(l: A[], a: A): A => l[(l.indexOf(a) + dir + l.length) % l.length];
  if (slot < 3) g.guns[slot] = step(GUN_IDS, g.guns[slot]); else if (slot < 5) g.tur[slot - 3] = step(TUR_IDS, g.tur[slot - 3]); else g.shield = g.shield === 'leicht' ? 'schwer' : 'leicht';
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(g)); } catch { /* Speicher nicht verfügbar */ }
  return g;
}
