/**
 * Eigene Schiffe im Schweren Gefecht. Bilder, Namen und Rollen stammen aus loadout.ts, die Werte gelten nur hier. Jedes
 * Schiff kämpft anders: Dragon mit drei Paaren und Torpedos, Mamba klein und flink, Cobra mit vier Türmen, Waran schwer
 * und träge mit Durchbrand. Der Gegner tritt je nach Schiff verschieden stark an (foe).
 */
import type { SysId } from './duelSim';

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
  foe: { hull: number; dmg: number };
}
export const SPECIAL: Record<Special, { name: string; short: string; text: string; color: string; cd: number; dur: number }> = {
  torpedo: { name: 'Torpedo', short: 'Torpedo', text: 'langsam und schwer: der härteste einzelne Schlag', color: '#ffb070', cd: 20, dur: 0 },
  nachbrenner: { name: 'Nachbrenner', short: 'Schub', text: 'drei Sekunden fast doppeltes Tempo, Torpedos verlieren den Anschluss', color: '#7ffff0', cd: 13, dur: 3 },
  feuerleitung: { name: 'Feuerleitung', short: 'Leitung', text: 'acht Sekunden feuern alle Türme doppelt so schnell auf ihr Schiff, jeder Treffer zählt ein Fünftel mehr', color: '#ffd27a', cd: 26, dur: 8 },
  durchbrand: { name: 'Durchbrand', short: 'Durchbrand', text: 'Salve sofort geladen, acht Sekunden lang geht die Hälfte durch den Schild', color: '#ff9a4a', cd: 24, dur: 8 },
};
export const DUEL_SHIPS: Record<DuelShipId, DuelShipDef> = {
  mamba: {
    id: 'mamba', name: 'Mamba', role: 'Jäger', text: 'Klein, schnell, dünne Haut. Umkreisen, ausweichen, von hinten zustechen. Keine Türme', art: 'split-jaeger-s',
    body: { size: 120, hl: 0.46, hw: 0.26, mass: 0.4, accel: 235, vmax: 205, turn: 2.5, shMax: 105, hull: 430, sysHp: 85, at: { bug: [0.5, 0.18], antrieb: [0.5, 0.86], schild: [0.5, 0.5] } },
    slots: [{ name: 'Rohr Backbord', us: [-0.067], v: 0.02 }, { name: 'Rohr Steuerbord', us: [0.067], v: 0.02 }],
    tur: [], groups: [], turD: 0, missiles: true, torps: 0, special: 'nachbrenner', dmg: 0.72, tdmg: 0, charge: 0.72, reload: 0.68, dodge: { v: 330, cd: 3.4 }, board: false, foe: { hull: 0.62, dmg: 0.6 },
  },
  dragon: {
    id: 'dragon', name: 'Dragon', role: 'Korvette', text: 'Drei Waffenpaare für jede Lage, zwei Türme, Raketen und Torpedos', art: 'split-dragon',
    body: { size: 200, hl: 0.42, hw: 0.17, mass: 1, accel: 120, vmax: 135, turn: 1.45, shMax: 150, hull: 700, sysHp: 130, at: { bug: [0.5, 0.2], turmL: [0.4, 0.5], turmR: [0.6, 0.5], antrieb: [0.5, 0.82], schild: [0.5, 0.52] } },
    slots: [{ name: 'Bugpaar außen', us: [-0.181, 0.181], v: 0.394 }, { name: 'Bugpaar Mitte', us: [-0.154, 0.154], v: 0.266 }, { name: 'Bugpaar innen', us: [-0.111, 0.111], v: 0.138 }],
    tur: [{ u: -0.074, v: 0.055, g: 0 }, { u: 0.074, v: 0.055, g: 1 }], groups: ['Turm Backbord', 'Turm Steuerbord'], turD: 0.075,
    missiles: true, torps: 5, special: 'torpedo', dmg: 1, tdmg: 1, charge: 1, reload: 1, dodge: { v: 250, cd: 5.5 }, board: true, foe: { hull: 1, dmg: 1 },
  },
  cobra: {
    id: 'cobra', name: 'Cobra', role: 'Fregatte', text: 'Vier Türme und der stärkste Schild ihrer Klasse. Keine Raketen, die Türme machen die Arbeit', art: 'split-cobra',
    body: { size: 222, hl: 0.44, hw: 0.2, mass: 1.35, accel: 104, vmax: 120, turn: 1.15, shMax: 195, hull: 860, sysHp: 170, at: { bug: [0.5, 0.25], turmL: [0.42, 0.6], turmR: [0.58, 0.6], antrieb: [0.5, 0.86], schild: [0.5, 0.62] } },
    slots: [{ name: 'Rohr Backbord', us: [-0.038], v: 0.15 }, { name: 'Bugkanone', us: [0], v: 0.047 }, { name: 'Rohr Steuerbord', us: [0.038], v: 0.15 }],
    tur: [{ u: -0.075, v: -0.004, g: 0 }, { u: 0.075, v: -0.004, g: 0 }, { u: -0.08, v: 0.203, g: 1 }, { u: 0.08, v: 0.203, g: 1 }], groups: ['Bugtürme', 'Hecktürme'], turD: 0.066,
    missiles: false, torps: 0, special: 'feuerleitung', dmg: 0.8, tdmg: 1.15, charge: 1, reload: 1, dodge: { v: 215, cd: 6.5 }, board: true, foe: { hull: 1.1, dmg: 1.2 },
  },
  sturmfregatte: {
    id: 'sturmfregatte', name: 'Waran', role: 'Sturmfregatte', text: 'Zwei schwere Bugrohre, sechs Türme, dicke Panzerung. Träge: Wer zu spät dreht, wird getroffen', art: 'split-sturmfregatte',
    body: { size: 320, hl: 0.48, hw: 0.14, mass: 2.8, accel: 74, vmax: 98, turn: 0.72, shMax: 285, hull: 1700, sysHp: 290, at: { bug: [0.5, 0.15], turmL: [0.41, 0.43], turmR: [0.59, 0.43], antrieb: [0.5, 0.9], schild: [0.5, 0.6] } },
    slots: [{ name: 'Bugrohr Backbord', us: [-0.03], v: 0.025 }, { name: 'Bugrohr Steuerbord', us: [0.028], v: 0.025 }],
    tur: [{ u: -0.078, v: -0.197, g: 0 }, { u: 0.078, v: -0.197, g: 0 }, { u: -0.097, v: -0.067, g: 1, big: true }, { u: 0.097, v: -0.067, g: 1, big: true }, { u: -0.093, v: 0.108, g: 2 }, { u: 0.093, v: 0.108, g: 2 }],
    groups: ['Bugtürme', 'Schwere Türme', 'Hecktürme'], turD: 0.046, missiles: false, torps: 0, special: 'durchbrand', dmg: 1.55, tdmg: 0.8, charge: 1.15, reload: 1.1, dodge: { v: 165, cd: 8 }, board: true, foe: { hull: 1.9, dmg: 1.9 },
  },
};
export const DUEL_SHIP_IDS: DuelShipId[] = ['mamba', 'dragon', 'cobra', 'sturmfregatte'];
