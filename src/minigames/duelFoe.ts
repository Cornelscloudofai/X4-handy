/**
 * Gegner des Schweren Gefechts: Schiff, Eigenart und Stimme. Die Regeln selbst stehen in duelSim.ts und fragen hier nur
 * nach. Neue Gegner brauchen einen Eintrag in FOES, sonst nichts.
 */
import type { ActKind, Mood, SysId } from './duelSim';
import type { ModStats } from './mods';

export type FoeId = 'richtmass' | 'rate' | 'xenon';
/** was der Gegner sagt; fehlt ein Eintrag, schweigt er dazu */
export type FoeSay = 'anruf' | 'respekt' | 'gereizt' | 'offen' | 'ersterTreffer' | 'seite' | 'loesen' | 'unterbrochen' | 'antrieb' | 'bug' | 'rammen' | 'flucht' | 'sprungWeg' | 'ergeben' | 'verrat' | 'liest' | 'gestoert' | 'loesegeld' | 'alarm' | 'warte' | 'tor' | 'liegt' | 'notantrieb';

export interface Foe {
  id: FoeId; name: string; /** „der …“ (Wesfall) */ der: string; /** Anzeige im Gefecht */ plate: string; /** Zeile in Listen */ sub: string; intro: string;
  /** Bilder: Fraktion, Schiff und Türme (shipArt), Turmgröße (Anteil des Schiffsbilds), Farbe von Schild, Geschossen und Trümmern */
  side: 'pirat' | 'xenon' | 'heg'; art: string; turret: string; turR: number; shield: string; shot: string; plasma: string; scrap: string;
  ship: { size: number; hl: number; hw: number; mass: number; accel: number; vmax: number; turn: number; shMax: number; hull: number; sysHp: number; at: Record<SysId, [number, number]> };
  /** Bugrohre: quer und nach vorn (Bildanteile, Mitte = 0) */ guns: [number, number][];
  /** Türme (Bildanteile, Mitte = 0) und das System, zu dem sie gehören */ turrets: { u: number; v: number; sys: SysId }[];
  torps: number;
  /** Abstand, den er hält (ruhig, gereizt); Pausen zwischen Angriffen (Faktor); Vorliebe für Angriffe */
  dist: [number, number]; pause: number; likes: Partial<Record<ActKind, number>>;
  /** lässt sich von Schaden allein nicht unterbrechen */ steady: boolean;
  /** liest Ausweichseite und täuscht an */ learns: boolean;
  /** setzt sich ab, um Schilde zu laden: ab so vielen offenen Seiten, Sperre danach (s); null: nie */ loose: { holes: number; cd: number } | null;
  /** Entscheidung ab diesem Hüllenanteil: ergeben (Wahrscheinlichkeit), springen, rammen */
  end: { at: number; yield: (m: Mood, wrecked: number) => number; flee: (m: Mood) => number; jump: number; /** versucht den Sprung nach so vielen Sekunden noch einmal */ again: number; rams: boolean };
  crew: boolean; /** hat Leute an Bord (entern möglich) */
  opts: [string, string]; say: Partial<Record<FoeSay, string>>;
  /** drittes Ziel beim Entern */ loot: { name: string; text: string };
}

export const FOES: Record<FoeId, Foe> = {
  richtmass: {
    id: 'richtmass', name: 'Richtmaß', der: 'der Richtmaß', plate: 'RICHTMASS', sub: 'Korvette der Hegemonie. Liest dich, täuscht an, lernt aus jedem Gefecht',
    intro: 'Deine Dragon gegen eine einzelne Korvette der Hegemonie. Beide Schiffe haben vier Schildseiten und Systeme, die ausfallen. Es gibt keine Wellen und kein Dauerfeuer: Jede Salve wird geladen, jeder Angriff der Richtmaß kündigt sich an.',
    side: 'heg', art: 'heg-korvette', turret: 'turret-splitter', turR: 0.0433, shield: '#8fb8ff', shot: '#cfe0ff', plasma: '#7fb0ff', scrap: '#8a909c',
    ship: { size: 215, hl: 0.47, hw: 0.14, mass: 1.25, accel: 95, vmax: 112, turn: 1.0, shMax: 235, hull: 3300, sysHp: 430, at: { bug: [0.5, 0.17], turmL: [0.43, 0.5], turmR: [0.57, 0.5], antrieb: [0.5, 0.9], schild: [0.5, 0.56] } },
    guns: [[-0.054, 0.364], [0.054, 0.364], [-0.037, 0.364], [0.055, 0.364]],
    turrets: [{ u: -0.054, v: -0.15, sys: 'turmL' }, { u: -0.084, v: 0.183, sys: 'turmL' }, { u: 0.054, v: -0.15, sys: 'turmR' }, { u: 0.083, v: 0.183, sys: 'turmR' }],
    torps: 6, dist: [345, 300], pause: 1, likes: {}, steady: false, learns: true, loose: { holes: 2, cd: 30 },
    end: { at: 0.3, yield: (m, w) => (m === 'respekt' ? 0.35 + 0.2 * w : m === 'offen' ? 0.15 + 0.12 * w : 0), flee: (m) => (m === 'gereizt' ? 0 : 0.6), jump: 15, again: 0, rams: true },
    crew: true, opts: ['Kennung durchgeben', '„Räumen Sie den Kurs.“'],
    say: {
      anruf: 'Split-Korvette, hier Hegemonie-Korvette Richtmaß. Sie stehen drei Kilometer in gesperrtem Raum. Kennung und Ladung, sofort.',
      respekt: 'Kennung notiert. Sie haben die Durchsage gehört. Drehen Sie bei, oder ich setze sie durch.',
      gereizt: 'Eine Dragon, allein. Geschütze frei. Das wird im Bericht zwei Zeilen brauchen.',
      offen: 'Keine Antwort. Richtmaß an Gefechtsstände: Ziel ist als feindlich geführt.',
      ersterTreffer: 'Treffer mittschiffs. Schadensmeldung an mich, nicht auf den offenen Kanal.',
      seite: 'Schild ausgefallen. Schiff drehen, offene Seite weg von ihm.',
      loesen: 'Abstand. Generator auf Volllast, zehn Sekunden.',
      unterbrochen: 'Feuerleitung unterbrochen! Neu ansetzen.',
      antrieb: 'Antrieb fällt aus. Wir treiben.', bug: 'Bugkanonen melden sich nicht mehr.',
      rammen: 'Alle Mann festhalten. Voraus, volle Kraft.',
      flucht: 'Sprungantrieb hochfahren. Wir melden das und kommen nicht allein wieder.',
      sprungWeg: 'Der Sprungantrieb hat die Ladung verloren!',
      ergeben: 'Richtmaß stellt das Feuer ein. Einundvierzig Leute an Bord. Ich übergebe das Schiff.',
      verrat: 'Er schießt weiter. Dann eben bis zum Ende.',
      liest: 'Er weicht immer zur selben Seite aus. Bugkanonen: letzte zwei Rohre vorhalten.',
      gestoert: 'Alle Pulte dunkel. Maschine, ich brauche Schub, sofort!',
      alarm: 'Alarm! Klappen zu, Leinen los, alle Mann an Bord! Wer hat Wache?',
      warte: 'Sie kommen spät. Ich habe die Zeit genutzt. Bleiben Sie, wo Sie sind, und es kostet Sie nur das Schiff.',
      tor: 'Richtmaß an Torwache: Kennung folgt. Tor öffnen und hinter mir schließen.',
      notantrieb: 'Notantrieb läuft. Halbe Fahrt, das reicht zum Drehen.',
      liegt: 'Antrieb steht. Alle Energie in die Schilde. Dann eben hier.',
    },
    loot: { name: 'Datenkern', text: 'Datenkern: Fund mitnehmen' },
  },
  rate: {
    id: 'rate', name: 'Letzte Rate', der: 'der Letzten Rate', plate: 'LETZTE RATE', sub: 'Piratenfregatte. Feilscht, setzt sich früh ab und springt, sobald es teuer wird',
    intro: 'Die Letzte Rate gehört Bo Kantor, neunzehn Mann und einem Hund. Sie ist schneller als die Richtmaß und schwächer gepanzert. Steht es schlecht, bietet Kantor Lösegeld an und lädt nebenbei den Sprungantrieb. Wer sie haben will, muss sie festhalten.',
    side: 'pirat', art: 'boss-mini', turret: 'turret', turR: 0.052, shield: '#ffb070', shot: '#ffd0a0', plasma: '#ff9a4a', scrap: '#8a6a48',
    ship: { size: 205, hl: 0.46, hw: 0.33, mass: 1.15, accel: 118, vmax: 132, turn: 1.15, shMax: 175, hull: 2500, sysHp: 330, at: { bug: [0.5, 0.22], turmL: [0.092, 0.533], turmR: [0.913, 0.533], antrieb: [0.5, 0.88], schild: [0.5, 0.55] } },
    guns: [[-0.1, 0.33], [0.1, 0.33], [-0.05, 0.4], [0.05, 0.4]],
    turrets: [{ u: -0.408, v: 0.033, sys: 'turmL' }, { u: 0.415, v: 0.033, sys: 'turmR' }, { u: 0, v: 0.25, sys: 'turmR' }],
    torps: 4, dist: [375, 330], pause: 0.95, likes: { breitseite: 1.6, torpedo: 1.2, rammen: 0 }, steady: false, learns: false, loose: { holes: 1, cd: 21 },
    end: { at: 0.52, yield: (_, w) => (w >= 3 ? 0.6 : 0), flee: () => 1, jump: 12, again: 16, rams: false },
    crew: true, opts: ['„Wir haben nichts übrig.“', '„Komm und hol es dir.“'],
    say: {
      anruf: 'Hier Letzte Rate, Kantor am Apparat. Ihr fliegt durch mein Zollgebiet. Ein Flicksatz an den Haken, und ich habe nichts gesehen.',
      respekt: 'Schade. Zielt auf die Kanten, Jungs, das Schiff lässt sich noch verkaufen.',
      gereizt: 'Oh, ein Lustiger. Heute gibt es rote Panzerplatten.',
      offen: 'Keiner zu Hause? Dann räumen wir selbst aus.',
      ersterTreffer: 'Das war die Kombüse! Wer bezahlt mir die Kombüse?',
      seite: 'Schild weg! Dreh sie rum, dreh sie rum!',
      loesen: 'Abstand, Jungs. Erst laden, dann reden.',
      unterbrochen: 'Die Zielanlage spinnt wieder. Draufhauen!',
      antrieb: 'Maschine ist aus. Das ist jetzt ungünstig.', bug: 'Vorne schießt nichts mehr. Nehmt hinten.',
      flucht: 'Geschäft geplatzt. Sprungantrieb an und Tür zu.',
      sprungWeg: 'Wer hat den Sprungantrieb ausgemacht?',
      ergeben: 'Gut, gut, nicht schießen. Neunzehn Mann und ein Hund. Nehmt, was ihr tragen könnt.',
      verrat: 'Neunzehn Mann und ein Hund, habe ich gesagt! Na schön.',
      gestoert: 'Alles dunkel hier. Wer hat das Licht? Maschine?',
      loesegeld: 'Moment! Ich lege euch einen Flicksatz und zwei Torpedos vor die Tür, und wir haben uns nie getroffen.',
    },
    loot: { name: 'Laderaum', text: 'Laderaum: Beute mitnehmen' },
  },
  xenon: {
    id: 'xenon', name: 'Xenon P', der: 'des Xenon P', plate: 'XENON P', sub: 'Antwortet nicht, gibt nicht auf. Schaden allein bringt ihn nicht aus dem Tritt',
    intro: 'Ein einzelner Xenon P auf Patrouille. Er beantwortet keinen Funkspruch, setzt sich nicht ab und gibt nicht auf. Eine volle Salve unterbricht seine Angriffe nicht. Das schaffen nur ein zerstörtes System, eine Störrakete, ein Torpedo oder ein Wrack, das ihn rammt.',
    side: 'xenon', art: 'p', turret: 'turret-laser', turR: 0.034, shield: '#ff6a5a', shot: '#ff8a7a', plasma: '#ff5a4a', scrap: '#4c4c54',
    ship: { size: 225, hl: 0.48, hw: 0.16, mass: 1.35, accel: 88, vmax: 105, turn: 1.0, shMax: 225, hull: 4300, sysHp: 620, at: { bug: [0.5, 0.16], turmL: [0.49, 0.375], turmR: [0.51, 0.51], antrieb: [0.5, 0.92], schild: [0.5, 0.68] } },
    guns: [[0, 0.47], [-0.045, 0.34], [0.04, 0.4], [0, 0.47]],
    turrets: [{ u: 0, v: -0.125, sys: 'turmL' }, { u: 0, v: 0.008, sys: 'turmR' }],
    torps: 0, dist: [320, 320], pause: 0.8, likes: { speer: 1.2, breitseite: 1.1 }, steady: true, learns: false, loose: null,
    end: { at: 0.3, yield: () => 0, flee: () => 0, jump: 15, again: 0, rams: true },
    crew: false, opts: ['', ''], say: {}, loot: { name: '', text: '' },
  },
};
export const FOE_IDS = Object.keys(FOES) as FoeId[];

/** Zustand der Dragon, der von einem Gefecht ins nächste mitgeht (Anteile 0 … 1, Stückzahlen) */
export interface Carry { hull: number; sys: Record<SysId, number>; kits: number; /** Vorrat der gewählten Raketenart als Anteil */ mis: number; torp: number; hurt: boolean[] }
export const FRESH: Carry = { hull: 1, sys: { bug: 1, turmL: 1, turmR: 1, antrieb: 1, schild: 1 }, kits: 2, mis: 1, torp: 5, hurt: [false, false, false, false] };
/**
 * Ausgangslage: offen (Anruf, dann Duell), ruhe (sie hängt am Tanker, Systeme kalt), falle (Minen und Geschützturm, sie
 * wartet dahinter), tor (sie fliegt zum Sprungtor: nur ihr Antrieb zählt)
 */
export type Scene = 'offen' | 'ruhe' | 'falle' | 'tor';
/** Rahmen eines Gefechts: Gegner und sein Zustand, mitgebrachte Schäden der Dragon */
export interface Setup { foe?: FoeId; carry?: Carry; /** Hülle (Faktor), schon beschädigte Systeme, Torpedos an Bord */ foeHull?: number; foeScars?: SysId[]; foeTorps?: number; scene?: Scene; /** ruhe: gleich längsseits statt auf Schussweite */ close?: boolean; /** falle: der Weg durch die Minen ist bekannt */ lane?: boolean; /** eingebaute Schiffsmodifikationen aus der Werkstatt */ mods?: ModStats }

const KEY = 'x4-sektorbau-duell-gegner';
/** gewählter Gegner für das einzelne Gefecht */
export function duelFoe(): FoeId { try { const q = globalThis.localStorage?.getItem(KEY) as FoeId | null; return q && q in FOES ? q : 'richtmass'; } catch { return 'richtmass'; } }
export function setDuelFoe(id: FoeId): void { try { globalThis.localStorage?.setItem(KEY, id); } catch { /* Speicher nicht verfügbar */ } }
/** Ausgangslage im einzelnen Gefecht gegen die Richtmaß */
export const SCENES: { id: Scene; name: string; text: string }[] = [
  { id: 'offen', name: 'Offenes Duell', text: 'Anruf, Annäherung, Gefecht' },
  { id: 'ruhe', name: 'Am Tanker', text: 'Schilde unten, Antrieb kalt. Du hast den ersten Schuss' },
  { id: 'falle', name: 'Hinterhalt', text: 'Minen und ein Geschützturm, sie wartet dahinter' },
  { id: 'tor', name: 'Vor dem Sprungtor', text: 'Sie flieht. Schieß ihr den Antrieb weg, bevor sie durch ist' },
];
const KEY2 = 'x4-sektorbau-duell-lage';
export function duelScene(): Scene { try { const q = globalThis.localStorage?.getItem(KEY2) as Scene | null; return SCENES.some((k) => k.id === q) ? q! : 'offen'; } catch { return 'offen'; } }
export function setDuelScene(id: Scene): void { try { globalThis.localStorage?.setItem(KEY2, id); } catch { /* Speicher nicht verfügbar */ } }
