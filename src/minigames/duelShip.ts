/**
 * Eigene Schiffe im Schweren Gefecht. Bilder, Namen und Rollen stammen aus loadout.ts, die Werte gelten nur hier. Jedes
 * Schiff kämpft anders: Dragon mit drei Paaren und Torpedos, Mamba klein und flink, Cobra mit vier Türmen, Waran schwer
 * und träge mit Durchbrand.
 *
 * Größen im echten Verhältnis wie im Welleneinsatz (X4-Längen, siehe DUEL_M). Gegner sind immer dieselben, gleich womit
 * man fliegt: Ausgeglichen wird über die Lage (Vorsprung, Überraschung, Geleit in der Jagd), nicht über versteckte Werte.
 */
import type { SysId } from './duelSim';
import { amBauch, GROSS, type GrossId } from '../data/turmplaetze';
import { SHIPS, X4_LENGTH } from './loadout';

/** Spielpunkte je Meter: gilt für alle Schiffe des Schweren Gefechts, eigene wie fremde */
export const DUEL_M = 1.15;
/** Kantenlänge des Schiffsbilds aus der Länge in Metern; hl: halbe Rumpflänge als Bildanteil */
export const sizeOf = (m: number, hl: number): number => Math.round((m * DUEL_M) / (2 * hl));

export type DuelShipId = 'mamba' | 'balaur' | 'chimera' | 'dragon' | 'cobra' | 'sturmfregatte' | 'klapperschlange';
export type Special = 'torpedo' | 'nachbrenner' | 'feuerleitung' | 'durchbrand' | 'stoss' | 'vollsalve' | 'ueberladung'
  // verdient (duelQuests.ts), Wirkung in duelTricks.ts
  | 'stille' | 'trugbild' | 'kehre' | 'sporn' | 'fang' | 'brand' | 'bohrer' | 'streu' | 'punkt' | 'sperrfeuer' | 'haken' | 'spiegel' | 'welle' | 'strahl';
export interface WingTur { min: number; max: number; cover: [number, number][] }
export interface DuelShipDef {
  id: DuelShipId; name: string; role: string; text: string; /** Bildname ohne Endung (shipArt) */ art: string;
  body: { size: number; hl: number; hw: number; mass: number; accel: number; vmax: number; turn: number; shMax: number; hull: number; sysHp: number; at: Partial<Record<SysId, [number, number]>> };
  /** Waffenplätze: Rohre quer zum Bug und Höhe der Mündung (Bildanteile; 0 = Bug) */
  slots: { name: string; us: number[]; v: number }[];
  /** Türme (Bildanteile, Mitte = 0), Turmgruppe und schwere Türme */
  tur: { u: number; v: number; g: number; big?: boolean; /** am Bauch: im Bild verborgen, die Schüsse kommen unter dem Rumpfrand hervor */ belly?: boolean; /** Rohr unter einer Panzerplatte (Umriss cover): dreht sich seitlich heraus, Schwenk in Grad ab geradeaus, positiv nach außen */ wing?: WingTur }[]; groups: string[]; /** Turmgröße (Anteil des Schiffsbilds) */ turD: number;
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
  stoss: { name: 'Stoßangriff', short: 'Stoß', text: 'schießt nach vorn, die Salve ist geladen und trifft zwei Sekunden lang die Hälfte härter', color: '#ffb84a', cd: 11, dur: 2 },
  vollsalve: { name: 'Vollsalve', short: 'Vollsalve', text: 'die nächste volle Salve kommt aus allen fünf Rohren, mit allen eingebauten Waffen zugleich', color: '#ff6a4a', cd: 20, dur: 7 },
  ueberladung: { name: 'Überladung', short: 'Überladen', text: 'zehn Sekunden lang laden die Hauptkanonen doppelt so schnell', color: '#ffd27a', cd: 30, dur: 10 },
  stille: { name: 'Antrieb aus', short: 'Stille', text: 'fünf Sekunden ohne Antrieb weitergleiten: Der Gegner sieht dich nicht. Dein erster Schuss daraus trifft doppelt so hart, danach sieht er dich wieder', color: '#9fc3ff', cd: 18, dur: 5 },
  trugbild: { name: 'Trugbild', short: 'Trugbild', text: 'sieben Sekunden fliegt ein Bild deines Schiffs neben dir her, und der Gegner schießt auf das Bild', color: '#8ff0e0', cd: 22, dur: 7 },
  kehre: { name: 'Kehrtwende', short: 'Wende', text: 'dreht den Bug blitzschnell zum Gegner, die Salve ist geladen und trifft ein Drittel härter', color: '#ffd27a', cd: 10, dur: 0.36 },
  sporn: { name: 'Rammsporn', short: 'Rammen', text: 'schießt nach vorn und rammt: Der Gegner nimmt schweren Schaden, dein Schiff keinen', color: '#ff7a4a', cd: 15, dur: 2.2 },
  fang: { name: 'Auffangen', short: 'Fangen', text: 'vier Sekunden richten Treffer keinen Schaden an. Ihre Wucht geht in deine nächste Salve, die dadurch mehr als doppelt so stark werden kann', color: '#8fd0ff', cd: 17, dur: 4 },
  brand: { name: 'Brandladung', short: 'Brand', text: 'die nächste volle Salve setzt den Gegner zehn Sekunden in Brand. Das Feuer schadet dem Rumpf auch durch den Schild', color: '#ff7a3a', cd: 22, dur: 8 },
  bohrer: { name: 'Bohrtorpedo', short: 'Bohrer', text: 'ein Torpedo, der durch den Schild geht und erst im Rumpf explodiert', color: '#ff9a5a', cd: 20, dur: 0 },
  streu: { name: 'Streutorpedo', short: 'Streuer', text: 'zerfällt kurz vor dem Ziel in sechs Raketen. Jede fliegt auf einen anderen Turm oder ein Modul zu, auch durch den Schild', color: '#ffd27a', cd: 20, dur: 0 },
  punkt: { name: 'Punktfeuer', short: 'Punkt', text: 'acht Sekunden schießen alle Türme auf ein und denselben Turm oder dasselbe Modul des Gegners, auch durch den Schild', color: '#ff9ad0', cd: 24, dur: 8 },
  sperrfeuer: { name: 'Sperrfeuer', short: 'Sperre', text: 'acht Sekunden schießen deine Türme anfliegende Geschosse und Torpedos ab', color: '#9ff0c0', cd: 24, dur: 8 },
  haken: { name: 'Fanghaken', short: 'Haken', text: 'ein Seil hält den Gegner sechs Sekunden fest: Er kann kaum drehen und nicht fliehen. Deine Salve ist sofort geladen', color: '#ffc27a', cd: 20, dur: 6 },
  spiegel: { name: 'Abpraller', short: 'Panzer', text: 'sieben Sekunden prallen Geschosse von deinem Bug ab und fliegen zum Gegner zurück', color: '#bfe8ff', cd: 24, dur: 7 },
  welle: { name: 'Druckwelle', short: 'Welle', text: 'zerstört Torpedos und Geschosse rundum, wirft Jäger zurück und nimmt dem Gegner auf jeder Seite fast die Hälfte seines Schilds', color: '#9fd8ff', cd: 18, dur: 0.9 },
  strahl: { name: 'Bugstrahl', short: 'Strahl', text: 'vier Sekunden lang schießen alle vier Hauptkanonen einen einzigen Strahl. Er folgt deinem Bug', color: '#ffb46b', cd: 34, dur: 4 },
};
/** Länge des Rohrs unter der Platte (Anteil des Schiffsbilds), Anteil hinter dem Drehpunkt, Breite; wie im Welleneinsatz */
export const ROHR = { len: 0.12, root: 0.12, wide: 1.6 };
/** Klapperschlange: die vier L-Türme sitzen wie im Welleneinsatz in der Bordwand, ihre Rohre kommen unter der Kante hervor */
const WINGS = (SHIPS.klapperschlange.lMounts ?? []).map((q) => ({ u: q.x, v: q.y, g: 1, big: true, wing: { min: q.min, max: q.max, cover: q.cover } }));
/** Turmplätze aus dem 3D-Modell, dieselben wie im Welleneinsatz; gruppe: Turmgruppe, -1 lässt den Platz aus */
const plaetze = (id: GrossId, gruppe: (v: number, d: number, kipp: number) => number): DuelShipDef['tur'] => GROSS[id].plaetze.flatMap(([u, v, d, k]) => { const g = gruppe(v, d, k); return g < 0 ? [] : [{ u, v, g, ...(d > 0.05 ? { big: true } : {}), ...(amBauch(k) ? { belly: true } : {}) }]; });
/** Bugrohre aus dem 3D-Modell: quer, und Höhe der Mündung im Bild (0 = Bug) */
const rohre = (id: GrossId, innen: boolean): { us: number[]; v: number } => { const R = GROSS[id].rohre.filter(([u], _, a) => innen === Math.abs(u) <= Math.min(...a.map((q) => Math.abs(q[0]))) + 0.001); return { us: R.map((q) => q[0]).sort((a, b) => a - b), v: R[0][1] + 0.5 }; };
export const DUEL_SHIPS: Record<DuelShipId, DuelShipDef> = {
  mamba: {
    id: 'mamba', name: 'Mamba', role: 'Jäger', text: 'Klein, schnell, dünne Haut. Mit Fahrt schwer zu treffen, von hinten 60 % mehr Schaden. Keine Türme', art: 'split-jaeger-s',
    body: { size: sizeOf(X4_LENGTH.mamba, 0.476), hl: 0.476, hw: 0.27, mass: 0.12, accel: 330, vmax: 235, turn: 3.1, shMax: 85, hull: 300, sysHp: 60, at: { bug: [0.5, 0.18], antrieb: [0.5, 0.86], schild: [0.5, 0.5] } },
    slots: [{ name: 'Rohr Backbord', us: [-0.067], v: 0.02 }, { name: 'Rohr Steuerbord', us: [0.067], v: 0.02 }],
    tur: [], groups: [], turD: 0, missiles: true, torps: 0, special: 'nachbrenner', dmg: 0.58, tdmg: 0, charge: 0.62, reload: 0.6, dodge: { v: 350, cd: 2.6 }, board: false, fx: 0.5, pace: 1, sight: 0, kits: 2, stern: 1.6,
  },
  balaur: {
    id: 'balaur', name: 'Balaur', role: 'Schwerer Jäger', text: 'Vier Kanonen, drei Triebwerke. Hineinstoßen, zuschlagen, weg. Von hinten 50 % mehr Schaden', art: 'split-balaur',
    body: { size: sizeOf(X4_LENGTH.balaur, 0.432), hl: 0.432, hw: 0.3, mass: 0.14, accel: 330, vmax: 226, turn: 2.8, shMax: 90, hull: 380, sysHp: 75, at: { bug: [0.5, 0.25], antrieb: [0.5, 0.84], schild: [0.5, 0.55] } },
    slots: [{ name: 'Außenrohre', us: [-0.212, 0.218], v: 0.13 }, { name: 'Innenrohre', us: [-0.158, 0.16], v: 0.142 }],
    tur: [], groups: [], turD: 0, missiles: false, torps: 0, special: 'stoss', dmg: 0.72, tdmg: 0, charge: 0.68, reload: 0.68, dodge: { v: 340, cd: 2.9 }, board: false, fx: 0.55, pace: 1, sight: 0.1, kits: 2, stern: 1.5,
  },
  chimera: {
    id: 'chimera', name: 'Chimera', role: 'Schwerer Jäger', text: 'Fünf Kanonen, die dickste Haut unter den Jägern, breites Ziel. Von hinten 40 % mehr Schaden', art: 'split-chimera',
    body: { size: sizeOf(X4_LENGTH.chimera, 0.396), hl: 0.396, hw: 0.31, mass: 0.17, accel: 290, vmax: 204, turn: 2.4, shMax: 100, hull: 470, sysHp: 90, at: { bug: [0.5, 0.22], antrieb: [0.5, 0.8], schild: [0.5, 0.5] } },
    slots: [{ name: 'Außenrohre', us: [-0.208, 0.21], v: 0.167 }, { name: 'Innenrohre', us: [-0.0965, 0.0965], v: 0.262 }, { name: 'Bugrohr', us: [0], v: 0.077 }],
    tur: [], groups: [], turD: 0, missiles: false, torps: 0, special: 'vollsalve', dmg: 0.8, tdmg: 0, charge: 0.8, reload: 0.74, dodge: { v: 310, cd: 3.4 }, board: false, fx: 0.6, pace: 1, sight: 0.15, kits: 2, stern: 1.4,
  },
  dragon: {
    id: 'dragon', name: 'Dragon', role: 'Korvette', text: 'Drei Waffenpaare für jede Lage, zwei Türme, Raketen und Torpedos', art: 'split-dragon',
    body: { size: sizeOf(X4_LENGTH.dragon, 0.429), hl: 0.429, hw: 0.17, mass: 1, accel: 120, vmax: 135, turn: 1.45, shMax: 150, hull: 700, sysHp: 130, at: { bug: [0.5, 0.2], turmL: [0.4, 0.5], turmR: [0.6, 0.5], antrieb: [0.5, 0.82], schild: [0.5, 0.52] } },
    slots: [{ name: 'Bugpaar außen', us: [-0.196, 0.196], v: 0.394 }, { name: 'Bugpaar Mitte', us: [-0.154, 0.154], v: 0.266 }, { name: 'Bugpaar innen', us: [-0.111, 0.111], v: 0.138 }],
    tur: [{ u: -0.072, v: 0.056, g: 0 }, { u: 0.072, v: 0.056, g: 1 }], groups: ['Turm Backbord', 'Turm Steuerbord'], turD: 0.06,
    missiles: true, torps: 5, special: 'torpedo', dmg: 1, tdmg: 1, charge: 1, reload: 1, dodge: { v: 250, cd: 5.5 }, board: true, fx: 1, pace: 0, sight: 0.5, kits: 5,
  },
  cobra: {
    id: 'cobra', name: 'Cobra', role: 'Fregatte', text: 'Vier Türme und der stärkste Schild ihrer Klasse. Keine Raketen, die Türme machen die Arbeit', art: 'split-cobra',
    body: { size: sizeOf(X4_LENGTH.cobra, 0.438), hl: 0.438, hw: 0.2, mass: 1.1, accel: 104, vmax: 120, turn: 1.15, shMax: 195, hull: 860, sysHp: 170, at: { bug: [0.5, 0.25], turmL: [0.42, 0.6], turmR: [0.58, 0.6], antrieb: [0.5, 0.86], schild: [0.5, 0.62] } },
    slots: [{ name: 'Rohr Backbord', us: [-0.038], v: 0.15 }, { name: 'Bugkanone', us: [0], v: 0.047 }, { name: 'Rohr Steuerbord', us: [0.038], v: 0.15 }],
    tur: [{ u: -0.077, v: -0.002, g: 0 }, { u: 0.077, v: -0.002, g: 0 }, { u: -0.115, v: 0.211, g: 1 }, { u: 0.115, v: 0.211, g: 1 }], groups: ['Bugtürme', 'Hecktürme'], turD: 0.054,
    missiles: false, torps: 0, special: 'feuerleitung', dmg: 0.8, tdmg: 1.15, charge: 1, reload: 1, dodge: { v: 215, cd: 6.5 }, board: true, fx: 0.95, pace: 0, sight: 0.6, kits: 6,
  },
  sturmfregatte: {
    id: 'sturmfregatte', name: 'Waran', role: 'Sturmfregatte', text: 'Zwei schwere Bugrohre, zehn Türme, vier davon am Bauch, dicke Panzerung. Träge: Wer zu spät dreht, wird getroffen', art: 'split-sturmfregatte',
    body: { size: sizeOf(X4_LENGTH.sturmfregatte, 0.479), hl: 0.479, hw: 0.14, mass: 7, accel: 58, vmax: 88, turn: 0.6, shMax: 230, hull: 1850, sysHp: 520, at: { bug: [0.5, 0.15], turmL: [0.41, 0.43], turmR: [0.59, 0.43], antrieb: [0.5, 0.9], schild: [0.5, 0.6] } },
    slots: [{ name: 'Bugrohr Backbord', us: [rohre('waran', true).us[0]], v: 0.027 }, { name: 'Bugrohr Steuerbord', us: [rohre('waran', true).us[1]], v: 0.027 }],
    tur: plaetze('waran', (v, d, k) => (amBauch(k) ? 3 : d > 0.05 ? 1 : v < 0 ? 0 : 2)),
    groups: ['Bugtürme', 'Schwere Türme', 'Hecktürme', 'Bauchtürme'], turD: SHIPS.sturmfregatte.turretD!, missiles: false, torps: 0, special: 'durchbrand', dmg: 1.95, tdmg: 1.05, charge: 1.2, reload: 1.15, dodge: { v: 120, cd: 9 }, board: true, fx: 1.45, pace: -1, sight: 1, kits: 8,
  },
  klapperschlange: {
    id: 'klapperschlange', name: 'Klapperschlange', role: 'Zerstörer', text: '906 Meter, vier Hauptkanonen, sechzehn Türme. Dreht sehr langsam: weit vorhalten', art: 'split-klapperschlange',
    body: { size: sizeOf(X4_LENGTH.klapperschlange, 0.488), hl: 0.488, hw: 0.135, mass: 16, accel: 30, vmax: 60, turn: 0.3, shMax: 560, hull: 6200, sysHp: 1250, at: { bug: [0.5, 0.1], turmL: [0.42, 0.42], turmR: [0.58, 0.42], antrieb: [0.5, 0.92], schild: [0.5, 0.56] } },
    slots: [{ name: 'Hauptkanonen innen', ...rohre('klapperschlange', true) }, { name: 'Hauptkanonen außen', ...rohre('klapperschlange', false) }],
    tur: [...plaetze('klapperschlange', (v, _, k) => (Math.abs(k) === 90 ? -1 : amBauch(k) ? 2 : v < 0 ? 0 : 3)), ...WINGS],
    groups: ['Bugtürme', 'Seitentürme', 'Bauchtürme', 'Hecktürme'], turD: SHIPS.klapperschlange.turretD!, missiles: false, torps: 0, special: 'ueberladung', dmg: 3.6, tdmg: 0.62, charge: 1.45, reload: 1.25, dodge: { v: 62, cd: 14 }, board: true, fx: 1.9, pace: -2, sight: 1, kits: 10,
  },
};
/** Kräfteverhältnis: wie gut man dasteht, gemessen auf Stufe 3 mit einem geübten Testspieler; k: Punkte für das Wagnis */
export type Odds = 'überlegen' | 'ausgeglichen' | 'gewagt' | 'tollkühn';
export const ODDS_K: Record<Odds, number> = { überlegen: 0.7, ausgeglichen: 1, gewagt: 1.4, tollkühn: 2.2 };
export const DUEL_SHIP_IDS: DuelShipId[] = ['mamba', 'balaur', 'chimera', 'dragon', 'cobra', 'sturmfregatte', 'klapperschlange'];
/** Jäger: klein und schnell, fliegen und kämpfen anders als alles mit Türmen */
export const isFighter = (id: DuelShipId): boolean => DUEL_SHIPS[id].body.mass < 0.5;
/** zu träge, um einem Schiff zum Sprungtor zu folgen */
export const isHeavy = (id: DuelShipId): boolean => DUEL_SHIPS[id].body.mass > 5;
