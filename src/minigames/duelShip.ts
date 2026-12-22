/**
 * Eigene Schiffe im Schweren Gefecht. Bilder, Namen und Rollen stammen aus loadout.ts, die Werte gelten nur hier. Jedes
 * Schiff kämpft anders: Dragon mit drei Paaren und Torpedos, Mamba klein und flink, Cobra mit vier Türmen, Waran schwer
 * und träge mit Durchbrand.
 *
 * Größen im echten Verhältnis wie im Welleneinsatz (X4-Längen, siehe DUEL_M). Gegner sind immer dieselben, gleich womit
 * man fliegt: Ausgeglichen wird über die Lage (Vorsprung, Überraschung, Geleit in der Jagd), nicht über versteckte Werte.
 */
import type { SysId } from './duelSim';
import { X4_LENGTH } from './loadout';

/** Spielpunkte je Meter: gilt für alle Schiffe des Schweren Gefechts, eigene wie fremde */
export const DUEL_M = 1.15;
/** Kantenlänge des Schiffsbilds aus der Länge in Metern; hl: halbe Rumpflänge als Bildanteil */
export const sizeOf = (m: number, hl: number): number => Math.round((m * DUEL_M) / (2 * hl));

export type DuelShipId = 'mamba' | 'dragon' | 'cobra' | 'sturmfregatte';
export type Special = 'torpedo' | 'nachbrenner' | 'feuerleitung' | 'durchbrand';
export interface DuelShipDef {
  id: DuelShipId; name: string; role: string; text: string; /** Bildname ohne Endung (shipArt) */ art: string;
  body: { size: number; hl: number; hw: number; mass: number; accel: number; vmax: number; turn: number; shMax: number; hull: number; sysHp: number; at: Partial<Record<SysId, [number, number]>> };
  /** Waffenplätze: Rohre quer zum Bug und Höhe der Mündung (Bildanteile; 0 = Bug) */
  slots: { name: string; us: number[]; v: number }[];
  /** Türme (Bildanteile, Mitte = 0), Turmgruppe und schwere Türme */
  tur: { u: number; v: number; g: number; big?: boolean }[]; groups: string[]; /** Turmgröße (Anteil des Schiffsbilds) */ turD: number;
  missiles: boolean; torps: number;
  special: Special; /** Faktoren: Wucht der Salve, Turmschaden, Ladezeit, Nachladezeit */ dmg: number; tdmg: number; charge: number; reload: number;
  dodge: { v: number; cd: number }; /** Enterkommando an Bord */ board: boolean;
  /** Größe der eigenen Geschosse, Raketen und Düsenfunken (1 = Korvette) */ fx: number;
  /** Jagd: Stunden, die es je Etappe schneller ist als die Dragon; wie weit man es kommen sieht (0 … 1); Flicksätze an Bord */ pace: number; sight: number; kits: number; /** Treffer von hinten richten so viel mehr an (Faktor) */ stern?: number;
}
export const SPECIAL: Record<Special, { name: string; short: string; text: string; color: string; cd: number; dur: number }> = {
  torpedo: { name: 'Torpedo', short: 'Torpedo', text: 'langsam und schwer: der härteste einzelne Schlag', color: '#ffb070', cd: 20, dur: 0 },
  nachbrenner: { name: 'Nachbrenner', short: 'Schub', text: 'drei Sekunden fast doppeltes Tempo, Torpedos verlieren den Anschluss', color: '#7ffff0', cd: 13, dur: 3 },
  feuerleitung: { name: 'Feuerleitung', short: 'Leitung', text: 'acht Sekunden feuern alle Türme doppelt so schnell auf ihr Schiff, jeder Treffer zählt ein Fünftel mehr', color: '#ffd27a', cd: 26, dur: 8 },
  durchbrand: { name: 'Durchbrand', short: 'Durchbrand', text: 'Salve sofort geladen, acht Sekunden lang geht die Hälfte durch den Schild', color: '#ff9a4a', cd: 24, dur: 8 },
};
export const DUEL_SHIPS: Record<DuelShipId, DuelShipDef> = {
  mamba: {
    id: 'mamba', name: 'Mamba', role: 'Jäger', text: 'Klein, schnell, dünne Haut. Mit Fahrt schwer zu treffen, von hinten 60 % mehr Schaden. Keine Türme', art: 'split-jaeger-s',
    body: { size: sizeOf(X4_LENGTH.mamba, 0.476), hl: 0.476, hw: 0.27, mass: 0.12, accel: 330, vmax: 235, turn: 3.1, shMax: 85, hull: 300, sysHp: 60, at: { bug: [0.5, 0.18], antrieb: [0.5, 0.86], schild: [0.5, 0.5] } },
    slots: [{ name: 'Rohr Backbord', us: [-0.067], v: 0.02 }, { name: 'Rohr Steuerbord', us: [0.067], v: 0.02 }],
    tur: [], groups: [], turD: 0, missiles: true, torps: 0, special: 'nachbrenner', dmg: 0.58, tdmg: 0, charge: 0.62, reload: 0.6, dodge: { v: 350, cd: 2.6 }, board: false, fx: 0.5, pace: 1, sight: 0, kits: 2, stern: 1.6,
  },
  dragon: {
    id: 'dragon', name: 'Dragon', role: 'Korvette', text: 'Drei Waffenpaare für jede Lage, zwei Türme, Raketen und Torpedos', art: 'split-dragon',
    body: { size: sizeOf(X4_LENGTH.dragon, 0.429), hl: 0.429, hw: 0.17, mass: 1, accel: 120, vmax: 135, turn: 1.45, shMax: 150, hull: 700, sysHp: 130, at: { bug: [0.5, 0.2], turmL: [0.4, 0.5], turmR: [0.6, 0.5], antrieb: [0.5, 0.82], schild: [0.5, 0.52] } },
    slots: [{ name: 'Bugpaar außen', us: [-0.181, 0.181], v: 0.394 }, { name: 'Bugpaar Mitte', us: [-0.154, 0.154], v: 0.266 }, { name: 'Bugpaar innen', us: [-0.111, 0.111], v: 0.138 }],
    tur: [{ u: -0.074, v: 0.055, g: 0 }, { u: 0.074, v: 0.055, g: 1 }], groups: ['Turm Backbord', 'Turm Steuerbord'], turD: 0.075,
    missiles: true, torps: 5, special: 'torpedo', dmg: 1, tdmg: 1, charge: 1, reload: 1, dodge: { v: 250, cd: 5.5 }, board: true, fx: 1, pace: 0, sight: 0.5, kits: 5,
  },
  cobra: {
    id: 'cobra', name: 'Cobra', role: 'Fregatte', text: 'Vier Türme und der stärkste Schild ihrer Klasse. Keine Raketen, die Türme machen die Arbeit', art: 'split-cobra',
    body: { size: sizeOf(X4_LENGTH.cobra, 0.438), hl: 0.438, hw: 0.2, mass: 1.1, accel: 104, vmax: 120, turn: 1.15, shMax: 195, hull: 860, sysHp: 170, at: { bug: [0.5, 0.25], turmL: [0.42, 0.6], turmR: [0.58, 0.6], antrieb: [0.5, 0.86], schild: [0.5, 0.62] } },
    slots: [{ name: 'Rohr Backbord', us: [-0.038], v: 0.15 }, { name: 'Bugkanone', us: [0], v: 0.047 }, { name: 'Rohr Steuerbord', us: [0.038], v: 0.15 }],
    tur: [{ u: -0.075, v: -0.004, g: 0 }, { u: 0.075, v: -0.004, g: 0 }, { u: -0.08, v: 0.203, g: 1 }, { u: 0.08, v: 0.203, g: 1 }], groups: ['Bugtürme', 'Hecktürme'], turD: 0.066,
    missiles: false, torps: 0, special: 'feuerleitung', dmg: 0.8, tdmg: 1.15, charge: 1, reload: 1, dodge: { v: 215, cd: 6.5 }, board: true, fx: 0.95, pace: 0, sight: 0.6, kits: 6,
  },
  sturmfregatte: {
    id: 'sturmfregatte', name: 'Waran', role: 'Sturmfregatte', text: 'Zwei schwere Bugrohre, sechs Türme, dicke Panzerung. Träge: Wer zu spät dreht, wird getroffen', art: 'split-sturmfregatte',
    body: { size: sizeOf(X4_LENGTH.sturmfregatte, 0.479), hl: 0.479, hw: 0.14, mass: 7, accel: 58, vmax: 88, turn: 0.6, shMax: 290, hull: 2400, sysHp: 520, at: { bug: [0.5, 0.15], turmL: [0.41, 0.43], turmR: [0.59, 0.43], antrieb: [0.5, 0.9], schild: [0.5, 0.6] } },
    slots: [{ name: 'Bugrohr Backbord', us: [-0.03], v: 0.025 }, { name: 'Bugrohr Steuerbord', us: [0.028], v: 0.025 }],
    tur: [{ u: -0.078, v: -0.197, g: 0 }, { u: 0.078, v: -0.197, g: 0 }, { u: -0.097, v: -0.067, g: 1, big: true }, { u: 0.097, v: -0.067, g: 1, big: true }, { u: -0.093, v: 0.108, g: 2 }, { u: 0.093, v: 0.108, g: 2 }],
    groups: ['Bugtürme', 'Schwere Türme', 'Hecktürme'], turD: 0.046, missiles: false, torps: 0, special: 'durchbrand', dmg: 1.95, tdmg: 1.05, charge: 1.2, reload: 1.15, dodge: { v: 120, cd: 9 }, board: true, fx: 1.45, pace: -1, sight: 1, kits: 8,
  },
};
/** Kräfteverhältnis: wie gut man dasteht, gemessen auf Stufe 3 mit einem geübten Testspieler; k: Punkte für das Wagnis */
export type Odds = 'überlegen' | 'ausgeglichen' | 'gewagt' | 'tollkühn';
export const ODDS_K: Record<Odds, number> = { überlegen: 0.7, ausgeglichen: 1, gewagt: 1.4, tollkühn: 2.2 };
export const DUEL_SHIP_IDS: DuelShipId[] = ['mamba', 'dragon', 'cobra', 'sturmfregatte'];
