/**
 * „Schweres Gefecht“: Regeln des Duells – ohne Grafik, Klang und Eingabe, damit es sich in Tests durchspielen lässt.
 * Zwei Schiffe mit Masse, vier Schildseiten, Schiffssystemen und wenigen schweren Schüssen. Bewusst getrennt vom
 * Welleneinsatz (shooter.ts): hier gelten eigene Werte und ein eigenes Gegnerverhalten.
 * Winkel: ang zeigt, wohin der Bug weist (0 = rechts, y nach unten); im Schiff gilt vorn (f) und rechts (r).
 */
import { bisZumRand } from '../data/turmplaetze';
import { clamp, rng, type Level } from './common';
import { DEFAULT_GEAR, FISH, GUNS, homeK, ORDERS, PLAIN, SHIELD_K, TURS, twin, type DuelGear, type GunId, type MisId, type Mod, type Order, type TurId } from './duelGear';
import { FOES, TURNCOAT, type Carry, type Foe, type FoeSay, type Scene, type Setup, type Wing } from './duelFoe';
import { SHIPS } from './loadout';
import { DUEL_M, DUEL_SHIPS, ROHR, SPECIAL, sizeOf, type DuelShipDef, type Special } from './duelShip';
import { BOHR, bankK, bounce, gore, guard, isTorp, newTricks, partAt, ready, scatter, start, tick } from './duelTricks';
import type { ModStat, ModStats } from './mods';
import { ALLY_ORDERS, drawChance, newAlly, newMan, updateAlly, type Ally, type AllyMan, type AllyOrder } from './duelAlly';
import { TEAR, makeSys, mendParts, running, type Part, type Sys, type TurSpot } from './duelParts';
import { ARMS, bears, fanOut, mountAng, muzzle, newMounts, onTarget, turnMounts, type ArmId, type Mount, type TurDef } from './duelArms';
import { BRIDGE, BRIDGE_CD, prizeTrick } from './duelBridge';
import { STUNT_CD, type Drawn } from './duelOrders';
import type { Pt } from './gestures';
import { PRIZES, type Prize, type PrizeId } from './duelFleet';
import { NO_PAST, type DuelPast } from './duelMemory';
import { DATA, GOALS, ION_OFF, JOBS, JOB_NAME, SYS_NAME, type Goal3, type Job, type Mate, jobOf } from './duelCrew';
import { coverHit, makeWreck, pushOut, wreckAt, wreckGap, type Wreck } from './cover';

/** p: eigenes Schiff, e: Gegner, a: Bundesgenosse */
export type Who = 'p' | 'e' | 'a';
/** Schildseite: 0 Bug, 1 Steuerbord, 2 Heck, 3 Backbord */
export type Side = 0 | 1 | 2 | 3;
export const SIDE_NAME = ['Bugschild', 'Steuerbordschild', 'Heckschild', 'Backbordschild'] as const;
const SIDE_ANG = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;

export type SysId = 'bug' | 'turmL' | 'turmR' | 'antrieb' | 'schild';
export { SYS_NAME };
export type { Part, Sys } from './duelParts';

export interface DuelShip {
  who: Who; x: number; y: number; vx: number; vy: number; ang: number; spin: number;
  /** Kantenlänge des Schiffsbilds; halbe Länge und halbe Breite des Rumpfs */
  size: number; hl: number; hw: number;
  mass: number; accel: number; vmax: number; turn: number; turnAcc: number;
  shield: [number, number, number, number]; shMax: number; /** Verschleiß je Seite: nach jedem Zusammenbruch kommt der Schild schwächer wieder (Anteil von shMax) */ wear: [number, number, number, number]; /** Zeit seit dem letzten Treffer je Seite */ shT: [number, number, number, number];
  /** Zeit seit dem Zusammenbruch je Seite (−1 = steht) */ down: [number, number, number, number];
  hull: number; hullMax: number; sys: Sys[];
  /** Schub in Schiffsrichtung (für die Triebwerksflammen, 0 … 1,4) */ push: number; /** Querschub (rechts +) und Rückschub der Steuerdüsen */ lat: number; rev: number;
  /** Rest des Ausweichstoßes, Sperre bis zum nächsten */ burst: number; burstCd: number;
}

export type BoltKind = 'batterie' | 'jaeger' | 'salve' | 'speer' | 'plasma' | 'abwehr' | 'turm';
export interface DBolt { /** Waffe des Gegners oder der Prise: bestimmt Aussehen und Farbe */ arm?: ArmId; big?: number; /** vom Bundesgenossen */ ally?: boolean; x: number; y: number; vx: number; vy: number; dmg: number; from: Who; kind: BoltKind; life: number; seed: number; full?: boolean; volley: number; /** eigene Waffe, Wirkung und Farbe (Bordwaffe oder Turm) */ gun?: GunId; mod?: Mod; col?: string; l0?: number; /** steckt schon in einem Wrack: fliegt hindurch */ through?: boolean; src?: string; gunId?: GunId; /** Turmgeschoss: Turm, Wirkung gegen Torpedos, Sprengradius der Flakgranate */ tid?: TurId; def?: number; fuse?: number }
/** Turm der Dragon: Blickrichtung (Welt), laufender Feuerstoß */
export interface TurState { ang: number; cd: number; left: number; at: number; tgt: Torpedo | Mine | Escort | 'ship' | null }
export interface Torpedo { /** sucht den Bundesgenossen */ to?: 'a'; x: number; y: number; ang: number; v: number; hp: number; t: number }
/** eigene Rakete oder eigener Torpedo */
export interface OwnFish extends Torpedo { kind: MisId | 'torpedo'; side: number; /** Geleitjäger als Ziel */ tgt?: Escort; /** abgewandelter Torpedo */ alt?: 'bohrer' | 'streu'; /** Streukopf: Teil, auf das er zufliegt */ part?: Part }

export type Energy = 'schild' | 'waffen' | 'antrieb';
export const ENERGY_NAME: Record<Energy, string> = { schild: 'Schilde', waffen: 'Waffen', antrieb: 'Antrieb' };

export type ActKind = 'speer' | 'breitseite' | 'torpedo' | 'rammen' | 'walze' | 'strahl' | 'schere' | 'haupt' | 'start';
export const ACT_NAME: Record<ActKind, string> = { speer: 'lädt die Bugkanonen', breitseite: 'schwenkt die Türme ein', torpedo: 'öffnet die Torpedorohre', rammen: 'nimmt Rammkurs', walze: 'richtet alle Türme auf deinen Kurs', strahl: 'bündelt ihre Kristalle', schere: 'spreizt zwei Strahlen', haupt: 'lädt die Drillingstürme', start: 'macht Jäger startklar' };
export interface Act {
  /** Zielpunkte der Hauptsalve */ pts?: Pt[];
  kind: ActKind; t: number; dur: number;
  /** Zielrichtung (rad); ab lock steht sie fest */ aim: number; locked: boolean;
  /** Schaden, der bis zum Auslösen einging (genug davon unterbricht) */ taken: number;
  /** Breitseite: feuernde Seite; Ablauf nach dem Auslösen */ side: Side; fired: number; next: number; run: number;
  /** sie rechnet mit einem Ausweichstoß zu dieser Seite der Schusslinie (−1, 1) und hält die letzten Rohre dorthin vor; 0: nein */ guess: number; /** Ort des Spielers, als das Ziel feststand */ at?: [number, number];
  /** nur angetäuscht: soll die Salve des Spielers herauslocken */ feint: boolean;
}

/** kalt: am Tanker, Systeme aus; warte: hinter den Minen; tor: Flucht zum Sprungtor */
export type Mode = 'kalt' | 'warte' | 'tor' | 'anflug' | 'lauern' | 'angriff' | 'erholen' | 'loesen' | 'taumeln' | 'flucht' | 'ergeben' | 'geentert' | 'tot';
export type Mood = 'offen' | 'respekt' | 'gereizt';
/** loesegeld: der Gegner hat sich freigekauft */
export type Outcome = 'zerstoert' | 'aufgebracht' | 'loesegeld' | 'entkommen' | 'verloren';

export type DEvent =
  | { t: 'shot'; who: Who; kind: BoltKind; x: number; y: number; ang: number; full?: boolean; gun?: GunId; col?: string; arm?: ArmId; big?: number }
  | { t: 'beam'; x: number; y: number; x2: number; y2: number; gun?: GunId; col: string; full?: boolean; small?: boolean; hit: boolean }
  | { t: 'impact'; who: Who; side: Side; shield: boolean; x: number; y: number; u: number; v: number; dmg: number; kind: BoltKind | 'torpedo' | 'rammen'; full?: boolean; col?: string; gun?: GunId }
  | { t: 'cover'; x: number; y: number; kind: BoltKind | 'torpedo' }
  | { t: 'sideDown'; who: Who; side: Side }
  | { t: 'sysDown' | 'sysUp'; who: Who; id: SysId }
  | { t: 'windup' | 'lock' | 'interrupt'; act: ActKind }
  | { t: 'feint' }
  | { t: 'sysOff'; id: SysId }
  | { t: 'mineArm' | 'mineBoom' | 'fortHit' | 'fortDead' | 'fortAim'; x: number; y: number }
  | { t: 'bridge'; to: 'p' | 'a' } | { t: 'abandon'; x: number; y: number } | { t: 'trick'; id: PrizeId } | { t: 'stopped' } | { t: 'helm' } | { t: 'fallen'; n: number } | { t: 'repelled' }
  /** Bundesgenosse: verloren, weggesprungen, hereingesprungen; Doppeltreffer; Kapsel oder Kiste treibt, wird geborgen oder ist weg */
  | { t: 'allyDead' | 'allyJump' | 'allyIn'; x: number; y: number } | { t: 'combo'; x: number; y: number } | { t: 'pod'; x: number; y: number } | { t: 'podGot'; x: number; y: number; crate: boolean } | { t: 'podLost'; x: number; y: number }
  | { t: 'friendIn' | 'friendHit'; x: number; y: number }
  | { t: 'blink'; x: number; y: number; x2: number; y2: number } | { t: 'blinkSoon'; x: number; y: number }
  /** Notlage an Bord beginnt bzw. ist vorbei (ok: gemeistert) */
  | { t: 'crisis'; id: Crisis['id']; u: number; v: number } | { t: 'crisisEnd'; ok: boolean }
  | { t: 'shell'; x: number; y: number; r: number }
  /** ein Turm oder Modul fällt aus, während das System mit den übrigen weiterläuft; geflickt */
  | { t: 'partDown' | 'partUp'; who: Who; p: Part }
  | { t: 'scramble'; x: number; y: number; ang: number }
  | { t: 'wingDead'; x: number; y: number; vx: number; vy: number; m: number } | { t: 'wingHit'; x: number; y: number; col: string }
  | { t: 'jam'; x: number; y: number; /** er wollte gerade weg */ caught: boolean }
  | { t: 'dock' | 'undock' | 'data' }
  | { t: 'wound'; job: Job; dead: boolean }
  | { t: 'tur'; i: number; x: number; y: number; ang: number; id: TurId }
  | { t: 'flak'; x: number; y: number; r: number; hull: boolean }
  | { t: 'torpHit'; x: number; y: number; col: string }
  /** ihre Nahabwehr feuert auf eine eigene Rakete */
  | { t: 'pdef'; x: number; y: number; x2: number; y2: number }
  | { t: 'gun' } | { t: 'order' }
  | { t: 'special'; id: Special }
  /** verdiente Fähigkeiten: abgeschossenes Geschoss, Abpraller, Rammstoß, zerfallender Torpedo */
  | { t: 'guard'; x: number; y: number; x2: number; y2: number } | { t: 'bounce' | 'gore' | 'scatter'; x: number; y: number }
  | { t: 'launch'; x: number; y: number; ang: number; kind?: MisId | 'torpedo' }
  | { t: 'torpDead'; x: number; y: number; own?: boolean }
  | { t: 'crash'; x: number; y: number; v: number }
  | { t: 'dodge'; who: Who; x: number; y: number; dx: number; dy: number }
  | { t: 'charged' } | { t: 'dud' }
  | { t: 'repair'; ok: boolean }
  | { t: 'say'; from: 'e' | 'crew'; /** Stimme eines fremden Kommandanten oder Frachters */ as?: { name: string; ship: string; id: string }; text: string; hot?: boolean; /** wer von der Besatzung spricht */ job?: Job }
  | { t: 'ask'; id: AskId }
  | { t: 'jump' } | { t: 'dead'; who: Who } | { t: 'end'; how: Outcome };

/** Funk mit Antwortwahl */
export type AskId = 'anruf' | 'ergeben' | 'loesegeld' | 'flicken' | 'entern' | 'wer' | 'weiter' | 'feuer' | 'reaktor' | 'prise' | 'kapitaen' | 'absetzen' | 'seitenwechsel';
/** from crew: Frage der eigenen Besatzung – solange sie offen ist, läuft die Zeit stark verlangsamt */
export interface Ask { id: AskId; from: 'e' | 'crew'; left: number; max: number; text: string; opts: string[]; /** wer fragt */ job?: Job; /** fremde Stimme */ as?: { name: string; ship: string; id: string } }
/** laufendes Entern: Ziel, wer führt, Fortschritt; f, r: Lage der Dragon am Rumpf der Richtmaß */
export interface Board { goal: Goal3; who: Mate; t: number; dur: number; /** gestellte Fragen */ step: number; f: number; r: number; shot: number; /** Leute noch auf den Beinen, zu Beginn */ men: number; start: number; /** Gegenwehr: Ausfälle je 1,45 s */ heat: number; lossT: number }
/** Mine: liegt still, zündet kurz nach dem Annähern; fuse: Rest bis zur Zündung (−1 = scharf, nicht ausgelöst) */
export interface Mine { x: number; y: number; hp: number; fuse: number; seed: number }
/** Geleitjäger: fliegt Angriffe auf das eigene Schiff, bricht ab und kommt wieder; run: Rest des Abdrehens (0 = greift an) */
export interface Escort { x: number; y: number; vx: number; vy: number; ang: number; hp: number; max: number; size: number; cd: number; left: number; at: number; run: number; side: number; seed: number; esc: true; W: Wing; /** Türme des Boots */ mounts?: Mount[]; /** Boot: zielt sichtbar, bevor es feuert (−1 = lädt) */ wind: number; aim: number }
/** fester Geschützturm der Hegemonie; wind: zielt sichtbar, bevor er feuert (−1 = lädt) */
/**
 * Notlage, höchstens eine je Gefecht: Feuer (zehrt am Rumpf) oder Druck im Reaktor. how: frei = läuft ungebremst, trupp =
 * jemand löscht, drossel = Reaktor gedrosselt, ablass = die nächste Salve trägt den Überdruck hinaus
 */
export interface Crisis { id: 'feuer' | 'reaktor'; how: 'frei' | 'trupp' | 'drossel' | 'ablass'; t: number; max: number; u: number; v: number; who: Mate | null }
/** Dauerstrahl der Kha’ak in diesem Bild (hit: liegt auf dem Rumpf) */
export interface Ray { x: number; y: number; x2: number; y2: number; hit: boolean }
/** treibt im Raum und lässt sich bergen: Rettungskapsel (mate) oder Kiste */
export interface Pod { x: number; y: number; vx: number; vy: number; t: number; max: number; mate: Mate | null; crate: boolean }
/** Frachter, der sich dazwischenschiebt */
export interface Friend { name: string; x: number; y: number; vx: number; vy: number; ang: number; hp: number; max: number; t: number; dropped: boolean }
/** Granate der Feuerwalze: schlägt nach t Sekunden bei x, y ein (max: Flugzeit; x0, y0: Rohr) */
export interface Shell { x: number; y: number; r: number; t: number; max: number; x0: number; y0: number; /** Turm, der sie abfeuert (−1: schon unterwegs) */ i: number }
export interface Fort { x: number; y: number; ang: number; hp: number; max: number; cd: number; wind: number }
export interface Veil { x: number; y: number; r: number; seed: number }

/** Eingabe des Spielers: linker Stick (Schub in Weltrichtung), rechter Stick (Bug; charge = im Feuerring) */
export interface DInput { mx: number; my: number; aim: number | null; charge: boolean; /** Drehrate (Anteil, sonst voll): wie weit der rechte Stick ausgelenkt ist */ turn?: number }
/** linker Stick aus Sicht des Schiffs (oben = geradeaus, rechts = nach Steuerbord) → Schubrichtung in der Welt; kleine Ruhezone in der Mitte */
export function shipStick(ang: number, kx: number, ky: number): [number, number] {
  const d = Math.min(1, Math.hypot(kx, ky)), k = d > 0.12 ? (d - 0.12) / 0.88 / d : 0, c = Math.cos(ang), n = Math.sin(ang), f = -ky * k, r = kx * k;
  return [f * c - r * n, f * n + r * c];
}

/** Werte je Stufe: Vorwarnzeit, Schaden und Zähigkeit des Gegners, Pausen zwischen Angriffen, Ausweichen, Torpedos je Abschuss, Anteil der Finten */
const LV: Record<Level, { warn: number; dmg: number; hull: number; pause: number; dodge: number; torps: number; feint: number }> = {
  1: { warn: 1.35, dmg: 0.7, hull: 0.8, pause: 1.35, dodge: 0.1, torps: 2, feint: 0 },
  2: { warn: 1.15, dmg: 0.85, hull: 0.9, pause: 1.15, dodge: 0.22, torps: 2, feint: 0.2 },
  3: { warn: 1, dmg: 1.1, hull: 1, pause: 1, dodge: 0.34, torps: 3, feint: 0.35 },
  4: { warn: 0.88, dmg: 1.45, hull: 1.12, pause: 0.85, dodge: 0.46, torps: 4, feint: 0.45 },
  5: { warn: 0.78, dmg: 1.85, hull: 1.25, pause: 0.7, dodge: 0.56, torps: 5, feint: 0.55 },
};
/** Sekunden, bis nach dem Ausfall des Antriebs der Notantrieb anspringt */
/** Reparaturtempo je Stufe */
const REP_LV: Record<Level, number> = { 1: 1.5, 2: 1.25, 3: 1, 4: 0.88, 5: 0.76 };
const SPARE: Record<Level, number> = { 1: 60, 2: 52, 3: 44, 4: 36, 5: 30 };
/** Härte der Gegenwehr beim Entern */
const BOARD_LV: Record<Level, number> = { 1: 0.6, 2: 0.8, 3: 1, 4: 1.15, 5: 1.3 };
const COUNT = ['niemand', 'einer', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf'];
const WARN: Record<ActKind, number> = { speer: 1.7, breitseite: 1.6, torpedo: 1.4, rammen: 2, walze: 2, strahl: 1.5, schere: 1.6, haupt: 2.9, start: 2.2 };
/** letzter Teil der Vorwarnung: das Ziel steht fest – jetzt ausweichen */
const LOCK: Record<ActKind, number> = { speer: 0.42, breitseite: 0.5, torpedo: 0, rammen: 0.5, walze: 0.55, strahl: 0.4, schere: 0.45, haupt: 0.7, start: 0 };
/** so viel Schaden während der Vorwarnung unterbricht den Angriff */
export const BREAK_DMG = 150;
/** so viel wie ein Rammstoß mit einem Wrack: bringt auch einen sturen Gegner aus dem Tritt */
const SHOVED = 2000;
/** Sprungtor: Fluchtgeschwindigkeit bei heilem Antrieb, Strecke bis zum Tor */
export const TOR_V = 90, TOR_D = 9400;
const COLD = 14, MINE_R = 78, MINE_FUSE = 0.6, FORT_WIND = 0.95;

export const CHARGE_T = 1.8, RELOAD_T = 2.1, MIN_CHARGE = 0.35, REPAIR_T = 4.5;
/** Zielhilfe: halbe Breite (rad) und größter Zug auf den Vorhaltepunkt (Anteil) */
const AIM_CONE = 0.15, AIM_PULL = 0.65;
/** Tempo der Granaten aus den Drillingstürmen */
const MAIN_V = 560;
/** Schaden der Turmschüsse: sie feuern das ganze Gefecht hindurch, dafür richtet ein einzelner wenig aus */
const BAT_K = 0.35;
/** Breitseite: so weit reicht sie, ab der Bordwand */
const SIDE_R = 620;
const GUN_DMG = 22, FULL_BONUS = 1.25, SPEER_V = 600, PLASMA_V = 330, /** Tempo der Seitenbatterie */ BAT_V = 430;
export const ARENA = 1500;
/** so weit seitlich hält sie mit den letzten zwei Rohren vor, wenn sie die Ausweichseite kennt (später und früher Stoß) */
const GUESS_AT = [130, 200];
export const wrap = (a: number): number => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
/** Welt → Schiff: vorn, rechts */
export function toLocal(s: { x: number; y: number; ang: number }, x: number, y: number): [number, number] {
  const dx = x - s.x, dy = y - s.y, c = Math.cos(s.ang), n = Math.sin(s.ang);
  return [dx * c + dy * n, -dx * n + dy * c];
}
/** Schiff (vorn, rechts) → Welt */
export function toWorld(s: { x: number; y: number; ang: number }, f: number, r: number): [number, number] {
  const c = Math.cos(s.ang), n = Math.sin(s.ang);
  return [s.x + f * c - r * n, s.y + f * n + r * c];
}
/** Schildseite, die ein Punkt am Rumpf trifft */
export function sideAt(s: DuelShip, f: number, r: number): Side {
  const a = Math.atan2(r / s.hw, f / s.hl), k = Math.abs(a);
  return k < 0.72 ? 0 : k > Math.PI - 0.72 ? 2 : a > 0 ? 1 : 3;
}
/** Seite, die gerade zu einem Punkt zeigt */
export function facing(s: DuelShip, x: number, y: number): Side {
  const a = wrap(Math.atan2(y - s.y, x - s.x) - s.ang), k = Math.abs(a);
  return k < Math.PI / 4 ? 0 : k > (Math.PI * 3) / 4 ? 2 : a > 0 ? 1 : 3;
}
export const sysOf = (s: DuelShip, id: SysId): Sys => s.sys.find((q) => q.id === id)!;
export const alive = (s: DuelShip, id: SysId): boolean => { const q = sysOf(s, id) as Sys | undefined; return !!q && q.hp > 0 && q.off <= 0; };

function ship(who: Who, o: { size: number; hl: number; hw: number; mass: number; accel: number; vmax: number; turn: number; shMax: number; hull: number; sysHp: number; at: Partial<Record<SysId, [number, number]>> }, sys: Sys[] = makeSys(o.at, o.sysHp, (id) => SYS_NAME[id])): DuelShip {
  return {
    who, x: 0, y: 0, vx: 0, vy: 0, ang: -Math.PI / 2, spin: 0, size: o.size, hl: o.size * o.hl, hw: o.size * o.hw, mass: o.mass, accel: o.accel, vmax: o.vmax, turn: o.turn, turnAcc: o.turn * 2.4,
    shield: [o.shMax, o.shMax, o.shMax, o.shMax], shMax: o.shMax, wear: [1, 1, 1, 1], shT: [9, 9, 9, 9], down: [-1, -1, -1, -1], hull: o.hull, hullMax: o.hull,
    sys, push: 0, lat: 0, rev: 0, burst: 0, burstCd: 0,
  };
}

/** Meldungen der eigenen Besatzung (jede höchstens einmal); was der Gegner sagt, steht in duelFoe.ts */
const CREW_SAY = {
  treffer: 'Das saß. Weiter so, nachladen.',
  finte: 'Eine Finte! Sie wollte nur unsere Salve sehen. Jetzt kommt sie richtig.',
  verlesen: 'Sie hat auf die falsche Seite gehalten!',
  zange: 'Sie liegt zwischen uns. Ihr Generator schafft nicht beide Seiten.',
  takt: 'Unsere Leute drüben feuern mit unserer vollen Salve. Dieselbe Seite, dann knallt es doppelt.',
  schatten: 'Wir liegen in ihrem Schatten. Schilde kommen schneller hoch.',
  kantorDa: 'Das ist die Letzte Rate! Kantor hat sich von ihnen bezahlen lassen.',
  gruppe: 'Sie ist nicht allein: Ein zweites Schiff legt sich in unsere Flanke. Passt auf beide Seiten auf.',
  waechst: 'Das Loch in ihr schließt sich. Der Kristall wächst nach!',
  blink: 'Es flimmert hinter uns. Da kommt sie gleich heraus!',
  strahl: 'Der Strahl hängt an uns. Hinter ein Wrack, oder trefft sie hart, dann reißt er ab.',
  teilWeg: 'Ein Geschütz weniger. Sie werden es flicken, aber beim nächsten Mal dauert es länger.',
  geflickt: 'Drüben läuft ein Teil wieder. Ihre Trupps sind schnell, solange dort nicht zu viel auf einmal kaputt ist.',
  antriebDa: 'Ihre Düsen zünden wieder. Noch einmal auf den Antrieb, dann brauchen sie länger dafür.',
  haupt: 'Die Drillingstürme laden! Drei Punkte auf unserem Kurs. Fahrt ändern, sobald es rot wird.',
  staffel: 'Jäger aus den Buchten. Solange das Startdeck arbeitet, hört das nicht auf.',
  walze: 'Sie deckt unseren Kurs mit Granaten ein. Quer raus, nicht geradeaus!',
  stur: 'Der lässt sich davon nicht stören. Wir müssen ihm etwas abschießen.',
  jaegerOhne: 'Jäger kommen auf uns zu. Wir haben keine Türme: Bug auf sie oder Raketen.',
  jaeger: 'Jäger lösen sich von ihr. Türme auf Abwehr halten sie fern.',
  weg: 'Sie setzt sich ab. Störrakete ist klar.',
  dreht: 'So kommen wir nicht längsseits, sie dreht uns immer die volle Seite zu. Erst muss ihr Antrieb weg, der sitzt am Heck.',
  treibt: 'Ihr Antrieb ist hin, sie treibt. An die offene Seite und Fahrt raus, dann gehen wir rüber.',
  treibtZu: 'Ihr Antrieb ist hin, sie treibt. Jetzt noch Backbord oder Steuerbord aufschießen.',
  schlaeft: 'Sie hat uns nicht gesehen. Schilde unten, Antrieb kalt. Der erste Schuss gehört uns.',
  minen: 'Minen, und dahinter ein Geschützturm. Das ist einer von ihren, Steuerbord hat sie keinen mehr.',
  heck: 'Sie hat alles auf den Antrieb gelegt, das Heck lädt nicht nach. Schießt ihr die Düsen weg.',
  halb: 'Sie wird langsamer. Weiter aufs Heck.',
  knapp: 'Ich sehe das Tor. Das wird eng.',
  steht: 'Ihr Antrieb steht. Das Tor schafft sie nicht mehr.',
  sprung: 'Sprungladung! Mit der Störrakete halten wir sie fest.',
} as const;
/** Anruf bei einem Wiedersehen, je nachdem, wie das letzte Gefecht ausging */
const AGAIN: Record<Exclude<Outcome, 'loesegeld'> | 'verrat', string> = {
  zerstoert: 'Hegemonie-Korvette Richtmaß, neuer Rumpf, gleicher Name. Die Kapsel hat mich vier Tage nach dem letzten Mal aufgelesen. Kennung, sofort.',
  aufgebracht: 'Hier Richtmaß. Alle einundvierzig sind nach dem Austausch zurück an Bord. Das vergesse ich nicht. Den Befehl aber auch nicht. Kennung?',
  entkommen: 'Hier Richtmaß. Sie erkennen die geflickten Platten. Heute ist der Sprungantrieb kalt, ich bleibe. Kennung?',
  verloren: 'Hier Richtmaß. Wieder eine Dragon, wieder dieser Kurs. Die letzte treibt noch keine zwei Kilometer von hier. Kennung?',
  verrat: 'Richtmaß an Dragon. Sie haben auf ein Schiff geschossen, das sich ergeben hatte. Heute gibt es keine Übergabe.',
};

export class DuelSim {
  p: DuelShip; e: DuelShip;
  bolts: DBolt[] = []; torps: Torpedo[] = []; cover: Wreck[] = [];
  events: DEvent[] = [];
  /** Spielzeit (s); freeze: kurzes Innehalten beim schweren Treffer; slow: Zeitlupe (Rest) */
  t = 0; freeze = 0; slow = 0;
  mode: Mode = 'anflug'; act: Act | null = null; mood: Mood = 'offen';
  ask: Ask | null = null;
  /** eigene Salve: Ladung 0 … 1, Nachladen (Rest), noch abzufeuernde Rohre */
  charge = 0; reload = 0; private queue: { at: number; gun: number; v: number; k: number; full: boolean; id: GunId; dmg: number }[] = [];
  energy: Energy | null = null;
  kits = 2; repairT = -1; repairId: SysId | null = null;
  /** Gefecht begonnen (erster Schuss); Sprungladung des Gegners 0 … 1 */
  open = false; openAt = 0; jump = 0;
  outcome: Outcome | null = null; endT = 0; done = false;
  stats = { salvos: 0, hits: 0, full: 0, breaks: 0, taken: 0, dodged: 0, dealt: 0, broken: 0, fooled: 0, feints: 0, shoved: 0, boards: 0, caught: 0, wings: 0, bounty: 0, saved: 0, combos: 0, rescued: 0, rams: 0, /** zerstörte Türme und Module, wieder geflickt */ parts: 0, mended: 0, /** eigene Türme und Module, die ausfielen */ own: 0 };
  readonly foe: Foe; readonly scene: Scene; /** eigenes Schiff und seine Mods */ readonly me: DuelShipDef; private mods: ModStats;
  /** Fähigkeit des Schiffs (außer Torpedo): Abklingzeit und Restdauer */ spec = { cd: 0, t: 0 };
  /** gewählte Fähigkeit, Zustand der verdienten */ readonly spc: Special; tr = newTricks();
  /** Ausgangslage: Rest bis die Systeme laufen, Minen, Geschütztürme, Tor (null = keins oder verpasst), Tanker */
  rays: Ray[] = []; /** Sprung der Kha’ak: Ziel und Restzeit */ blink: { x: number; y: number; t: number } | null = null; private blinkCd = 8;
  /** Türme von Gegner und Prise: hier steht, wohin die Rohre wirklich zeigen */ mounts: { e: Mount[]; a: Mount[] } = { e: [], a: [] };
  /** laufende Breitseite: welcher Turm noch in welche Richtungen feuert und wann er wieder darf */ private fan: { q: Map<number, number[]>; wave: number; at: Map<number, number> } | null = null;
  ally: Ally | null = null; pods: Pod[] = []; friend: Friend | null = null; /** wen der Gegner gerade angreift */ mark: 'p' | 'a' = 'p';
  /** Prise nehmen, ausschlachten, ziehen lassen; Prisenkommandant */ deal: 'prise' | 'teil' | 'frei' | null = null; prizeBy: Job | null = null;
  /** eigener Verband nach dem Gefecht: Prise verloren, eingelöste Schuld */ allyLost = false; paid: PrizeId | null = null; allyHull: number | null = null;
  private setup: Setup = {}; private friendDue = 0; private lastHit = { side: -1, t: -9, ally: false }; private combos = 0;
  crisis: Crisis | null = null; private due: { id: Crisis['id']; u: number; v: number } | null = null; private hadCrisis = false;
  cold = 0; shells: Shell[] = []; /** Seitenbatterie: Zeit bis zur nächsten Runde, Türme, die noch dran sind */ private batT = 2; private batQ: number[] = []; private batAim: { at: number; off: number; t: number } | null = null; wings: Escort[] = []; mines: Mine[] = []; forts: Fort[] = []; gate: { x: number; y: number } | null = null; tanker: { x: number; y: number; ang: number; v: number } | null = null;
  /** sie ist durchs Tor */ through = false; /** Zeitpunkt, zu dem ihr Antrieb ausfiel (−1: fliegt noch) */ stopAt = -1; private mid = { x: 0, y: 0 }; private sternI = 0; private stern = 1.5; private dropCd = 6;
  /** Besatzung, gewählte Munition, laufendes Entern, Datenkern geborgen */
  mates: Mate[] = [];
  /** gewähltes Waffenpaar, Auftrag der Türme; eigene Raketen und Torpedos unterwegs, ihr Vorrat und Nachladen */
  pair = 0; order: Order = 'abwehr'; fish: OwnFish[] = []; mis = { left: 0, cd: 0 }; torp = { left: FISH.torpedo.stock, cd: 0 }; tur: TurState[] = []; private pdef = 0;
  /** Schaden, Treffer und Schüsse je Waffe und Turm */
  by = new Map<string, { dmg: number; hits: number; shots: number }>();
  board: Board | null = null; data = false;
  /** Ionenschleier: drinnen laden keine Schilde, dafür verliert sie dort ihr Ziel */
  veils: Veil[] = [];
  /** Fahrt der angestoßenen Wracks (wie cover), Sperre gegen Mehrfachtreffer */
  private drift: { vx: number; vy: number; cd: number }[] = []; private boardGoal: Goal3 = 'bruecke'; private repairWho: Mate | null = null; private boardCd = 0;
  /** Gewohnheit beim Ausweichen: Seite der Schusslinie (−1 … 1) und wie oft beobachtet */
  habit = { side: 0, n: 0 };
  /** Kapitulation missachtet */
  dishonor = false;

  private r: () => number; private L; private volley = 0; private hitVolleys = new Set<number>();
  private modeT = 0; private pause = 3; private orbit = 1; private orbitT = 6; private hold: Side = 0; private holdT = 0; private last: ActKind | null = null; private torpLeft = 6; private fleeCd = 0; /** Beute aus dem Laderaum */ loot = false;
  private looseCd = 12; private finale = false; private said = new Set<string>(); private sayT = -9; private wasCharged = false; private sureT = -1; private nearT = 0; private turned = -9; private blind = 0; private justFeint = false;

  constructor(public level: Level, seed: number, readonly past: DuelPast = NO_PAST, readonly gear: DuelGear = DEFAULT_GEAR, setup: Setup = {}) {
    const F = (this.foe = FOES[setup.foe ?? 'richtmass']); this.scene = F.id === 'richtmass' || (setup.scene === 'ruhe' && (F.id === 'senkblei' || F.id === 'khaak')) ? setup.scene ?? 'offen' : 'offen';
    // was sie vom letzten Mal weiß, gilt noch, aber nicht mehr ganz so sicher
    this.habit.side = past.side * 0.75; this.habit.n = past.n && Math.abs(past.side) > 0.6 ? 1 : 0;
    this.r = rng(seed ^ 0x51ab);
    const M = (this.me = DUEL_SHIPS[gear.ship ?? 'dragon']); this.mods = setup.mods ?? {}; this.spc = gear.special ?? M.special;
    this.L = { ...LV[level], dmg: LV[level].dmg * F.pow }; this.torpLeft = Math.round((setup.foeTorps ?? F.torps) * this.L.torps * 0.55);
    this.mates = past.crew.mates.map((m) => ({ ...m, state: 'ok', away: false }));
    const B = M.body;
    this.p = ship('p', { ...B, shMax: B.shMax * this.k('shield'), hull: B.hull * this.k('hull'), vmax: B.vmax * this.k('speed'), accel: B.accel * this.k('speed'), turn: B.turn * this.k('turn') }, makeSys(B.at, B.sysHp, (id) => SYS_NAME[id], M.tur.map((t) => ({ u: t.u, v: t.v, sys: t.u > 0 ? 'turmR' : 'turmL', weight: t.big ? 1.6 : 1, name: M.groups[t.g] }))));
    this.tur = M.tur.map((_, i) => ({ ang: 0, cd: 1 + (i % 4) * 0.45, left: 0, at: 0, tgt: null }));
    this.torp.left = M.torps + (M.torps ? Math.round((this.mods.missiles ?? 0) / 3) : 0);
    this.mounts.e = newMounts(F.turrets);
    this.e = ship('e', { ...F.ship, hull: F.ship.hull * this.L.hull * Math.max(1, setup.foeHull ?? 1) }, makeSys(F.ship.at, F.ship.sysHp, (id) => (id === 'antrieb' && F.mods?.antrieb ? 'Triebwerk' : id === 'bug' && F.deck ? 'Startbucht' : F.parts?.[id] ?? SYS_NAME[id]), F.turrets.map((t): TurSpot => ({ u: t.u, v: t.v, sys: t.sys, weight: t.arm === 'xl' ? 2.2 : t.arm === 'lkanone' ? 1.6 : 1, name: ARMS[t.arm].name })), F.mods, F.turrets.some((t) => t.arm === 'xl') ? ['bug'] : []));
    this.e.hull *= Math.min(1, setup.foeHull ?? 1);
    if (!F.say.anruf) this.mood = 'gereizt';
    this.mis.left = this.misMax;
    const cap = SHIELD_K[gear.shield].cap; this.p.shMax *= cap; this.p.shield = this.p.shield.map((q) => q * cap) as DuelShip['shield'];
    for (const id of past.scars) { const q = sysOf(this.e, id); q.hp = q.max * 0.75; }
    for (const id of setup.foeScars ?? []) { const q = sysOf(this.e, id); q.hp = q.max * 0.45; }
    const C = setup.carry;
    if (C) {
      this.p.hull = this.p.hullMax * C.hull; this.kits = C.kits; this.torp.left = C.torp; this.mis.left = Math.round(this.mis.left * C.mis);
      for (const q of this.p.sys) q.hp = q.max * (C.sys[q.id] ?? 1);
      this.mates.forEach((m, k) => { if (C.hurt[k]) m.state = 'verletzt'; });
    }
    // Riesen brauchen Platz: weiter auseinander, der Gegner zeigt die Breitseite, Wracks weiter draußen
    const vast = this.vast, wide = vast ? 1.5 : 1;
    this.p.y = vast ? 420 + this.p.hl * 0.9 : 620; this.e.y = vast ? -420 - this.e.hw : -620; this.e.ang = this.e.hl > 300 ? 0.35 : Math.PI / 2;
    // drei große Wracks abseits der Mitte: Deckung und Blickfang
    const a0 = this.r() * Math.PI * 2;
    for (let i = 0; i < 3; i++) {
      const a = a0 + (i * Math.PI * 2) / 3 + (this.r() - 0.5) * 0.5;
      // nie auf der Anflugstrecke (senkrecht durch die Mitte)
      const x = Math.cos(a) * 900 * wide, y = Math.sin(a) * 860 * wide, sx = Math.abs(x) < 460 ? (x < 0 ? -1 : 1) * 460 : x;
      let w = makeWreck(sx, y, this.r);
      for (let k = 0; k < 12 && w.size > 640; k++) w = makeWreck(sx, y, this.r);
      // steht still: so muss es nie neu belichtet werden
      w.vr = 0; w.soft = 0.5;
      this.cover.push(w);
    }
    // zwei Ionenschleier und zwei kleinere Wracks näher am Gefecht; die Wracks lassen sich mit einer Salve anstoßen
    const spot = (R: number, gap: number): [number, number] => {
      let x = 0, y = 0;
      for (let k = 0; k < 30; k++) {
        const a = this.r() * Math.PI * 2;
        x = Math.cos(a) * R; y = Math.sin(a) * R;
        if (Math.abs(x) > 300 && this.cover.every((q) => Math.hypot(q.x - x, q.y - y) > gap + q.size * 0.5) && this.veils.every((q) => Math.hypot(q.x - x, q.y - y) > gap + q.r)) break;
      }
      return [x, y];
    };
    for (let i = 0; i < 2; i++) { const [x, y] = spot(560 * wide, 140); this.veils.push({ x, y, r: 210 + this.r() * 40, seed: this.r() * 50 }); }
    for (let i = 0; i < 2; i++) {
      const [x, y] = spot(vast ? 1050 : 430 + Math.max(0, this.p.hl + this.e.hl - 180) * 0.8, 150);
      let w = makeWreck(x, y, this.r);
      for (let k = 0; k < 40 && w.size > 440; k++) w = makeWreck(x, y, this.r);
      w.size = Math.min(w.size, 420); w.vr = 0; w.soft = 0.5;
      this.cover.push(w);
    }
    this.setup = setup;
    if (this.scene !== 'offen') this.stage(setup);
    if (setup.ally) {
      const m = this.mate(setup.captain ?? 'steuer'), more = PRIZES[setup.ally.id].crew > 1 ? this.mates.find((q) => q !== m && q.job !== 'funk') : undefined;
      m.away = true; if (more) more.away = true;
      this.enlist(setup.ally, m, false, this.p.x - 70 - this.p.hw, this.p.y + 40);
    }
    if (setup.friend) this.friendDue = 22 + this.r() * 14;
    // Geleit fliegt neben dem Schiff; ein Träger hat immer welche draußen
    const D = F.deck; if (D) this.deck = { fighters: D.fighters, bombers: D.bombers, n: 0 };
    const pack = [...(setup.turncoat ? [TURNCOAT] : []), ...Array(Math.max(D?.first ?? 0, setup.wing ?? 0)).fill(F.wing), ...Array(setup.bombers ?? 0).fill(F.bomber), ...Array(setup.boots ?? 0).fill(F.boot)] as Wing[];
    for (const [i, W] of pack.entries()) {
      const sd = i % 2 ? 1 : -1, [x, y] = toWorld(this.e, -30 - 34 * (i >> 1), sd * (this.e.hw + (W.kind === 'boot' ? 190 : 46 + 26 * (i >> 1))));
      this.addWing(W, x, y, this.e.ang, sd, i);
    }
    for (const q of this.tur) q.ang = this.p.ang;
  }

  /** Träger: Maschinen, die noch im Deck stehen; bisherige Starts */ deck: { fighters: number; bombers: number; n: number } | null = null;
  private addWing(W: Wing, x: number, y: number, ang: number, sd: number, i: number): void {
    this.wings.push({ x, y, vx: this.e.vx, vy: this.e.vy, ang, hp: W.hp * (0.7 + 0.3 * this.L.hull), max: W.hp * (0.7 + 0.3 * this.L.hull), size: sizeOf(W.m, W.hl), cd: W.kind === 'bomber' ? 5 + 3 * i : W.kind === 'boot' ? 4 : 1 + i * 0.5, left: W.kind === 'bomber' ? 4 : 0, at: 0, run: 0, side: sd, seed: this.r(), esc: true, W, wind: -1, aim: 0 });
  }

  /** Aufstellung der besonderen Ausgangslagen (kein Anruf, es weiß jeder, worum es geht) */
  private stage(o: Setup): void {
    const { p, e } = this, R = this.r;
    this.said.add('anruf');
    const clear = (x: number, y: number, m: number) => { this.cover = this.cover.filter((w) => Math.hypot(w.x - x, w.y - y) > m + w.size * 0.5); };
    if (this.scene === 'ruhe') {
      this.set('kalt'); this.cold = COLD + 8 * (0.5 - this.me.sight);
      e.x = 0; e.y = 0; e.ang = 0; e.shield = [0, 0, 0, 0]; e.down = [0, 0, 0, 0];
      p.x = -40; p.y = o.close ? e.hw + p.hw + 74 : 336 + e.hw + p.hl; p.ang = o.close ? 0 : -Math.PI / 2;
      if (this.foe.crew) this.tanker = { x: 10, y: -(e.hw + 88), ang: 0, v: 0 };
      clear(0, 0, 230); clear(p.x, p.y, 110); this.veils = this.veils.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) > q.r + 60 && Math.hypot(q.x, q.y) > q.r);
    } else if (this.scene === 'falle') {
      this.set('warte'); this.open = true; this.pause = 8;
      p.x = 0; p.y = 700; e.x = 0; e.y = -700;
      // der Geschützturm stammt von ihr selbst: ausgebaut und hier verankert, an Steuerbord fehlt er jetzt
      sysOf(e, 'turmR').hp = 0; for (const q of sysOf(e, 'turmR').parts) q.gone = true; e.hull *= 0.87; e.hullMax *= 0.87;
      this.forts.push({ x: (R() < 0.5 ? -1 : 1) * (90 + R() * 90), y: -330, ang: Math.PI / 2, hp: 340, max: 340, cd: 2.5, wind: -1 });
      for (const f of this.forts) clear(f.x, f.y, 120);
      clear(0, 700, 130); clear(0, -700, 130);
      const n = o.lane ? 12 : 21, free = R() * 500 - 250;
      for (let k = 0; k < 400 && this.mines.length < n; k++) {
        const x = (R() - 0.5) * 1500, y = -200 + R() * 560;
        // Gasse: auf bekanntem Weg bleibt ein Streifen frei
        if (o.lane && Math.abs(x - free) < 120) continue;
        if (this.mines.every((m) => Math.hypot(m.x - x, m.y - y) > 125) && wreckAt(this.cover, x, y, 40) == null) this.mines.push({ x, y, hp: 40, fuse: -1, seed: R() });
      }
    } else {
      this.set('tor'); this.open = true;
      p.x = 40; p.y = 330 + p.hl; e.x = 0; e.y = 0; e.ang = -Math.PI / 2; e.vy = -TOR_V; p.vy = -TOR_V;
      e.shield = e.shield.map((q) => q * 0.6) as DuelShip['shield'];
      e.hull *= 1.15; e.hullMax *= 1.15;
      const D = sysOf(e, 'antrieb'), hurt = D.hp / D.max; D.max *= 1.35; D.hp = D.max * hurt;
      this.gate = { x: 0, y: -TOR_D * (this.level < 3 ? 1.12 : this.level > 3 ? 0.94 : 1) };
      // Wracks säumen die Fahrrinne: Deckung vor ihren Hecktürmen und ein Hindernis für sie
      this.cover = []; this.veils = [];
      for (let i = 0; i < 6; i++) {
        const x = (i % 2 ? 1 : -1) * (150 + R() * 230), y = -900 - i * 1250 - R() * 400;
        let w = makeWreck(x, y, R);
        for (let k = 0; k < 40 && w.size > 440; k++) w = makeWreck(x, y, R);
        w.size = Math.min(w.size, 420); w.vr = 0; w.soft = 0.5; this.cover.push(w);
      }
    }
  }

  /** was die Dragon ins nächste Gefecht mitnimmt; Gefallene sind bis dahin ersetzt */
  get carry(): Carry {
    // aufgegeben, aber gewonnen: das Schiff kommt ins Schlepp, fliegt wieder, viel mehr nicht
    const tow = this.wreck && this.outcome !== 'verloren', sys = Object.fromEntries(this.p.sys.map((q) => [q.id, tow ? 0.3 : Math.max(0, q.hp / q.max)])) as Carry['sys'];
    return { hull: tow ? 0.12 : Math.max(0, this.p.hull / this.p.hullMax), sys, kits: this.kits, mis: this.misMax ? this.mis.left / this.misMax : 1, torp: this.torp.left, hurt: JOBS.map((j) => this.mate(j).state === 'verletzt') };
  }
  /** Zustand des Gegners, wenn er entkommt */
  get foeState(): { hull: number; scars: SysId[]; torps: number } { return { hull: this.e.hull / this.e.hullMax, scars: this.e.sys.filter((q) => q.hp < q.max * 0.45).map((q) => q.id), torps: Math.round(this.torpLeft / (this.L.torps * 0.55)) }; }

  // ---------- Eingaben des Spielers ----------

  /** Faktor einer Modifikation (1 = keine); less: Werte, bei denen weniger besser ist */
  k(id: ModStat, less = false): number { const v = this.mods[id] ?? 0; return less ? Math.max(0.25, 1 - v) : Math.max(0.5, 1 + v); }
  /** Raketenstarts an Bord */
  get misMax(): number { return this.me.missiles ? Math.max(1, FISH[this.gear.missile].stock + Math.round((this.mods.missiles ?? 0) * 0.6)) : 0; }
  /** Abklingzeit der Fähigkeit bzw. des Torpedos und der Raketen */
  get specCd(): number { return SPECIAL[this.spc].cd * this.k('special', true); }
  cdOf(what: 'missile' | 'torpedo'): number { return what === 'torpedo' ? FISH.torpedo.cd * this.k('special', true) : FISH[this.gear.missile].cd * this.k('mreload', true); }
  /** Fähigkeit des Schiffs auslösen */
  special(): boolean {
    if (this.bridge === 'a') return !!this.ally && prizeTrick(this, this.ally);
    const id = this.spc, q = this.spec;
    if (isTorp(id)) return this.launch('torpedo');
    if (q.cd > 0 || this.over || this.board || ['ergeben', 'tot'].includes(this.mode) || !ready(this, id)) return false;
    q.cd = this.specCd; q.t = SPECIAL[id].dur;
    if (id === 'durchbrand' || id === 'stoss' || id === 'vollsalve' || id === 'brand' || id === 'haken') { this.charge = 1; this.reload = 0; this.wasCharged = true; }
    if (id === 'stoss') { const p = this.p; this.burst(p, Math.cos(p.ang), Math.sin(p.ang), 470); }
    start(this, id);
    this.events.push({ t: 'special', id }); return true;
  }
  /** Wirkung der Fähigkeit läuft gerade */
  on(id: Special): boolean { return this.spc === id && this.spec.t > 0; }
  /** nicht zu erfassen: im Ionenschleier oder mit stillem Antrieb */
  get hidden(): boolean { return this.on('stille') || this.veilAt(this.p.x, this.p.y); }
  /** verliert den Spieler aus den Augen: ein angesagter Angriff fällt aus */
  loseSight(): void { if (this.mark === 'p' && this.act && !this.act.run) { this.act = null; this.set('lauern'); this.pause = Math.max(this.pause, 1.6); this.events.push({ t: 'feint' }); } }
  /** Turm einsatzbereit */ gunUp(i: number): boolean { return this.mine(i); }
  get over(): boolean { return this.outcome !== null; }
  mate(job: Job): Mate { return this.mates.find((m) => m.job === job)!; }
  /** wie gut ein Platz besetzt ist: verletzt schwächer, leer springen die anderen notdürftig ein, Erfahrung hilft */
  man(job: Job): number { const m = this.mate(job); return m.away || m.state === 'tot' ? 0.68 : (m.state === 'verletzt' ? 0.82 : 1) * (1 + 0.06 * m.xp); }
  /** Funk besetzt: die Absichten des Gegners sind zu erkennen (Art des Angriffs, Finte, Vorhalt) */
  get intel(): boolean { const m = this.mate('funk'); return !m.away && m.state !== 'tot'; }
  /** geladene Waffe */
  get gun(): GunId { return this.gear.guns[this.pair]; }
  /** nächstes Waffenpaar; gleiche Paare werden übersprungen, die Ladung verfällt zur Hälfte */
  nextGun(i?: number): void {
    const was = this.gun;
    if (i != null) this.pair = i; else for (let k = 0; k < this.gear.guns.length; k++) { this.pair = (this.pair + 1) % this.gear.guns.length; if (this.gun !== was) break; }
    this.charge *= 0.5; this.wasCharged = false; this.events.push({ t: 'gun' });
  }
  /** Raketensalve bzw. Torpedo starten: ohne Aufladen, geradeaus aus dem Bug, dann suchen sie selbst */
  launch(what: 'missile' | 'torpedo'): boolean {
    const id = what === 'torpedo' ? 'torpedo' : this.gear.missile, K = FISH[id], q = what === 'torpedo' ? this.torp : this.mis, p = this.p;
    if (this.bridge === 'a' || (what === 'missile' && !this.me.missiles) || q.left <= 0 || q.cd > 0 || this.over || this.board || ['ergeben', 'tot'].includes(this.mode)) return false;
    q.left--; q.cd = this.cdOf(what);
    // kleine Raketen nehmen auch Jäger, die vor dem Bug fliegen
    const near = id === 'lenk' || id === 'schwarm' ? this.wings.filter((w) => Math.hypot(w.x - p.x, w.y - p.y) < 520 && Math.abs(wrap(Math.atan2(w.y - p.y, w.x - p.x) - p.ang)) < 0.9) : [];
    for (let i = 0; i < K.n; i++) {
      const u = K.n > 1 ? i / (K.n - 1) - 0.5 : 0, [x, y] = toWorld(p, p.hl * 0.55, u * p.hw * 0.9), ang = p.ang + u * K.fan;
      this.fish.push({ x, y, ang, v: K.v0 + Math.max(0, p.vx * Math.cos(ang) + p.vy * Math.sin(ang)) * 0.6, hp: 1, t: -i * 0.05, kind: id, side: u < 0 ? -1 : 1, ...(what === 'torpedo' && (this.spc === 'bohrer' || this.spc === 'streu') ? { alt: this.spc } : {}), tgt: near.length ? near[i % (near.length + 1)] : undefined });
      this.events.push({ t: 'launch', x, y, ang, kind: id });
    }
    this.count(K.name, 0, 0, K.n);
    if (!this.open) { this.open = true; this.openAt = this.t; }
    if (what === 'torpedo' && !q.left) this.crew('Das war der letzte Torpedo.');
    return true;
  }
  setOrder(o?: Order): void { this.order = o ?? ORDERS[(ORDERS.indexOf(this.order) + 1) % 3]; this.events.push({ t: 'order' }); }
  veilAt(x: number, y: number): boolean { return this.veils.some((q) => Math.hypot(q.x - x, q.y - y) < q.r); }
  /** Ladetempo der Salve */
  get chargeRate(): number { return ((this.on('ueberladung') ? 2 : 1) * this.man('geschuetz') / GUNS[this.gun].charge / this.me.charge) * this.k('rate') * (this.crisis?.how === 'drossel' ? 0.45 : this.crisis?.how === 'ablass' ? 2.6 : 1) * ((this.energy === 'waffen' ? 1.4 : this.energy ? 0.8 : 1) * (alive(this.p, 'bug') ? 1 : 0.6)) / CHARGE_T; }
  setEnergy(e: Energy): void { this.energy = this.energy === e ? null : e; }
  get dodgeCd(): number { if (this.bridge === 'a' && this.ally) return BRIDGE[this.ally.id].dodgeCd * (this.ally.who?.job === 'steuer' ? 0.75 : 1); return (this.energy === 'antrieb' ? 0.62 : 1) * (alive(this.p, 'antrieb') ? 1 : 2) * this.me.dodge.cd / this.man('steuer'); }

  /** Ausweichstoß in Weltrichtung (ohne Richtung: quer zum Gegner, weg von der Schusslinie) */
  dodge(mx: number, my: number): boolean {
    const over = this.bridge === 'a' && this.ally, p = this.flag;
    // beim Entern: Ausweichstoß heißt Leinen los, das Kommando kommt zurück
    if (this.board) { this.crew('Alles zurück an Bord. Wir legen ab.'); this.undock(); return true; }
    if (p.burstCd > 0 || this.over || this.mode === 'tot') return false;
    let l = Math.hypot(mx, my);
    if (l < 0.2) { const a = Math.atan2(this.e.y - p.y, this.e.x - p.x) + Math.PI / 2, s = p.vx * Math.cos(a) + p.vy * Math.sin(a) >= 0 ? 1 : -1; mx = Math.cos(a) * s; my = Math.sin(a) * s; l = 1; }
    this.burst(p, mx / l, my / l, over ? BRIDGE[over.id].dodge : this.me.dodge.v * (alive(p, 'antrieb') ? 1 : 0.6));
    p.burstCd = this.dodgeCd;
    this.learn(mx / l, my / l);
    return true;
  }
  /** sie beobachtet, zu welcher Seite der Schusslinie man einem Angriff ausweicht */
  private learn(dx: number, dy: number): void {
    const a = this.act;
    if (!a || (a.kind !== 'speer' && a.kind !== 'rammen') || a.fired >= this.foe.bow.n) return;
    const c = Math.cos(a.aim) * dy - Math.sin(a.aim) * dx;
    if (Math.abs(c) < 0.35) return;
    const s = Math.sign(c), h = this.habit;
    if (a.guess && s !== a.guess) { this.stats.fooled++; a.guess = 2 * a.guess; }
    h.side = h.side * 0.5 + s * 0.5; h.n++;
  }
  /** Richtung, in die Rohr i (0, 1) vorhält, von der Mündung (x, y) aus */
  guessAng(a: Act, i: number, x: number, y: number): number {
    const [px, py] = a.at ?? [this.p.x, this.p.y], w = Math.sign(a.guess) * GUESS_AT[i];
    return Math.atan2(py + Math.cos(a.aim) * w - y, px - Math.sin(a.aim) * w - x);
  }
  /** Seite, mit der sie rechnet (0: noch nicht durchschaut) */
  private get reads(): number { const h = this.habit; return this.foe.learns && h.n >= 2 && Math.abs(h.side) > 0.6 ? Math.sign(h.side) : 0; }
  burst(s: DuelShip, dx: number, dy: number, v: number): void {
    s.vx += dx * v; s.vy += dy * v; s.burst = 0.45;
    this.events.push({ t: 'dodge', who: s.who, x: s.x, y: s.y, dx, dy });
  }

  /** System, das eine Notreparatur gerade brauchen würde (zuerst Generator, Bugkanonen, Antrieb) */
  get broken(): SysId | null { return (['schild', 'bug', 'antrieb', 'turmL', 'turmR'] as SysId[]).find((id) => this.me.body.at[id] && !alive(this.p, id)) ?? null; }
  repair(): boolean {
    const id = this.broken;
    if (!id || this.kits <= 0 || this.repairT >= 0 || this.over || this.ask || !this.free.length) return false;
    this.question('flicken', `${SYS_NAME[id]} flicken. Wen schickst du? Der Platz bleibt so lange leer.`, this.free.map(label));
    return true;
  }
  /** dauert je nach Person unterschiedlich lange (Maschine kann es am besten) */
  get repairDur(): number { const m = this.repairWho; return m ? REPAIR_T * (m.job === 'maschine' ? 0.7 : 1) * (m.state === 'verletzt' ? 1.4 : 1) * (1 - 0.06 * m.xp) : REPAIR_T; }
  /** wer gerade geschickt werden kann; die Maschine zuerst */
  get free(): Mate[] { return this.mates.filter((m) => m.state !== 'tot' && !m.away).sort((a, b) => Number(b.job === 'maschine') - Number(a.job === 'maschine')); }

  /** Entern kommt in diesem Gefecht überhaupt in Frage (Leute drüben, Kommando hier) */
  get mayBoard(): boolean {
    return this.bridge === 'p' && this.foe.crew && this.me.board && !this.over && !this.board && !this.gate && this.repairT < 0 && this.free.length > 0 && this.marines > 4 && !['anflug', 'ergeben', 'geentert', 'tot'].includes(this.mode);
  }
  /** Enterbereich neben ihrem Rumpf: halbe Länge, innerer und äußerer Abstand der Schiffsmitten */
  get lane(): { f: number; r0: number; r1: number } { const w = this.p.hw + this.e.hw; return { f: this.e.hl * 0.62, r0: w * 0.8, r1: w + 88 + Math.max(0, this.p.hl - 86) * 0.75 }; }
  /** in welchem der beiden Enterbereiche das eigene Schiff liegt (1 Steuerbord, 3 Backbord), sonst null */
  get inLane(): 1 | 3 | null {
    const [f, r] = toLocal(this.e, this.p.x, this.p.y), L = this.lane;
    return Math.abs(f) < L.f && Math.abs(r) > L.r0 && Math.abs(r) < L.r1 ? (r > 0 ? 1 : 3) : null;
  }
  get tooFast(): boolean { return Math.hypot(this.p.vx - this.e.vx, this.p.vy - this.e.vy) > 75; }
  /** Im Enterbereich, langsam, ihre Seite offen und ihr Antrieb still: jetzt lässt sich entern */
  get canBoard(): boolean {
    if (!this.mayBoard || this.ask || this.boardCd > 0 || alive(this.e, 'antrieb')) return false;
    const side = this.inLane;
    return side !== null && !this.tooFast && this.e.shield[side] <= 0;
  }
  /** Leute im Enterkommando; wer fällt, fehlt auch beim nächsten Versuch */ marines = 11;
  private turnedT = 0; private driftT = 0;
  /** Hinweise der Besatzung auf dem Weg zum Entern, je einmal */
  private coachBoard(dt: number): void {
    if (!this.mayBoard || !this.open) return;
    const { p, e } = this, out = !alive(e, 'antrieb');
    this.driftT = out ? this.driftT + dt : 0;
    if (this.driftT > 1.8) this.say(e.shield[1] <= 0 || e.shield[3] <= 0 ? 'treibt' : 'treibtZu', 'crew', true);
    // wer neben sie will, solange sie noch fliegt, erfährt, warum es nicht klappt
    this.turnedT = !out && Math.hypot(p.x - e.x, p.y - e.y) < 200 + p.hw + e.hw ? this.turnedT + dt : 0;
    if (this.turnedT > 2.5) this.say('dreht', 'crew');
  }
  startBoard(): boolean {
    if (!this.canBoard) return false;
    this.question('entern', 'Wir liegen längsseits, ihr Antrieb steht. Wohin soll das Enterkommando?', GOALS.map((g) => (g.id === 'daten' ? this.foe.loot.text : g.text)));
    return true;
  }
  private question(id: AskId, text: string, opts: string[]): void { this.ask = { id, from: 'crew', left: 8, max: 8, text, opts, job: this.board && id === 'weiter' ? this.board.who.job : this.speaker(id === 'entern' || id === 'wer' ? 'Fest.' : id === 'flicken' ? 'Reparatur' : text) }; this.events.push({ t: 'ask', id }); }

  answer(i: number): void {
    const a = this.ask;
    if (!a) return;
    this.ask = null;
    if (a.id === 'anruf') this.reply(i === 0 ? 'respekt' : 'gereizt');
    else if (a.id === 'ergeben') { if (i === 0) this.takeOver(); else this.betray(); }
    else if (a.id === 'prise') {
      const keep = a.opts.length > 2;
      if (keep && i === 0) this.question('kapitaen', `Unser Beuteschiff heißt jetzt „${PRIZES[this.foe.id as PrizeId].name}“. Wer übernimmt? Der Platz bei uns bleibt leer, solange es mitfliegt.`, this.hands.map(label));
      else { this.deal = i === (keep ? 1 : 0) ? 'teil' : 'frei'; if (this.deal === 'frei') this.crew('Leinen los. Drüben steht jemand an der Schleuse und grüßt.'); this.end('aufgebracht'); }
    } else if (a.id === 'kapitaen') { const m = this.hands[i]; this.deal = m ? 'prise' : 'teil'; this.prizeBy = m?.job ?? null; if (m) this.crew(`${m.name}: Übernehme. Als Erstes kommt der Name ab.`); this.end('aufgebracht'); }
    else if (a.id === 'absetzen') { const q = this.ally; if (q) { if (i === 0) { q.leave = 3.5; this.crew(`${q.who!.name}: Verstanden. Wir sehen uns im Dock.`); } else { q.k *= 1.2; this.crew(`${q.who!.name}: Dann bleiben wir. Alles auf die Rohre.`); } } }
    else if (a.id === 'seitenwechsel') {
      const w = this.wings.find((q) => q.W.turncoat);
      if (i === 0 && w && this.kits > 0) { this.kits--; w.run = 1e9; this.voice('Kantor', 'Letzte Rate', 'bo-kantor', 'Angenehm, mit Ihnen Geschäfte zu machen. Wir haben hier nie jemanden gesehen.'); this.stats.saved++; } else this.voice('Kantor', 'Letzte Rate', 'bo-kantor', 'Schade. Dann eben Überstunden.');
    }
    else if (a.id === 'loesegeld') { if (i === 0) this.end('loesegeld'); }
    else if (a.id === 'flicken') {
      const m = this.free[i], id = this.broken;
      if (!m || !id) return;
      m.away = true; this.repairWho = m; this.repairT = 0; this.repairId = id;
    } else if (a.id === 'entern') {
      this.boardGoal = GOALS[i].id;
      this.question('wer', `${GOALS[i].id === 'daten' ? this.foe.loot.name : GOALS[i].name}. Wer führt das Kommando? Am schnellsten geht es mit: ${JOB_NAME[GOALS[i].job]}.`, this.free.map(label));
    } else if (a.id === 'feuer' && this.crisis) {
      const c = this.crisis;
      if (i === 0) { const q = this.p.sys.find((k) => k.id === 'schild'); if (q && q.hp > 0) q.off = Math.max(q.off, 9); this.calm(true, 'Schotten auf, Luft raus, Feuer aus. Der Generator muss neu anlaufen.'); }
      else if (i === 1) { const m = this.free.find((k) => k.job === 'maschine') ?? this.free[0]; if (m) { m.away = true; c.who = m; c.how = 'trupp'; c.t = 0; c.max = 7 * (1 - 0.08 * m.xp); this.crew(`${m.name} geht mit zwei Mann runter.`); } }
    } else if (a.id === 'reaktor' && this.crisis) {
      const c = this.crisis;
      if (i === 0) { c.how = 'drossel'; c.t = 0; c.max = 10; this.crew('Reaktor gedrosselt. Zehn Sekunden, dann ist er wieder ruhig.'); }
      else if (i === 1) { c.how = 'ablass'; c.t = 0; c.max = 7; this.reload = 0; this.crew('Druck liegt auf den Rohren. Laden und feuern, sofort!'); }
    }
    else if (a.id === 'wer') { const m = this.free[i]; if (m) this.dock(m); }
    else if (a.id === 'weiter') {
      const b = this.board;
      if (!b) return;
      if (i === 2) { this.crew(`${b.who.name}: Wir kommen zurück.`); this.undock(); return; }
      // der sichere Weg dauert, solange feuern ihre Türme auf den liegenden Rumpf
      if (i === 1) { b.dur *= 1.3; b.heat *= 0.72; return; }
      // mit Gewalt: es geht schneller, kostet Leute und kann den treffen, der vorangeht
      const fit = GOALS.find((g) => g.id === b.goal)!.job === b.who.job;
      b.t += b.dur * 0.1;
      if (this.r() < 0.3 + 0.35 * b.heat - 0.08 * b.who.xp - (fit ? 0.12 : 0)) { this.wound(b.who, true); if (this.lost(b.who)) { this.crew('Das Kommando ist ohne Führung. Rückzug.'); this.undock(); return; } }
      this.fall(1 + Math.floor(this.r() * (1 + 2 * b.heat)));
    }
  }

  // ---------- Besatzung ----------

  private lost(m: Mate): boolean { return m.state === 'tot'; }
  /** jemand wird getroffen: erst verletzt, beim zweiten Mal kann es tödlich enden */
  private wound(m: Mate, abroad = false): void {
    if (m.state === 'tot') return;
    const dead = m.state === 'verletzt' && this.r() < 0.5;
    if (m.state === 'verletzt' && !dead) return;
    m.state = dead ? 'tot' : 'verletzt';
    this.events.push({ t: 'wound', job: m.job, dead });
    const what = { geschuetz: 'Laden dauert länger.', maschine: 'Die Schilde laden langsamer.', steuer: 'Wir drehen träger.', funk: 'Funk läuft weiter, nur langsamer.' }[m.job];
    this.crew(dead ? `${m.name} ist tot.` : abroad ? `${m.name} ist getroffen, macht aber weiter.` : `${m.name} verletzt. ${what}`);
  }

  // ---------- Entern ----------

  private dock(who: Mate): void {
    const { p, e } = this, [f, r] = toLocal(e, p.x, p.y), g = GOALS.find((q) => q.id === this.boardGoal)!;
    if (!this.open) { this.open = true; this.openAt = this.t; }
    who.away = true; this.stats.boards++; this.act = null; this.charge = 0; this.queue = [];
    this.board = { goal: g.id, who, t: 0, dur: (g.job === who.job ? 9 : 12) * (who.state === 'verletzt' ? 1.25 : 1) * (1 - 0.05 * who.xp) * (g.id === 'bruecke' ? 1 + (this.scene === 'ruhe' ? 1.7 : 0.7) * (e.hull / e.hullMax) : 1), step: 0, men: this.marines, start: this.marines, heat: this.guard(g.id, g.job === who.job, who.xp), lossT: 2.2, f: clamp(f, -e.hl * 0.45, e.hl * 0.45), r: (r < 0 ? -1 : 1) * (p.hw + e.hw) * 0.98, shot: 2 };
    this.set('geentert'); this.events.push({ t: 'dock' });
    this.crew(`Fest. ${who.name} geht mit ${COUNT[this.marines] ?? this.marines} Leuten rüber.`);
  }
  /** Gegenwehr an Bord: eine heile Hülle heißt eine heile Besatzung; wer sie vorher weichschießt, trifft auf weniger */
  private guard(goal: Goal3, fit: boolean, xp: number): number {
    return BOARD_LV[this.level] * (this.foe.guard ?? 1) * { bruecke: 1, generator: 0.8, daten: 0.75 }[goal] * (0.08 + 0.42 * (this.e.hull / this.e.hullMax)) * (fit ? 0.88 : 1) * (1 - 0.04 * xp) * (this.scene === 'ruhe' ? 0.55 : 1);
  }
  /** Ausfälle im Kommando; zu wenige halten den Gang nicht mehr und werden hinausgeworfen */
  private fall(n: number): void {
    const b = this.board!;
    b.men = Math.max(0, b.men - n); this.marines = b.men; this.events.push({ t: 'fallen', n });
    if (b.men > 3) return;
    this.crew(`${b.who.name}: Zu viele. Wir sind noch ${COUNT[b.men] ?? b.men}, wir kommen raus!`);
    this.wound(b.who, true); this.events.push({ t: 'repelled' }); this.undock();
  }
  private undock(): void {
    const b = this.board, { p, e } = this;
    if (!b) return;
    b.who.away = false; this.board = null; this.boardCd = 6;
    const [x, y] = toWorld(e, b.f, b.r * 2), l = Math.hypot(x - e.x, y - e.y) || 1;
    p.vx = e.vx + ((x - e.x) / l) * 90; p.vy = e.vy + ((y - e.y) / l) * 90;
    this.events.push({ t: 'undock' });
    if (this.ask?.from === 'crew') this.ask = null;
    if (!this.over && this.mode === 'geentert') { this.set('taumeln'); this.pause = 1.5; }
  }
  private updateBoard(dt: number): void {
    this.boardCd -= dt;
    const b = this.board, { p, e } = this;
    if (!b || this.over) return;
    // die Schiffe hängen aneinander: die Dragon legt sich parallel an den Rumpf
    const [x, y] = toWorld(e, b.f, b.r), k = Math.min(1, dt * 3), along = Math.abs(wrap(p.ang - e.ang)) < Math.PI / 2 ? e.ang : e.ang + Math.PI;
    e.vx *= 1 - Math.min(1, dt * 1.2); e.vy *= 1 - Math.min(1, dt * 1.2); e.spin *= 1 - Math.min(1, dt * 2); e.push *= 1 - Math.min(1, dt * 2);
    p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.vx = e.vx; p.vy = e.vy; p.spin = 0; p.ang = wrap(p.ang + wrap(along - p.ang) * k); p.push *= 1 - k;
    b.t += dt;
    // ihre Türme feuern aus nächster Nähe weiter
    b.shot -= dt;
    if (b.shot <= 0) {
      b.shot = 2.6;
      const ts = this.foe.turrets.filter((q) => q.sys === (b.r > 0 ? 'turmR' : 'turmL') && this.up(q));
      if (ts.length) { const q = ts[Math.floor(this.r() * ts.length)]; this.fireMount(this.mounts.e.findIndex((m) => m.def === q), 'plasma', PLASMA_V, 26, 1, 0.12); }
    }
    // Gegenwehr in den Gängen
    b.lossT -= dt * b.heat;
    if (b.lossT <= 0) { b.lossT = 1.1 + this.r() * 1.4; this.fall(this.r() < 0.25 ? 2 : 1); if (!this.board) return; }
    const left = COUNT[b.men] ?? `${b.men}`;
    if (b.step === 0 && b.t > b.dur * 0.38) {
      b.step = 1;
      this.question('weiter', `${b.who.name}: Schott verriegelt, dahinter ${b.heat > 0.5 ? 'mindestens zehn' : b.heat > 0.3 ? 'mindestens sechs' : 'zwei, drei Leute'}. Wir sind ${left}. ${b.who.state === 'verletzt' ? 'Ich blute, geht aber noch. ' : ''}Sprengen oder durch den Wartungsgang?`, ['Sprengen: schnell, kostet Leute', 'Wartungsgang: langsamer, sicherer', 'Zurück an Bord']);
      return;
    }
    if (b.step === 1 && b.t > b.dur * 0.74 && b.heat > 0.24) {
      b.step = 2;
      this.question('weiter', `${b.who.name}: Sie kommen von hinten, wir sitzen zwischen zwei Türen. Noch ${left} von uns stehen.`, ['Durchbrechen: schnell, kostet Leute', 'Stellung halten, dann weiter', 'Zurück an Bord']);
      return;
    }
    if (b.t < b.dur) return;
    if (b.goal === 'bruecke') { this.crew(`Hier ${b.who.name}, Brücke ${this.foe.der}. Es ist vorbei.`); this.undock(); this.mode = 'ergeben'; this.takeOver(); return; }
    if (b.goal === 'generator') {
      const g = sysOf(e, 'schild'); g.hp = 0; for (const q of g.parts) q.gone = true; e.shield = [0, 0, 0, 0]; e.down = [0, 0, 0, 0]; this.stats.broken++;
      this.events.push({ t: 'sysDown', who: 'e', id: 'schild' }); this.crew(`${b.who.name}: Generator gesprengt. Ihre Schilde kommen nicht wieder.`);
    } else if (this.foe.id !== 'richtmass') {
      this.loot = true; this.events.push({ t: 'data' }); this.crew(`${b.who.name}: Zwei Kisten Raketen und ein Flicksatz. Der Hund wollte mit.`);
    } else {
      this.data = true; this.events.push({ t: 'data' });
      this.crew(`${b.who.name}: Datenkern liegt im Frachtraum. ${DATA[this.past.data % DATA.length].title} liest sich schon jetzt seltsam.`);
    }
    this.undock();
  }

  // ---------- Schlachtfeld ----------

  /** ein Geschoss trifft ein Wrack: es bekommt Fahrt, kleine mehr als große */
  shove(x: number, y: number, vx: number, vy: number, dmg: number, push: number): void {
    const w = wreckAt(this.cover, x, y, 10), d = w && this.driftOf(w);
    if (!w || !d) return;
    const k = (dmg * 0.55 * push * (380 / w.size) ** 2) / (Math.hypot(vx, vy) || 1);
    d.vx += vx * k; d.vy += vy * k;
    const v = Math.hypot(d.vx, d.vy); if (v > 170) { d.vx *= 170 / v; d.vy *= 170 / v; }
    w.vr = clamp(w.vr + ((x - w.x) * vy - (y - w.y) * vx) * k * 6e-6, -0.12, 0.12);
  }
  private driftOf(w: Wreck): { vx: number; vy: number; cd: number } { const i = this.cover.indexOf(w); return (this.drift[i] ??= { vx: 0, vy: 0, cd: 0 }); }
  private updateDrift(dt: number): void {
    for (const w of this.cover) {
      const d = this.driftOf(w), v = Math.hypot(d.vx, d.vy);
      d.cd -= dt;
      if (v < 1) continue;
      w.x += d.vx * dt; w.y += d.vy * dt; d.vx *= 1 - 0.14 * dt; d.vy *= 1 - 0.14 * dt;
      if (v < 28 || d.cd > 0) continue;
      for (const s of [this.p, this.e]) {
        if ((s.who === 'e' && this.mode === 'tot') || wreckGap(w, s.x, s.y, true) > s.hw * 1.6 + 8) continue;
        const nx = (s.x - w.x) / (Math.hypot(s.x - w.x, s.y - w.y) || 1), ny = (s.y - w.y) / (Math.hypot(s.x - w.x, s.y - w.y) || 1), into = (d.vx - s.vx) * nx + (d.vy - s.vy) * ny;
        if (into < 25) continue;
        // ein treibendes Wrack trifft wie ein Rammstoß
        const x = s.x - nx * s.hw, y = s.y - ny * s.hw;
        this.events.push({ t: 'crash', x, y, v: into + 90 });
        s.vx += d.vx * 0.7; s.vy += d.vy * 0.7; s.spin += (this.r() - 0.5) * 0.9; d.vx *= 0.35; d.vy *= 0.35; d.cd = 1.5;
        this.freeze = Math.max(this.freeze, 0.1);
        if (s.who === 'e') { this.stats.shoved++; if (this.act && !this.act.run) this.act.taken += SHOVED; }
        this.hurt(s, x, y, Math.min(280, into * 2.4 * Math.min(1.4, w.size / 380)), 'rammen');
      }
    }
  }
  private reply(m: Mood): void { if (this.past.dishonor) m = 'gereizt'; this.mood = m; this.say(m, 'e'); this.nearT = 0; }
  /** Leute, die ein Prisenkommando führen können (auch ein Schiff verlassen können, das schon mitfliegt) */
  private get hands(): Mate[] { return this.free.length ? this.free : this.mates.filter((m) => m.state !== 'tot'); }
  /** sie gehört uns: was wird aus ihr? Ohne eigenen Verband (Setup.room fehlt) endet das Gefecht gleich */
  private takeOver(): void {
    const id = this.foe.id;
    if (this.setup.room === undefined || !(id in PRIZES)) { this.end('aufgebracht'); return; }
    const P = PRIZES[id as PrizeId], m = this.mate('funk');
    this.ask = null;
    this.question('prise', `${m.state !== 'tot' ? m.name : this.free[0]?.name ?? 'Funk'}: „Sie liegt still, ${this.foe.souls} an der Schleuse. Was machen wir mit ihr?“`, [...(this.setup.room ? [`Behalten: „${P.name}“`] : []), 'Ausschlachten, ein Teil', 'Ziehen lassen']);
    this.ask!.left = this.ask!.max = 14;
  }

  // ---------- Verband ----------

  private enlist(prize: Pick<Prize, 'id' | 'hull' | 'xp'>, who: Mate | null, loan: boolean, x: number, y: number): void {
    const F0 = FOES[prize.id].ship, P = PRIZES[prize.id], s = ship('a', { ...F0, shMax: P.sh, hull: P.hull, sysHp: 1e9 });
    s.x = x; s.y = y; s.ang = this.p.ang;
    this.ally = newAlly(s, prize, who, loan); this.mounts.a = newMounts(FOES[prize.id].turrets);
    if (prize.id === 'richtmass') this.L = { ...this.L, warn: this.L.warn * 1.2 };
  }
  // ---------- Brückenwechsel (Werte der Prisen in duelBridge.ts) ----------

  /** welches Schiff man selbst führt */ bridge: 'p' | 'a' = 'p'; bridgeCd = 0;
  /** eigenes Schiff aufgegeben, treibt brennend */ wreck = false; /** „Vermessen“ der Augenmaß läuft noch (s) */ survey = 0;
  /** letzte Eingabe, für die Prise */ inp: DInput = { mx: 0, my: 0, aim: null, charge: false }; private wary: Act | null = null;
  get flag(): DuelShip { return this.bridge === 'a' && this.ally ? this.ally.s : this.p; }
  /** Schiff, an das sich die Gegenseite hält, wenn sie nicht gerade die Prise aufs Korn nimmt */
  private get quarry(): DuelShip { return this.wreck && this.ally ? this.ally.s : this.p; }
  private get pGone(): boolean { return this.wreck || this.outcome === 'verloren'; }
  get canSwitch(): boolean { const a = this.ally; return !!a && !a.loan && a.leave === null && !this.over && !this.board && !this.ask && !this.wreck && this.open && this.bridgeCd <= 0 && this.mode !== 'ergeben'; }
  switchBridge(): boolean {
    const a = this.ally; if (!a || !this.canSwitch) return false;
    this.bridge = this.bridge === 'p' ? 'a' : 'p'; this.bridgeCd = BRIDGE_CD; this.charge = 0; this.queue = []; this.wasCharged = false; this.helm = null; a.man = null; a.left = 0; a.fire = 0; a.power = 1;
    const over = this.bridge === 'a'; this.reload = over ? Math.max(0.6, Math.min(2, a.cd)) : 1; if (!over) a.cd = 3;
    this.slow = Math.max(this.slow, 0.7); this.events.push({ t: 'bridge', to: this.bridge });
    if (over) this.allySay(a, 'Ihr habt das Ruder. Ich bleibe an den Rohren.'); else this.crew(`${this.mate('steuer').state !== 'tot' ? this.mate('steuer').name : this.free[0]?.name ?? 'Brücke'}: Willkommen zurück. Wir haben nichts angefasst.`);
    return true;
  }
  /** Schluss für das eigene Schiff: Gibt es eine Prise, geht die Besatzung hinüber und es geht dort weiter */
  private abandon(): boolean {
    const a = this.ally, p = this.p; if (!a || a.loan || a.leave !== null || this.wreck || this.over) return false;
    if (this.board) this.undock();
    this.wreck = true; p.hull = 0; p.shield = [0, 0, 0, 0]; p.push = 0; for (const q of p.sys) q.hp = 0;
    this.repairT = -1; if (this.repairWho) this.repairWho.away = false; this.repairWho = null; if (this.crisis?.who) this.crisis.who.away = false; this.crisis = this.due = null;
    for (const m of this.mates) if (m !== a.who && m.state === 'ok' && this.r() < 0.4) { m.state = 'verletzt'; this.events.push({ t: 'wound', job: m.job, dead: false }); }
    if (this.bridge !== 'a') { this.bridge = 'a'; this.reload = 1.5; a.man = null; a.left = 0; }
    this.ask = null; this.charge = 0; this.queue = []; this.helm = null; this.mark = 'a'; this.act = null; this.fan = null;
    if (!['flucht', 'ergeben', 'tot', 'tor'].includes(this.mode)) { this.set('erholen'); this.pause = 2.6; }
    this.freeze = 0.18; this.slow = 2; this.events.push({ t: 'abandon', x: p.x, y: p.y });
    this.allySay(a, `Die ${this.me.name} brennt. Alle Kapseln sind bei uns an Bord. Das hier ist jetzt euer Schiff.`);
    return true;
  }
  /** die eigene Besatzung allein: gezeichneter Kurs, sonst neben der Prise bleiben, Bug zum Gegner, mitunter ausweichen */
  private crewInput(): DInput {
    const { p, e } = this, a = this.ally!, idle: DInput = { mx: 0, my: 0, aim: null, charge: false }, b = Math.atan2(e.y - p.y, e.x - p.x);
    if (this.act?.locked && this.act !== this.wary) { this.wary = this.act; if (this.mark === 'p' && p.burstCd <= 0 && this.r() < 0.5) { const w = this.act.aim + (Math.PI / 2) * (this.r() < 0.5 ? 1 : -1); this.burst(p, Math.cos(w), Math.sin(w), this.me.dodge.v * 0.9); p.burstCd = this.me.dodge.cd; } }
    if (this.helm) return this.steerHelm(idle);
    const c = Math.atan2(e.y - a.s.y, e.x - a.s.x), sd = (p.x - a.s.x) * -Math.sin(c) + (p.y - a.s.y) * Math.cos(c) >= 0 ? 1 : -1, R = p.hw + a.s.hw + 90;
    let tx = a.s.x - Math.sin(c) * sd * R - Math.cos(c) * 30 - p.x, ty = a.s.y + Math.cos(c) * sd * R - Math.sin(c) * 30 - p.y;
    const near = e.hw + p.hl + 110 - Math.hypot(e.x - p.x, e.y - p.y); if (near > 0) { tx -= Math.cos(b) * near * 2; ty -= Math.sin(b) * near * 2; }
    const d = Math.hypot(tx, ty), m = d < 24 ? 0 : clamp(d / 150, 0.15, 0.95); return { mx: (tx / (d || 1)) * m, my: (ty / (d || 1)) * m, aim: this.open ? b : null, charge: false, turn: 0.7 };
  }

  // ---------- Gezeichnete Befehle (Deutung in duelOrders.ts) ----------

  /** Kurs der eigenen Brücke: gezeichnete Bahn oder Kreis um den Gegner; endet, sobald der linke Stick greift */
  helm: { kind: 'kurs' | 'bogen'; path: Pt[]; i: number; dir: 1 | -1; R: number } | null = null;
  private turPart = new Map<TurDef, Part>();
  /** läuft dieser Turm des Gegners? */
  up(d: TurDef): boolean { let p = this.turPart.get(d); if (!p) { const i = this.foe.turrets.indexOf(d); p = this.e.sys.flatMap((q) => q.parts).find((q) => q.tur === i); if (!p) return alive(this.e, d.sys); this.turPart.set(d, p); } return p.hp > 0 && sysOf(this.e, d.sys).off <= 0; }
  /** läuft der eigene Turm i? */
  mine(i: number): boolean { const p = this.ownTur(i); return !!p && p.hp > 0 && sysOf(this.p, p.sys).off <= 0; }
  ownTur(i: number): Part | undefined { return this.p.sys.flatMap((q) => q.parts).find((q) => q.tur === i); }
  /** Notantrieb: Rest und ganze Frist, bis der Gegner wieder fahren kann (0: fährt) */
  private get driveRep(): Part | null { const q = sysOf(this.e, 'antrieb'); return q.hp > 0 ? null : q.parts.filter((p) => p.rep > 0 && !p.gone).sort((a, b) => a.rep - b.rep)[0] ?? null; }
  get spare(): number { return this.driveRep?.rep ?? 0; }
  get spareMax(): number { return this.driveRep?.repMax ?? 1; }
  /** Reparaturtrupps: beim Gegner nach Wichtigkeit, bei uns flickt die Maschine nebenher einen Turm nach dem anderen */
  private mend(dt: number): void {
    if (this.over || !this.open || this.board || ['kalt', 'tot', 'ergeben'].includes(this.mode)) return;
    const F = this.foe, k = REP_LV[this.level], e = this.e;
    const time = (p: Part): number => (F.blink ? 13 : (p.sys === 'antrieb' ? SPARE[this.level] : (p.tur >= 0 ? 28 + 8 * Number(ARMS[F.turrets[p.tur].arm].dmg > 1.5 || F.turrets[p.tur].arm === 'xl') : 40) * k));
    for (const p of mendParts(e.sys, { crews: F.fixers, time }, dt)) {
      this.stats.mended++;
      this.say(F.blink ? 'waechst' : p.sys === 'antrieb' ? 'antriebDa' : 'geflickt', 'crew', p.sys === 'antrieb');
      if (sysOf(e, p.sys).parts.filter((q) => q.hp > 0).length > 1) this.events.push({ t: 'partUp', who: 'e', p }); else { this.events.push({ t: 'sysUp', who: 'e', id: p.sys }); if (p.sys === 'antrieb') this.say('notantrieb', 'e', true); }
    }
    if (this.wreck || this.pGone) return;
    // eigene Module brauchen einen Flicksatz, einzelne Türme nicht
    const T = this.p.sys.filter((q) => q.id === 'turmL' || q.id === 'turmR');
    for (const p of mendParts(T, { crews: 1, time: () => 26 / this.man('maschine') }, dt)) this.events.push({ t: 'partUp', who: 'p', p });
  }
  /** Name eines Systems des Gegners */ part(id: SysId): string { return this.foe.parts?.[id] ?? SYS_NAME[id]; }
  /** angetipptes System: Türme und Prise schießen zuerst darauf */ focus: SysId | null = null; /** genau dieses Teil davon (Turm, Triebwerk, Bucht) */ focusPart: Part | null = null;
  focusAt(): [number, number] | null { const k = this.focusPart ? (this.focusPart.hp > 0 ? this.focusPart : null) : this.focus && sysOf(this.e, this.focus)?.parts.find((q) => q.hp > 0); return k ? toWorld(this.e, (0.5 - k.v) * this.e.size, (k.u - 0.5) * this.e.size) : null; }
  /** gezeichneten Befehl ausführen; falsch: geht gerade nicht */
  command(d: Drawn): boolean {
    if (d.bad || this.over || this.board) return false;
    if (d.kind === 'bruecke') return this.switchBridge();
    const a = this.ally && this.ally.leave === null ? this.ally : null, set = (m: AllyMan | null, text: string) => { a!.man = m; this.allySay(a!, text); };
    if (d.own && d.own.length > 1) this.helm = { kind: 'kurs', path: d.own, i: 0, dir: 1, R: 0 };
    if (d.kind === 'bogen') this.helm = { kind: 'bogen', path: [], i: 0, dir: d.dir ?? 1, R: clamp(Math.hypot(this.p.x - this.e.x, this.p.y - this.e.y), this.e.hw + this.p.hl + 170, 430 + this.span) };
    if (d.kind === 'system') {
      this.focus = d.sys!; { const P = sysOf(this.e, d.sys!).parts; this.focusPart = d.part != null && P.length > 1 ? P[d.part] : null; } if (this.order !== 'system' && this.me.tur.length) this.setOrder('system');
      if (a) this.allySay(a, `Alles auf ${{ bug: this.foe.parts?.bug ? `${this.foe.id === 'reissbrett' ? 'das' : 'die'} ${this.foe.parts.bug}` : 'die Bugkanonen', turmL: 'die Backbordtürme', turmR: 'die Steuerbordtürme', antrieb: 'den Antrieb', schild: 'den Generator' }[d.sys!]}.`); else this.crew(`${this.focusPart?.name ?? this.part(d.sys!)}, verstanden. Türme schwenken.`);
    }
    if (!a) return true;
    if (d.kind === 'flanke' || d.kind === 'deckung' || d.kind === 'seite') { a.man = null; const o = d.kind === 'seite' ? 'ziel' : d.kind; this.allySay(a, { flanke: 'Gehe auf die andere Seite. Nicht vorher anfangen.', deckung: 'Wir legen uns davor. Zieht den Kopf ein.', ziel: 'Bin neben euch. Ihr gebt den Takt.' }[o]); a.order = o; this.events.push({ t: 'order' }); }
    else if (d.kind === 'bahn') set(newMan('bahn', d.path!), 'Kurs liegt an.');
    else if (d.kind === 'zange') set(newMan('bahn', d.path!), 'Wir links, ihr rechts. Oder andersherum, ihr habt es ja aufgemalt.');
    else if (d.kind === 'sturm') { a.stunt = STUNT_CD; a.cd = Math.min(a.cd, 0.6); set(newMan('sturm'), 'Alles, was schießt. Jetzt.'); this.mark = 'a'; }
    else if (d.kind === 'ramme') set(newMan('ramme'), 'Festhalten. Und hinterher will ich nichts über den Lack hören.');
    else if (d.kind === 'holen') set(newMan('holen', [], { pod: d.pod }), 'Sehe sie. Wir sammeln ein.');
    else if (d.kind === 'jagd') set(newMan('jagd', [], { wings: d.wings!.slice() }), 'Um das Geleit kümmern wir uns.');
    return true;
  }
  /** die eigene Brücke fliegt den gezeichneten Kurs; der Bug bleibt beim Gegner, solange der rechte Stick frei ist */
  private steerHelm(inp: DInput): DInput {
    const h = this.helm, { p, e } = this;
    if (!h) return inp;
    if (this.over || this.board || this.mode === 'ergeben' || Math.hypot(inp.mx, inp.my) > 0.25) { this.helm = null; if (!this.over) this.events.push({ t: 'helm' }); return inp; }
    let tx: number, ty: number, m = 0.95;
    if (h.kind === 'kurs') {
      while (h.i < h.path.length - 1 && Math.hypot(h.path[h.i][0] - p.x, h.path[h.i][1] - p.y) < 44) h.i++;
      tx = h.path[h.i][0] - p.x; ty = h.path[h.i][1] - p.y;
      if (h.i >= h.path.length - 1) { const d = Math.hypot(tx, ty); m = clamp(d / 90, 0.2, 0.95); if (d < 30) { this.helm = null; this.events.push({ t: 'helm' }); return inp; } }
      // Drift quer zur Bahn abfangen: schwere Schiffe tragen sonst jede Kurve aus
      const l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l, q = p.vx * nx + p.vy * ny; tx = tx / l - (nx * q) / 70; ty = ty / l - (ny * q) / 70;
    } else {
      const b = Math.atan2(p.y - e.y, p.x - e.x), d = Math.hypot(p.x - e.x, p.y - e.y), k = clamp((h.R - d) / 130, -1, 1), t = b + (h.dir * Math.PI) / 2;
      tx = Math.cos(t) + Math.cos(b) * k; ty = Math.sin(t) + Math.sin(b) * k;
    }
    const l = Math.hypot(tx, ty) || 1;
    return { ...inp, mx: (tx / l) * m, my: (ty / l) * m, ...(inp.aim == null && this.open ? { aim: Math.atan2(e.y - p.y, e.x - p.x), turn: 0.7 } : {}) };
  }
  /** Rammstoß der Prise: Bug in die Bordwand */
  allyRam(a: Ally, x: number, y: number): void {
    const e = this.e, s = a.s, v = Math.max(80, Math.hypot(s.vx - e.vx, s.vy - e.vy)), b = Math.atan2(e.y - s.y, e.x - s.x), k = clamp(Math.sqrt(s.mass / e.mass), 0.35, 1.8);
    this.events.push({ t: 'crash', x, y, v: v * 1.6 }); this.hurt(e, x, y, 210 * k, 'rammen');
    if (this.over || !this.ally) return;
    s.hull -= s.hullMax * clamp(0.13 / k, 0.07, 0.26); s.vx = -Math.cos(b) * 70; s.vy = -Math.sin(b) * 70; e.vx += Math.cos(b) * 60 * k; e.vy += Math.sin(b) * 60 * k; e.spin += (this.r() < 0.5 ? -1 : 1) * 0.5 * k;
    this.freeze = Math.max(this.freeze, 0.1); this.slow = Math.max(this.slow, 0.5); this.stats.rams++;
    if (['ergeben', 'geentert', 'tot'].includes(this.mode)) return;
    // ein Rammstoß unterbricht alles: Angriff, Rückzug, sogar den Sprung
    if (this.jump > 0) { this.jump = 0; this.say('sprungWeg', 'e', true); this.stranded(); }
    if (this.act) { this.act.feint = false; this.stagger(); } else { this.set('taumeln'); this.pause = Math.max(this.pause, 1.4); }
    this.crew(`Die ${a.name} hat ihn gerammt. Das hat man bis hierher gehört.`);
  }
  setAllyOrder(o?: AllyOrder): void { const a = this.ally; if (!a || a.leave !== null || this.over) return; a.man = null; a.order = o ?? ALLY_ORDERS[(ALLY_ORDERS.indexOf(a.order) + 1) % 3]; if (a.loan) this.allySay(a, 'Verstanden.'); this.events.push({ t: 'order' }); }
  /** liegt der Gegner zwischen uns und dem Bundesgenossen? Dann reicht sein Generator nicht für beide Seiten */
  get pincer(): boolean { const a = this.ally, { p, e } = this; if (!a || this.wreck || a.leave !== null || this.over || !this.open) return false; const u = Math.atan2(p.y - e.y, p.x - e.x), v = Math.atan2(a.s.y - e.y, a.s.x - e.x); return Math.abs(wrap(u - v)) > 1.9 && Math.hypot(a.s.x - e.x, a.s.y - e.y) < 560 + e.hl && Math.hypot(p.x - e.x, p.y - e.y) < 560 + e.hl; }
  /** hinter dem Bundesgenossen in Deckung */
  get lee(): boolean { const a = this.ally, { p, e } = this; if (!a || this.bridge === 'a' || (a.man ? a.man.kind !== 'halten' : a.order !== 'deckung') || a.leave !== null || this.over) return false; const l = Math.hypot(e.x - p.x, e.y - p.y) || 1, k = ((a.s.x - p.x) * (e.x - p.x) + (a.s.y - p.y) * (e.y - p.y)) / (l * l), o = Math.abs((a.s.x - p.x) * (e.y - p.y) - (a.s.y - p.y) * (e.x - p.x)) / l; return k > 0 && k < 1 && o < a.s.hl + p.hw; }
  /** Schiff, das der Gegner gerade im Visier hat */
  get prey(): DuelShip { if (this.wreck) return this.quarry; if (this.tr.ghost && this.mark === 'p') return this.tr.ghost; return this.mark === 'a' && this.ally && this.ally.leave === null && ['lauern', 'angriff', 'erholen'].includes(this.mode) ? this.ally.s : this.p; }
  world(s: DuelShip, f: number, r: number): [number, number] { return toWorld(s, f, r); }
  rnd(): number { return this.r(); }
  clear(x: number, y: number, x2: number, y2: number): boolean { return coverHit(this.cover, x, y, x2, y2) == null; }
  allyShot(a: Ally, kind: 'turm' | 'speer', x: number, y: number, ang: number, v: number, dmg: number, life: number, arm: ArmId): void {
    const mod: Mod = { ...PLAIN, sys: 0.8 };
    this.bolts.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, dmg, from: 'p', kind, life, l0: life, seed: this.r(), volley: -1, mod, col: ARMS[arm].color, arm, src: a.name, ally: true, ...(kind === 'turm' ? { tid: 'puls' as TurId, def: 17 } : {}) });
    this.count(a.name, 0, 0, 1); this.events.push({ t: 'shot', who: 'a', kind, x, y, ang, col: ARMS[arm].color, arm });
  }
  allySwarm(a: Ally, ang: number): void { const s = a.s; for (let i = 0; i < 5; i++) { const u = (i - 2) * 0.3; this.fish.push({ x: s.x, y: s.y, ang: ang + u, v: FISH.schwarm.v0, hp: 1, t: -i * 0.07, kind: 'schwarm', side: u < 0 ? -1 : 1 }); } this.events.push({ t: 'launch', x: s.x, y: s.y, ang, kind: 'schwarm' }); }
  /** fremde Stimme im Funk */
  private voice(name: string, vessel: string, id: string, text: string): void { this.events.push({ t: 'say', from: 'e', text, hot: true, as: { name, ship: vessel, id } }); }
  allySay(a: Ally, text: string): void { if (a.who) this.crew(`${a.who.name}: ${text}`); else this.voice(a.F.who, a.F.name, a.F.face.id, text); }
  askLeave(a: Ally): void { this.question('absetzen', `${a.who!.name}: „Hier drüben hält nur noch Farbe. Sollen wir uns absetzen?“`, ['Setzt euch ab', 'Haltet durch']); }
  allyGone(a: Ally, how: 'abgesetzt' | 'verloren'): void {
    const s = a.s; this.ally = null; this.mark = 'p'; if (this.bridge === 'a') { this.bridge = 'p'; this.charge = 0; this.reload = 1; }
    if (!a.loan) this.allyHull = how === 'verloren' ? 0 : s.hull / s.hullMax;
    if (this.act) this.act.guess = 0;
    if (how === 'abgesetzt') { this.events.push({ t: 'allyJump', x: s.x, y: s.y }); return; }
    this.events.push({ t: 'allyDead', x: s.x, y: s.y }); this.slow = Math.max(this.slow, 0.8);
    // beide Schiffe weg: jetzt ist es verloren
    if (this.wreck) { this.allyLost = true; if (a.who) a.who.away = false; this.act = null; this.end('verloren'); return; }
    if (a.loan) { this.crew(`Die ${a.name} ist weg. Schuld beglichen, würde ich sagen.`); return; }
    this.allyLost = true;
    const an = this.r() * 6.28; this.pods.push({ x: s.x, y: s.y, vx: s.vx * 0.3 + Math.cos(an) * 26, vy: s.vy * 0.3 + Math.sin(an) * 26, t: POD_T, max: POD_T, mate: a.who, crate: false });
    this.events.push({ t: 'pod', x: s.x, y: s.y }); this.crew(`Die ${a.name} bricht auseinander. ${a.who!.name} ist in der Kapsel, holt sie rein!`);
  }
  private updateAllies(dt: number): void {
    const { p, e } = this, a = this.ally;
    if (a) {
      if (a.s.hull <= 0) this.allyGone(a, 'verloren'); else { this.regen(a.s, dt); updateAlly(this, a, dt); if (this.ally) this.move(a.s, dt); }
      if (this.ally && !a.loan) this.allyHull = a.s.hull / a.s.hullMax;
      if (this.ally && this.open && !a.man) this.say(a.order === 'flanke' ? 'zange' : a.order === 'ziel' ? 'takt' : 'schatten', 'crew');
    }
    const live = this.open && !this.over && !this.board && !['ergeben', 'kalt', 'warte', 'anflug'].includes(this.mode);
    // eine alte Schuld: kommt, wenn es wirklich eng wird
    if (live && !this.ally && !this.paid && !this.allyLost && p.hull < p.hullMax * 0.42 && this.t - this.openAt > 20) {
      const id = (this.setup.debts ?? []).find((q) => q !== this.foe.id);
      if (id) {
        const b = Math.atan2(e.y - p.y, e.x - p.x), F = FOES[id]; this.paid = id;
        this.enlist({ id, hull: 0.8, xp: 0 }, null, true, e.x + Math.cos(b + 0.7) * 330, e.y + Math.sin(b + 0.7) * 330); this.ally!.s.ang = b + Math.PI + 0.7;
        this.events.push({ t: 'allyIn', x: this.ally!.s.x, y: this.ally!.s.y }); this.slow = Math.max(this.slow, 1);
        this.voice(F.who, F.name, F.face.id, id === 'rate' ? 'Kantor hier. Ich dachte, ihr könntet jemanden brauchen, der noch Schulden hat.' : id === 'senkblei' ? 'Fregatte Senkblei. Sie haben meine Leute gehen lassen. Batterien klar, Ziel ist gemeinsam.' : this.foe.side === 'heg' ? 'Hier Richtmaß. Das wird für mich ein Nachspiel haben. Ich begleiche eine Schuld.' : 'Hier Richtmaß. Sie haben einundvierzig Leute gehen lassen. Heute stehen wir auf derselben Seite.');
        if (this.act && !this.act.run) this.act = null; this.set('taumeln');
      }
    }
    // der Frachter, dem wir geholfen haben, fährt quer vor ihren Bug
    if (live && this.friendDue > 0 && (this.friendDue -= dt) <= 0) {
      const b = Math.atan2(e.y - p.y, e.x - p.x), n = b + Math.PI / 2, mx = (p.x + e.x) / 2, my = (p.y + e.y) / 2;
      this.friend = { name: this.setup.friend!, x: mx - Math.cos(n) * 620, y: my - Math.sin(n) * 620, vx: Math.cos(n) * 78, vy: Math.sin(n) * 78, ang: n, hp: 620, max: 620, t: 17, dropped: false };
      this.events.push({ t: 'friendIn', x: this.friend.x, y: this.friend.y }); this.voice(this.setup.friend!, 'Kanal 9', 'frachter', 'Hier sind elf Leute, die noch atmen. Bleibt hinter uns, wir haben dicke Wände.');
    }
    const f = this.friend;
    if (f) {
      f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (!f.dropped && f.t < 9.5) { f.dropped = true; this.pods.push({ x: f.x, y: f.y, vx: (p.x - f.x) * 0.06, vy: (p.y - f.y) * 0.06, t: 26, max: 26, mate: null, crate: true }); this.events.push({ t: 'pod', x: f.x, y: f.y }); }
      if (f.hp <= 0) { this.events.push({ t: 'allyDead', x: f.x, y: f.y }); this.friend = null; this.crew(`${f.name} brennt. Boote sind draußen, sie winken noch.`); }
      else if (f.t <= -4) { this.friend = null; }
    }
    // Kapseln und Kisten: langsam heranfahren genügt
    for (const q of this.pods) {
      q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 0.25 * dt; q.vy *= 1 - 0.25 * dt;
      const [lf, lr] = toLocal(p, q.x, q.y), g0 = Math.hypot(lf - clamp(lf, -p.hl * 0.8, p.hl * 0.8), lr), g = this.ally && Math.hypot(q.x - this.ally.s.x, q.y - this.ally.s.y) < this.ally.s.hw + 60 ? 0 : g0;
      const won = this.over && this.outcome !== 'verloren';
      if ((g < p.hw + 42 && this.outcome !== 'verloren') || (won && this.endT > 1)) {
        q.t = -99; this.events.push({ t: 'podGot', x: q.x, y: q.y, crate: q.crate });
        if (q.crate) { this.kits++; if (this.misMax) this.mis.left = Math.min(this.misMax, this.mis.left + 2); this.crew('Kiste ist drin: ein Flicksatz, zwei Raketen und ein Glas eingelegtes Irgendwas.'); }
        else { this.stats.rescued++; const m = q.mate; if (m) { m.away = false; if (m.state === 'ok') m.state = 'verletzt'; this.crew(`${m.name} ist an Bord. Verbeult, aber an Bord.`); } }
      } else if (q.t <= 0) {
        q.t = -99; this.events.push({ t: 'podLost', x: q.x, y: q.y });
        if (q.mate) { if (this.r() < 0.55) { q.mate.state = 'tot'; q.mate.away = false; this.events.push({ t: 'wound', job: q.mate.job, dead: true }); this.crew(`Kein Signal mehr von der Kapsel. ${q.mate.name} hat bis zuletzt gefunkt.`); } else { if (q.mate.state === 'ok') q.mate.state = 'verletzt'; this.crew(`Die Kapsel von ${q.mate.name} ist abgetrieben. Der Sender läuft noch, jemand wird sie finden.`); } }
      }
    }
    this.pods = this.pods.filter((q) => q.t > -50);
    // Kantor auf der Gegenseite: angeschlagen lässt er mit sich reden
    const w = this.wings.find((q) => q.W.turncoat);
    if (w && live) { this.say('kantorDa', 'crew', true); if (w.hp < w.max * 0.45 && w.run < 1e8 && !this.ask && !this.said.has('wechsel')) { this.said.add('wechsel'); this.question('seitenwechsel', 'Kantor: „Eure Rohre tun weh. Ein Flicksatz an den Haken, und ich habe heute frei.“', [this.kits > 0 ? 'Flicksatz schicken' : 'Kein Flicksatz an Bord', 'Nichts da']); if (this.ask) { const k = this.ask as Ask; k.from = 'e'; k.left = k.max = 9; k.text = 'Eure Rohre tun weh. Ein Flicksatz an den Haken, und ich habe heute frei.'; k.as = { name: 'Kantor', ship: 'Letzte Rate', id: 'bo-kantor' }; } } }
  }

  private betray(): void {
    if (this.dishonor || this.mode !== 'ergeben') return;
    this.dishonor = true; this.ask = null; this.mood = 'gereizt'; this.say('verrat', 'e', true);
    this.set('lauern'); this.pause = 1.2;
  }

  private say(k: FoeSay | keyof typeof CREW_SAY, from: 'e' | 'crew', hot = false): void {
    if (this.said.has(k) || (!hot && this.t - this.sayT < 5)) return;
    const text = from === 'e' ? this.foe.say[k as FoeSay] : CREW_SAY[k as keyof typeof CREW_SAY];
    if (!text) return;
    this.said.add(k); this.sayT = this.t;
    this.events.push({ t: 'say', from, text: this.named(text), hot, ...(from === 'crew' ? { job: this.speaker(text) } : {}) });
  }
  /** Funk nennt das Schiff beim Namen, das wirklich da ist */
  private named(text: string): string { return text.replace(/Split-Korvette/g, `Split-${this.me.role}`).replace(/Dragon/g, this.me.name); }
  crew(text: string): void { this.events.push({ t: 'say', from: 'crew', text, job: this.speaker(text) }); }
  /** wer eine Meldung macht: der Genannte, sonst der zuständige Platz; Tote schweigen */
  private speaker(text: string): Job {
    const named = this.mates.find((m) => m.state !== 'tot' && text.startsWith(m.name) && !/ ist tot| verletzt/.test(text)), want = named?.job ?? jobOf(text);
    return this.mate(want).state !== 'tot' ? want : (this.mates.find((m) => m.state !== 'tot')?.job ?? 'funk');
  }

  // ---------- Ablauf ----------

  update(real: number, inp: DInput): void {
    if (this.done) return;
    // schwerer Treffer: die Zeit steht fast still, danach kurz gedehnt
    let dt = real;
    this.rays = [];
    if (this.freeze > 0) { this.freeze -= real; dt = real * 0.05; }
    else if (this.slow > 0) { this.slow -= real; dt = real * 0.4; }
    // Fragen der eigenen Besatzung: Zeit zum Überlegen
    if (this.ask?.from === 'crew') dt *= 0.12;
    this.t += dt;
    if (this.over) { this.endT += real; if (this.endT > (this.outcome === 'zerstoert' || this.outcome === 'verloren' ? 6.2 : 4)) this.done = true; }
    this.updateAsk(real); this.inp = inp; if (this.bridgeCd > 0) this.bridgeCd -= dt; if (this.survey > 0) this.survey -= dt; inp = this.bridge === 'a' && this.ally ? (this.wreck ? { mx: 0, my: 0, aim: null, charge: false } : this.crewInput()) : this.steerHelm(inp); if (this.focus && !this.focusAt()) { this.focus = null; this.focusPart = null; }
    for (const s of this.wreck ? [this.e] : [this.p, this.e]) this.regen(s, dt);
    this.updatePlayer(dt, inp);
    this.mend(dt);
    this.think(dt);
    this.updateBoard(dt);
    this.updateDrift(dt);
    for (const s of [this.p, this.e]) this.move(s, dt);
    this.collide();
    this.updateBolts(dt);
    this.updateTorps(dt);
    this.updateFish(dt);
    this.turrets(dt);
    this.field(dt);
    this.updateWings(dt);
    this.updateAllies(dt);
    this.battery(dt);
    this.updateCrisis(dt);
    this.updateBlink(dt);
    this.updateShells(dt);
    this.updateMounts(dt);
    tick(this, dt);
  }

  private updateAsk(dt: number): void {
    if (this.mode === 'anflug' && !this.said.has('anruf') && this.t > 1.6) {
      const q = this.past, text = q.dishonor ? AGAIN.verrat : q.last && q.last !== 'loesegeld' ? AGAIN[q.last] : this.foe.say.anruf, call = text && this.named(text);
      this.said.add('anruf'); this.sayT = this.t;
      if (!text) { this.crew(this.foe.mute ?? 'Keine Kennung, keine Antwort.'); return; }
      this.events.push({ t: 'say', from: 'e', text: call!, hot: true });
      this.ask = { id: 'anruf', from: 'e', left: 9, max: 9, text: call!, opts: [...this.foe.opts] };
      this.events.push({ t: 'ask', id: 'anruf' });
    }
    const a = this.ask;
    if (!a) return;
    a.left -= dt;
    if (a.left > 0) return;
    this.ask = null;
    // Schweigen: beim Anruf eine Antwort für sich; die Kapitulation gilt, solange man nicht schießt
    if (a.id === 'anruf') this.reply('offen'); else if (a.id === 'ergeben') this.takeOver();
    else if (a.id === 'prise') { this.deal = 'teil'; this.end('aufgebracht'); } else if (a.id === 'kapitaen') { this.ask = a; this.answer(0); }
    // ohne Antwort geht zum Flicken die Maschine; ein angefangenes Entern läuft weiter, ein neues entfällt
    else if (a.id === 'flicken' || a.id === 'weiter') { this.ask = a; this.answer(0); }
  }

  private regen(s: DuelShip, dt: number): void {
    const me = s.who === 'p', gen = alive(s, 'schild'), f = me ? this.energy : null;
    const S0 = SHIELD_K[this.gear.shield], K = me ? { wait: S0.wait * this.k('delay', true), regen: S0.regen * this.k('regen') * (this.me.body.shMax / 150) } : { wait: 1, regen: 1 }, wait = (f === 'schild' ? 2.8 : 4.8) * K.wait, back = s.who === 'e' ? (this.mode === 'loesen' ? 2.6 : 1) * (this.pincer ? 0.35 : 1) : me && this.lee ? 1.7 : 1;
    for (const q of s.sys) if (q.off > 0) { q.off -= dt; if (q.off <= 0) { q.off = 0; if (q.hp > 0) this.events.push({ t: 'sysUp', who: s.who, id: q.id }); } }
    // im Ionenschleier lädt nichts, der Schild blutet langsam aus
    const veil = this.veilAt(s.x, s.y);
    const rate = (gen && !veil ? 11 * (0.4 + 0.6 * running(sysOf(s, 'schild'))) : 0) * (me ? this.man('maschine') : 1) * K.regen * (f === 'schild' ? 2 : f === 'waffen' ? 0.5 : f ? 0.7 : 1) * back;
    if (s.burstCd > 0) s.burstCd -= dt;
    if (s.burst > 0) s.burst -= dt;
    for (let i = 0; i < 4; i++) {
      s.shT[i] += dt;
      if (veil && s.shield[i] > 1 && !this.over) s.shield[i] = Math.max(1, s.shield[i] - 4 * dt);
      if (s.down[i] >= 0) s.down[i] += dt;
      // auf der Flucht zum Tor geht alle Energie in ihren Antrieb
      if (this.over || s.shT[i] < wait / back || !rate || (s.who === 'e' && this.gate)) continue;
      // zusammengebrochene Seite: erst nach längerer Ruhe wieder da
      if (s.down[i] >= 0 && (s.down[i] < 9 / back || (s.who === 'e' && this.adrift))) continue; // ohne Antrieb reicht der Strom nicht, um ein Loch zu schließen
      if (s.down[i] >= 0) s.down[i] = -1;
      s.shield[i] = Math.max(s.shield[i], Math.min(s.shMax * s.wear[i], s.shield[i] + rate * dt));
    }
  }

  /** Ziele, auf die man mit der gewählten Waffe vorhalten kann: Gegner, Geschütztürme, Geleit (Vorhaltepunkt und Winkel) */
  aims(): { x: number; y: number; a: number; d: number; small: boolean }[] {
    const p = this.flag, W = GUNS[this.gun], V = p !== this.p ? 700 : W.gimbal != null ? 1e5 : W.v * this.k('velocity'), at = (o: { x: number; y: number; vx?: number; vy?: number }, small: boolean) => { const t = Math.hypot(o.x - p.x, o.y - p.y) / V, x = o.x + (o.vx ?? 0) * t, y = o.y + (o.vy ?? 0) * t; return { x, y, a: Math.atan2(y - p.y, x - p.x), d: Math.hypot(x - p.x, y - p.y), small }; };
    const f = this.focusAt(), h = this.hullAt(p.x, p.y), hull = f ? { x: f[0], y: f[1], vx: this.e.vx, vy: this.e.vy } : { x: h.x, y: h.y, vx: this.e.vx, vy: this.e.vy };
    return [at(hull, false), ...this.forts.filter((f) => f.hp > 0).map((f) => at(f, true)), ...this.wings.map((w) => at(w, w.W.kind !== 'boot'))].filter((q) => q.d < 720 + this.span);
  }
  /**
   * Zielhilfe: bremst nahe am Vorhaltepunkt, statt einzurasten. Der Bug folgt jeder Bewegung des Sticks, nur dicht am Ziel
   * feiner. Es zählt das Ziel, das der Stickrichtung am nächsten liegt, auch ein Jäger vor dem großen Schiff
   */
  assist(want: number): number {
    const Q = this.aims(); if (!Q.length) return want;
    const q = Q.reduce((a, b) => (Math.abs(wrap(b.a - want)) < Math.abs(wrap(a.a - want)) ? b : a)), cone = AIM_CONE * this.k('aim'), off = wrap(q.a - want), u = Math.abs(off) / cone;
    return u >= 1 ? want : want + off * AIM_PULL * (1 - u * u);
  }
  private updatePlayer(dt: number, inp: DInput): void {
    // die eigenen Leute sind drüben: still liegen, nicht schießen
    if (this.board) { this.charge = 0; this.queue = []; this.wasCharged = false; return; }
    const p = this.p;
    if (this.pGone) { this.queue = []; if (!this.wreck) this.charge = 0; p.push = 0; p.spin *= 1 - dt * 0.2; return; }
    const m = Math.min(1, Math.hypot(inp.mx, inp.my));
    let want: number | null = inp.aim;
    // der linke Stick dreht nie: er schiebt nur, auch quer und zurück. Den Bug führt allein der rechte Stick
    if (want != null && !this.over) want = this.assist(want);
    const eng = alive(p, 'antrieb') ? 1 : 0.5, burn = this.on('nachbrenner') ? 1.75 : 1, boost = (this.energy === 'antrieb' ? 1.3 : this.energy ? 0.9 : 1) * burn;
    if (this.on('kehre')) { const h = this.hullAt(p.x, p.y); p.ang = wrap(p.ang + wrap(Math.atan2(h.y - p.y, h.x - p.x) - p.ang) * Math.min(1, dt * 15)); p.spin = 0; want = null; }
    const still = this.on('stille');
    this.steer(p, want, (this.on('strahl') ? 1.5 : 1) * eng * this.man('steuer') * (inp.turn ?? 1) * (this.charge > 0 ? 0.8 : 1), dt);
    if (still) { p.push = 0; p.lat = p.rev = 0; } else this.thrust(p, inp.mx, inp.my, m, eng * boost * (this.charge > 0 ? 0.7 : 1), dt);

    // Notreparatur: der Platz der geschickten Person ist leer; ein Treffer am Rumpf bricht sie ab
    if (this.repairT >= 0) {
      this.repairT += dt;
      if (this.repairT >= this.repairDur && this.repairId) {
        const s = sysOf(p, this.repairId);
        s.hp = s.max * 0.7; this.kits--; this.repairT = -1;
        this.events.push({ t: 'repair', ok: true }, { t: 'sysUp', who: 'p', id: s.id });
        this.crew(`${this.repairWho?.name}: ${SYS_NAME[s.id]} wieder klar. Hält, solange nichts mehr reinfliegt.`);
        if (this.repairWho) this.repairWho.away = false; this.repairWho = null;
      }
    }
    if (this.spec.cd > 0) this.spec.cd -= dt; if (this.spec.t > 0) this.spec.t -= dt;
    // man selbst ist drüben: Laden und Feuern gehören der Prise, hier schießen nur die Türme
    if (this.bridge === 'a') { this.queue = []; return; }
    // Kehrtwende: die Salve wartet, bis der Bug steht; der Bugstrahl braucht alle Rohre
    if (this.on('kehre')) { this.charge = 1; this.reload = 0; this.wasCharged = true; this.turned = this.t; return; }
    if (this.on('strahl')) { this.charge = 0; this.queue = []; this.wasCharged = false; return; }
    // Salve: halten lädt, loslassen feuert
    if (this.reload > 0) this.reload -= dt;
    // sie hat aufgegeben: die eigenen Kanonen sichern sich, damit kein Finger am Stick aus Versehen feuert
    if (this.over || this.mode === 'ergeben') { this.charge = 0; this.queue = []; this.wasCharged = false; return; }
    if (inp.charge && this.reload <= 0) {
      this.charge = Math.min(1, this.charge + this.chargeRate * dt);
      if (this.charge >= 1 && !this.wasCharged) { this.wasCharged = true; this.events.push({ t: 'charged' }); }
    } else if (this.charge > 0) {
      if (this.charge >= MIN_CHARGE) this.fire(); else { this.events.push({ t: 'dud' }); this.charge = 0; }
      this.wasCharged = false;
    }
    // die Rohre sind auf Gefechtsabstand eingeschossen: die Schüsse laufen vorn zusammen
    for (const q of this.queue) {
      q.at -= dt;
      if (q.at > 0) continue;
      const W = GUNS[q.id], [x, y] = toWorld(p, p.size * (0.5 - q.v), q.gun * p.size), a = p.ang - Math.atan((q.gun * p.size) / (330 + p.hl)) + (this.r() - 0.5) * W.spread * this.k('spread', true), vk = this.k('velocity'), V = W.v * vk, reach = W.range * (W.near ? 1 : Math.sqrt(vk));
      const mod: Mod = this.on('durchbrand') ? { ...W, pierce: Math.max(0.5, W.pierce) } : W;
      this.count(W.name, 0, 0, 1);
      // Rückstoß
      const back = (42 * W.push * q.k) / W.n / Math.max(0.7, p.mass); p.vx -= Math.cos(a) * back; p.vy -= Math.sin(a) * back;
      if (W.gimbal != null) { this.beam(x, y, a, reach, W.gimbal, q.dmg, mod, W.color, W.name, q.full, q.id); continue; }
      this.bolts.push({ x, y, vx: Math.cos(a) * V, vy: Math.sin(a) * V, dmg: q.dmg, from: 'p', kind: 'salve', life: reach / V, l0: reach / V, seed: this.r(), full: q.full, volley: this.volley, gun: q.id, mod, col: W.color, src: W.name });
      this.events.push({ t: 'shot', who: 'p', kind: 'salve', x, y, ang: a, full: q.full, gun: q.id, col: W.color });
    }
    this.queue = this.queue.filter((q) => q.at > 0);
  }
  count(name: string, dmg: number, hits: number, shots: number): void { const q = this.by.get(name) ?? { dmg: 0, hits: 0, shots: 0 }; q.dmg += dmg; q.hits += hits; q.shots += shots; this.by.set(name, q); }

  /** Lanze, Strahl, Entladung: trifft sofort; schwenkt bis gimbal (rad) selbst aufs Ziel, Wracks halten sie auf */
  private beam(x: number, y: number, a: number, range: number, gimbal: number, dmg: number, mod: Mod, col: string, src: string, full: boolean, gun?: GunId): void {
    const e = this.e, ht = this.hullAt(x, y), off = wrap(Math.atan2(ht.y - y, ht.x - x) - a);
    if (Math.abs(off) <= gimbal + 0.05) a += off + (this.r() - 0.5) * 0.05;
    const x2 = x + Math.cos(a) * range, y2 = y + Math.sin(a) * range, c = coverHit(this.cover, x, y, x2, y2), h = this.mode === 'tot' ? null : this.shipHit(e, x, y, x2, y2), w0 = this.inWay(x, y, x2, y2), k = Math.min(c ?? 1, h ?? 1, w0?.k ?? 1), thing = w0 && w0.k <= k ? w0.hit : null, hit = !thing && h != null && h <= (c ?? 1);
    const hx = x + (x2 - x) * k, hy = y + (y2 - y) * k, cs = Math.cos(a), sn = Math.sin(a);
    this.events.push({ t: 'beam', x, y, x2: hx, y2: hy, gun, col, full, small: !gun, hit });
    if (thing) { this.strike(thing, !gun && 'esc' in thing ? 22 : dmg); this.count(src, 0, 1, 0); return; }
    // Kettenblitz springt auf Torpedos in der Nähe über
    if (gun === 'blitz') for (const q of this.torps.filter((t) => Math.hypot(t.x - this.p.x, t.y - this.p.y) < 320).slice(0, 1)) { q.hp = 0; this.events.push({ t: 'beam', x: hit ? hx : x, y: hit ? hy : y, x2: q.x, y2: q.y, gun, col, full, hit: true }); }
    if (gun === 'blitz' && hit) for (const w of this.wings.filter((w) => Math.hypot(w.x - hx, w.y - hy) < 240).slice(0, 2)) { this.strike(w, dmg * 0.8); this.events.push({ t: 'beam', x: hx, y: hy, x2: w.x, y2: w.y, gun, col, full, hit: true }); }
    if (hit) {
      const J = (dmg * 0.42 * (gun ? GUNS[gun].push : 0.3)) / e.mass; e.vx += cs * J; e.vy += sn * J;
      if (gun && !this.hitVolleys.has(this.volley)) { this.hitVolleys.add(this.volley); this.stats.hits++; }
      this.count(src, dmg, 1, 0); if (gun && this.volley === this.tr.brandV) this.ignite(hx, hy);
      this.hurt(e, hx, hy, dmg, gun ? 'salve' : 'turm', full, mod, col, gun);
    } else if (c != null) { this.shove(hx, hy, cs, sn, dmg, gun ? GUNS[gun].push : 0.3); if (gun) this.events.push({ t: 'cover', x: hx, y: hy, kind: 'salve' }); }
  }

  /** Nachladezeit einer Waffe auf diesem Schiff */
  reloadT(id: GunId = this.gun): number { if (this.bridge === 'a' && this.ally) return BRIDGE[this.ally.id].reload; return (RELOAD_T * GUNS[id].reload * this.me.reload) / this.k('rate') / (this.on('ueberladung') ? 2 : 1); }
  private fire(): void {
    const k = this.charge, full = k >= 1, id = this.gun, W = GUNS[id], half = alive(this.p, 'bug') ? 1 : 0.5;
    const S = this.me.slots[this.pair], dmg = (GUN_DMG * 6 * this.me.dmg * this.k('dmg') * W.tot * twin(this.gear, id) * homeK(this.me.id, id) * half * (0.4 + 0.6 * k) * (full ? FULL_BONUS : 1) * (this.crisis?.how === 'ablass' ? VENT : 1) * (this.on('stoss') ? 1.5 : 1) * (this.on('stille') ? 2 : 1) * (this.t - this.turned < 1.6 ? 1.35 : 1) * (this.spc === 'fang' && full ? bankK(this) : 1)) / W.n;
    if (this.on('stille')) this.spec.t = 0;
    if (full) this.tr.bank = 0;
    if (this.crisis?.how === 'ablass') this.calm(true, 'Druck ist raus. Die Salve hat man bis hier unten gespürt.');
    this.volley++; this.stats.salvos++;
    if (full && this.on('brand')) { this.spec.t = 0; this.tr.brandV = this.volley; this.tr.burnD = (dmg * W.n * 1.7) / 10; } if (full) this.stats.full++;
    { const a = this.ally; if (a && !a.man && a.order === 'ziel' && full && a.cd <= 0 && !a.left && a.fire <= 0) { a.fire = 0.22; a.cd = 4.2; } }
    // Paarwaffe: alle Bugrohre reihum; ein einzelnes Rohr feuert gleichmäßig statt zwei Schuss auf einmal
    const B = W.pair ? this.me.slots.flatMap((q) => q.us.map((u) => [u, q.v])) : S.us.map((u) => [u, S.v]);
    for (let i = 0; i < W.n; i++) this.queue.push({ at: 0.001 + (W.pair ? i : B.length > 1 ? Math.floor(i / 2) : i / 2) * W.gap, gun: B[i % B.length][0], v: B[i % B.length][1], k, full, id, dmg });
    // Vollsalve: die übrigen Plätze feuern mit, jeder mit seiner Waffe
    if (full && this.on('vollsalve')) {
      this.spec.t = 0;
      this.me.slots.forEach((q, j) => { const g = this.gear.guns[j], X = GUNS[g]; if (j === this.pair) return; const d = (dmg * W.n * X.tot * 0.8) / W.tot / X.n; for (let i = 0; i < X.n; i++) this.queue.push({ at: 0.06 + 0.05 * j + Math.floor(i / q.us.length) * X.gap, gun: q.us[i % q.us.length], v: q.v, k, full, id: g, dmg: d }); });
    }
    this.charge = 0; this.reload = this.reloadT(id);
    if (!this.open) { this.open = true; this.openAt = this.t; }
    // der Gegner sieht die Mündungen aufleuchten und versucht mitunter, zur Seite zu kommen
    const e = this.e, d = Math.hypot(e.x - this.p.x, e.y - this.p.y);
    if (full && e.burstCd <= 0 && alive(e, 'antrieb') && (this.mode === 'lauern' || this.mode === 'loesen') && this.r() < this.L.dodge && d > 220) {
      const a = this.p.ang + Math.PI / 2, s = e.vx * Math.cos(a) + e.vy * Math.sin(a) >= 0 ? 1 : -1;
      this.burst(e, Math.cos(a) * s, Math.sin(a) * s, 238); e.burstCd = 9;
    }
  }

  // ---------- Flug ----------

  /** Bug auf den Winkel drehen: mit Anlauf und Auslauf, wie es ein schweres Schiff tut */
  steer(s: DuelShip, want: number | null, k: number, dt: number): void {
    if (s.who === 'e' && this.on('haken')) k *= 0.15;
    const max = s.turn * k, target = want == null ? 0 : clamp(wrap(want - s.ang) * 2.6, -max, max);
    const da = s.turnAcc * k * dt;
    s.spin += clamp(target - s.spin, -da, da);
  }
  /** Schub in Weltrichtung; nach vorn voll, quer fast ebenso, zurück schwächer */
  thrust(s: DuelShip, tx: number, ty: number, m: number, k: number, dt: number): void {
    s.lat = m < 0.05 ? 0 : ((-tx * Math.sin(s.ang) + ty * Math.cos(s.ang)) / (Math.hypot(tx, ty) || 1)) * m; s.rev = m < 0.05 ? 0 : Math.max(0, -(tx * Math.cos(s.ang) + ty * Math.sin(s.ang)) / (Math.hypot(tx, ty) || 1)) * m;
    if (s.who === 'e' && this.on('haken')) k *= 0.12;
    if (m < 0.05) { s.push += (0.12 - s.push) * Math.min(1, dt * 3); return; }
    const l = Math.hypot(tx, ty) || 1, dx = tx / l, dy = ty / l, f = dx * Math.cos(s.ang) + dy * Math.sin(s.ang);
    const back = Math.max(0, -f), eff = 0.92 + 0.08 * Math.max(0, f) - 0.24 * back, a = s.accel * m * eff * k, vm = s.vmax * k * (0.94 + 0.06 * Math.max(0, f) - 0.2 * back), along = s.vx * dx + s.vy * dy;
    if (along < vm * m) { s.vx += dx * a * dt; s.vy += dy * a * dt; }
    s.push += (m * Math.max(0.15, f) * k - s.push) * Math.min(1, dt * 3);
  }
  private move(s: DuelShip, dt: number): void {
    // ohne Schub gleitet das Schiff lange aus; Ausweichstöße verpuffen schneller
    const v = Math.hypot(s.vx, s.vy), drag = s.who === 'p' && this.on('stille') ? 0.03 : v > s.vmax * 1.35 ? (s.who === 'p' && this.on('sporn') ? 0.9 : 1.9) : 0.42;
    s.vx *= 1 - Math.min(1, drag * dt); s.vy *= 1 - Math.min(1, drag * dt);
    s.x += s.vx * dt; s.y += s.vy * dt; s.ang = wrap(s.ang + s.spin * dt);
    const mx = s.x - this.mid.x, my = s.y - this.mid.y, d = Math.hypot(mx, my);
    if (d > ARENA && !this.gate && !this.through) { const k = (d - ARENA) * 0.9 * dt; s.vx -= (mx / d) * k; s.vy -= (my / d) * k; }
    if (this.mode === 'tot' && s.who === 'e') return;
    const o = pushOut(this.cover, s.x, s.y, s.vx, s.vy, s.hw * 1.6);
    if (o) { s.x = o.x; s.y = o.y; s.vx = o.vx; s.vy = o.vy; }
  }
  /** Vorhalt: Richtung, in der ein Geschoss mit Tempo v das Ziel trifft */
  private lead(a: DuelShip, b: DuelShip, v: number, k = 1): number {
    const d = Math.hypot(b.x - a.x, b.y - a.y), t = d / v;
    return Math.atan2(b.y + b.vy * t * k - a.y, b.x + b.vx * t * k - a.x);
  }

  /** Rumpf an Rumpf: beide stoßen sich ab, bei Tempo kracht es */
  private collide(): void {
    const { p, e } = this;
    if (this.mode === 'tot' || this.pGone || this.board) return;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d > p.hl + e.hl) return;
    // Rümpfe grob als je drei Kreise entlang der Längsachse
    let best = Infinity, bx = 0, by = 0, nx = 0, ny = 0;
    for (const a of [-0.75, -0.4, 0, 0.4, 0.75]) for (const b of [-0.75, -0.4, 0, 0.4, 0.75]) {
      const [ax, ay] = toWorld(p, p.hl * a, 0), [cx, cy] = toWorld(e, e.hl * b, 0), q = Math.hypot(ax - cx, ay - cy) - (p.hw + e.hw) * 1.05;
      if (q < best) { best = q; bx = (ax + cx) / 2; by = (ay + cy) / 2; const l = Math.hypot(ax - cx, ay - cy) || 1; nx = (ax - cx) / l; ny = (ay - cy) / l; }
    }
    if (best >= 0) return;
    const rel = -((p.vx - e.vx) * nx + (p.vy - e.vy) * ny);
    p.x -= nx * best * 0.6; p.y -= ny * best * 0.6; e.x += nx * best * 0.4; e.y += ny * best * 0.4;
    if (rel <= 0) return;
    const spur = this.on('sporn');
    // das leichtere Schiff wird weggeschleudert, das schwere merkt wenig
    const imp = rel * 1.25, kp = e.mass / (p.mass + e.mass), ke = 1 - kp;
    p.vx += nx * imp * kp; p.vy += ny * imp * kp; e.vx -= nx * imp * ke; e.vy -= ny * imp * ke;
    if (rel < 60 && !spur) return;
    this.events.push({ t: 'crash', x: bx, y: by, v: rel });
    if (spur) { gore(this, bx, by); return; }
    const ram = this.act?.kind === 'rammen' && this.act.run > 0;
    this.hurt(p, bx, by, rel * (ram ? 0.5 : 0.25) * this.L.dmg * clamp(Math.sqrt(e.mass / p.mass), 0.4, 1.1) * (p.mass < 0.5 ? 0.7 : 1), 'rammen');
    this.hurt(e, bx, by, rel * 0.3 * clamp(p.mass / e.mass, 0.15, 3), 'rammen');
    p.spin += (this.r() - 0.5) * 1.2; this.freeze = Math.max(this.freeze, ram ? 0.12 : 0.05);
    if (ram) { this.act = null; this.set('erholen'); this.pause = 2.5; }
  }

  // ---------- Geschosse ----------

  /** Strecke gegen Rumpf (Ellipse; mit Schild etwas größer): Anteil bis zum Einschlag oder null */
  shipHit(s: DuelShip, x0: number, y0: number, x1: number, y1: number, pad = 0): number | null {
    const [f0, r0] = toLocal(s, x0, y0), [f1, r1] = toLocal(s, x1, y1), sh = s.shield[facing(s, x0, y0)] > 0 ? 1.1 : 0.92;
    const a = s.hl * sh + pad, b = s.hw * sh * 1.08 + pad, px = f0 / a, py = r0 / b, dx = (f1 - f0) / a, dy = (r1 - r0) / b;
    const A = dx * dx + dy * dy, B = px * dx + py * dy, C = px * px + py * py - 1;
    if (C <= 0) return 0;
    const D = B * B - A * C;
    if (D < 0 || A < 1e-9) return null;
    const t = (-B - Math.sqrt(D)) / A;
    return t >= 0 && t <= 1 ? t : null;
  }

  /** liegt der Punkt im Rumpf des Frachters? */
  private wall(f: Friend, x: number, y: number): boolean { const c = Math.cos(f.ang), n = Math.sin(f.ang), a = (x - f.x) * c + (y - f.y) * n, b = -(x - f.x) * n + (y - f.y) * c; return Math.abs(a) < 112 && Math.abs(b) < 40; }
  private updateBolts(dt: number): void {
    const keep: DBolt[] = [];
    for (const b of this.bolts) {
      const x1 = b.x + b.vx * dt, y1 = b.y + b.vy * dt; let s = b.from === 'p' ? this.e : this.quarry;
      b.life -= dt;
      const gone = (b.from === 'p' && this.mode === 'tot') || (b.from === 'e' && this.outcome === 'verloren');
      // Turmgeschosse: Flak zündet neben dem Ziel oder am Ende der Bahn, die übrigen treffen Torpedos direkt
      if (b.tid) {
        const q = this.torps.find((k) => k.hp > 0 && Math.hypot(k.x - x1, k.y - y1) < (b.fuse ? 20 : 22));
        if (b.fuse && (q || b.life <= 0 || this.mines.some((m) => m.fuse < 0 && Math.hypot(m.x - x1, m.y - y1) < 24) || this.wings.some((w) => this.near(w, x1, y1) < 14))) { b.x = x1; b.y = y1; this.flakPop(b, false); continue; }
        if (q) { q.hp -= b.def ?? 0; this.count(b.src!, 0, 1, 0); this.events.push({ t: 'torpHit', x: x1, y: y1, col: b.col ?? '#ffffff' }); continue; }
        if (b.fuse && this.mode !== 'tot') { const h = this.shipHit(this.e, b.x, b.y, x1, y1, 4); if (h != null) { b.x += (x1 - b.x) * h; b.y += (y1 - b.y) * h; this.flakPop(b, true); continue; } }
      }
      const w0 = b.from === 'p' && (this.mines.length || this.forts.length || this.wings.length) ? this.inWay(b.x, b.y, x1, y1) : null;
      if (w0) { const E = 'esc' in w0.hit ? w0.hit : null, small = E?.W.kind === 'jaeger'; this.strike(w0.hit, E ? (b.tid && small ? b.def! * 0.7 : b.dmg * (small ? 1.5 : 1.15)) : b.tid && 'fuse' in w0.hit ? b.def! : b.dmg); this.events.push({ t: 'cover', x: b.x + (x1 - b.x) * w0.k, y: b.y + (y1 - b.y) * w0.k, kind: b.kind }); continue; }
      const c = coverHit(this.cover, b.x, b.y, x1, y1), pad = b.kind === 'plasma' ? 7 : 0; let h = gone ? null : this.shipHit(s, b.x, b.y, x1, y1, pad);
      // feindliche Geschosse: Bundesgenosse und Frachter stehen ebenso im Weg
      if (b.from === 'e' && this.ally) { const h2 = this.shipHit(this.ally.s, b.x, b.y, x1, y1, pad); if (h2 != null && (h == null || h2 < h)) { h = h2; s = this.ally.s; } }
      if (b.from === 'e' && this.friend && this.wall(this.friend, x1, y1)) { this.friend.hp -= b.dmg; this.events.push({ t: 'friendHit', x: x1, y: y1 }); continue; }
      if (h != null && (c == null || b.through || h <= c)) {
        const hx = b.x + (x1 - b.x) * h, hy = b.y + (y1 - b.y) * h, v = Math.hypot(b.vx, b.vy);
        if (s === this.p && bounce(this, b, hx, hy)) continue;
        // Einschlag schiebt das Schiff und dreht es, je weiter außen er sitzt
        // Schrot: aus der Nähe anderthalbfach, auf Abstand verpufft es
        const near = b.gun && GUNS[b.gun].near && b.l0 ? clamp(1.7 - ((b.l0 - b.life) * v - 130) / 230, 0.35, 1.7) : 1; b.dmg *= near;
        const J = (b.dmg * (b.gun ? GUNS[b.gun].push : b.kind === 'turm' ? 0.3 : 1) * (b.kind === 'salve' ? 0.42 : 0.55)) / Math.max(0.5, s.mass), jx = (b.vx / v) * J, jy = (b.vy / v) * J, rx = hx - s.x, ry = hy - s.y;
        s.vx += jx; s.vy += jy; s.spin += (rx * jy - ry * jx) / (s.hl * s.hl) * 0.9;
        if (b.src) this.count(b.src, b.dmg, 1, 0);
        if (b.kind === 'salve' && !this.hitVolleys.has(b.volley)) { this.hitVolleys.add(b.volley); this.stats.hits++; }
        if (b.volley === this.tr.brandV && b.from === 'p' && s === this.e) this.ignite(hx, hy);
        this.hurt(s, hx, hy, b.dmg, b.kind, b.full, b.mod, b.col, b.gun);
        continue;
      }
      // Mass Driver: durchschlägt ein Wrack, halbe Wucht dahinter
      if (c != null && !b.through && b.gun && GUNS[b.gun].thru) { this.shove(b.x, b.y, b.vx, b.vy, b.dmg * 0.5, GUNS[b.gun].push); this.events.push({ t: 'cover', x: b.x + (x1 - b.x) * c, y: b.y + (y1 - b.y) * c, kind: b.kind }); b.through = true; b.dmg *= 0.5; }
      if (c != null && !b.through) { this.shove(b.x + (x1 - b.x) * c, b.y + (y1 - b.y) * c, b.vx, b.vy, b.dmg, b.gun ? GUNS[b.gun].push : 0.8); this.events.push({ t: 'cover', x: b.x + (x1 - b.x) * c, y: b.y + (y1 - b.y) * c, kind: b.kind }); continue; }
      // eigene Salve räumt auch Torpedos ab
      if (b.from === 'p' && !b.tid && !b.ally) { const q = this.torps.find((k) => Math.hypot(k.x - x1, k.y - y1) < 26); if (q) { q.hp = 0; continue; } }
      b.x = x1; b.y = y1;
      if (b.life > 0) keep.push(b);
    }
    this.bolts = keep;
  }
  /** Brandladung getroffen: brennt an dieser Stelle weiter */
  private ignite(x: number, y: number): void {
    const e = this.e, [f, r] = toLocal(e, x, y), T = this.tr; T.burnT = 10;
    if (T.fires.length < 5) T.fires.push({ u: 0.5 + clamp(r, -e.hw * 0.7, e.hw * 0.7) / e.size, v: 0.5 - clamp(f, -e.hl * 0.85, e.hl * 0.85) / e.size });
  }

  private updateTorps(dt: number): void {
    const keep: Torpedo[] = [];
    for (const q of this.torps) {
      const A = this.ally && this.ally.leave === null ? this.ally.s : null, p = (q.to === 'a' || this.wreck) && A ? A : this.tr.ghost ?? this.p;
      q.t += dt;
      // gestört vom Funk drüben: verliert ab und zu die Peilung
      if (this.ally?.who?.job === 'funk' && q.t > 1 && q.t < 6 && this.r() < 0.22 * dt) q.t = 7;
      q.v = Math.min(235, q.v + 120 * dt);
      // zieht dem Schiff nach, dreht aber träge – ein später Haken lässt ihn vorbeilaufen
      if (q.t > 0.5 && q.t < 7 && this.outcome !== 'verloren' && !this.on('nachbrenner') && !this.on('stille') && !this.veilAt(p.x, p.y)) q.ang = wrap(q.ang + clamp(wrap(Math.atan2(p.y - q.y, p.x - q.x) - q.ang), -0.85 * dt, 0.85 * dt));
      const x1 = q.x + Math.cos(q.ang) * q.v * dt, y1 = q.y + Math.sin(q.ang) * q.v * dt;
      if (q.hp <= 0 || q.t > 9) { this.events.push({ t: 'torpDead', x: q.x, y: q.y }); continue; }
      if (coverHit(this.cover, q.x, q.y, x1, y1) != null) { this.events.push({ t: 'cover', x: q.x, y: q.y, kind: 'torpedo' }); continue; }
      if (this.friend && this.wall(this.friend, x1, y1)) { this.friend.hp -= 90; q.hp = 0; this.events.push({ t: 'torpDead', x: x1, y: y1 }); continue; }
      const other = p === this.p ? A : this.wreck ? null : this.p, hit = this.outcome === 'verloren' ? null : this.shipHit(p, q.x, q.y, x1, y1, 5) != null ? p : other && this.shipHit(other, q.x, q.y, x1, y1, 5) != null ? other : null;
      // das Trugbild ist nur Licht: der Torpedo zündet darin und richtet nichts an
      if (hit && hit === this.tr.ghost) { this.events.push({ t: 'torpDead', x: x1, y: y1 }); continue; }
      if (hit) {
        const p = hit;
        { const j = clamp(85 / p.mass, 14, 170); p.vx += Math.cos(q.ang) * j; p.vy += Math.sin(q.ang) * j; } p.spin += (this.r() - 0.5) * 1.4;
        this.freeze = Math.max(this.freeze, 0.09);
        this.hurt(p, x1, y1, 95 * this.L.dmg, 'torpedo');
        continue;
      }
      q.x = x1; q.y = y1;
      keep.push(q);
    }
    this.torps = keep;
  }

  // ---------- Minen, Geschützturm, Tanker ----------

  /** erstes Ding (Mine, Geschützturm) auf der Strecke eines eigenen Schusses */
  inWay(x0: number, y0: number, x1: number, y1: number): { k: number; hit: Mine | Fort | Escort } | null {
    let best: { k: number; hit: Mine | Fort | Escort } | null = null;
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
    const look = (q: Mine | Fort | Escort, R: number) => { const k = clamp(((q.x - x0) * dx + (q.y - y0) * dy) / l2, 0, 1); if (Math.hypot(x0 + dx * k - q.x, y0 + dy * k - q.y) < R && (!best || k < best.k)) best = { k, hit: q }; };
    for (const w of this.wings) { if (w.W.m < 80) { look(w, w.size * 0.42); continue; } const L = w.W.m * DUEL_M; for (const k of [0, 0.3, -0.3]) { const b0 = best as { k: number; hit: Mine | Fort | Escort } | null; look({ ...w, x: w.x + Math.cos(w.ang) * L * k, y: w.y + Math.sin(w.ang) * L * k }, L * 0.17); const b1 = best as { k: number; hit: Mine | Fort | Escort } | null; if (b1 !== b0 && b1) b1.hit = w; } }
    for (const m of this.mines) look(m, 17);
    for (const f of this.forts) if (f.hp > 0) look(f, 34);
    return best;
  }
  /** Abstand eines Punkts zum Rumpf eines Begleitschiffs */
  private near(w: Escort, x: number, y: number): number { const L = w.W.m * DUEL_M * 0.5, c = Math.cos(w.ang), n = Math.sin(w.ang), f = (x - w.x) * c + (y - w.y) * n, r = -(x - w.x) * n + (y - w.y) * c; return Math.max(0, Math.hypot(f - clamp(f, -L * 0.8, L * 0.8), r) - L * 0.32); }
  strike(q: Mine | Fort | Escort, dmg: number): void {
    if (q.hp <= 0) return;
    q.hp -= dmg;
    if ('esc' in q) { this.events.push({ t: 'wingHit', x: q.x, y: q.y, col: this.foe.shield }); return; }
    if ('fuse' in q) { if (q.hp <= 0) q.fuse = 0; return; }
    this.events.push({ t: q.hp > 0 ? 'fortHit' : 'fortDead', x: q.x, y: q.y });
    if (q.hp <= 0) { this.kits++; this.crew('Turm ist aus. Im Sockel lag ein Flicksatz, den nehmen wir.'); }
  }
  private field(dt: number): void {
    const e = this.e, p = this.quarry, T = this.tanker;
    if (T) { if (this.open) T.v = Math.min(150, T.v + 26 * dt); T.x += Math.cos(T.ang) * T.v * dt; T.y += Math.sin(T.ang) * T.v * dt; if (T.v > 20) T.ang -= 0.12 * dt; if (Math.hypot(T.x - e.x, T.y - e.y) > 2600) this.tanker = null; }
    if (this.mines.length) {
      const alive0 = this.outcome !== 'verloren' && !this.over;
      for (const m of this.mines) {
        if (m.fuse < 0 && alive0 && Math.hypot(m.x - p.x, m.y - p.y) < MINE_R + p.hw) { m.fuse = MINE_FUSE; this.events.push({ t: 'mineArm', x: m.x, y: m.y }); }
        else if (m.fuse > 0) m.fuse = Math.max(0, m.fuse - dt);
      }
      const go = this.mines.filter((m) => m.fuse === 0);
      if (go.length) {
        this.mines = this.mines.filter((m) => m.fuse !== 0);
        for (const m of go) {
          this.events.push({ t: 'mineBoom', x: m.x, y: m.y });
          for (const s of [p, e]) {
            const d = Math.max(0, Math.hypot(m.x - s.x, m.y - s.y) - s.hw);
            if (d > 135 || (s === e && this.mode === 'tot') || this.over) continue;
            const k = 1 - (d / 135) * 0.75, l = Math.hypot(s.x - m.x, s.y - m.y) || 1, nx = (s.x - m.x) / l, ny = (s.y - m.y) / l;
            s.vx += nx * 60 * k; s.vy += ny * 60 * k;
            this.hurt(s, s.x - nx * s.hw, s.y - ny * s.hw, (s === p ? 72 * Math.min(1.2, this.L.dmg) : 210) * k, 'torpedo');
          }
          // Nachbarminen zünden mit
          for (const q of this.mines) if (q.fuse < 0 && Math.hypot(q.x - m.x, q.y - m.y) < 150) q.fuse = 0.16;
        }
      }
    }
    for (const f of this.forts) {
      if (f.hp <= 0 || this.over || this.board) continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y), sees = d < 580 && coverHit(this.cover, f.x, f.y, p.x, p.y) == null, t = d / PLASMA_V;
      if (f.wind < 0) {
        if (d < 900) f.ang = wrap(f.ang + clamp(wrap(Math.atan2(p.y + p.vy * t * 0.7 - f.y, p.x + p.vx * t * 0.7 - f.x) - f.ang), -1.1 * dt, 1.1 * dt));
        f.cd -= dt;
        if (f.cd <= 0 && sees) { f.wind = FORT_WIND; this.events.push({ t: 'fortAim', x: f.x, y: f.y }); }
        continue;
      }
      f.wind -= dt;
      if (f.wind > 0) continue;
      // kämpft sie selbst, muss er auf sie achten und feuert seltener
      f.wind = -1; f.cd = (this.mode === 'warte' ? 4 : 8) * Math.max(0.85, this.L.pause);
      // Zwillingsgeschütz auf einer Rumpfplatte: beide Rohre je zweimal, leicht gestreut
      for (const k of [0, 1, 2, 3]) { const [x, y] = muzzle({ x: f.x, y: f.y, ang: 0, size: 1 }, { u: 0, v: 0, r: 22, arm: 'zwilling' }, f.ang, k); this.eShot('plasma', x, y, f.ang + (k - 1.5) * 0.1, PLASMA_V, (18 * Math.min(1.25, this.L.dmg)) / this.L.dmg, 2.4, 'zwilling', 1.3); }
    }
  }

  /** Notlage ausgestanden (ok) oder ausgelaufen */
  private calm(ok: boolean, text: string): void {
    const c = this.crisis;
    if (!c) return;
    if (c.who) c.who.away = false;
    this.crisis = null; if (ok) this.stats.saved++;
    this.events.push({ t: 'crisisEnd', ok }); this.crew(text);
  }
  private updateCrisis(dt: number): void {
    const p = this.p, quiet = this.wreck || this.over || this.mode === 'ergeben' || this.mode === 'tot';
    if (quiet) { if (this.crisis?.who) this.crisis.who.away = false; this.crisis = this.due = null; return; }
    if (this.due && !this.ask && !this.board && this.repairT < 0) {
      const q = this.due, m = this.mate('maschine').name; this.due = null;
      this.crisis = { ...q, how: 'frei', t: 0, max: q.id === 'feuer' ? 15 : 11, who: null };
      this.events.push({ t: 'crisis', id: q.id, u: q.u, v: q.v });
      if (q.id === 'feuer') this.question('feuer', `${m}: „Feuer im Kabelschacht, es läuft nach achtern.“`, ['Schotten auf, Luft raus', 'Löschtrupp schicken', 'Brennen lassen']);
      else this.question('reaktor', `${m}: „Druck im Reaktor steigt. Noch elf Sekunden, dann bläst er selbst.“`, ['Reaktor drosseln', 'Durch die Rohre ablassen', 'Drauf ankommen lassen']);
    }
    const c = this.crisis;
    if (!c) return;
    c.t += dt;
    if (c.id === 'feuer') p.hull = Math.max(p.hullMax * 0.06, p.hull - p.hullMax * 0.009 * dt);
    if (c.t < c.max) return;
    const broke = (id: SysId) => { const q = p.sys.find((k) => k.id === id); if (q && q.hp > 0) { q.hp = 0; this.events.push({ t: 'sysDown', who: 'p', id }); } };
    if (c.how === 'trupp') { const m = c.who!, burnt = this.r() < 0.28 - 0.06 * m.xp; this.calm(true, burnt ? `${m.name}: „Aus. Aber die Hand hat was abbekommen.“` : `${m.name}: „Feuer ist aus. Wir stinken nach Kabel.“`); if (burnt) this.wound(m); }
    else if (c.how === 'drossel') this.calm(true, 'Reaktor läuft wieder rund. Volle Leistung.');
    else if (c.how === 'ablass') { broke('bug'); this.calm(false, 'Zu lange gewartet. Der Druck hat uns die Verschlüsse vorn herausgedrückt.'); }
    else if (c.id === 'feuer') { broke((['schild', 'antrieb', 'bug'] as SysId[])[Math.floor(this.r() * 3)]); this.calm(false, 'Das Feuer ist von selbst aus. Es hat nichts mehr gefunden.'); }
    else { p.hull = Math.max(p.hullMax * 0.06, p.hull - p.hullMax * 0.13); broke('antrieb'); this.freeze = Math.max(this.freeze, 0.06); this.calm(false, 'Der Reaktor hat geblasen. Antrieb ist weg, und ein Stück Rumpf auch.'); }
  }

  /** so weit liegen die Mitten zweier langer Schiffe weiter auseinander als bei zwei Korvetten: Reichweiten zählen ab der Bordwand */
  get span(): number {
    const p = this.quarry, e = this.e;
    if (!this.vast) return Math.max(0, p.hl + e.hl - 172) * 0.9;
    // bei fast einem Kilometer Schiff zählt, ob man vor dem Bug oder neben der Bordwand liegt
    const rim = (s: DuelShip, o: DuelShip) => { const a = Math.atan2(o.y - s.y, o.x - s.x) - s.ang; return Math.hypot(Math.cos(a) * s.hl, Math.sin(a) * s.hw); };
    return Math.max(0, rim(p, e) + rim(e, p) - 90) * 0.9;
  }
  /** ein Zerstörer oder Träger ist dabei */
  get vast(): boolean { return this.e.hl > 300 || this.quarry.hl > 300; }
  /** wohin man auf ihren Rumpf zielt: bei Riesen die nächste Stelle der Mittelachse, sonst die Mitte */
  hullAt(x: number, y: number): { x: number; y: number } {
    const e = this.e; if (e.hl < 300) return e;
    const [f] = toLocal(e, x, y), [a, b] = toWorld(e, clamp(f, -e.hl * 0.78, e.hl * 0.78), 0); return { x: a, y: b };
  }
  /** sieht sie ihn? Bei einem langen Schiff genügt es, wenn Bug oder Heck hinter dem Wrack hervorschaut */
  private spots(): boolean {
    if (this.on('stille') && this.prey === this.p) return false;
    const e = this.e, p = this.prey, k = p.hl > 120 ? [0, 0.75, -0.75] : [0], m = e.hl > 120 ? [0, 0.7, -0.7] : [0];
    return k.some((a) => m.some((b) => { const [x, y] = toWorld(p, p.hl * a, 0), [u, v] = toWorld(e, e.hl * b, 0); return coverHit(this.cover, u, v, x, y) == null; }));
  }
  /**
   * Seitenbatterien großer Schiffe: alle Türme, die das Ziel im Schwenkbereich haben, feuern nacheinander je zwei Schuss.
   * Jeder deckt seine Seite und etwas mehr, genau hinter dem Heck bleibt ein toter Winkel. Nach einem Angriff kühlen sie
   */
  /** Reichweite ihrer Türme, ab der Mitte: wächst wie die der eigenen (turRange) mit beiden Schiffen */
  get batRange(): number { return 760 + this.span; }
  private battery(dt: number): void {
    const B = this.foe.battery, e = this.e, p = this.prey;
    if (!B || !this.open || this.over || this.board || (p === this.p && this.on('stille')) || !(['lauern', 'angriff', 'loesen', 'flucht'].includes(this.mode) || (this.mode === 'taumeln' && this.foe.pow > 1)) || this.act?.kind === 'walze') { this.batQ = []; return; }
    this.batT -= dt;
    if (this.batT > 0) return;
    const T = this.foe.turrets, M = this.mounts.e, brg = Math.atan2(p.y - e.y, p.x - e.x);
    if (!this.batQ.length) {
      this.batQ = T.map((_, i) => i).filter((i) => T[i].arm !== 'xl' && this.up(T[i]) && bears(e, T[i], brg)); this.batAim = null;
      if (p.hl > 120) this.batQ.push(...this.batQ);
      if (!this.batQ.length || Math.hypot(p.x - e.x, p.y - e.y) > this.batRange) { this.batQ = []; this.batT = 0.4; return; }
    }
    const i = this.batQ[0], [x, y] = toWorld(e, -T[i].v * e.size, T[i].u * e.size), d = Math.hypot(p.x - x, p.y - y), t = d / (BAT_V * ARMS[T[i].arm].v);
    // zielt auf eine Stelle am Rumpf, nicht immer auf die Mitte; schnelle kleine Schiffe trifft sie schlecht
    const q = (this.batAim ??= { at: (this.r() - 0.5) * 1.3, off: (this.r() - 0.5) * (p.mass < 0.5 ? 0.5 : 0.14), t: 0 }), [tx, ty] = toWorld(p, q.at * p.hl, 0);
    M[i].want = Math.atan2(ty + p.vy * t * 0.8 - y, tx + p.vx * t * 0.8 - x) + q.off; M[i].fast = 1.6; q.t += dt;
    // erst feuern, wenn das Rohr dort steht; kommt es nicht herum, ist der nächste Turm dran
    if (!onTarget(e, M[i]) && q.t < 1.2) return;
    this.batQ.shift(); this.batAim = null;
    if (q.t < 1.2) this.fireMount(i, 'batterie', BAT_V, B.dmg * BAT_K * (p.hl > 120 ? 3 : 2), 2.1);
    this.batT = this.batQ.length ? 0.19 // gegen große Schiffe feuern sie öfter und jeder Turm zweimal: dort kommen auch auf unserer Seite alle Türme zum Schuss
      : B.cd * (p.hl > 120 ? 0.62 : 1) * this.L.pause * (this.mode === 'taumeln' ? 1.6 : 1);
  }
  /** Granaten der Feuerwalze: treffen, wer im Umkreis des Einschlags liegt, gerechnet ab der Bordwand */
  private updateShells(dt: number): void {
    if (!this.shells.length) return;
    const p = this.p, busy = new Set<number>();
    for (const q of this.shells) {
      q.t -= dt;
      // noch im Rohr: der Turm schwenkt auf den Punkt und feuert im Takt; fällt er vorher aus, fehlt dieser Schuss
      if (q.i >= 0) {
        const m = this.mounts.e[q.i], a = Math.atan2(q.y - this.e.y, q.x - this.e.x);
        if (!this.up(m.def)) { q.t = -9; q.i = -2; continue; }
        if (!busy.has(q.i)) { busy.add(q.i); m.want = a; m.fast = 3; }
        if (q.t <= q.max) { const g = mountAng(this.e, m), [x, y] = muzzle(this.e, m.def, g, Math.floor(this.r() * 2)); q.x0 = x; q.y0 = y; q.i = -1; m.rec = 1; this.events.push({ t: 'shot', who: 'e', kind: 'batterie', x, y, ang: g, arm: m.def.arm, big: 1.3 }); }
      }
      if (q.t > 0 || q.i === -2) continue;
      this.events.push({ t: 'shell', x: q.x, y: q.y, r: q.r });
      const [f, r] = toLocal(p, q.x, q.y), cf = clamp(f, -p.hl * 0.9, p.hl * 0.9), cr = clamp(r, -p.hw * 0.7, p.hw * 0.7), g = Math.hypot(f - cf, r - cr);
      const A = this.ally?.s; if (A && !this.over) { const [af, ar] = toLocal(A, q.x, q.y), ag = Math.hypot(af - clamp(af, -A.hl * 0.9, A.hl * 0.9), ar - clamp(ar, -A.hw * 0.7, A.hw * 0.7)); if (ag < q.r) this.hurt(A, q.x, q.y, 11 * this.L.dmg, 'torpedo'); }
      if (g < q.r && !this.over && !this.wreck) { const [x, y] = toWorld(p, cf, cr); this.hurt(p, x, y, 11 * this.L.dmg * (1 - 0.5 * (g / q.r)), 'torpedo'); const a = Math.atan2(p.y - q.y, p.x - q.x), j = 26 / Math.max(0.5, p.mass); p.vx += Math.cos(a) * j; p.vy += Math.sin(a) * j; }
    }
    this.shells = this.shells.filter((q) => q.t > 0);
  }

  /** Geleitjäger: Anflug auf das eigene Schiff, kurzer Feuerstoß, seitlich abdrehen; fällt ihr Schiff aus, fliehen sie */
  private updateWings(dt: number): void {
    if (!this.wings.length) return;
    const e = this.e, p = this.ally && !this.ally.man && this.ally.order === 'deckung' && this.ally.leave === null ? this.ally.s : this.quarry, lost = this.mode === 'tot' || this.mode === 'ergeben' || this.over, wait = !this.open || this.mode === 'kalt' || this.mode === 'warte' || this.mode === 'anflug';
    if (!wait && !lost) this.say(this.wings.some((w) => w.W.kind === 'boot') ? 'gruppe' : this.tur.length ? 'jaeger' : 'jaegerOhne', 'crew', true);
    this.wings.forEach((w, i) => {
      const dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy) || 1, brg = Math.atan2(dy, dx);
      const W = w.W, boat = W.kind === 'boot', len = W.m * DUEL_M * 0.5;
      let want = brg, v = W.v;
      if (lost || w.run > 1e8) { want = Math.atan2(w.y - p.y, w.x - p.x); v *= 1.5; }
      else if (wait) { const [x, y] = toWorld(e, -30 - 34 * (i >> 1), w.side * (e.hw + (boat ? 190 : 46 + 26 * (i >> 1)))), q = Math.hypot(x - w.x, y - w.y); want = q > 26 ? Math.atan2(y - w.y, x - w.x) : e.ang; v = Math.min(v, Math.hypot(e.vx, e.vy) + q * 1.2); }
      else if (W.kind !== 'jaeger') {
        // Boote legen sich quer zu ihrem Schiff in die Flanke, Bomber bleiben weit draußen: Abstand halten, sonst umkreisen
        const R = boat ? 270 + p.hl : 460 + p.hl * 0.6, a0 = Math.atan2(e.y - p.y, e.x - p.x) + w.side * (boat ? 1.75 : 0.95), tx = p.x + Math.cos(a0) * R, ty = p.y + Math.sin(a0) * R, q = Math.hypot(tx - w.x, ty - w.y);
        want = q > 70 ? Math.atan2(ty - w.y, tx - w.x) : boat && !W.tur?.[0].fix ? brg + w.side * 1.2 : brg; v = q > 70 ? v : v * 0.35;
        // feste Rohre: zum Schuss den Bug auf das Ziel
        if (boat && W.tur?.[0].fix && (w.wind >= 0 || (w.cd < 1.5 && q < 260))) { want = w.wind >= 0 ? w.aim : brg; v *= 0.3; }
        // nicht durch die großen Schiffe hindurch
        for (const o of [p, e]) { const g = Math.hypot(o.x - w.x, o.y - w.y), m = o.hl * 0.8 + len + 40; if (g < m) { const a1 = Math.atan2(w.y - o.y, w.x - o.x); w.vx += Math.cos(a1) * (m - g) * 1.4 * dt; w.vy += Math.sin(a1) * (m - g) * 1.4 * dt; if (Math.abs(wrap(want - a1)) > 1.6) want = a1 + 1.4 * (wrap(want - a1) > 0 ? 1 : -1); } }
      }
      else if (w.run > 0) { w.run -= dt; want = brg + w.side * 2.3; }
      else if (d < 120 + p.hw) { w.run = 1.5 + w.seed; w.side = -w.side; w.left = 0; }
      // Abstand untereinander und Bogen um Wracks
      for (const o of this.wings) if (o !== w && Math.hypot(o.x - w.x, o.y - w.y) < 44) want += (wrap(Math.atan2(o.y - w.y, o.x - w.x) - w.ang) > 0 ? -1 : 1) * 0.5;
      if (coverHit(this.cover, w.x, w.y, w.x + Math.cos(w.ang) * 130, w.y + Math.sin(w.ang) * 130) != null) want = w.ang + w.side * 1.6;
      w.ang = wrap(w.ang + clamp(wrap(want - w.ang), -(boat ? 0.8 : W.kind === 'bomber' ? 1.3 : 2.7) * dt, (boat ? 0.8 : W.kind === 'bomber' ? 1.3 : 2.7) * dt));
      const k = Math.min(1, dt * (boat ? 0.9 : 2.2)); w.vx += (Math.cos(w.ang) * v - w.vx) * k; w.vy += (Math.sin(w.ang) * v - w.vy) * k; w.x += w.vx * dt; w.y += w.vy * dt;
      if (wait || lost || w.run > 1e8) { w.wind = -1; return; }
      w.cd -= dt;
      if (W.kind === 'bomber') {
        // Torpedo aus der Ferne, sobald er auf ihn zeigt; danach dreht er wieder ab
        if (w.cd <= 0 && w.left > 0 && d < 720 + p.hl) { w.left--; w.cd = 13 * this.L.pause; const a = brg + (this.r() - 0.5) * 0.6; this.torps.push({ x: w.x + Math.cos(a) * 14, y: w.y + Math.sin(a) * 14, ang: a, v: 90, hp: 100, t: 0 }); this.events.push({ t: 'launch', x: w.x, y: w.y, ang: a }); }
        return;
      }
      if (boat) {
        const M = (w.mounts ??= newMounts(W.tur ?? []));
        // das zweite Schiff nimmt, wer näher liegt
        const A = this.ally && this.ally.leave === null ? this.ally.s : null, p = A && Math.hypot(A.x - w.x, A.y - w.y) < Math.hypot(this.quarry.x - w.x, this.quarry.y - w.y) ? A : this.quarry, d = Math.hypot(p.x - w.x, p.y - w.y);
        for (const m of M) m.want = w.wind >= 0 ? w.aim : Math.atan2(p.y - w.y, p.x - w.x);
        turnMounts(w, M, dt);
        if (w.wind >= 0) {
          w.wind -= dt; const t = d / PLASMA_V; if (w.wind > 0.35) w.aim = Math.atan2(p.y + p.vy * t * 0.7 - w.y, p.x + p.vx * t * 0.7 - w.x);
          if (w.wind < 0) { w.wind = -1; w.cd = 5.2 * this.L.pause; // alle Türme, die herumkommen, leicht gefächert; zusammen so schwer wie vier Schüsse
            const T = M.filter((m) => m.def.fix || bears(w, m.def, w.aim)); T.forEach((m, k) => { const A = ARMS[m.def.arm], g = mountAng(w, m), n = A.lat.length; m.rec = 1; for (let b = 0; b < n; b++) { const [x, y] = muzzle(w, m.def, g, b); this.eShot('plasma', x, y, g + (k - (T.length - 1) / 2) * (m.def.fix ? 0.09 : 0.13), PLASMA_V, (4 * W.dmg) / this.foe.pow / (T.length * n), 2.4, m.def.arm, 1.1); } });
          }
        } else if (w.cd <= 0 && d < 660 + p.hl && (!M[0]?.def.fix || Math.abs(wrap(Math.atan2(p.y - w.y, p.x - w.x) - w.ang)) < 0.4) && coverHit(this.cover, w.x, w.y, p.x, p.y) == null) { w.wind = 1.25 * this.L.warn; this.events.push({ t: 'fortAim', x: w.x, y: w.y }); }
        return;
      }
      if (!w.left && w.cd <= 0 && w.run <= 0 && d < 330 + p.hw && Math.abs(wrap(brg - w.ang)) < 0.2) { w.left = 4; w.at = 0; w.cd = 2.6 * this.L.pause; }
      if (w.left) {
        w.at -= dt;
        while (w.left > 0 && w.at <= 0) { const a = w.ang + (this.r() - 0.5) * 0.07, sd = w.left % 2 ? 5 : -5, x = w.x + Math.cos(a) * 16 - Math.sin(a) * sd, y = w.y + Math.sin(a) * 16 + Math.cos(a) * sd; this.bolts.push({ x, y, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, dmg: W.dmg * (this.L.dmg / this.foe.pow), from: 'e', kind: 'jaeger', life: 0.75, seed: this.r(), volley: 0 }); this.events.push({ t: 'shot', who: 'e', kind: 'jaeger', x, y, ang: a }); w.left--; w.at += 0.1; }
      }
    });
    for (const w of this.wings) if (w.hp <= 0) { this.stats.wings++; this.stats.bounty += w.W.kind === 'boot' ? 700 : w.W.kind === 'bomber' ? 300 : 150; this.events.push({ t: 'wingDead', x: w.x, y: w.y, vx: w.vx, vy: w.vy, m: w.W.m }); }
    this.wings = this.wings.filter((w) => w.hp > 0 && !((lost || w.run > 1e8) && Math.hypot(w.x - p.x, w.y - p.y) > 1500));
  }

  /** Flucht zum Tor: Tempo nach dem Zustand des Antriebs, aus den Hecktürmen und mit abgeworfenen Minen hält sie ab */
  private runGate(dt: number, d: number, brg: number): void {
    const e = this.e, p = this.quarry, g = this.gate!, q = sysOf(e, 'antrieb'), left = Math.hypot(g.x - e.x, g.y - e.y);
    if (this.modeT < dt * 1.5) this.say('tor', 'e', true);
    if (this.t > 5) this.say('heck', 'crew', true);
    if (q.hp < q.max * 0.55) this.say('halb', 'crew', true);
    if (left < 2200) this.say('knapp', 'crew', true);
    const want = (TOR_V * (0.45 + 0.55 * Math.max(0, q.hp / q.max)) * (q.off > 0 ? 0.3 : 1)) / e.vmax, [tx, ty] = this.avoid((g.x - e.x) / left, (g.y - e.y) / left);
    this.steer(e, Math.atan2(ty, tx), 0.7, dt); this.thrust(e, tx, ty, 1, want, dt);
    // getroffen läuft sie wirklich langsamer: überschüssige Fahrt baut sich ab
    const v = Math.hypot(e.vx, e.vy); if (v > want * e.vmax * 1.05) { e.vx *= 1 - 0.5 * dt; e.vy *= 1 - 0.5 * dt; }
    if (left < 70) { this.through = true; this.events.push({ t: 'jump' }); this.end('entkommen'); return; }
    if (d > 760) return;
    this.stern -= dt; this.dropCd -= dt;
    if (this.stern <= 0) {
      const a = this.lead(e, p, PLASMA_V, 0.7), ts = this.mounts.e.map((m, i) => ({ m, i })).filter(({ m }) => m.def.v > 0 && this.up(m.def) && bears(e, m.def, a)), k = ts[this.sternI % Math.max(1, ts.length)];
      if (!k) this.stern = 0.4; else { k.m.want = a; k.m.fast = 1.6; if (onTarget(e, k.m, 0.08)) { this.stern = 2.7 * this.L.pause; this.sternI++; this.fireMount(k.i, 'plasma', PLASMA_V, 34, 2.4, 0.12, 1.35); } }
    }
    if (this.dropCd <= 0 && Math.abs(wrap(brg - e.ang)) > 2) { this.dropCd = 8.5 * this.L.pause; const [x, y] = toWorld(e, -e.hl * 1.1, (this.r() - 0.5) * 40); this.mines.push({ x, y, hp: 40, fuse: -1, seed: this.r() }); this.events.push({ t: 'mineArm', x, y }); }
  }
  /** ihr Antrieb steht: kein Tor mehr, ab hier ein gewöhnliches Gefecht am Ort */
  private halt(): void {
    const e = this.e;
    this.gate = null; this.mid = { x: e.x, y: e.y }; this.jump = 0; this.pause = 3; this.stopAt = this.t;
    // was in den Antrieb ging, geht jetzt in die Schilde: ab hier ein volles Gefecht, nur ohne Uhr
    e.shield = e.shield.map(() => e.shMax * 0.75) as DuelShip['shield']; e.down = [-1, -1, -1, -1]; e.wear = [1, 1, 1, 1]; for (const q of sysOf(e, 'antrieb').parts) { q.lost = 1; q.rep = q.repMax = 20; q.work = false; }
    this.events.push({ t: 'stopped' }); this.say('steht', 'crew', true); this.say('liegt', 'e', true);
    if (this.mode === 'tor') this.set('lauern');
  }

  /**
   * Türme der Dragon, je einer links und rechts: schwenken sichtbar auf ihr Ziel und feuern in Stößen echte Geschosse.
   * Torpedos im Nahbereich haben immer Vorrang, mit dem Auftrag „Abwehr“ schon weit draußen, dann auch Minen. Sonst
   * beschießen sie das Schiff: auf der eigenen Seite schneller, schräg am Bug vorbei auch der andere, nach hinten nicht
   */
  private turrets(dt: number): void {
    const { p, e } = this, lead8 = this.on('feuerleitung'), spot = this.on('punkt') ? this.tr.spot : null, fast = (this.energy === 'waffen' ? 1.25 : 1) * this.k('trate') * (lead8 ? 2 : spot ? 1.6 : 1), sw = this.k('tturn') * (lead8 || spot ? 2 : 1), rk = this.k('trange'), idle = this.outcome === 'verloren' || this.over;
    this.tur.forEach((q, i) => {
      const T0 = this.me.tur[i], id = this.gear.tur[T0.g] ?? 'flak', K = TURS[id], sd = Math.sign(T0.u), [x, y] = toWorld(p, -T0.v * p.size, T0.u * p.size), range = this.turRange(i), H = this.hullAt(x, y);
      q.ang = wrap(q.ang + p.spin * dt); q.cd -= dt * fast;
      if (idle || !this.mine(i)) { q.left = 0; q.tgt = null; return; }
      // Rohr unter der Platte: Winkel ab geradeaus, positiv nach außen, nur im freien Bereich
      const Wg = T0.wing, lo = Wg ? (Wg.min * Math.PI) / 180 : 0, hi = Wg ? (Wg.max * Math.PI) / 180 : 0, relOf = (tx: number, ty: number) => wrap(Math.atan2(ty - y, tx - x) - p.ang) * sd, free = (tx: number, ty: number): boolean => { if (!Wg) return true; const a = relOf(tx, ty); return a >= lo && a <= hi; };
      const bears = (tx: number, ty: number): number => { if (Wg) return free(tx, ty) ? 1.6 : 0; const [f, r] = toLocal(p, tx, ty), a = Math.abs(Math.atan2(r, f)); return a < 0.26 ? 1 : a > 2.7 || Math.sign(r) !== sd ? 0 : 1.6; };
      // lange Schiffe: auch die Türme am anderen Ende helfen gegen Torpedos und Jäger
      const more = Math.max(0, p.hl - 86) * 0.6, far = (this.order === 'abwehr' ? Math.max(K.range, 560) : 300) * rk + more, busy = (k: unknown) => this.tur.filter((z, n) => n !== i && z.tgt === k).length;
      // Ziel wählen: der Torpedo, der zuerst einschlägt; hat ihn der andere Turm schon, lieber den nächsten
      const threat = (k: Torpedo) => Math.hypot(k.x - p.x, k.y - p.y) / Math.max(60, k.v) + 0.7 * busy(k);
      if (!q.left || (q.tgt && q.tgt !== 'ship' && q.tgt.hp <= 0)) {
        let best: TurState['tgt'] = null, bs = Infinity;
        if (spot && this.mode !== 'ergeben' && this.mode !== 'tot' && bears(H.x, H.y) && Math.hypot(H.x - x, H.y - y) < range + e.hw) best = 'ship';
        if (!best) for (const k of this.torps) if (k.t > 0.25 && k.hp > 0 && Math.hypot(k.x - x, k.y - y) < far && free(k.x, k.y) && threat(k) < bs) { best = k; bs = threat(k); }
        // danach das Geleit, mit „Abwehr“ schon weit draußen
        if (!best) for (const w of this.wings) { const d = Math.hypot(w.x - x, w.y - y) + 160 * busy(w); if (d < Math.min((this.order === 'abwehr' ? 470 : 230) + more, bs) && free(w.x, w.y)) { best = w; bs = d; } }
        if (!best && this.order === 'abwehr') for (const m of this.mines) { const d = Math.hypot(m.x - x, m.y - y) + 150 * busy(m); if (m.fuse < 0 && d < Math.min(330, bs) && free(m.x, m.y)) { best = m; bs = d; } }
        const shut = this.order === 'system' && e.shield[facing(e, p.x, p.y)] > 0;
        if (!best && !shut && this.open && !this.board && this.mode !== 'ergeben' && this.mode !== 'tot' && bears(H.x, H.y) && Math.hypot(H.x - x, H.y - y) < range + e.hw && coverHit(this.cover, x, y, H.x, H.y) == null) best = 'ship';
        q.tgt = best;
      }
      // Zielpunkt mit Vorhalt
      let want = p.ang, reach = true, dist = 0;
      const g = q.tgt;
      if (g) {
        let tx = H.x, ty = H.y, vx = e.vx, vy = e.vy;
        if (g === 'ship') {
          // „Systeme“: das am stärksten beschädigte, noch laufende Bauteil
          const k = spot ?? (this.order === 'system' ? (this.focusPart?.hp ? this.focusPart : e.sys.flatMap((z) => z.parts).filter((z) => z.hp > 0 && (!this.focus || z.sys === this.focus)).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]) : null);
          if (k) [tx, ty] = toWorld(e, (0.5 - k.v) * e.size, (k.u - 0.5) * e.size);
        } else { tx = g.x; ty = g.y; [vx, vy] = 'esc' in g ? [g.vx, g.vy] : 'v' in g ? [Math.cos(g.ang) * g.v, Math.sin(g.ang) * g.v] : [0, 0]; }
        if (!K.beam) for (let k = 0; k < 2; k++) { const t = Math.hypot(tx + vx * (k ? dist : 0) - x, ty + vy * (k ? dist : 0) - y) / K.v; dist = t; }
        tx += vx * dist; ty += vy * dist; dist = Math.hypot(tx - x, ty - y); want = Math.atan2(ty - y, tx - x);
        reach = dist < (g === 'ship' ? range + e.hw : far);
      }
      let off = wrap(want - q.ang); const turn = K.turn * sw * dt;
      if (Wg) { const now = clamp(wrap(q.ang - p.ang) * sd, lo, hi), to = clamp(wrap(want - p.ang) * sd, lo, hi), d = to - now; q.ang = wrap(p.ang + sd * (now + clamp(d, -turn, turn))); off = wrap(want - q.ang); }
      else q.ang = wrap(q.ang + clamp(off, -turn, turn));
      if (q.left) {
        q.at -= dt;
        while (q.left > 0 && q.at <= 0) {
          this.turShot(i, id, x, y, q.ang + (this.r() - 0.5) * 2 * K.spread * (0.5 + 0.5 * (1 - q.left / K.n)), dist, g);
          q.left--; q.at += K.gap;
          if (!q.left) q.cd = g && g !== 'ship' ? K.dcd : K.cd / Math.max(1, bears(H.x, H.y));
        }
      } else if (g && reach && q.cd <= 0 && Math.abs(off) < 0.1) { q.left = K.n; q.at = 0; }
    });
  }
  /**
   * Reichweite eines eigenen Turms gegen das Schiff. Sie wächst mit beiden Schiffen: Je länger sie sind, desto weiter liegen
   * ihre Mitten im Gefecht auseinander. Mit einem festen Wert kamen die Hecktürme großer Schiffe nie zum Schuss
   */
  turRange(i: number): number { const T0 = this.me.tur[i]; return TURS[this.gear.tur[T0.g] ?? 'flak'].range * this.k('trange') * (T0.big ? BIG_RANGE : 1) + this.p.hl * 1.25 + Math.max(0, this.e.hl - 90) * 0.6; }
  private turShot(i: number, id: TurId, x: number, y: number, a: number, dist: number, g: TurState['tgt']): void {
    const K = TURS[id], p = this.p, q = this.tur[i], big = this.me.tur[i].big ? 2.1 : 1, dm = K.dmg * big * this.me.tdmg * this.k('tdmg') * homeK(this.me.id, id) * (K.cutter ? 0.5 + (K.n - q.left) / K.n : 1), df = K.def * (big > 1 ? 1.3 : 1) * (this.me.tur.length > 2 ? 0.7 : 1), n = K.n - q.left, c = Math.cos(a), s = Math.sin(a);
    // abwechselnd aus den Rohren
    const lat = K.look === 'granate' ? [-0.012, 0.004, -0.004, 0.012][n % 4] : n % 2 ? 0.006 : -0.006, M = this.me.tur[i], la = a - p.ang, form = SHIPS[this.me.id].modell, out = M.belly && form ? bisZumRand(form, M.u, M.v, Math.sin(la), -Math.cos(la)) + 0.01 : M.wing ? ROHR.len * (1 - ROHR.root) : 0.045, x0 = x + c * p.size * out - s * lat * p.size, y0 = y + s * p.size * out + c * lat * p.size;
    this.count(K.name, 0, 0, 1);
    this.events.push({ t: 'tur', i, x: x0, y: y0, ang: a, id });
    // „Niederhalten“ zielt auf den Schild, nur „Systeme“ zerlegt Bauteile
    const mod: Mod = { ...K, sys: this.order === 'system' ? K.sys : 1 };
    if (K.beam) {
      if (g && g !== 'ship') { if ('esc' in g) this.strike(g, g.W.kind === 'jaeger' ? df * 0.8 : df * 0.3); else g.hp -= df; if ('fuse' in g && g.hp <= 0) g.fuse = 0; this.count(K.name, 0, 1, 0); this.events.push({ t: 'beam', x: x0, y: y0, x2: g.x, y2: g.y, col: K.color, small: true, hit: true }); return; }
      this.beam(x0, y0, a, this.turRange(i) + this.e.hw + 80, 0.06, dm, mod, K.color, K.name, false); return;
    }
    const V = K.v, life = K.fuse ? (dist + 14) / V : (Math.max(this.turRange(i), dist) + 90) / V;
    this.bolts.push({ x: x0, y: y0, vx: c * V + p.vx * 0.3, vy: s * V + p.vy * 0.3, dmg: dm, from: 'p', kind: 'turm', life, l0: life, seed: this.r(), volley: 0, mod, col: K.color, src: K.name, tid: id, def: df, fuse: K.fuse });
  }
  /** Flakgranate zerplatzt: trifft alles im Umkreis, zum Rand hin schwächer; am Rumpf nur Splitter */
  private flakPop(b: DBolt, hull: boolean): void {
    const R = b.fuse!, near = (x: number, y: number) => Math.max(0, 1 - 0.6 * (Math.hypot(x - b.x, y - b.y) / R));
    this.events.push({ t: 'flak', x: b.x, y: b.y, r: R, hull });
    for (const q of this.torps) if (q.hp > 0 && Math.hypot(q.x - b.x, q.y - b.y) < R) { q.hp -= b.def! * near(q.x, q.y); this.count(b.src!, 0, 1, 0); }
    for (const m of this.mines) if (m.fuse < 0 && Math.hypot(m.x - b.x, m.y - b.y) < R) { this.strike(m, b.def! * near(m.x, m.y)); this.count(b.src!, 0, 1, 0); }
    for (const w of this.wings) if (this.near(w, b.x, b.y) < R) { this.strike(w, w.W.kind === 'jaeger' ? b.def! * 0.8 * near(w.x, w.y) : b.dmg); this.count(b.src!, 0, 1, 0); }
    if (hull) { this.count(b.src!, b.dmg, 1, 0); this.hurt(this.e, b.x, b.y, b.dmg, 'turm', false, b.mod, b.col); }
  }

  /** eigene Raketen und Torpedos: suchen ihr Ziel selbst; ihre Türme schießen Torpedos leichter ab als flinke Raketen */
  private updateFish(dt: number): void {
    const e = this.e;
    for (const q of [this.mis, this.torp]) if (q.cd > 0) q.cd -= dt * (this.energy === 'waffen' ? 1.25 : 1);
    const mt = this.k('mturn'), md = this.k('mdmg'), guard = e.sys.some((k) => k.id.startsWith('turm') && k.hp > 0 && k.off <= 0);
    // ihre Nahabwehr ist zu sehen: Leuchtspuren auf alles, was näher kommt
    this.pdef -= dt;
    if (guard && this.pdef <= 0 && this.mode !== 'tot') {
      const q = this.fish.find((k) => k.t > 0 && Math.hypot(k.x - e.x, k.y - e.y) < 280), ts = this.foe.turrets.filter((k) => k.arm !== 'xl' && this.up(k));
      const c = q && this.mounts.e.map((m) => ({ m, a: Math.atan2(q.y - e.y, q.x - e.x) })).filter(({ m, a }) => ts.includes(m.def) && bears(e, m.def, a))[0];
      if (q && !ts.length) this.pdef = 0.09; else if (q && c) { this.pdef = 0.07; c.m.want = c.a; c.m.fast = 4; const [x, y] = muzzle(e, c.m.def, mountAng(e, c.m), Math.floor(this.r() * 2)); if (Math.abs(wrap(mountAng(e, c.m) - c.a)) < 0.5) this.events.push({ t: 'pdef', x, y, x2: q.x + (this.r() - 0.5) * 46, y2: q.y + (this.r() - 0.5) * 46 }); }
    }
    const more: OwnFish[] = [];
    this.fish = this.fish.filter((q) => {
      const K0 = FISH[q.kind], K = q.alt === 'bohrer' ? { ...K0, ...BOHR } : K0;
      q.t += dt;
      if (q.t < 0) return true;
      let off = 0;
      if (q.tgt && q.tgt.hp <= 0) q.tgt = undefined;
      // Streutorpedo: kurz vor dem Rumpf zerfällt er
      if (q.alt === 'streu' && q.t > 0.3 && this.mode !== 'tot') { const H = this.hullAt(q.x, q.y); if (Math.hypot(H.x - q.x, H.y - q.y) < 250 + e.hw) { more.push(...scatter(this, q)); return false; } }
      const at = q.part && partAt(this, q.part), g = at ? { x: at[0], y: at[1], vx: e.vx, vy: e.vy } : q.tgt ?? e;
      if (q.tgt && this.near(q.tgt, q.x, q.y) < 14) { this.strike(q.tgt, K.dmg * md * 2.2); this.count(K.name, 0, 1, 0); return false; }
      if (q.t > 0.25 && (q.tgt || this.mode !== 'tot')) { const d = Math.hypot(g.x - q.x, g.y - q.y), t = d / q.v, want = Math.atan2(g.y + g.vy * t * 0.7 - q.y, g.x + g.vx * t * 0.7 - q.x); q.ang = wrap(q.ang + clamp(wrap(want - q.ang), -K.turn * mt * dt, K.turn * mt * dt)); off = Math.abs(wrap(want - q.ang)); }
      // liegt das Ziel weit seitlich, nimmt sie Fahrt weg, statt es zu umkreisen
      const vm = K.v * (off > 0.7 ? 0.5 : 1); q.v = q.v > vm ? Math.max(vm, q.v - K.acc * 1.6 * dt) : Math.min(vm, q.v + K.acc * dt);
      const x1 = q.x + Math.cos(q.ang) * q.v * dt, y1 = q.y + Math.sin(q.ang) * q.v * dt;
      if (guard && Math.hypot(q.x - e.x, q.y - e.y) < 260 && this.r() < dt * (q.kind === 'torpedo' ? 0.22 : K.jam ? 0.08 : 0.3)) q.hp = 0;
      if (q.hp <= 0 || q.t > 8) { this.events.push({ t: 'torpDead', x: q.x, y: q.y, own: true }); return false; }
      const w0 = this.forts.find((f) => f.hp > 0 && Math.hypot(f.x - x1, f.y - y1) < 40);
      if (w0) { this.strike(w0, K.dmg); this.events.push({ t: 'cover', x: x1, y: y1, kind: 'torpedo' }); return false; }
      const c = coverHit(this.cover, q.x, q.y, x1, y1);
      if (c != null) { this.shove(x1, y1, Math.cos(q.ang), Math.sin(q.ang), K.dmg, K.push); this.events.push({ t: 'cover', x: x1, y: y1, kind: q.kind === 'torpedo' ? 'torpedo' : 'salve' }); return false; }
      if (this.mode !== 'tot' && this.shipHit(e, q.x, q.y, x1, y1, 4) != null) {
        const J = Math.min(95, K.dmg * 0.34 * K.push) / e.mass; e.vx += Math.cos(q.ang) * J; e.vy += Math.sin(q.ang) * J;
        if (q.kind === 'torpedo') { e.spin += (this.r() - 0.5) * 1.2; this.freeze = Math.max(this.freeze, 0.12); }
        this.count(K.name, K.dmg * md, 1, 0);
        if (q.part) this.damageSys(e, q.part.u, q.part.v, 82 * md);
        this.hurt(e, x1, y1, K.dmg * md, q.kind === 'torpedo' ? 'torpedo' : 'salve', q.kind === 'torpedo', K, K.color);
        if (K.jam) this.jam(K.jam, x1, y1);
        // der schwere Einschlag bringt auch einen sturen Gegner aus dem Tritt
        else if (q.kind === 'torpedo' && this.foe.steady && this.act && !this.act.run) this.stagger();
        return false;
      }
      q.x = x1; q.y = y1; return true;
    }).concat(more);
  }

  // ---------- Schaden ----------

  hurt(s: DuelShip, x: number, y: number, dmg: number, kind: BoltKind | 'torpedo' | 'rammen', full = false, A: Mod = PLAIN, col?: string, gun?: GunId): void {
    // nach der Kapitulation richten Schüsse, die noch unterwegs waren, nichts mehr an
    if (this.over || (s.who === 'e' && this.mode === 'ergeben') || (s.who === 'p' && this.wreck)) return;
    const [f, r] = toLocal(s, x, y), side = sideAt(s, f, r), me = s.who === 'p', u = 0.5 + clamp(r, -s.hw * 0.8, s.hw * 0.8) / s.size, v = 0.5 - clamp(f, -s.hl * 0.92, s.hl * 0.92) / s.size;
    // der Dauerbeschuss ihrer Türme hält das Nachladen nicht auf, sonst käme der eigene Schild im ganzen Gefecht nie wieder hoch
    if (kind !== 'batterie') s.shT[side] = 0;
    const foe = s.who === 'e', mate = s.who === 'a';
    if (mate && this.ally?.who?.job === 'steuer' && this.r() < 0.33) return;
    // Doppeltreffer: beide Schiffe treffen kurz nacheinander dieselbe Seite
    if (foe && (kind === 'salve' || kind === 'speer')) {
      const ally = kind === 'speer', q = this.lastHit;
      if (q.side === side && q.ally !== ally && this.t - q.t < 1.3) { dmg *= 1.45; if (this.t - this.combos > 1.5) { this.combos = this.t; this.stats.combos++; this.events.push({ t: 'combo', x, y }); } }
      this.lastHit = { side, t: this.t, ally };
    }
    if (me) { const left = guard(this, dmg, side, kind); if (left <= 0) { this.events.push({ t: 'impact', who: 'p', side, shield: true, x, y, u, v, dmg, kind, full, col, gun }); return; } dmg = left; }
    if (foe && kind === 'turm' && this.tr.spot && this.tr.spot.hp > 0 && this.on('punkt')) this.damageSys(s, this.tr.spot.u, this.tr.spot.v, dmg * 1.9);
    if (foe && this.on('feuerleitung')) dmg *= 1.2;
    if (foe && this.survey > 0) dmg *= 1.25;
    // wendig genug, um hinter ihr zu bleiben: dort sitzt jeder Schuss
    if (foe && side === 2 && this.me.stern && kind === 'salve') dmg *= this.me.stern;
    if (me) this.stats.taken += dmg; else if (foe) { this.stats.dealt += dmg; if (this.act && (!this.act.run || this.foe.beam)) this.act.taken += dmg; }
    // ein Teil geht am Schild vorbei gleich in den Rumpf (Plasma, Thermal)
    if (A.pierce && s.shield[side] > 0) {
      const past = dmg * A.pierce * A.hu; dmg *= 1 - A.pierce;
      s.hull -= past; if (!mate) this.damageSys(s, u, v, past * A.sys * 0.6);
      if (past > 4) this.events.push({ t: 'impact', who: s.who, side, shield: false, x, y, u, v, dmg: past, kind, full, col, gun });
    }
    let rest = dmg * A.hu;
    if (s.shield[side] > 0) {
      const q = Math.min(s.shield[side], dmg * A.sh);
      s.shield[side] -= q;
      // Plasma läuft am Schild entlang und zehrt auch an den Nachbarseiten (bricht sie aber nicht)
      if (A.arc) for (const d of [1, 3]) { const n = ((side + d) % 4) as Side; if (s.shield[n] > 1) { s.shield[n] = Math.max(1, s.shield[n] - dmg * A.sh * A.arc); s.shT[n] = 0; } }
      rest = (dmg - q / A.sh) * A.hu;
      if (s.shield[side] <= 0.5) {
        s.shield[side] = 0; s.down[side] = 0; s.wear[side] = Math.max(0.3, s.wear[side] * 0.82);
        this.events.push({ t: 'sideDown', who: s.who, side });
        // die Seite fällt: der Rest dieses Geschosses verpufft mit dem Schild
        rest *= 0.4;
        this.slow = Math.max(this.slow, 0.28);
        if (me) this.crew(`${SIDE_NAME[side]} ausgefallen.`);
        else if (foe) { this.say('seite', 'e'); this.holdT = 0; }
      }
      this.events.push({ t: 'impact', who: s.who, side, shield: true, x, y, u, v, dmg: dmg * A.sh, kind, full, col, gun });
    }
    if (rest > (kind === 'turm' ? 0.1 : 1) && s.shield[side] <= 0) {
      s.hull -= rest;
      this.events.push({ t: 'impact', who: s.who, side, shield: false, x, y, u, v, dmg: rest, kind, full, col, gun });
      if (me && this.repairT >= 0) {
        this.repairT = -1; this.events.push({ t: 'repair', ok: false }); this.crew('Reparatur abgebrochen, Splitter im Gang. Noch mal von vorn.');
        const m = this.repairWho; this.repairWho = null;
        if (m) { m.away = false; if (this.r() < 0.35) this.wound(m); }
      } else if (me && this.r() < rest / 330) {
        // ein Treffer trifft auch den Platz, der dort liegt
        const m = this.mate(v < 0.34 ? 'geschuetz' : v < 0.47 ? 'steuer' : v < 0.62 ? 'funk' : 'maschine');
        if (!m.away) this.wound(m);
      }
      if (mate) return;
      this.damageSys(s, u, v, rest * A.sys);
      // ein schwerer Treffer im angeschlagenen Rumpf kann eine Notlage auslösen: achtern der Reaktor, sonst Feuer
      if (me && !this.hadCrisis && this.level > 1 && s.hull > 0 && s.hull < s.hullMax * 0.75 && rest > s.hullMax * 0.008 && this.r() < 0.3) { this.hadCrisis = true; this.due = { id: v > 0.6 || this.r() < 0.35 ? 'reaktor' : 'feuer', u: u - 0.5, v: v - 0.5 }; }
      if (A.ion) this.ionize(s, u, v);
      if (!me) this.say(this.said.has('ersterTreffer') ? 'treffer' : 'ersterTreffer', this.said.has('ersterTreffer') ? 'crew' : 'e');
    }
    if (full) this.freeze = Math.max(this.freeze, 0.035);
    if (this.jump > 0 && foe) { this.jump = Math.max(0, this.jump - dmg / 420); if (this.jump <= 0) this.say('sprungWeg', 'e', true); }
    if (s.hull <= 0 && !mate) this.kill(s);
  }

  /**
   * Störrakete: legt für t Sekunden alles lahm, den Antrieb etwas länger, auch durch den Schild. Ein Rückzug, ein
   * Sprung und jeder Angriff brechen ab, der Generator lädt so lange nichts. Schaden macht sie kaum
   */
  private jam(t: number, x: number, y: number): void {
    const e = this.e, away = this.mode === 'loesen' || this.mode === 'flucht' || !!this.gate;
    if (this.over || ['ergeben', 'geentert', 'tot'].includes(this.mode)) return;
    for (const q of e.sys) if (q.hp > 0) q.off = Math.max(q.off, q.id === 'antrieb' ? t * 1.6 : t);
    this.events.push({ t: 'jam', x, y, caught: away });
    if (this.jump > 0) { this.jump = 0; this.say('sprungWeg', 'e', true); } else this.say('gestoert', 'e', true);
    if (away) { this.stats.caught++; if (this.mode === 'flucht') this.stranded(); this.crew('Sie hängt fest. Jetzt ran!'); }
    if (this.act && !this.act.run && !this.act.feint) this.stagger(); else { this.act = null; this.set('taumeln'); }
    this.pause = Math.max(this.pause, t); this.looseCd = Math.max(this.looseCd, t + 7);
  }
  /** der Sprung ist gescheitert: rammen oder später noch einmal versuchen */
  private stranded(): void { const E = this.foe.end; if (E.rams) this.sureT = this.t; if (E.again) this.fleeCd = E.again; }

  /** Störblitz auf offenem Rumpf: das nächste System setzt aus */
  private ionize(s: DuelShip, u: number, v: number): void {
    const n = s.sys.flatMap((k) => k.parts).filter((k) => k.hp > 0).sort((a, b) => Math.hypot((a.u - u) * 1.6, a.v - v) - Math.hypot((b.u - u) * 1.6, b.v - v))[0], q = n && sysOf(s, n.sys);
    if (!q) return;
    if (q.off <= 0) { this.events.push({ t: 'sysOff', id: q.id }); if (q.id === 'antrieb') this.jump = 0; }
    q.off = q.id === 'antrieb' ? ION_OFF * 1.4 : ION_OFF;
    const k = this.act?.kind;
    if (this.act && !this.act.run && ((q.id === 'bug' && (k === 'speer' || k === 'haupt' || k === 'start')) || (q.id === 'antrieb' && k === 'rammen') || (q.id === (this.act.side === 1 ? 'turmR' : 'turmL') && k === 'breitseite'))) this.stagger();
  }
  /** Rumpftreffer reißt das nächste System mit */
  damageSys(s: DuelShip, u: number, v: number, dmg: number): void {
    const by = s.sys.flatMap((q) => q.parts).map((q) => [q, Math.hypot((q.u - u) * 1.6, q.v - v)] as const).filter(([q]) => q.hp > 0).sort((a, b) => a[1] - b[1]);
    // angesagtes Ziel: die Geschützleute halten darauf, auch wenn der Treffer daneben liegt
    const aim = s.who === 'e' && this.focus ? by.find(([q, d]) => (this.focusPart ? q === this.focusPart : q.sys === this.focus) && d < 0.62) : undefined, near = aim ?? by[0];
    if (!near || (!aim && near[1] > 0.3)) return;
    const P = near[0], q = sysOf(s, P.sys);
    P.hp -= dmg * 0.62 * (!aim ? 1 : aim[1] > 0.3 ? 0.45 : 1.3); P.hit = this.t;
    if (P.hp > 0) return;
    P.hp = 0; P.lost++; P.rep = 0; P.work = false;
    if (s.who === 'p') this.stats.own++;
    if (s.who === 'e') { this.stats.parts++; s.hull = Math.max(1, s.hull - (P.max * TEAR) / P.lost); }
    // ein Teil von mehreren: das System läuft geschwächt weiter
    if (q.hp > 0) {
      this.events.push({ t: 'partDown', who: s.who, p: P });
      if (s.who === 'p') { if (!this.said.has('turmWeg')) { this.said.add('turmWeg'); this.crew(`${P.name}: ein Rohr weniger. Wir flicken, sobald jemand frei ist.`); } }
      else { this.say('teilWeg', 'crew'); if (this.act && !this.act.run && this.act.kind === 'breitseite' && P.tur >= 0 && !this.planFan(this.act, 0).size) this.stagger(); }
      return;
    }
    this.events.push({ t: 'sysDown', who: s.who, id: q.id });
    if (s.who === 'p') this.crew({ bug: 'Bugkanonen halb tot. Drei Rohre schießen noch.', turmL: 'Backbordturm weg. Links fängt uns keiner mehr Torpedos ab.', turmR: 'Steuerbordturm weg. Rechts fängt uns keiner mehr Torpedos ab.', antrieb: 'Antrieb auf halber Kraft, mehr gibt er nicht her.', schild: 'Schildgenerator steht. Es lädt nichts mehr nach.' }[q.id]);
    else {
      this.stats.broken++;
      if (q.id === 'antrieb') { this.freeze = Math.max(this.freeze, 0.1); this.slow = Math.max(this.slow, 0.9); this.say('antrieb', 'e', true); if (this.mode === 'flucht') { this.jump = 0; this.stranded(); this.set('lauern'); } }
      if (q.id === 'bug') this.say('bug', 'e', true);
      if (this.act && !this.act.run && ((q.id === 'bug' && (this.act.kind === 'speer' || this.act.kind === 'haupt' || this.act.kind === 'start')) || (q.id === 'antrieb' && this.act.kind === 'rammen') || ((q.id === 'turmL' || q.id === 'turmR') && this.act.kind === 'breitseite'))) this.stagger();
    }
  }

  kill(s: DuelShip): void {
    s.hull = 0; if (s.who === 'p' && this.abandon()) return;
    this.events.push({ t: 'dead', who: s.who });
    this.torps.forEach((q) => { q.hp = 0; });
    this.act = null; this.ask = null; this.jump = 0;
    if (this.board) { this.board.who.away = false; this.board = null; }
    if (s.who === 'e') { this.mode = 'tot'; this.end('zerstoert'); } else this.end('verloren');
    this.freeze = 0.18; this.slow = 1.6;
  }
  private end(how: Outcome): void {
    if (this.outcome) return;
    this.outcome = how; this.endT = 0; this.charge = 0; this.ask = null;
    this.events.push({ t: 'end', how });
  }

  // ---------- Der Gegner ----------

  private set(m: Mode): void { this.mode = m; this.modeT = 0; }
  stagger(): void {
    const a = this.act;
    if (!a) return;
    this.act = null; this.stats.breaks++; this.pause = 1.2 * this.L.pause * this.foe.pause;
    this.set('taumeln');
    this.events.push({ t: 'interrupt', act: a.kind });
    this.say('unterbrochen', 'e', true);
  }

  /** Welche Seite soll zum Spieler zeigen? Die stärkste, mit Trägheit in der Wahl; eine offene Seite bleibt abgewandt */
  /** ihr Antrieb steht: sie treibt, kann weder drehen noch ausweichen */
  get adrift(): boolean { return !alive(this.e, 'antrieb'); }
  /** Antrieb tot: sie treibt aus, die Drehung verliert sich */
  private wallow(dt: number): void {
    const e = this.e, k = 1 - Math.min(1, dt * 0.45);
    e.spin *= 1 - Math.min(1, dt * 2.4); e.vx *= k; e.vy *= k; e.push *= 1 - Math.min(1, dt * 3); e.lat = 0; e.rev = 0;
  }
  private pickSide(brg: number): Side {
    const e = this.e;
    let best: Side = this.hold, bs = -Infinity;
    for (const s of [0, 1, 2, 3] as Side[]) {
      const turn = Math.abs(wrap(brg - SIDE_ANG[s] - e.ang));
      let v = e.shield[s] / e.shMax - turn * 0.16 + (s === this.hold ? 0.15 : 0) + (s === 0 ? 0.18 : s === 2 ? -0.45 : 0);
      if (s !== 0 && s !== 2 && !alive(e, s === 1 ? 'turmR' : 'turmL')) v -= 0.12;
      if (v > bs) { bs = v; best = s; }
    }
    return best;
  }

  private think(dt: number): void {
    const e = this.e, p = this.prey;
    this.modeT += dt;
    if (this.mode === 'tot' || this.outcome === 'verloren' || this.outcome === 'aufgebracht' || this.outcome === 'loesegeld' || this.mode === 'ergeben') { e.push *= 1 - Math.min(1, dt * 2); e.spin *= 1 - Math.min(1, dt * 0.25); if (this.mode !== 'tot') { e.vx *= 1 - dt * 0.5; e.vy *= 1 - dt * 0.5; } return; }
    if (this.outcome === 'entkommen') { e.push = 1.4; e.vx += Math.cos(e.ang) * 900 * dt; e.vy += Math.sin(e.ang) * 900 * dt; return; }
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, brg = Math.atan2(dy, dx), eng = alive(e, 'antrieb') ? 0.55 + 0.45 * running(sysOf(e, 'antrieb')) : 0.25;
    const seen = this.spots();
    this.blind = seen ? 0 : this.blind + dt;
    if (this.board) return;
    const adrift = this.adrift;
    if (adrift && this.mode === 'loesen') { this.set('lauern'); this.pause = 1; }
    this.coachBoard(dt);
    // Notantrieb: wer sie jetzt noch entern will, muss schnell sein
    if (this.gate) { if (sysOf(e, 'antrieb').hp <= 0) this.halt(); else if (this.mode === 'lauern' || this.mode === 'erholen') this.set('tor'); }
    this.looseCd -= dt; this.orbitT -= dt;
    if (this.orbitT <= 0) { this.orbitT = 7 + this.r() * 6; if (this.r() < 0.5) this.orbit *= -1; }
    /** Kurs um den Spieler im Abstand R, Bug bzw. Schildseite s zum Spieler */
    const circle = (R: number, k: number, face: number | null) => {
      const side = clamp((d - R) / 160, -1, 1), a = brg + this.orbit * (Math.PI / 2) * (1 - Math.abs(side) * 0.8);
      let tx = Math.cos(a) * (side < 0 ? 0.5 : 1) + Math.cos(brg) * side * 0.9, ty = Math.sin(a) * (side < 0 ? 0.5 : 1) + Math.sin(brg) * side * 0.9;
      // das Gefecht nicht aus dem Raum hinaustreiben lassen
      const ox = e.x - this.mid.x, oy = e.y - this.mid.y, out = Math.hypot(ox, oy);
      if (out > 650) { const k0 = Math.min(1, (out - 650) / 500); tx -= (ox / out) * k0; ty -= (oy / out) * k0; }
      [tx, ty] = this.avoid(tx, ty);
      this.steer(e, face ?? Math.atan2(ty, tx), eng, dt);
      this.thrust(e, tx, ty, k, eng, dt);
    };

    // Entscheidung am Ende: angeschlagen ergibt sie sich, springt oder rammt – je nachdem, wie man ihr begegnet ist
    // fast ohne Geschütze und ohne Torpedos gibt sie in jedem Fall auf
    // höchstens jedes fünfte Geschütz schießt noch: Flicken hilft da nicht mehr
    const arms = e.sys.filter((q) => q.id === 'bug' || q.id === 'turmL' || q.id === 'turmR').flatMap((q) => q.parts), bare = arms.filter((q) => q.hp > 0).length <= arms.length * 0.2 && !this.torpLeft && !this.torps.length;
    const E = this.foe.end;
    if (this.fleeCd > 0) { this.fleeCd -= dt; if (this.fleeCd <= 0) this.finale = false; }
    if (!this.over && !this.dishonor && this.mode !== 'angriff' && !this.gate && ((bare && this.foe.say.ergeben) || (!this.finale && e.hull < e.hullMax * E.at))) {
      this.finale = true;
      const wrecked = e.sys.filter((q) => q.hp <= 0).length, x = this.r(), p0 = E.yield(this.mood, wrecked);
      // wer ihre Leute das letzte Mal zurückgeschickt hat, dem ergibt sie sich eher
      const trust = p0 > 0 && this.past.last === 'aufgebracht' ? 0.2 : 0;
      if (this.foe.say.ergeben && (bare || x < p0 + trust)) {
        this.set('ergeben'); this.act = null; this.jump = 0; this.say('ergeben', 'e', true);
        this.ask = { id: 'ergeben', from: 'e', left: 9, max: 9, text: this.foe.say.ergeben ?? '', opts: ['Übergabe annehmen', 'Weiterfeuern'] };
        this.events.push({ t: 'ask', id: 'ergeben' });
        return;
      }
      if (alive(e, 'antrieb') && this.r() < E.flee(this.mood)) {
        this.set('flucht'); this.jump = 0.001; this.say('flucht', 'e', true);
        if (this.gear.missile === 'stoer' && this.mis.left > 0) this.say('sprung', 'crew', true);
        // Lösegeld: einmal, während der Sprungantrieb schon lädt
        if (this.foe.say.loesegeld && !this.said.has('loesegeld') && !this.ask) { this.said.add('loesegeld'); this.ask = { id: 'loesegeld', from: 'e', left: 7, max: 7, text: this.foe.say.loesegeld, opts: ['Annehmen', 'Ablehnen'] }; this.events.push({ t: 'ask', id: 'loesegeld' }); }
      } else if (E.rams && alive(e, 'antrieb')) { this.sureT = this.t; this.pause = 0; } else if (E.again) this.fleeCd = E.again;
    }

    switch (this.mode) {
      case 'kalt':
        e.push *= 1 - Math.min(1, dt * 2);
        this.say('schlaeft', 'crew', true);
        if (!this.open) { for (const q of e.sys) if (q.hp > 0) q.off = q.id === 'antrieb' ? this.cold + 6 : this.cold; return; }
        this.say('alarm', 'e', true);
        this.cold -= dt;
        if (this.cold <= 0) { this.cold = 0; this.set('lauern'); this.pause = 0.8; }
        return;
      case 'warte':
        this.steer(e, brg, eng, dt); this.thrust(e, 0, 0, 0, eng, dt);
        this.say('warte', 'e', true);
        if (this.t > 5) this.say('minen', 'crew', true);
        this.pause -= dt;
        // aus der Ferne nur Torpedos; wer durch ist oder sie trifft, bekommt es mit ihr selbst zu tun
        if (d < 540 || e.hull < e.hullMax * 0.93 || (this.forts.every((f) => f.hp <= 0) && this.modeT > 25)) { this.set('lauern'); this.pause = 1; return; }
        if (this.pause <= 0 && this.torpLeft > 2) { this.pause = 13; const n = this.level > 3 ? 3 : 2; for (let i = 0; i < n; i++) { const [x, y, sd] = this.tube(i), ang = e.ang + sd * 0.9; this.torps.push({ x, y, ang, v: 70, hp: 100, t: -i * 0.01 }); this.events.push({ t: 'launch', x, y, ang }); this.torpLeft--; } }
        return;
      case 'tor': this.runGate(dt, d, brg); return;
      case 'anflug': {
        // ruhig näher kommen; geschossen wird erst, wenn man nah ist, provoziert hat oder selbst feuert
        this.steer(e, brg, eng, dt);
        if (d > 430 + this.span) this.thrust(e, dx, dy, this.ask ? 0.35 : 0.7, eng, dt); else circle(400 + this.span, 0.5, brg);
        if (!this.ask && this.said.has('anruf')) this.nearT += dt;
        const wait = this.mood === 'gereizt' ? 1.5 : this.mood === 'respekt' ? 7 : 4;
        if (this.open || (d < 520 + this.span && this.nearT > wait) || this.nearT > 14) { this.ask = this.ask?.id === 'anruf' ? null : this.ask; if (!this.open) { this.open = true; this.openAt = this.t; } this.set('lauern'); this.pause = 1.5; }
        return;
      }
      case 'lauern': {
        this.holdT -= dt;
        if (this.holdT <= 0) { this.hold = this.pickSide(brg); this.holdT = 1.4; }
        // ohne Antrieb treibt sie: kein Abstandhalten, und die offene Seite lässt sich nicht mehr wegdrehen
        if (adrift) this.wallow(dt); else circle(this.foe.dist[this.mood === 'gereizt' ? 1 : 0] + (p.hl < 86 ? Math.max(-40, (p.hl - 86) * 0.9) : Math.min(this.span, (p.hl - 86) * 0.9)), 0.8, brg - SIDE_ANG[this.hold]);
        this.pause -= dt * (this.mood === 'gereizt' ? 1.2 : 1);
        // zu viele offene Seiten: Abstand gewinnen und den Generator arbeiten lassen
        const holes = e.shield.filter((s) => s <= 0).length;
        const Z = this.foe.loose;
        if (Z && this.looseCd <= 0 && alive(e, 'antrieb') && alive(e, 'schild') && (holes >= Z.holes || (holes === 1 && e.hull < e.hullMax * 0.6))) { this.set('loesen'); this.looseCd = Z.cd; this.say('loesen', 'e'); if (this.gear.missile === 'stoer' && this.mis.left > 0) this.say('weg', 'crew', true); return; }
        if (this.foe.blink && !this.over && this.wantsBlink(d)) return;
        if (this.pause <= 0 && !this.over && !this.blink) {
          // vor jedem Angriff neu: nimmt sie uns oder den Bundesgenossen aufs Korn?
          const was = this.mark, A = this.ally; this.mark = A && A.leave === null && this.r() < drawChance(A, this.bridge === 'a') ? 'a' : 'p';
          if (was !== this.mark) { this.pause = 0.35; return; }
          this.choose(d, brg);
        }
        return;
      }
      case 'angriff': this.runAct(dt, d, brg); return;
      case 'erholen':
        // nach dem Angriff kühlen die Geschütze: träge, gute Gelegenheit
        if (adrift) this.wallow(dt); else { this.steer(e, null, eng, dt); this.thrust(e, -dx, -dy, 0.25, eng, dt); }
        if (this.modeT > 1.3) this.set('lauern');
        return;
      case 'taumeln':
        this.steer(e, null, 0.3, dt); e.push *= 1 - Math.min(1, dt * 4);
        if (this.modeT > 2.4) this.set('lauern');
        return;
      case 'loesen': {
        const [tx, ty] = this.avoid(-dx - (e.x - this.mid.x) * 0.25, -dy - (e.y - this.mid.y) * 0.25);
        this.steer(e, Math.atan2(ty, tx), eng, dt); this.thrust(e, tx, ty, 0.95, eng, dt);
        this.nearT = d < 380 + this.span ? this.nearT + dt : 0;
        if (this.modeT > 9 || this.nearT > 3) { this.set('lauern'); this.pause = 0.8; }
        return;
      }
      case 'flucht': {
        const [tx, ty] = this.avoid(-dx, -dy);
        this.steer(e, Math.atan2(ty, tx), eng, dt); this.thrust(e, tx, ty, 0.9, eng, dt);
        if (this.jump > 0 && !this.on('haken')) this.jump = Math.min(1, this.jump + dt / this.foe.end.jump);
        if (this.jump <= 0) { this.set('lauern'); this.pause = 0.5; this.stranded(); return; }
        if (this.jump >= 1) { this.events.push({ t: 'jump' }); this.end('entkommen'); }
        return;
      }
    }
  }

  /** Kurs um Wracks herumlegen */
  private avoid(tx: number, ty: number): [number, number] {
    const e = this.e, a = Math.atan2(ty, tx), m = Math.min(1, Math.hypot(tx, ty));
    for (const k of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const b = a + k;
      if (coverHit(this.cover, e.x, e.y, e.x + Math.cos(b) * 210, e.y + Math.sin(b) * 210, 40) == null && (this.veilAt(e.x, e.y) || !this.veilAt(e.x + Math.cos(b) * 190, e.y + Math.sin(b) * 190))) return [Math.cos(b) * m, Math.sin(b) * m];
    }
    return [tx, ty];
  }

  private choose(d0: number, brg: number): void {
    const d = d0 - this.span;
    const e = this.e, list: [ActKind, number][] = [];
    const seen = this.blind < 0.2;
    // treibend kann sie nicht mehr zielen, indem sie sich dreht: nur, was ohnehin in ihre Richtung zeigt
    const stuck = this.adrift && this.foe.crew, rel0 = Math.abs(wrap(brg - e.ang)), ahead = !stuck || rel0 < 0.45, abeam = !stuck || Math.abs(Math.sin(rel0)) > 0.55;
    if (alive(e, 'bug') && seen && d < 620 && ahead) list.push(['speer', 3]);
    if (seen && d < SIDE_R && abeam && (alive(e, 'turmL') || alive(e, 'turmR'))) list.push(['breitseite', d < 320 ? 3 : d < 470 ? 1.8 : 0.9]);
    if (this.torpLeft > 0 && d > 200) list.push(['torpedo', seen ? 1.6 : 4]);
    if (this.mark === 'p' && alive(e, 'antrieb') && seen && d > 230 && d < 560 && (this.sureT > 0 || this.mood === 'gereizt' || e.hull < e.hullMax * 0.5)) list.push(['rammen', this.sureT > 0 ? 4 : 0.9]);
    if (this.foe.beam) { list.length = 0; if (alive(e, 'bug') && seen) { if (d < 540) list.push(['strahl', 3]); if (d < 430) list.push(['schere', 2.2]); } }
    if (this.foe.pow > 1 && seen && d < 620 && (alive(e, 'turmL') || alive(e, 'turmR')) && this.prey.mass > 0.5) list.push(['walze', 2.4]);
    if (alive(e, 'bug') && this.foe.turrets.some((q) => q.arm === 'xl') && d < 780 && d > 60) list.push(['haupt', 1]);
    if (this.deck && alive(e, 'bug') && this.deck.fighters + this.deck.bombers > 0 && this.wings.length < 5 + this.level) list.push(['start', 1]);
    for (const q of list) q[1] *= this.foe.likes[q[0]] ?? 1;
    const can = list.filter(([, w]) => w > 0), pool = can.length > 1 ? can.filter(([k]) => k !== this.last) : can;
    // nichts anwendbar (alle Geschütze hin, außer Sicht): weiter heran und gleich noch einmal schauen
    if (!pool.length) { this.pause = 0.6; if (!seen && this.blind > 2) this.orbit *= -1; return; }
    let x = this.r() * pool.reduce((s, [, w]) => s + w, 0), kind = pool[0][0];
    for (const [k, w] of pool) { x -= w; if (x <= 0) { kind = k; break; } }
    const L = alive(e, 'turmL'), R = alive(e, 'turmR'), rel = wrap(brg - e.ang);
    const side: Side = !L ? 1 : !R ? 3 : rel > 0 ? 1 : 3;
    this.last = kind;
    // wer sie zweimal unterbrochen hat, bekommt Finten zu sehen (nie zwei nacheinander)
    const sly = this.foe.learns && (this.stats.breaks >= 2 || this.past.breaks >= 3), feint = sly && !this.justFeint && (kind === 'speer' || kind === 'breitseite') && this.r() < this.L.feint;
    this.justFeint = feint;
    this.begin(kind, brg, side, 1, feint);
    if (kind === 'rammen') this.say('rammen', 'e', true); else if (kind === 'walze' || kind === 'strahl' || kind === 'haupt') this.say(kind, 'crew', true);
  }
  private begin(kind: ActKind, aim: number, side: Side, k: number, feint = false): void {
    const guess = kind === 'speer' && !feint && this.mark === 'p' ? this.reads : 0;
    this.act = { kind, t: 0, dur: WARN[kind] * this.L.warn * k, aim, locked: false, taken: 0, side, fired: 0, next: 0, run: 0, guess, feint };
    this.set('angriff');
    this.events.push({ t: 'windup', act: kind });
    if (guess) this.say('liest', 'e', true);
  }
  /** Finte: bricht ab; ist die Salve des Spielers draußen, folgt sofort der echte Angriff mit kurzer Vorwarnung */
  private unmask(brg: number): void {
    const bait = this.reload > 0 || this.queue.length > 0;
    this.stats.feints++; this.events.push({ t: 'feint' });
    this.act = null;
    if (bait && alive(this.e, 'bug')) { this.say('finte', 'crew', true); this.begin('speer', brg, 0, 0.72); } else { this.set('lauern'); this.pause = 0.9 * this.L.pause; }
  }

  private runAct(dt: number, d: number, brg: number): void {
    const e = this.e, p = this.prey, a = this.act, eng = alive(e, 'antrieb') ? 0.55 + 0.45 * running(sysOf(e, 'antrieb')) : this.foe.crew ? 0 : 0.3;
    if (!a) { this.set('erholen'); return; }
    if (!a.run) {
      // Ankündigung: Schiff und Rohre richten sich ein; ein schwerer Treffer bringt sie aus dem Tritt
      a.t += dt;
      if (a.feint) { if (a.t > a.dur * 0.62) { this.unmask(brg); return; } } else if (a.taken >= BREAK_DMG) { if (!this.foe.steady || a.taken >= SHOVED) { this.stagger(); return; } this.say('stur', 'crew', true); }
      if (!a.locked) a.aim = a.kind === 'speer' ? this.lead(e, p, SPEER_V, 0.85) : a.kind === 'rammen' ? this.lead(e, p, 420, 0.7) : a.kind === 'breitseite' ? this.lead(e, p, PLASMA_V, 0.6) : a.kind === 'walze' ? Math.atan2(p.vy, p.vx) : brg;
      // im Ionenschleier verliert ihre Feuerleitung das Ziel: sie rät
      if (!a.locked && (this.veilAt(p.x, p.y) || (p === this.p && this.on('stille')))) { a.aim += Math.sin(this.t * 2.7) * 0.34; a.guess = 0; }
      // ein kleines, schnelles Ziel erfassen ihre Rohre schlecht: Wer Fahrt hat, wird knapp verfehlt
      else if (!a.locked && p.mass < 0.5) a.aim += Math.sin(this.t * 3.1) * 0.4 * clamp(Math.hypot(p.vx, p.vy) / this.me.body.vmax, 0, 1);
      if (!a.locked && a.t >= a.dur - LOCK[a.kind] && LOCK[a.kind] > 0) { a.locked = true; a.at = [p.x, p.y]; this.events.push({ t: 'lock', act: a.kind }); }
      const want = a.kind === 'breitseite' ? a.aim - SIDE_ANG[a.side] : a.kind === 'walze' || a.kind === 'haupt' || a.kind === 'start' ? brg - SIDE_ANG[a.side] : a.guess && a.locked ? a.aim + Math.sign(a.guess) * 0.2 : a.aim; // durchschaut: der Bug schwenkt schon in die Richtung mit, in die du ausweichen wirst
      this.steer(e, want, eng * (a.locked ? 0.5 : 1.35), dt);
      if (a.kind === 'speer' || a.kind === 'rammen') e.push += (a.kind === 'rammen' ? 1.3 * (a.t / a.dur) : 0.1) * dt;
      this.thrust(e, Math.cos(brg + (Math.PI / 2) * this.orbit), Math.sin(brg + (Math.PI / 2) * this.orbit), a.kind === 'rammen' || !alive(e, 'antrieb') ? 0 : 0.3, eng, dt);
      if (a.kind === 'haupt') for (const q of this.mainAim(a)) { this.mounts.e[q.i].want = q.ang; this.mounts.e[q.i].fast = 2.2; }
      if (a.kind === 'breitseite') { this.fan = null; for (const [i, q] of this.planFan(a, 0)) if (q.length) { this.mounts.e[i].want = q[0]; this.mounts.e[i].fast = 1.6; } }
      if (a.t < a.dur) return;
      a.run = 0.0001; if (this.foe.beam) { a.taken = 0; a.next = 0; }
      if (a.kind === 'breitseite') a.aim = clampTo(a.aim, e.ang + SIDE_ANG[a.side], 0.9);
      if (a.kind === 'rammen') { e.vx = Math.cos(e.ang) * 120; e.vy = Math.sin(e.ang) * 120; }
    }
    a.run += dt;
    if (a.kind === 'speer') {
      const B = this.foe.bow, half = B.n / 2;
      while (a.fired < B.n && a.run >= a.fired * B.gap) {
        const [u, v] = this.foe.guns[a.fired % this.foe.guns.length], [x, y] = toWorld(e, e.size * v, e.size * u);
        // Rohre nehmen den Rest zwischen Bug und Ziel mit, aber nur ein paar Grad
        // durchschaut: die zweite Hälfte der Schüsse zielt dorthin, wo er nach dem Ausweichen wäre
        const ang = a.guess && a.fired >= half ? clampTo(this.guessAng(a, a.fired < half * 1.5 ? 0 : 1, x, y), e.ang, 0.36) : clampTo(a.aim, e.ang, a.guess ? 0.3 : 0.14) + (B.n > 8 ? (this.r() - 0.5) * 0.035 : 0);
        this.eShot('speer', x, y, ang, SPEER_V * ARMS[B.arm].v, B.dmg, 1.5, B.arm);
        e.vx -= (Math.cos(ang) * 24) / B.n; e.vy -= (Math.sin(ang) * 24) / B.n;
        a.fired++;
      }
      if (a.fired >= B.n && a.run > B.n * B.gap + 0.08) { const fooled = Math.abs(a.guess) === 2; this.finishAct(); if (fooled) { this.pause += 1.5; this.say('verlesen', 'crew', true); } }
    } else if (a.kind === 'breitseite') {
      // jeder Turm streicht seinen Abschnitt ab und feuert aus beiden Rohren; zurück geht es versetzt, in die Lücken
      const F = (this.fan ??= { q: this.planFan(a, 0), wave: 0, at: new Map() }); let busy = false;
      for (const [i, q] of F.q) {
        const m = this.mounts.e[i]; if (!q.length) continue;
        if (!this.up(m.def)) { q.length = 0; continue; }
        busy = true; m.want = q[0]; m.fast = 2.4; const at = F.at.get(i) ?? (F.wave ? Math.max(0.75, a.run) : 0); F.at.set(i, at);
        if (a.run < at || (!onTarget(e, m, 0.05) && a.run < at + 0.8)) continue;
        this.fireMount(i, 'plasma', PLASMA_V, 46, 2.6, 0, 1.35); q.shift(); F.at.set(i, a.run + 0.11); a.fired++;
      }
      if (!busy && !F.wave) this.fan = { q: this.planFan(a, 1), wave: 1, at: new Map() }; else if (!busy) { this.fan = null; this.finishAct(); }
    } else if (a.kind === 'strahl' || a.kind === 'schere') {
      // Dauerstrahlen: ein harter Treffer reißt sie ab
      if (a.taken >= BREAK_DMG || !alive(e, 'bug')) { this.stagger(); return; }
      const one = a.kind === 'strahl', len = one ? 2.1 : 1.8, tick = a.run >= a.next; if (tick) a.next = a.run + 0.08;
      if (one) a.aim = wrap(a.aim + clamp(wrap(brg - a.aim), -RAY_TURN * dt, RAY_TURN * dt));
      this.steer(e, a.aim, 1, dt); this.thrust(e, -Math.sin(brg) * this.orbit, Math.cos(brg) * this.orbit, 0.25, eng, dt);
      if (one) for (const [u, v] of this.foe.guns.slice(0, 3)) { const [x, y] = toWorld(e, e.size * v, e.size * u); this.ray(x, y, a.aim - u * 0.35, tick ? 2.1 * this.L.dmg : 0); }
      else for (const [k, i] of [[-1, 1], [1, 2]]) { const [u, v] = this.foe.guns[i], [x, y] = toWorld(e, e.size * v, e.size * u); this.ray(x, y, a.aim + k * (0.86 * (1 - a.run / len) + 0.01), tick ? 4.4 * this.L.dmg : 0); }
      if (a.run >= len) this.finishAct();
    } else if (a.kind === 'walze') {
      // sechs Reihen Granaten, die auf seinem Kurs entlangwandern: vor dem Bug beginnt es, quer kommt man heraus
      if (!a.fired) {
        const T = this.foe.turrets.filter((q) => q.arm !== 'xl' && this.up(q));
        if (!T.length) { this.stagger(); return; }
        // jeder Turm hat seinen Platz in den Reihen; ist er hin, bleibt dort eine Lücke
        const all = this.foe.turrets.filter((q) => q.arm !== 'xl');
        for (const [k, q] of walzeAt(a).entries()) {
          const can = all.filter((t) => bears(e, t, Math.atan2(q[1] - e.y, q[0] - e.x))), t = (can.length ? can : all)[k % Math.max(1, can.length || all.length)];
          if (this.up(t)) this.shells.push({ x: q[0], y: q[1], r: WALZE_R, t: 0.8 + Math.floor(k / 3) * 0.3, max: 0.8, x0: e.x, y0: e.y, i: this.foe.turrets.indexOf(t) });
        }
        a.fired = 1;
      }
      if (a.run > 2.4) this.finishAct();
    } else if (a.kind === 'haupt') {
      // neun Granaten: je Turm drei auf einen Punkt, einer nach dem anderen
      const Q = this.mainAim(a); if (!Q.length) { this.stagger(); return; }
      while (a.fired < Q.length * 3 && a.run >= Math.floor(a.fired / 3) * 0.42 + (a.fired % 3) * 0.1) {
        const q = Q[Math.floor(a.fired / 3)], m = this.mounts.e[q.i], g = mountAng(e, m), [x, y] = muzzle(e, m.def, g, a.fired % 3); m.rec = 1;
        this.eShot('speer', x, y, g, MAIN_V, 26, 2.4, 'xl', 1.25); e.vx -= Math.cos(g) * 2; e.vy -= Math.sin(g) * 2; a.fired++;
      }
      for (const q of Q) { this.mounts.e[q.i].want = q.ang; this.mounts.e[q.i].fast = 2.2; }
      if (a.fired >= Q.length * 3 && a.run > 1.5) this.finishAct();
    } else if (a.kind === 'start') {
      // drei Jäger und ein Bomber aus den Buchten der Seite, auf der er liegt
      const D = this.deck!, B = this.foe.deck!.bays, sd = Math.sin(brg - e.ang) >= 0 ? 1 : -1, P = sysOf(e, 'bug').parts, on = B.filter((_, i) => P[i].hp > 0), side = on.filter(([u]) => u * sd > 0), own = side.length ? side : on;
      while (a.fired < 4 && own.length && a.run >= a.fired * 0.3) {
        const [u, v] = own[a.fired % own.length], [x, y] = toWorld(e, -v * e.size, u * e.size), ang = e.ang + Math.sign(u) * (Math.PI / 2), bomb = a.fired === 3 && D.bombers > 0;
        if (bomb ? D.bombers-- : D.fighters > 0 && D.fighters--) { this.addWing(bomb ? this.foe.bomber : this.foe.wing, x, y, ang, sd, 1); const w = this.wings[this.wings.length - 1]; w.vx += Math.cos(ang) * 210; w.vy += Math.sin(ang) * 210; this.events.push({ t: 'scramble', x, y, ang }); }
        a.fired++;
      }
      if (a.fired >= 4 && a.run > 1.3) { D.n++; this.say('staffel', 'crew', true); this.finishAct(); this.pause += 3.5; }
    } else if (a.kind === 'torpedo') {
      const n = Math.min(this.L.torps, this.torpLeft + a.fired);
      while (a.fired < n && a.run >= a.fired * 0.28) {
        const [x, y, s] = this.tube(a.fired), ang = e.ang + s * (0.75 + 0.22 * (a.fired >> 1));
        this.torps.push({ x, y, ang, v: 70, hp: 100, t: 0, ...(this.mark === 'a' ? { to: 'a' as const } : {}) });
        this.events.push({ t: 'launch', x, y, ang });
        a.fired++; this.torpLeft--;
      }
      if (a.fired >= n) this.finishAct();
    } else {
      // Rammstoß: geradeaus mit voller Kraft; geht er ins Leere, ist der Antrieb überhitzt und das Heck offen
      const c = Math.cos(e.ang), n = Math.sin(e.ang);
      e.push = 1.4; e.spin *= 1 - Math.min(1, dt * 5);
      this.steer(e, a.aim, 0.25, dt);
      const v = e.vx * c + e.vy * n;
      if (v < 430) { e.vx += c * 620 * dt; e.vy += n * 620 * dt; }
      if (a.run > 1.7 || (d > 260 && a.run > 0.6 && Math.abs(wrap(brg - e.ang)) > 1.4) || coverHit(this.cover, e.x, e.y, e.x + c * 130, e.y + n * 130) != null) {
        this.act = null; e.shield[2] = 0; e.down[2] = 0; this.events.push({ t: 'sideDown', who: 'e', side: 2 });
        this.stats.dodged++; this.pause = 2.5 * this.L.pause; e.vx *= 0.6; e.vy *= 0.6;
        this.crew('Vorbei. Ihr Heck liegt offen!');
        this.set('taumeln');
      }
    }
  }
  private eShot(kind: 'speer' | 'plasma' | 'batterie', x: number, y: number, ang: number, v: number, dmg: number, life: number, arm?: ArmId, big = 1): void {
    this.bolts.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, dmg: dmg * this.L.dmg, from: 'e', kind, life: life * (1 + this.span / 500), seed: this.r(), volley: 0, ...(arm ? { arm, big, col: ARMS[arm].color } : {}) });
    this.events.push({ t: 'shot', who: 'e', kind, x, y, ang, ...(arm ? { arm, big } : {}) });
  }

  // ---------- Türme und Rohre des Gegners (Maße in duelArms.ts) ----------

  /** Turm i feuert aus allen Rohren in die Richtung, in die sie gerade zeigen; dmg gilt für beide Rohre zusammen */
  private fireMount(i: number, kind: 'plasma' | 'batterie', v: number, dmg: number, life: number, spread = 0, big = 1): void {
    const m = this.mounts.e[i], e = this.e, A = ARMS[m.def.arm], g = mountAng(e, m), ang = g + (this.r() - 0.5) * spread, n = A.lat.length; m.rec = 1;
    for (let b = 0; b < n; b++) { const [x, y] = muzzle(e, m.def, g, b); this.eShot(kind, x, y, ang, v * A.v, (dmg * A.dmg) / n, life / A.v, m.def.arm, big); }
  }
  /** fehlende Türme lassen Lücken im Fächer: welche der fünf Bahnen noch geschossen werden */
  private gaps(n: number, wave: number): Set<number> { return new Set((wave ? [1, 3, 0, 4, 2] : [2, 0, 4, 1, 3]).slice(0, n)); }
  /** Türme, die in Richtung der Breitseite wirken können, und ihr Abschnitt des Fächers (Welle 1 versetzt und rückwärts) */
  planFan(a: Act, wave: number): Map<number, number[]> {
    const e = this.e, T = this.foe.turrets.map((def, i) => ({ def, i })).filter(({ def }) => def.arm !== 'xl' && this.up(def) && bears(e, def, a.aim)), all = this.foe.turrets.filter((d) => d.arm !== 'xl' && bears(e, d, a.aim)).length, k9 = Math.max(1, Math.round(5 * Math.min(1, T.length / Math.max(1, all)))), dirs = [0, 1, 2, 3, 4].filter((k) => this.gaps(k9, wave).has(k)).map((k) => a.aim + (k - 2 + (wave ? 0.5 : 0)) * 0.24), q = fanOut(e, T, a.aim, dirs);
    if (wave) for (const l of q.values()) l.reverse();
    return q;
  }
  /** Hauptsalve: jeder Drillingsturm nimmt einen Punkt, wo er ist, wo er in einer halben und in einer ganzen Flugzeit wäre */
  mainAim(a: Act): { i: number; ang: number; x: number; y: number; tx: number; ty: number }[] {
    const e = this.e, p = this.prey;
    if (!a.locked) a.pts = [0, 0.55, 1.1].map((k) => { const t = Math.hypot(p.x - e.x, p.y - e.y) / MAIN_V + LOCK.haupt; return [p.x + p.vx * t * k, p.y + p.vy * t * k] as Pt; });
    return this.foe.turrets.flatMap((d, i) => {
      if (d.arm !== 'xl' || !this.up(d)) return [];
      const [x, y] = toWorld(e, -d.v * e.size, d.u * e.size), [tx, ty] = (a.pts ?? [[p.x, p.y]])[Math.min(i, (a.pts?.length ?? 1) - 1)]; return [{ i, ang: Math.atan2(ty - y, tx - x), x, y, tx, ty }];
    });
  }
  /** Torpedoschacht k: Ort und Seite, nach der der Torpedo ausschert */
  private tube(k: number): [number, number, number] {
    const T = this.foe.tubes, e = this.e, [u, v] = T[k % Math.max(1, T.length)] ?? [k % 2 ? 0.05 : -0.05, 0.2]; return [...toWorld(e, v * e.size, u * e.size), Math.abs(u) < 0.005 ? (k % 2 ? 1 : -1) : Math.sign(u)];
  }
  private updateMounts(dt: number): void {
    const e = this.e, p = this.prey, live = this.open && !this.over && !['kalt', 'ergeben', 'tot'].includes(this.mode), lead = this.lead(e, p, BAT_V, 0.8), near = Math.hypot(p.x - e.x, p.y - e.y) < 900 + this.span;
    for (const m of this.mounts.e) { if (!this.up(m.def) || this.mode === 'tot') { m.want = mountAng(e, m); continue; } if (m.want == null && live && near && bears(e, m.def, lead)) m.want = lead; }
    turnMounts(e, this.mounts.e, dt); if (this.ally) turnMounts(this.ally.s, this.mounts.a, dt);
    for (const m of [...this.mounts.e, ...this.mounts.a]) { m.want = null; m.fast = 1; }
  }
  /** ein Strahl der Kha’ak: bis zum ersten Wrack oder Rumpf; dmg 0 = nur zeigen */
  private ray(x: number, y: number, a: number, dmg: number): void {
    const A = this.ally?.s, x9 = x + Math.cos(a) * 680, y9 = y + Math.sin(a) * 680, ha = A ? this.shipHit(A, x, y, x9, y9) : null, hp = this.pGone ? null : this.shipHit(this.p, x, y, x9, y9);
    const p = A && ha != null && (hp == null || ha < hp) ? A : this.quarry, x2 = x + Math.cos(a) * 680, y2 = y + Math.sin(a) * 680, c = coverHit(this.cover, x, y, x2, y2), h = this.outcome === 'verloren' ? null : this.shipHit(p, x, y, x2, y2), k = Math.min(c ?? 1, h ?? 1), hit = h != null && h <= (c ?? 1), hx = x + (x2 - x) * k, hy = y + (y2 - y) * k;
    this.rays.push({ x, y, x2: hx, y2: hy, hit });
    // ein kleines Schiff streift er meist nur
    if (p.mass < 0.5) dmg *= 0.65;
    if (dmg && hit) this.hurt(p, hx, hy, dmg, 'turm', false, PLAIN, this.foe.shield); else if (dmg && c != null) this.shove(hx, hy, Math.cos(a), Math.sin(a), dmg, 0.3);
  }
  /** Sprung in den Rücken: bedrängt oder auf Abstand gehalten; ohne laufenden Antrieb geht es nicht */
  private wantsBlink(d: number): boolean {
    const e = this.e, p = this.quarry;
    if (this.blink || this.blinkCd > 0 || !alive(e, 'antrieb') || !(e.shield.some((s) => s <= 0) || d > 430)) return false;
    for (const k of [0, 0.6, -0.6, 1.1, -1.1]) {
      const a = p.ang + Math.PI + k, R = p.hl + 170, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R;
      if (coverHit(this.cover, x, y, p.x, p.y, 40) != null) continue;
      this.blink = { x, y, t: BLINK_T * this.L.warn }; this.blinkCd = this.foe.blink! * this.L.pause; this.pause = Math.max(this.pause, 0.5);
      this.events.push({ t: 'blinkSoon', x, y }); this.say('blink', 'crew', true); return true;
    }
    this.blinkCd = 2; return false;
  }
  private updateBlink(dt: number): void {
    if (!this.foe.blink) return;
    this.blinkCd -= dt;
    const b = this.blink, e = this.e, p = this.quarry;
    if (!b) return;
    if (this.over || !alive(e, 'antrieb')) { this.blink = null; return; }
    b.t -= dt;
    if (b.t > 0) return;
    this.blink = null; this.events.push({ t: 'blink', x: e.x, y: e.y, x2: b.x, y2: b.y });
    e.x = b.x; e.y = b.y; e.ang = Math.atan2(p.y - e.y, p.x - e.x); e.vx = p.vx * 0.6; e.vy = p.vy * 0.6; e.spin = 0; this.pause = 0.35;
  }
  private finishAct(): void {
    this.act = null; this.set('erholen');
    this.pause = (2.6 + this.r() * 2.2) * this.L.pause * this.foe.pause;
  }
}

const label = (m: Mate): string => `${m.name} · ${JOB_NAME[m.job]}${m.state === 'verletzt' ? ' (verletzt)' : ''}`;
/** Nachführen des Kha’ak-Strahls (rad/s) und Vorlauf ihres Sprungs (s) */
const RAY_TURN = 0.5, BLINK_T = 1;
/** schwere Türme reichen weiter */
const BIG_RANGE = 1.4;
/** Umkreis einer Granate der Feuerwalze */
export const WALZE_R = 58;
/** so lange treibt eine Rettungskapsel (s) */
const POD_T = 24;
/** Wucht der Salve, die den Überdruck des Reaktors hinausträgt */
const VENT = 1.7;
/** Einschläge der Feuerwalze: sechs Reihen zu dritt längs des Kurses, von hinten nach vorn über das Ziel hinweg */
export const walzeAt = (a: { at?: [number, number]; aim: number }, from?: [number, number]): [number, number][] => {
  const [x, y] = a.at ?? from ?? [0, 0], c = Math.cos(a.aim), n = Math.sin(a.aim);
  return Array.from({ length: 18 }, (_, i) => { const f = (Math.floor(i / 3) - 1.5) * 82, r = ((i % 3) - 1) * 84 + (Math.floor(i / 3) % 2 ? 20 : -20); return [x + c * f - n * r, y + n * f + c * r]; });
};
/** Winkel a höchstens k neben b */
const clampTo = (a: number, b: number, k: number): number => b + clamp(wrap(a - b), -k, k);
