/**
 * „Stille Fahrt“: die Regeln, ohne Bild und Ton. Maße in Metern und Sekunden, Mitte des Raums ist (0, 0).
 *
 * Beide Seiten rechnen gleich: Jedes Schiff ist bis zu einer bestimmten Entfernung zu bemerken (seenR). Antrieb, Gefechtsbereitschaft,
 * Schüsse und Scans vergrößern sie, Felder und Wolken verkleinern sie. Wer bemerkt ist, kann beschossen werden. Geschosse sind
 * sekundenlang unterwegs; wer dreht oder dem Gegner den schmalen Bug zeigt, wird seltener getroffen.
 *
 * Gesteuert wird nur mit Befehlen (Kurs, Fahrstufe, Haltung, Ziel, Waffen, Energie …). Die Einsätze stehen in missions.ts.
 */
import { bisZumRand } from '../../data/turmplaetze';
import { clamp, rng, type Level, type StilleCfg } from '../common';
import type { SysId } from '../duelSim';
import { CLASSES, GUNS4, SWARM, TORP, WING, reachOf, type BowDef, type Class4, type ClassId, type Folk, type OwnId } from './ships';
import type { MissionDef } from './missions';
import { chiefOf, type Habit } from './kommandanten';
import { Regie } from './regie';
import { curve } from './route';

export type Lever = 0 | 1 | 2 | 3;
export const LEVER = ['Aus', 'Schleichen', 'Halbe Fahrt', 'Volle Fahrt'] as const;
const THR = [0, 0.32, 0.62, 1], HEAR = [1, 0.9, 0.7, 0.45];
export type Side = 'own' | 'heg' | 'frei';
/** Haltung im Kampf: Kurs halten, Bug zum Gegner, Breitseite, dicht hinter sein Heck, vom Gegner weg */
/**
 * Breitseite: Alle Mannschaften arbeiten der feuernden Seite zu, die Türme laden in diesem Bruchteil der Zeit nach. Gemessen (24 Starts): gegen
 * drei kleine Schiffe klar besser als Bug voraus, gegen eine Fregatte gleichauf, gegen einen Zerstörer viel schlechter
 */
export const BREIT = 0.5;
export type Man = 'kurs' | 'bug' | 'breit' | 'heck' | 'ab';
export type Energy = 'gleich' | 'schild' | 'waffe' | 'antrieb';
/** Schildseiten: Bug, Steuerbord, Heck, Backbord */
export type Sec = 0 | 1 | 2 | 3;
export const SEC = ['Bug', 'Steuerbord', 'Heck', 'Backbord'] as const;
export type Mood = 'runde' | 'wache' | 'folgt' | 'faehrt' | 'tankt' | 'horcht' | 'sucht' | 'kampf' | 'flucht' | 'liegt' | 'dock' | 'anflug' | 'zurueck' | 'ergeben';
export interface P2 { x: number; y: number }
/** Wegpunkt; mit Kennung n trägt er Befehle, die beim Erreichen gelten: Fahrstufe, klar zum Gefecht, Torpedos, gemeinsam losschlagen (Ziel) */
export interface Way extends P2 { n?: number; lever?: Lever; war?: boolean; torp?: boolean; schlag?: number; /** Teil einer gezeichneten Route: Das Schiff bleibt auf der Linie und wird in Kurven langsamer */ line?: boolean }
export type Tell = 'lever' | 'war' | 'torp' | 'schlag' | 'weg';
export interface Part4 { hp: number; max: number; out: boolean }
export interface MountS { /** abgerissen, bleibt es bis zum Ende des Einsatzes */ off?: boolean; ang: number; cd: number; left: number; gap: number; rec: number; goal: number }
export interface Unit {
  id: number; cls: Class4; side: Side; name: string; /** weiblich (die Senkblei) oder männlich (der Waran) */ fem: boolean;
  x: number; y: number; vx: number; vy: number; ang: number; lever: Lever; /** Antrieb läuft hoch und aus (0 … 1) */ thr: number; to: Way | null; route: Way[]; /** wartet am Wegpunkt auf den gemeinsamen Schlag gegen dieses Ziel; danach: wann Torpedos und Geschütze an der Reihe sind */ post: number | null; due: { torp: number; gun: number; tgt: number } | null;
  hull: number; hullMax: number; shield: number[]; shMax: number; /** Sekunden seit dem letzten Treffer je Seite */ calm: number[]; sys: Partial<Record<SysId, Part4>>; fires: number; fireT: number;
  /** Gefechtsbereit: Schilde und Geschütze unter Strom (befohlen; 0 … 1 wie weit) */ battle: boolean; ready: number; boost: boolean;
  energy: Energy; man: Man; dist: number; fire: boolean; use: { bug: boolean; tur: boolean }; target: number | null; aim: SysId | null; focus: SysId | 'feuer' | null;
  mounts: MountS[]; bow: { cd: number; left: number; gap: number; n: number }; torps: number; torpCd: number; turnDir: 1 | -1;
  scanCd: number; scanLoud: number; bang: number; /** Mündungsfeuer verrät das Schiff noch so lange (s) */ flash: number; ping: number; knock: number;
  mood: Mood; role: Mood; t: number; loop: P2[]; leg: number; leader: number | null; slot: P2; /** wie sicher es jedes eigene Schiff bemerkt hat (0 … 1) */ aw: Map<number, number>; hears: Set<number>; /** Staffel: so viele Bomber noch, Träger */ n: number; home: number | null;
  /** gemeinsames Tempo mit der Gruppe (m/s); Angriff ausdrücklich abgebrochen: kein neues Ziel von selbst */ pace: number; hold: boolean;
  /** Schilde auf eine Seite gebündelt (null: rundum), wie weit umgeleitet (0 … 1), Sekunden bis zum Neustart nach einem Zusammenbruch */ foc: Sec | null; focT: number; over: number;
  /** Rohre laden sichtbar: vergangen, Dauer, fester Zielpunkt, Störung durch Treffer */ charge: { t: number; max: number; at: P2 | null; hurt: number; k: number } | null; /** befohlen: nächste Salve mit voller Ladung */ heavy: boolean; volley: boolean;
  /** weiß, dass gekämpft wird; überrascht: Schilde und Geschütze kommen so lange nicht hoch (s) */ alerted: boolean; shock: number; /** Ausbau und Erfahrung: Nachladen, Streuung, Schildlast, Löschen */ mod: { re: number; aim: number; abs: number; fire: number; /** Neustart der Schilde, Pause zwischen zwei Ausweichschüben (Faktoren) */ over: number; dash: number }; /** hat besiegt: „klasse|name“; wer es zuletzt getroffen hat */ kills: string[]; lastBy: number | null; think: number; /** Ausweichschub: läuft noch so lange, Richtung, wieder bereit in (s) */ dash: number; dashA: number; dashCd: number; /** zeigt noch so lange die Breitseite, weil der Bugschild leer ist (s) */ swing: number;
  /** Gewohnheit des Kommandanten, schon beobachtet, Täuschkörper übrig, wieder möglich in (s), Güte der Torpedoabwehr; womit man es getroffen hat */ habit: Habit | null; known: boolean; greeted?: boolean; /** Kha’ak: springt gleich dorthin (s), wieder bereit in (s) */ hop?: { x: number; y: number; t: number } | null; hopCd?: number; lures: number; lureT: number; /** Täuschkörper: sieht im Empfang aus wie diese Klasse */ guise?: ClassId; guns4: number; felt: { torp: number; rear: number; sneak: number };
  dead: boolean; deadT: number; gone: boolean; /** ausgefallen, ergeben, geflohen: kein Gegner mehr */ beaten: '' | 'zerstört' | 'ergeben' | 'entkommen'; life: number; dealt: number; taken: number; /** beachtet niemanden und wird nicht beachtet */ mute: boolean; tag: string;
}
export interface Zone { kind: 'feld' | 'wolke' | 'mond'; x: number; y: number; r: number; seed: number; ice?: boolean; /** treibt mit dieser Geschwindigkeit (m/s) */ vx: number; vy: number }
/** was die eigene Seite über ein fremdes Schiff weiß; k 0 … 4: nichts, Signal, Größe und Kurs, Typ, alle Einzelheiten */
export interface Contact { id: number; k: number; x: number; y: number; vx: number; vy: number; ang: number; /** Unsicherheit (m) */ err: number; at: number; now: boolean }
export interface Track { x: number; y: number; vx: number; vy: number; t: number }
export interface Shell { id: number; x: number; y: number; vx: number; vy: number; dmg: number; left: number; from: number; side: Side; color: string; big: number; /** Abwehrfeuer: trifft nur diesen Torpedo */ pd: number | null; ok: boolean; px: number; py: number; aim: SysId | null; tgt: number | null; /** abgefeuert, bevor das Ziel etwas ahnte */ sneak: boolean }
export interface Torp { id: number; x: number; y: number; ang: number; v: number; side: Side; from: number; tgt: number; hp: number; left: number; dmg: number; gone: boolean; seen: boolean; small: boolean; sneak: boolean }
export interface Probe { x: number; y: number; vx: number; vy: number; t: number }
export interface Wave { x: number; y: number; r: number; max: number; own: boolean; by: number; done: Set<number> }
export type Who = 'funk' | 'steuer' | 'geschuetz' | 'maschine' | 'kerra' | 'sae' | 'tevka' | 'dravo' | 'stimme' | 'gegner' | 'frachter' | 'kantor';
export interface Question { who: Who; text: string; opts: { label: string; sub?: string; go: (s: Sim) => void }[] }
export type SEvent =
  | { t: 'kontakt'; id: number } | { t: 'stufe'; id: number; k: number } | { t: 'scan'; id: number } | { t: 'fremdscan'; x: number; y: number; hit: number | null }
  | { t: 'aufmerksam'; id: number; of: number; why: string } | { t: 'alarm'; id: number; of: number; why: string } | { t: 'ruhig'; id: number }
  | { t: 'sonde'; id: number } | { t: 'koeder'; id: number } | { t: 'stein'; id: number } | { t: 'da'; id: number } | { t: 'mond'; id: number }
  | { t: 'bereit'; id: number } | { t: 'tarn'; id: number } | { t: 'schuss'; id: number; x: number; y: number; a: number; big: number; color: string; bow: boolean; n: number; pd: boolean }
  | { t: 'treffer'; id: number; by: number; x: number; y: number; a: number; dmg: number; shield: boolean; sec: Sec; u: number; v: number; torp: boolean }
  | { t: 'ausweichen'; id: number } | { t: 'laden'; id: number; sec: number; tgt: number } | { t: 'gestoert'; id: number } | { t: 'salve'; id: number } | { t: 'buendeln'; id: number; sec: Sec | null } | { t: 'kollaps'; id: number } | { t: 'ueberrascht'; id: number; sys: SysId | null }
  | { t: 'schildweg'; id: number; sec: Sec } | { t: 'ausfall'; id: number; sys: SysId } | { t: 'heil'; id: number; sys: SysId } | { t: 'feuer'; id: number } | { t: 'geloescht'; id: number }
  | { t: 'felsen'; x: number; y: number; big: number } | { t: 'torpstart'; id: number; n: number } | { t: 'torpwarn'; id: number } | { t: 'torptot'; x: number; y: number } | { t: 'boom'; x: number; y: number; big: number }
  | { t: 'neuziel'; id: number; to: number } | { t: 'tot'; id: number; x: number; y: number } | { t: 'ergeben'; id: number } | { t: 'flucht'; id: number } | { t: 'weg'; id: number } | { t: 'start'; id: number } | { t: 'bomber'; id: number; n: number }
  | { t: 'flimmer'; id: number; x: number; y: number } | { t: 'kasprung'; id: number; a: P2; b: P2 }
  | { t: 'gruss'; id: number } | { t: 'art'; id: number }
  | { t: 'abriss'; id: number; i: number } | { t: 'platz'; id: number; left: number } | { t: 'schlag'; sec: number; ids: number[]; tgt: number; found: boolean } | { t: 'punkt'; id: number; torp: boolean; miss: boolean }
  | { t: 'funk'; who: Who; text: string; hot?: boolean } | { t: 'frage'; q: Question } | { t: 'sprung'; x: number; y: number; id: number } | { t: 'ziel'; text: string } | { t: 'ende'; win: boolean };

export const SIGHT = 2300, SCAN_R = 24000, SCAN_CD = 45, SCAN_LOUD = 8, WAVE_V = 7000, PING_R = 7000, COLD = 0.5, READY_T = 7, BEEP_R = 14000;
/** Hörvermögen, Waffenwirkung, Härte und Scan-Takt der Hegemonie je Stufe */
export const LV: Record<Level, { hear: number; dmg: number; hp: number; ping: number; skill: number }> = { 1: { hear: 0.62, dmg: 0.42, hp: 0.7, ping: 110, skill: 1.5 }, 2: { hear: 0.74, dmg: 0.6, hp: 0.82, ping: 90, skill: 1.3 }, 3: { hear: 0.88, dmg: 0.78, hp: 0.94, ping: 75, skill: 1.15 }, 4: { hear: 0.96, dmg: 0.9, hp: 1, ping: 64, skill: 1.11 }, 5: { hear: 1.08, dmg: 1.02, hp: 1.08, ping: 54, skill: 1.05 } };
/** Energieverteilung: Schilde laden, Nachladen, Fahrt, Beschleunigen, Drehen, Signal, Last je Treffer auf den Schild */
const EN: Record<Energy, { sh: number; re: number; v: number; acc: number; turn: number; loud: number; abs: number }> = { gleich: { sh: 1, re: 1, v: 1, acc: 1, turn: 1, loud: 1, abs: 1 }, schild: { sh: 1.7, re: 1.4, v: 0.85, acc: 0.85, turn: 0.9, loud: 1, abs: 0.72 }, waffe: { sh: 0.3, re: 0.78, v: 0.9, acc: 0.9, turn: 0.95, loud: 1.05, abs: 1.35 }, antrieb: { sh: 0.5, re: 1.25, v: 1.3, acc: 2, turn: 1.5, loud: 1.12, abs: 1.1 } };
/** gebündelter Schild: Umleiten dauert so lange (s), so viel kostet ein Treffer, so lange sind nach einem Zusammenbruch alle Schilde weg (s) */
export const FOC = { sec: 2.5, abs: 1.25, over: 14, regen: 0.35 }, SHOCK = 20;
/** Ausweichen: kurzer Schub quer zur Schussbahn: Dauer (s), Kraft, wieder bereit nach (s); so nah können Drillingstürme nicht mehr zielen (m) */
export const DASH = { t: 5, k: 2.4, cd: 40 }, XL_MIN = 2300;
/** schwere Salve der eigenen Schiffe: Ladezeit (s), Schaden, Nachladen danach; ab diesem Anteil der Ladezeit steht der Zielpunkt der Hegemonie fest */
export const HEAVY = { sec: 8, k: 2, re: 1.2, lock: 0.4 };
/** so viel länger wird der Weg eines Signals durch Felsen und Ionenwolken (1 km zählt wie … km) */
export const WAY = { feld: 2, wolke: 2.7, bau: 5 };

export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const dist = (a: P2, b: P2): number => Math.hypot(a.x - b.x, a.y - b.y);
export const speedOf = (u: Unit): number => Math.hypot(u.vx, u.vy);
/** Punkt auf dem Rumpf (Bildanteile, Mitte = 0) in der Welt */
export function spot(u: Unit, su: number, sv: number): P2 { const S = u.cls.L / (2 * u.cls.hl), c = Math.cos(u.ang), s = Math.sin(u.ang), f = -sv * S, r = su * S; return { x: u.x + c * f - s * r, y: u.y + s * f + c * r }; }
/** Seite, die ein Punkt sieht */
export const secOf = (u: P2 & { ang: number }, x: number, y: number): Sec => { const a = wrap(Math.atan2(y - u.y, x - u.x) - u.ang); return Math.abs(a) < 0.72 ? 0 : Math.abs(a) > 2.42 ? 2 : a > 0 ? 1 : 3; };
export const armed = (u: Unit): boolean => u.cls.mounts.length > 0 || !!u.cls.bow || u.cls.id === 'staffel';
const works = (u: Unit, s: SysId): boolean => !u.sys[s]?.out;

export class Sim {
  t = 0; H = 22000; zones: Zone[] = []; units: Unit[] = []; contacts = new Map<number, Contact>(); tracks = new Map<number, Track>(); shells: Shell[] = []; torps: Torp[] = []; probes: Probe[] = []; waves: Wave[] = []; events: SEvent[] = [];
  probesLeft = 3; decoysLeft = 2; scans = 0; knocks = 0; alarms = 0; shots = 0; hits = 0; /** eigene Seite hat geschossen */ fired = false; firstBlood = -1; losses = 0;
  outcome: { win: boolean; how: string } | null = null; question: Question | null = null; readonly LV: (typeof LV)[Level]; private ids = 0; r: () => number;
  /** Merkzettel des Einsatzes */ flags: Record<string, number> = {}; /** Sonnensturm: so lange tragen alle Signale nur halb so weit (s) */ storm = 0; goals: { text: string; done: boolean; fail?: boolean }[] = []; private moonSaid = -99; private readonly echoed = new Map<number, number>(); /** Fundstellen und Ereignisse während der Suche */ readonly regie: Regie;

  /** Volk der Gegner in diesem Einsatz */ readonly folk: Folk;
  constructor(readonly mission: MissionDef, readonly level: Level, seed: number, readonly squad: OwnId[], readonly lage: StilleCfg['lage'] = undefined) {
    this.LV = LV[level]; this.folk = mission.folk ?? 'heg'; this.r = rng(seed ^ 0x51711e); mission.setup(this);
    for (const u of this.units) if (u.side === 'heg' && u.role === 'liegt' && armed(u) && u.mood === 'liegt') u.mood = u.role = 'wache';
    for (const u of this.units) this.crew(u);
    // Felder und Wolken treiben, eigener Zufall, damit die Einsätze sonst gleich bleiben
    if (!mission.still) { const q = rng(seed ^ 0x1d872b); for (const z of this.zones) if (z.kind !== 'mond') { const a = q() * 6.28318, v = (z.kind === 'feld' ? 7 : 5) + q() * (z.kind === 'feld' ? 9 : 5); z.vx = Math.cos(a) * v; z.vy = Math.sin(a) * v; } }
    this.regie = new Regie(this, seed, mission.finds);
  }

  // ---------- Aufbau ----------

  add(id: ClassId, side: Side, name: string, x: number, y: number, o: Partial<Unit> = {}): Unit {
    const c = CLASSES[id], k = side === 'heg' ? this.LV.hp : 1, hp = c.hull * k, sys: Unit['sys'] = {};
    for (const s of Object.keys(c.at) as SysId[]) sys[s] = { hp: c.sysHp * k, max: c.sysHp * k, out: false };
    const sm = c.shield * k, u: Unit = {
      id: this.ids++, cls: c, side, name, fem: true, x, y, vx: 0, vy: 0, ang: this.r() * 6.28, lever: 0, thr: 0, to: null, route: [], post: null, due: null, hull: hp, hullMax: hp, shield: [0, 0, 0, 0].map(() => (side === 'own' ? 0 : sm * 0.3)), shMax: sm, calm: [99, 99, 99, 99], sys, fires: 0, fireT: 0,
      battle: false, ready: 0, boost: false, energy: 'gleich', man: 'kurs', dist: c.pref, fire: true, use: { bug: true, tur: true }, target: null, aim: null, focus: null,
      mounts: c.mounts.map((m) => ({ ang: m.c * 0.7, cd: this.r() * GUNS4[m.size].reload, left: 0, gap: 0, rec: 0, goal: m.c * 0.7 })), bow: { cd: 1, left: 0, gap: 0, n: 0 }, torps: c.torps, torpCd: 0, turnDir: this.r() < 0.5 ? 1 : -1,
      scanCd: 0, scanLoud: 0, bang: 0, flash: 0, ping: this.LV.ping * (0.35 + this.r() * 0.65), knock: 0, mood: 'liegt', role: 'liegt', t: 0, loop: [], leg: 0, leader: null, slot: { x: 0, y: 0 }, aw: new Map(), hears: new Set(), n: id === 'staffel' ? 4 : 1, home: null,
      foc: null, focT: 0, over: 0, charge: null, heavy: false, volley: false, alerted: side === 'own', shock: 0, mod: { re: 1, aim: 1, abs: 1, fire: 1, over: 1, dash: 1 }, kills: [], lastBy: null, think: 0, dash: 0, dashA: 0, dashCd: 0, swing: 0,
      habit: null, known: false, lures: 0, lureT: 0, guns4: 1, felt: { torp: 0, rear: 0, sneak: 0 }, pace: 1e9, hold: false, dead: false, deadT: 0, gone: false, beaten: '', life: 0, dealt: 0, taken: 0, mute: false, tag: '', ...o,
    };
    if (o.role && !o.mood) u.mood = o.role; this.units.push(u); return u;
  }
  zone(kind: Zone['kind'], x: number, y: number, r: number, ice = false): Zone { const z: Zone = { kind, x, y, r, vx: 0, vy: 0, seed: this.r() * 1000, ...(ice ? { ice } : {}) }; this.zones.push(z); return z; }
  /** eigene Gruppe am Startplatz, Flaggschiff vorn */
  deploy(x: number, y: number, ang: number): Unit[] {
    const D = [[0, 0], [-650, 900], [-650, -900]];
    return this.squad.map((id, i) => { const c = Math.cos(ang), s = Math.sin(ang), k = 0.6 + CLASSES[id].L / 1800, [a, b] = [D[i][0] * k, D[i][1] * k]; return this.add(id, 'own', CLASSES[id].name, x + c * a - s * b, y + s * a + c * b, { ang, fem: id !== 'sturmfregatte' }); });
  }
  /** Kommandant an Bord: Seine Gewohnheit bestimmt, wie das Schiff kämpft */
  crew(u: Unit): void { const c = u.side === 'heg' && armed(u) ? chiefOf(u.name) : undefined; u.habit = c && c.cls === u.cls.id ? c.habit : null; u.lures = u.habit === 'taeuscht' ? 2 : 0; }
  /** die Gewohnheit ist zu sehen gewesen */
  private show4(q: Unit): void { if (q.known || !q.habit || (this.contacts.get(q.id)?.k ?? 0) < 2) return; q.known = true; this.events.push({ t: 'art', id: q.id }); }
  say(who: Who, text: string, hot = false): void { this.events.push({ t: 'funk', who, text, hot }); }
  ask(q: Question): void { this.question = q; this.events.push({ t: 'frage', q }); }
  answer(i: number): void { const q = this.question; this.question = null; q?.opts[i]?.go(this); }
  end(win: boolean, how: string): void { if (this.outcome) return; this.outcome = { win, how }; this.events.push({ t: 'ende', win }); }

  // ---------- Abfragen ----------

  get(id: number | null | undefined): Unit | undefined { return id == null ? undefined : this.units.find((u) => u.id === id); }
  tagged(tag: string): Unit | undefined { return this.units.find((u) => u.tag === tag); }
  /** eigene Schiffe, die noch fahren (mit Frachtern, ohne Täuschkörper) */
  get own(): Unit[] { return this.units.filter((u) => u.side === 'own' && !u.dead && !u.gone && u.cls.id !== 'koeder'); }
  get foes(): Unit[] { return this.units.filter((u) => u.side === 'heg' && !u.dead && !u.gone && !u.beaten && u.cls.id !== 'koeder'); }
  get moon(): Zone | null { return this.zones.find((z) => z.kind === 'mond') ?? null; }
  zoneAt(p: P2): Zone | null { return this.zones.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < q.r) ?? null; }
  clear(q: P2, gap: number): void { const M = this.moon; if (!M) return; const d = dist(q, M); if (d < M.r + gap) { const a = d > 1 ? Math.atan2(q.y - M.y, q.x - M.x) : 0; q.x = M.x + Math.cos(a) * (M.r + gap); q.y = M.y + Math.sin(a) * (M.r + gap); } }
  private crosses(a: P2, b: P2, gap: number): boolean { const M = this.moon; if (!M) return false; const dx = b.x - a.x, dy = b.y - a.y, k = clamp(((M.x - a.x) * dx + (M.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(a.x + dx * k - M.x, a.y + dy * k - M.y) < M.r + gap; }
  /** freie Sicht: nur der Mond hält alles auf */
  los(a: P2, b: P2): boolean { return !this.crosses(a, b, 0); }
  /** Weg eines Signals von a nach b: Felder, Wolken und Stationen dazwischen machen ihn länger, hinter dem Mond kommt nichts an */
  way(a: P2, b: P2): number {
    if (this.crosses(a, b, 0)) return Infinity; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < 1) return d; let w = d;
    for (const z of this.blocks()) w += chord(a, dx / d, dy / d, d, z) * (z.k - 1); return w;
  }
  /** alles, was Signale schluckt: Felder, Wolken, große Stationen */
  private blocks(): (P2 & { r: number; k: number })[] { if (this.blockT === this.t && this.blockL) return this.blockL; this.blockT = this.t; return (this.blockL = [...this.zones.filter((z) => z.kind !== 'mond').map((z) => ({ x: z.x, y: z.y, r: z.r, k: WAY[z.kind as 'feld' | 'wolke'] })), ...this.units.filter((u) => (u.cls.id === 'depot' && !u.dead) || this.hulk(u)).map((u) => ({ x: u.x, y: u.y, r: u.cls.L * 0.36, k: WAY.bau }))]); }
  /** Wrack eines großen Schiffs: schluckt Signale und fängt Geschosse ab */
  hulk(u: Unit): boolean { return u.dead && u.cls.L > 440 && u.deadT > 6 && u.deadT < 900; }
  private blockT = -1; private blockL: (P2 & { r: number; k: number })[] | null = null;
  /** so weit kommt ein Signal der Reichweite R in diese Richtung */
  ray(a: P2, ang: number, R: number): number {
    const ux = Math.cos(ang), uy = Math.sin(ang), M = this.moon; let lim = R; if (M) { const t = (M.x - a.x) * ux + (M.y - a.y) * uy, h2 = M.r * M.r - ((M.x - a.x) ** 2 + (M.y - a.y) ** 2 - t * t); if (h2 > 0 && t > 0) lim = Math.min(lim, Math.max(0, t - Math.sqrt(h2))); }
    // Grenzen aller Hindernisse auf diesem Strahl der Reihe nach abfahren
    const E: [number, number][] = []; for (const z of this.blocks()) { const t = (z.x - a.x) * ux + (z.y - a.y) * uy, h2 = z.r * z.r - ((z.x - a.x) ** 2 + (z.y - a.y) ** 2 - t * t); if (h2 <= 0) continue; const h = Math.sqrt(h2), s0 = Math.max(0, t - h), s1 = t + h; if (s1 <= 0 || s0 >= lim) continue; E.push([s0, z.k - 1], [s1, 1 - z.k]); }
    E.sort((p, q) => p[0] - q[0]); let left = R, at = 0, k = 1; for (const [s, dk] of E) { const cost = (s - at) * k; if (cost >= left) return Math.min(lim, at + left / k); left -= cost; at = s; k += dk; } return Math.min(lim, at + left / k);
  }
  /** Umriss des Bereichs, den ein Signal erreicht: Schatten hinter allem, was im Weg liegt */
  area(a: P2, R: number, n = 144): P2[] { return Array.from({ length: n }, (_, i) => { const g = (i / n) * 6.28318, d = this.ray(a, g, R); return { x: a.x + Math.cos(g) * d, y: a.y + Math.sin(g) * d }; }); }
  /** mittlere Reichweite über alle Richtungen (für Zahlen in der Anzeige) */
  mean(a: P2, R: number): number { let q = 0; for (let i = 0; i < 20; i++) q += this.ray(a, i * 0.31416, R); return q / 20; }
  /** so weit trägt das Signal bei diesem Schub (ohne das Gehör des anderen) */
  private noise(u: Unit, thr: number): number { return u.cls.loud * EN[u.energy].loud * ((1500 + 7600 * Math.pow(thr, 1.45)) * (u.battle ? 1.2 : 1) + (u.battle ? 900 : 0)) * (this.storm > 0 ? 0.45 : 1) * (u.side === 'own' && this.veiled(u) ? 0.35 : 1); }
  /** im Signal eines vorbeifahrenden Händlers versteckt */
  veiled(u: Unit): boolean { return !u.battle && this.units.some((q) => q.side === 'frei' && q.cls.id === 'frachter' && !q.dead && !q.gone && q.thr > 0.3 && dist(q, u) < 1500); }
  private near(u: Unit, thr: number): number { return SIGHT * (thr < 0.05 && !u.battle ? 0.42 : 1) * (0.7 + 0.3 * Math.min(1.5, u.cls.loud)); }
  /** Ring um ein eigenes Schiff: Wer darin ist und freie Sicht hat, bemerkt es */
  seenR(u: Unit): number { return this.folk === 'heg' || this.folk === 'pirat' ? this.heardR(u) : this.folk === 'xenon' ? this.powerR(u, u.thr) : this.moveR(u, this.pace4(u)); }
  /** Xenon bemerken Strom: Schilde, Geschütze und Scans. Den Antrieb bemerken sie erst aus der Nähe */
  private powerR(u: Unit, thr: number): number { const S = this.storm > 0 ? 0.45 : 1; return Math.max(u.cls.loud * (900 + 2300 * thr + (u.battle ? 7600 : 0)) * S * this.LV.hear, SIGHT * 0.4, u.scanLoud > 0 ? SCAN_R * Math.min(1, u.scanLoud / 3) : 0, u.flash > 0 ? 13000 * Math.min(1, u.flash / 2) : 0); }
  /** Kha’ak bemerken Bewegung, gemessen am Raum ringsum: Wer steht oder mit einem Feld treibt, ist für sie kaum da */
  private moveR(u: Unit, v: number): number { return Math.max((650 + v * 56) * (0.8 + 0.2 * u.cls.loud) * (this.storm > 0 ? 0.45 : 1) * this.LV.hear, 600, u.flash > 0 ? 7000 * Math.min(1, u.flash / 2) : 0); }
  /** Fahrt gegenüber dem Feld, in dem das Schiff steckt */
  private pace4(u: Unit): number { const c = this.carry(u); return Math.hypot(u.vx - c.vx, u.vy - c.vy); }
  private heardR(u: Unit): number { return Math.max(this.near(u, u.thr), this.noise(u, u.thr) * this.LV.hear, u.scanLoud > 0 ? SCAN_R * Math.min(1, u.scanLoud / 3) : 0, u.bang > 0 ? 9000 * Math.min(1, u.bang / 1.5) : 0, u.flash > 0 ? 13000 * Math.min(1, u.flash / 2) : 0); }
  /** Vorschau: so groß wird der Ring bei dieser Fahrstufe */
  ringAt(u: Unit, l: Lever): number { return this.folk === 'xenon' ? this.powerR(u, THR[l]) : this.folk === 'khaak' ? this.moveR(u, l ? this.vmax(u) * THR[l] : this.pace4(u)) : Math.max(this.near(u, THR[l]), this.noise(u, THR[l]) * this.LV.hear); }
  /** woran man gerade am leichtesten zu bemerken ist */
  why(u: Unit): string { return this.folk === 'khaak' ? (u.flash > 0 ? 'das Mündungsfeuer' : 'unsere Bewegung') : this.folk === 'xenon' && u.battle && u.flash <= 0 && u.scanLoud <= 0 ? 'die Schilde und Geschütze unter Strom' : u.flash > 0 ? 'das Mündungsfeuer' : u.scanLoud > 0 ? 'unseren Scan' : u.bang > 0 ? 'einen Felsen an unserem Rumpf' : u.battle && u.thr < 0.4 ? 'die Schilde und Geschütze unter Strom' : u.thr > 0.05 ? 'unseren Antrieb' : 'das Schiff selbst, wir sind zu nah'; }
  echoR(u: Unit): number { return PING_R * (u.thr < 0.05 && !u.battle ? COLD : 1) * (this.storm > 0 ? 0.5 : 1); }
  /** so weit bemerken wir von hier ein Schiff mit halber Fahrt (freier Raum) */
  listenR(u: Unit): number { return u.cls.ear ? 6900 * HEAR[u.lever] * (0.35 + 0.65 * u.cls.ear) * (this.storm > 0 ? 0.6 : 1) : SIGHT; }
  reach(u: Unit): number { return reachOf(u.cls); }
  /** ist die Hegemonie auf der Jagd nach uns? */
  get hunted(): boolean { return this.foes.some((q) => q.mood === 'kampf' || q.mood === 'sucht'); }
  get fighting(): boolean { return this.foes.some((q) => q.mood === 'kampf' && [...this.tracks.values()].some((k) => this.t - k.t < 4)) || this.own.some((u) => u.flash > 0); }
  /** Zielwert eines Schiffs für den Schützen: geschätzter Ort, Fahrt, Güte (1 = scharf, mehr = ungenauer) */
  private sight(u: Unit, id: number | null): (P2 & { vx: number; vy: number; q: number; id: number }) | null {
    const T = this.get(id); if (!T || T.dead || T.gone || T.beaten || T.side === u.side) return null;
    if (u.side === 'own') { const c = this.contacts.get(T.id); if (!c || !c.now || c.k < 2 || c.err > 900) return null; return { x: c.x, y: c.y, vx: T.vx, vy: T.vy, q: (c.k < 3 ? 2 : c.k < 4 ? 1.25 : 1) + c.err / 500, id: T.id }; }
    const k = this.tracks.get(T.id); if (!k || this.t - k.t > 2.5) return null; const a = this.t - k.t; return { x: k.x + k.vx * a, y: k.y + k.vy * a, vx: k.vx, vy: k.vy, q: this.LV.skill, id: T.id };
  }
  /** letzter bekannter Ort, auch wenn er älter ist */
  guess(u: Unit, id: number | null): P2 | null { const T = this.get(id); if (!T) return null; if (u.side === 'own') { const c = this.contacts.get(T.id); return c ? { x: c.x, y: c.y } : null; } const k = this.tracks.get(T.id); if (!k) return null; const a = Math.min(12, this.t - k.t); return { x: k.x + k.vx * a, y: k.y + k.vy * a }; }
  /** Aussicht auf Treffer aus der jetzigen Lage (0 … 1), für die Anzeige */
  odds(u: Unit, id: number): number { const T = this.get(id), k = this.sight(u, id); if (!T || !k) return 0; const d = dist(u, T), a = Math.abs(Math.sin(Math.atan2(u.y - T.y, u.x - T.x) - T.ang)), w = T.cls.L * (0.5 * a + T.cls.w * (1 - a)), s = (u.cls.bow?.spread ?? GUNS4[u.cls.mounts[0]?.size ?? 'm'].spread) * k.q * d; return clamp(1 - Math.exp(-(w / Math.max(1, s)) * 0.85), 0, 1); }

  // ---------- Befehle ----------

  private at(x: number, y: number): P2 { const q = { x: clamp(x, -this.H, this.H), y: clamp(y, -this.H, this.H) }; this.clear(q, 700); return q; }
  setLever(us: Unit[], l: Lever): void { for (const u of us) u.lever = l; }
  /** dorthin fahren; mehrere Schiffe behalten ihre Aufstellung */
  course(us: Unit[], x: number, y: number, more = false): void { const m = mid(us); this.together(us); for (const u of us) { const q = this.at(x + clamp((u.x - m.x) * 0.9, -2200, 2200), y + clamp((u.y - m.y) * 0.9, -2200, 2200)); if (more && u.to) u.route.push(q); else { u.to = q; u.route = []; } u.man = 'kurs'; } }
  /** gezeichnete Strecke entlang: das erste Schiff genau auf der Linie, die anderen daneben; more: an die bisherige anhängen */
  follow(us: Unit[], pts: P2[], more = false): void { if (!pts.length) return; const ends = us.map((u) => this.legs(u).pop() ?? u), m = more ? ends[0] : us[0]; this.together(us); us.forEach((u, i) => { const o = more ? ends[i] : u, L: Way[] = pts.map((q) => ({ ...this.at(q.x + clamp((o.x - m.x) * 0.7, -1800, 1800), q.y + clamp((o.y - m.y) * 0.7, -1800, 1800)), line: true })); if (more && u.to) u.route.push(...L); else { u.to = L[0]; u.route = L.slice(1); } u.man = 'kurs'; }); }
  /** Fahrzeit (s) bis zu jedem Punkt der Strecke, mit befohlenen Fahrstufen und langsameren Kurven */
  eta(u: Unit): number[] { const L = this.legs(u), V = Math.min(this.vmax(u), u.pace), C = L[0]?.line ? curve([u, ...L], u.cls.v / u.cls.acc, V) : null; let l = u.lever, t = 0, p: P2 = u; return L.map((w, i) => { const v = l ? Math.min(V * THR[l], C ? (C[i] + C[i + 1]) / 2 : 1e9) : speedOf(u) > 5 ? speedOf(u) : 0; t += v ? dist(p, w) / v : Infinity; if (l && v) { const a4 = u.cls.v / u.cls.acc; if (!i) t += Math.max(0, v - speedOf(u)) / (2 * a4) + 1; if (i === L.length - 1) t += v / (0.8 * a4); } p = w; if (w.lever != null) l = w.lever; return t; }); }
  /** mehrere Schiffe mit demselben Kurs fahren so schnell wie das langsamste */
  private together(us: Unit[]): void { this.leave(us); const v = us.length > 1 ? Math.min(...us.map((u) => this.vmax(u))) : 1e9; for (const u of us) u.pace = v; }
  /** wartet nicht länger auf den gemeinsamen Schlag */
  private leave(us: Unit[]): void { for (const u of us) { u.post = null; u.due = null; } }
  // ---- Wegpunkte mit Befehlen ----
  legs(u: Unit): Way[] { return u.to ? [u.to, ...u.route] : []; }
  /** Punkt auf Abschnitt i der Strecke setzen (Anteil f; 1 = der Punkt am Ende des Abschnitts). Gibt seine Kennung zurück */
  mark(us: Unit[], i: number, f: number): number { const n = ++this.wayN, rest = us[0] ? this.legs(us[0]).length - i : 0; for (const u of us) { const L = this.legs(u); i = Math.max(0, L.length - rest); const b = L[i]; if (!b) continue; if (f >= 1) { b.n = n; continue; } const a = i ? L[i - 1] : u; L.splice(i, 0, { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, n, ...(b.line ? { line: true } : {}) }); u.to = L.shift()!; u.route = L; } return n; }
  private wayN = 0;
  wayOf(u: Unit, n: number): Way | undefined { return this.legs(u).find((w) => w.n === n); }
  /** Befehl für einen Wegpunkt; noch einmal derselbe nimmt ihn zurück */
  tell(us: Unit[], n: number, k: Tell, v: number): void {
    const P = us.map((u) => [u, this.wayOf(u, n)] as const).filter((q): q is readonly [Unit, Way] => !!q[1]), W = P[0]?.[1]; if (!W) return; const on = k === 'lever' ? W.lever !== v : k === 'war' ? !W.war : k === 'torp' ? !W.torp : W.schlag == null;
    for (const [u, w] of P) { if (k === 'weg') { delete w.n; delete w.lever; delete w.war; delete w.torp; delete w.schlag; } else if (k === 'lever') { if (on) w.lever = v as Lever; else delete w.lever; } else if (!armed(u)) continue; else if (k === 'schlag') { if (on) { w.schlag = v; const i = u.route.indexOf(w); if (u.to === w) u.route = []; else u.route.length = i + 1; } else delete w.schlag; } else if (on) w[k] = true; else delete w[k]; }
  }
  /** Schiffe, die noch zu ihrem Platz für den gemeinsamen Schlag unterwegs sind */
  get coming(): Unit[] { return this.own.filter((u) => u.post == null && this.legs(u).some((w) => w.schlag != null)); }
  get posted(): Unit[] { return this.own.filter((u) => u.post != null); }
  /** ein Schiff erreicht einen Wegpunkt mit Befehlen */
  private reached(u: Unit, w: Way): void {
    const { lever, war, torp, schlag } = w; delete w.n; delete w.lever; delete w.war; delete w.torp; delete w.schlag; if (lever != null) { u.lever = lever; if (!lever && !u.route.length) u.to = null; } if (war) this.setBattle([u], true);
    let miss = false; if (torp) { if (u.target == null) u.target = this.prey(u)?.id ?? null; miss = !this.torpedo(u); } if (schlag == null) this.events.push({ t: 'punkt', id: u.id, torp: !!torp, miss }); else { u.post = schlag; const C = this.coming; this.events.push({ t: 'platz', id: u.id, left: C.length }); if (!C.length) this.strikeAll(false); }
  }
  /** nächster erkannter Gegner */
  private prey(u: Unit): Unit | null { let b: Unit | null = null, bd = 1e9; for (const c of this.contacts.values()) { const q = this.get(c.id); if (!q || q.side !== 'heg' || q.dead || q.gone || q.beaten || q.mute || c.k < 2 || (q.guise && c.k >= 3)) continue; const d = dist(u, c); if (d < bd) { bd = d; b = q; } } return b; }
  /** gemeinsam losschlagen: Jeder beginnt so, dass Torpedos und Geschosse aller Schiffe zur selben Zeit einschlagen */
  strikeAll(found: boolean): void {
    for (const u of this.coming) { const w = this.legs(u).find((q) => q.schlag != null)!; u.post = w.schlag!; delete w.schlag; delete w.n; } const L: { u: Unit; T: Unit; tt: number; tg: number }[] = [];
    for (const u of this.posted) { let T = this.get(u.post); u.post = null; if (!T || T.dead || T.gone || T.beaten || !this.contacts.has(T.id)) T = this.prey(u) ?? undefined; if (!T) continue; const c = this.contacts.get(T.id)!, d = dist(u, c), R = this.reach(u), v = u.cls.bow?.v ?? GUNS4[u.cls.mounts[0]?.size ?? 'm'].v; u.target = T.id; const tt = u.torps > 0 && u.torpCd <= 0 && d < TORP.range * 0.8 && c.err < 1500 ? d / TORP.v + (TORP.v - 80) ** 2 / (120 * TORP.v) : 0, tg = READY_T * (1 - u.ready) + Math.max(0, d - R * 0.92) / Math.max(20, this.vmax(u) * 0.8) + Math.min(d, R) / v + 1.5; L.push({ u, T, tt, tg }); }
    if (!L.length) return; const T0 = Math.max(...L.flatMap((q) => [q.tt, q.tg])); for (const { u, T, tt, tg } of L) u.due = { torp: found || !tt ? (tt ? this.t : 1e9) : this.t + T0 - tt, gun: found ? this.t : this.t + T0 - tg, tgt: T.id }; this.events.push({ t: 'schlag', sec: T0, ids: L.map((q) => q.u.id), tgt: L[0].T.id, found });
  }
  private strikes(): void {
    if (this.posted.some((u) => { const k = this.tracks.get(u.id); return !!k && this.t - k.t < 2; })) this.strikeAll(true);
    for (const u of this.own) { const D = u.due; if (!D) continue; const T = this.get(D.tgt); if (!T || T.dead || T.gone || T.beaten) { u.due = null; continue; } if (this.t >= D.torp) { D.torp = 1e9; u.target ??= T.id; this.torpedo(u); } if (this.t >= D.gun) { const q = D.torp; this.attack([u], T.id); u.due = q < 1e9 ? { torp: q, gun: 1e9, tgt: T.id } : null; } }
  }
  halt(us: Unit[]): void { this.leave(us); for (const u of us) { u.to = null; u.route = []; u.man = 'kurs'; } }
  setBattle(us: Unit[], on: boolean): void { for (const u of us) { if (u.battle === on || !armed(u)) continue; u.battle = on; u.boost = on; u.hold = false; if (!on) { u.man = 'kurs'; u.target = null; } } }
  /** dieses Schiff angreifen: gefechtsbereit machen, passende Haltung einnehmen */
  attack(us: Unit[], id: number): void { this.leave(us); for (const u of us) { if (!armed(u)) continue; u.target = id; u.fire = true; u.hold = false; u.pace = 1e9; if (!u.battle) this.setBattle([u], true); if (u.man !== 'breit' && u.man !== 'heck') this.manoeuvre([u], 'bug'); } }
  aimAt(us: Unit[], id: number, s: SysId | null): void { for (const u of us) { u.target = id; u.aim = s; } }
  /** Schilde auf eine Seite umleiten; dieselbe Seite noch einmal oder null: wieder rundum */
  bundle(us: Unit[], sec: Sec | null): void { for (const u of us) { if (!u.shMax || u.over > 0 || u.sys.schild?.out) continue; const n = u.foc === sec ? null : sec; if (n === u.foc) continue; u.foc = n; u.focT = 0; this.events.push({ t: 'buendeln', id: u.id, sec: n }); } }
  /** nächste Salve der Hauptkanonen mit voller Ladung: dauert acht Sekunden, trifft doppelt so hart */
  load(us: Unit[]): void { for (const u of us) if (u.cls.bow && !u.sys.bug?.out && !u.charge) { u.heavy = true; u.use.bug = true; } }
  canLoad(u: Unit): boolean { return !!u.cls.bow && !u.sys.bug?.out && !u.charge && !u.heavy && u.target != null; }
  /** kurzer Schub quer zur Schussbahn. Hilft erst, wenn der Gegner sein Ziel schon festgelegt hat */
  evade(us: Unit[]): void {
    for (const u of us) {
      if (u.dashCd > 0 || u.dead || !u.cls.v || u.sys.antrieb?.out) continue; const q = this.aimed(u) ?? this.nearest(u), g = q?.charge?.at ?? u, a = q ? Math.atan2(g.y - q.y, g.x - q.x) + Math.PI / 2 : u.ang + Math.PI / 2, nx = Math.cos(a), ny = Math.sin(a), off = (u.x - g.x) * nx + (u.y - g.y) * ny, lat = u.vx * nx + u.vy * ny;
      let s = Math.abs(off) > u.cls.L * 0.3 ? Math.sign(off) : Math.abs(lat) > 12 ? -Math.sign(lat) : u.turnDir; const M = this.moon, x = u.x + nx * s * 1200, y = u.y + ny * s * 1200; if ((M && Math.hypot(x - M.x, y - M.y) < M.r + 500) || Math.max(Math.abs(x), Math.abs(y)) > this.H) s = -s;
      u.dash = DASH.t; u.dashCd = DASH.cd * u.mod.dash; u.dashA = wrap(a + (s < 0 ? Math.PI : 0)); this.events.push({ t: 'ausweichen', id: u.id });
    }
  }
  /** Schiff, das gerade eine Salve auf dieses Schiff lädt */
  aimed(u: Unit): Unit | null { let b: Unit | null = null; for (const q of this.units) if (q.charge && !q.dead && q.target === u.id && q.side !== u.side && (!b || (q.charge.at && !b.charge!.at))) b = q; return b; }
  private nearest(u: Unit): Unit | null { let b: Unit | null = null, bd = 12000; for (const q of this.units) { if (q.side === u.side || q.side === 'frei' || q.dead || q.gone || q.beaten || !armed(q)) continue; const d = dist(q, u); if (d < bd) { bd = d; b = q; } } return b; }
  /** anhalten: gegen die Fahrt schieben, bis das Schiff steht */
  brake(us: Unit[]): void { this.leave(us); for (const u of us) { u.to = null; u.route = []; u.man = 'kurs'; if (!u.lever) u.lever = 1; } }
  /** Angriff abbrechen: kein Ziel mehr, bis wieder eines befohlen wird */
  cease(us: Unit[]): void { this.leave(us); for (const u of us) { u.target = null; u.aim = null; u.hold = true; if (u.man !== 'kurs' && u.man !== 'ab') this.halt([u]); } }
  manoeuvre(us: Unit[], m: Man): void { this.leave(us); for (const u of us) { u.man = m; u.pace = 1e9; if (m !== 'kurs') { u.to = null; u.route = []; if (u.lever < 2) u.lever = 2; if (m === 'ab' || m === 'heck') u.lever = 3; } } }
  scan(u: Unit): boolean { if (u.scanCd > 0 || this.outcome || u.dead) return false; u.scanCd = SCAN_CD; u.scanLoud = SCAN_LOUD; this.scans++; this.waves.push({ x: u.x, y: u.y, r: 0, max: SCAN_R, own: true, by: u.id, done: new Set() }); this.events.push({ t: 'scan', id: u.id }); return true; }
  /** Sonde: treibt voraus, fängt Signale auf und sendet selbst keines */
  probe(u: Unit, to?: P2): boolean { if (!this.probesLeft || this.outcome) return false; const g = to ?? u.to, a = g ? Math.atan2(g.y - u.y, g.x - u.x) : u.ang; this.probesLeft--; this.probes.push({ x: u.x, y: u.y, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, t: 0 }); this.events.push({ t: 'sonde', id: u.id }); return true; }
  /** Täuschkörper: fährt in diese Richtung und klingt wie ein großes Schiff */
  decoy(u: Unit, to?: P2): boolean {
    if (!this.decoysLeft || this.outcome) return false; const g = to ?? u.to, a = g ? Math.atan2(g.y - u.y, g.x - u.x) : u.ang; this.decoysLeft--;
    const q = this.add('koeder', 'own', 'Täuschkörper', u.x, u.y, { ang: a, lever: 3, life: 100 }); q.vx = Math.cos(a) * 60; q.vy = Math.sin(a) * 60; q.to = { x: u.x + Math.cos(a) * 60000, y: u.y + Math.sin(a) * 60000 }; this.events.push({ t: 'koeder', id: u.id }); return true;
  }
  /** Torpedos sind leise: Wer sie aus der Tarnfahrt startet, verrät sich nicht */
  canTorp(u: Unit): boolean { const c = u.target == null ? null : this.contacts.get(u.target), T = this.get(u.target); return !u.dead && u.torps > 0 && u.torpCd <= 0 && !!c && !!T && !T.beaten && !T.dead && c.k >= 2 && c.err < 1500 && dist(u, c) < TORP.range * 0.8; }
  torpedo(u: Unit): boolean {
    if (u.torps <= 0 || u.torpCd > 0 || u.target == null || (u.side === 'own' && !this.canTorp(u))) return false;
    const small = u.cls.id === 'staffel', n = small ? Math.min(u.n, u.torps) : Math.min(2, u.torps); u.torps -= n; u.torpCd = TORP.reload;
    for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * (small ? 90 : 50), a = u.ang + (i - (n - 1) / 2) * 0.12; this.torps.push({ id: this.ids++, x: u.x + Math.cos(u.ang) * u.cls.L * 0.4 - Math.sin(u.ang) * s, y: u.y + Math.sin(u.ang) * u.cls.L * 0.4 + Math.cos(u.ang) * s, ang: a, v: Math.max(80, speedOf(u) * 0.7), side: u.side, from: u.id, tgt: u.target, hp: TORP.hp * (small ? 0.7 : 1), left: TORP.range, dmg: TORP.dmg * (small ? 0.42 : 1) * (u.side === 'heg' ? this.LV.dmg : 1), gone: false, seen: u.side === 'own', small, sneak: this.naive(u.target) }); }
    this.events.push({ t: 'torpstart', id: u.id, n }); if (u.side === 'own') this.fired = true; return true;
  }

  /** ahnt dieses Schiff noch nichts? */
  naive(id: number | null): boolean { const T = this.get(id); return !!T && T.side === 'heg' && !T.alerted && T.ready < 1 && !T.mute && T.cls.id !== 'staffel' && T.cls.id !== 'depot' && T.cls.id !== 'boje'; }

  // ---------- Ablauf ----------

  update(dt: number): void {
    if (this.outcome || this.question) return;
    this.t += dt; this.storm = Math.max(0, this.storm - dt); this.drift(dt);
    for (const u of this.units) {
      if (u.dead) { u.deadT += dt; u.x += u.vx * dt; u.y += u.vy * dt; const k = Math.min(1, dt / 40); u.vx -= u.vx * k; u.vy -= u.vy * k; continue; } if (u.gone) continue;
      this.tickUnit(u, dt); if (u.dead || u.gone) continue; if (u.side === 'heg' && !u.beaten) { this.think(u, dt); if (u.gone) continue; } this.move(u, dt);
      if (armed(u) && !u.beaten) this.weapons(u, dt);
    }
    this.apart(dt); this.moveShells(dt); this.moveTorps(dt); this.notice(dt);
    for (const q of this.probes) { q.t += dt; if (q.t < 32) { q.x += q.vx * dt; q.y += q.vy * dt; const M = this.moon; if (M && dist(q, M) < M.r + 100) q.t = 32; } } this.probes = this.probes.filter((q) => q.t < 480);
    this.moveWaves(dt); this.listen(dt); this.strikes(); this.mission.tick(this, dt); this.regie.tick(dt);
    if (!this.outcome && !this.units.some((u) => u.side === 'own' && !u.dead && armed(u))) this.end(false, 'verloren');
  }
  /** Felder und Wolken treiben; am Rand des Raums und vor dem Mond kehren sie um */
  private drift(dt: number): void { const M = this.moon; for (const z of this.zones) { if (!z.vx && !z.vy) continue; z.x += z.vx * dt; z.y += z.vy * dt; const L = this.H * 0.92; if (Math.abs(z.x) > L && z.x * z.vx > 0) z.vx = -z.vx; if (Math.abs(z.y) > L && z.y * z.vy > 0) z.vy = -z.vy; if (M) { const nx = z.x - M.x, ny = z.y - M.y, d = Math.hypot(nx, ny), v = z.vx * nx + z.vy * ny; if (d < M.r + z.r * 0.7 && v < 0) { z.vx -= (2 * v * nx) / (d * d); z.vy -= (2 * v * ny) / (d * d); } } } }
  /** Feld oder Wolke, mit der ein stehendes Schiff mittreibt */
  private carry(u: Unit): { vx: number; vy: number } { return this.zoneAt(u) ?? { vx: 0, vy: 0 }; }
  private tickUnit(u: Unit, dt: number): void {
    const own = u.side === 'own', E = EN[u.energy]; u.lureT = Math.max(0, u.lureT - dt); u.life += u.cls.id === 'koeder' ? -dt : dt; if (u.cls.id === 'koeder' && u.life <= 0) { u.gone = true; return; }
    u.scanCd = Math.max(0, u.scanCd - dt); u.scanLoud = Math.max(0, u.scanLoud - dt); u.bang = Math.max(0, u.bang - dt); u.flash = Math.max(0, u.flash - dt); u.torpCd = Math.max(0, u.torpCd - dt); u.knock -= dt; u.dash = Math.max(0, u.dash - dt); u.dashCd = Math.max(0, u.dashCd - dt);
    u.shock = Math.max(0, u.shock - dt); u.over = Math.max(0, u.over - dt); u.focT = Math.min(1, u.focT + dt / FOC.sec); if (u.foc != null && (!u.battle || u.sys.schild?.out)) { u.foc = null; u.focT = 1; }
    const was = u.ready; u.ready = clamp(u.ready + (u.battle ? (u.shock > 0 ? 0 : dt) : -dt * 1.6) / READY_T, 0, 1); if (!own) u.alerted = u.ready >= 1 || (u.alerted && (u.battle || u.ready > 0 || u.shock > 0)); u.swing -= dt; if (own && was < 1 && u.ready >= 1) this.events.push({ t: 'bereit', id: u.id }); if (own && was > 0 && u.ready <= 0) this.events.push({ t: 'tarn', id: u.id });
    // Schilde: beim Hochfahren schneller Aufbau, danach nur auf Seiten, die Ruhe haben
    const gen = u.sys.schild, g = !gen ? 1 : gen.out ? 0 : 0.4 + 0.6 * (gen.hp / gen.max), cloud = this.zoneAt(u)?.kind === 'wolke' ? 0.35 : 1; let full = true;
    for (let i = 0; i < 4; i++) { u.calm[i] += dt; if (u.battle) { const quick = u.boost && u.ready > 0.3, B = u.foc != null, rest = B ? u.calm[u.foc!] : u.calm[i]; if (u.shield[i] < u.shMax - 0.5) full = false; if (u.over > 0 || u.shock > 0) continue; if (quick || rest > 8) u.shield[i] = Math.min(u.shMax, u.shield[i] + (quick ? u.shMax / 11 : u.cls.regen * E.sh * cloud * (B ? FOC.regen : 1)) * g * dt * (quick && u.calm[i] < 3 ? 0.3 : 1)); } else if (own || u.mood !== 'kampf') { const goal = own ? 0 : u.shMax * 0.3; u.shield[i] += (goal - u.shield[i]) * Math.min(1, dt / 2.5); } }
    if (own && u.battle && armed(u)) this.pickTarget(u);
    if (u.boost && (full || (u.ready >= 1 && Math.min(...u.calm) < 3))) u.boost = false;
    // Trupps: löschen und reparieren
    if (u.fires) { u.hull -= u.hullMax * 0.0011 * u.fires * dt; u.fireT += dt * u.mod.fire * u.cls.crews * (u.focus === 'feuer' ? 2.6 : u.focus ? 0.5 : 1.2); if (u.fireT > 15) { u.fireT = 0; u.fires--; this.events.push({ t: 'geloescht', id: u.id }); } if (u.hull <= 0) { this.kill(u, null); return; } }
    if (u.cls.crews) { const L = (Object.keys(u.sys) as SysId[]).filter((s) => u.sys[s]!.hp < u.sys[s]!.max * (this.hunted ? 0.7 : 1)); const f = u.focus && u.focus !== 'feuer' && L.includes(u.focus) ? u.focus : L.sort((a, b) => u.sys[a]!.hp / u.sys[a]!.max - u.sys[b]!.hp / u.sys[b]!.max)[0]; if (f) { const p = u.sys[f]!; p.hp += p.max * 0.0075 * (0.6 + 0.4 * u.cls.crews) * (u.focus === f ? 2.2 : 1) * (own ? 1 : 0.75) * dt; if (p.out && p.hp > p.max * 0.35) { p.out = false; this.events.push({ t: 'heil', id: u.id, sys: f }); } } }
  }
  /** Ziel erledigt: Die Geschütze nehmen von selbst den nächsten Gegner, der angreift; ist keiner da, hält das Schiff */
  private pickTarget(u: Unit): void {
    const T = this.get(u.target); if (T && !T.dead && !T.gone && !T.beaten) return; if (T) { u.target = null; u.aim = null; } if (u.hold || !u.fire) return;
    let b: Unit | null = null, bd = this.reach(u) * 1.25; for (const c of this.contacts.values()) { const q = this.get(c.id); if (!q || q.side !== 'heg' || q.dead || q.gone || q.beaten || q.mute || !c.now || c.k < 2 || !armed(q) || q.cls.id === 'staffel') continue; const d = dist(u, c) * (q.mood === 'kampf' ? 1 : 1.6); if (d < bd) { bd = d; b = q; } }
    if (b) { u.target = b.id; if (T) this.events.push({ t: 'neuziel', id: u.id, to: b.id }); } else if (T && u.man !== 'kurs' && u.man !== 'ab') { u.man = 'kurs'; u.to = null; u.lever = 1; }
  }
  /** wie schnell das Schiff gerade kann (Schaden, Energie) */
  vmax(u: Unit): number { const a = u.sys.antrieb, k = !a ? 1 : a.out ? 0.22 : 0.55 + 0.45 * (a.hp / a.max); return u.cls.v * k * EN[u.energy].v; }
  private move(u: Unit, dt: number): void {
    const c = u.cls, V = this.vmax(u); if (!c.v) return; u.t += dt;
    if (u.beaten === 'ergeben') { u.thr = Math.max(0, u.thr - dt / 3); const k = Math.min(1, dt / 14); u.vx -= u.vx * k; u.vy -= u.vy * k; u.x += u.vx * dt; u.y += u.vy * dt; return; }
    // Wegpunkt erreicht: ohne anzuhalten zum nächsten
    // gezeichnete Route: jeden Punkt abhaken, der erreicht oder schon überholt ist
    for (let k = 0; k < 6 && u.to?.line && u.route.length; k++) { const w = u.to, q = u.route[0], e = dist(u, w); if (e > 160 + speedOf(u) * 0.9 && !(e < 1300 && (w.x - u.x) * (q.x - w.x) + (w.y - u.y) * (q.y - w.y) < 0)) break; u.to = u.route.shift()!; if (w.n != null) this.reached(u, w); }
    if (u.to && !(u.to.line && u.route.length) && (u.route.length || u.to.n != null)) {
      // mit Befehlen gilt ein Punkt auch dann als erreicht, wenn das Schiff ohne Antrieb seitlich daran vorbeitreibt
      const w = u.to, d = dist(u, w), more = u.route.length > 0, past = w.n != null && !u.lever && d < 2600 && speedOf(u) > 3 && (w.x - u.x) * u.vx + (w.y - u.y) * u.vy < 0;
      if (past || d < 420 + speedOf(u) * 2) { if (more) u.to = u.route.shift()!; if (w.n != null) this.reached(u, w); }
    }
    const G = u.man !== 'kurs' ? this.guess(u, u.target) ?? this.menace(u) : null;
    u.thr += clamp(THR[u.lever] - u.thr, -dt / 2.5, dt / 2);
    const acc = (c.v / c.acc) * (u.sys.antrieb?.out ? 0.35 : 1) * EN[u.energy].acc, turn = c.turn * EN[u.energy].turn * (u.sys.antrieb?.out ? 0.45 : 1);
    let wx = 0, wy = 0, want = u.ang, drive = u.lever > 0;
    if (G) {
      const a = Math.atan2(G.y - u.y, G.x - u.x), d = dist(u, G), top = V * THR[u.lever];
      if (u.man === 'ab') { const z = this.away(u, a); wx = Math.cos(z) * top; wy = Math.sin(z) * top; want = z; }
      else if (u.man === 'heck') {
        // hinter das Heck setzen und dort bleiben; auf dem Weg dorthin Abstand halten
        const T = this.get(u.target), h = (u.side === 'own' ? this.contacts.get(u.target ?? -1)?.ang : T?.ang) ?? 0, R = (T?.cls.L ?? 600) * 0.5 + c.L * 0.5 + 620, tail = h + Math.PI, me = a + Math.PI, off = wrap(tail - me), there = Math.abs(off) < 0.5, step = me + clamp(off, -0.6, 0.6), rr = there ? R : Math.max(R + 700 * Math.min(1, Math.abs(off)), Math.min(d, R + 2600)), gx = G.x + Math.cos(step) * rr - u.x, gy = G.y + Math.sin(step) * rr - u.y, gd = Math.hypot(gx, gy) || 1, v = Math.min(V, gd / 3.5);
        wx = (gx / gd) * v + (T?.vx ?? 0) * (there ? 1 : 0.5); wy = (gy / gd) * v + (T?.vy ?? 0) * (there ? 1 : 0.5); want = there && d < R * 2 ? a : Math.atan2(wy, wx);
      }
      else if (u.man === 'bug') { const k = clamp((d - u.dist) / 1100, -0.45, 1), s = Math.abs(k) < 0.25 ? 0.22 * u.turnDir : 0.12 * u.turnDir; wx = (Math.cos(a) * k - Math.sin(a) * s) * top; wy = (Math.sin(a) * k + Math.cos(a) * s) * top; want = a; }
      else { const q = clamp((d - u.dist) / 1600, -0.8, 1), b = a + (Math.PI / 2 - 0.35 * Math.max(0, q) - 0.6 * q * (Math.abs(q) > 0.2 ? 1 : 0.4)) * u.turnDir; wx = Math.cos(b) * top; wy = Math.sin(b) * top; want = b; }
      // nicht in den Mond und nicht aus dem Raum
      const M = this.moon; if (M && dist(u, M) < M.r + 1500) { const n = Math.atan2(u.y - M.y, u.x - M.x); wx += Math.cos(n) * top; wy += Math.sin(n) * top; if (u.man === 'breit') u.turnDir = Math.sin(n - a) * u.turnDir > 0 ? u.turnDir : (-u.turnDir as 1 | -1); }
      if (u.side === 'own') for (const k of ['x', 'y'] as const) if (Math.abs(u[k]) > this.H * 0.97 && u.man === 'breit' && Math.sign(u[k]) * (k === 'x' ? wx : wy) > 0) u.turnDir = -u.turnDir as 1 | -1;
    } else if (u.to && drive) {
      let g: P2 = u.to; const M = this.moon, line = !!u.to.line; let left = dist(u, u.to), lim = 1e9; if (line) {
        // auf ein Stück voraus zielen, damit das Schiff die Kurve rund fährt, und vor engen Kurven langsamer werden
        let ahead = clamp(speedOf(u) * 2.8, 260, 1000) - left; for (let i = 0; i < u.route.length && ahead > 0; i++) { const q = u.route[i], a = i ? u.route[i - 1] : u.to, e = dist(a, q); g = { x: a.x + ((q.x - a.x) * Math.min(ahead, e)) / (e || 1), y: a.y + ((q.y - a.y) * Math.min(ahead, e)) / (e || 1) }; ahead -= e; }
        lim = curve([u, u.to, ...u.route.slice(0, 24)], acc, V)[0]; for (let i = 0; i < u.route.length; i++) left += dist(i ? u.route[i - 1] : u.to, u.route[i]);
      }
      if (M && this.crosses(u, line ? g : u.to, 450) && dist(u.to, M) >= M.r + 450) { const a = Math.atan2(u.y - M.y, u.x - M.x), b = wrap(Math.atan2(u.to.y - M.y, u.to.x - M.x) - a), k = a + Math.sign(b || 1) * Math.min(Math.abs(b), 0.75), R = Math.max(M.r + 1000, Math.min(dist(u, M), M.r + 2700)); g = { x: M.x + Math.cos(k) * R, y: M.y + Math.sin(k) * R }; }
      const d = dist(g, u) || 1, stop = (line || !u.route.length) && u.mood !== 'flucht' && u.mood !== 'faehrt', top = Math.min(Math.min(V, u.pace) * THR[u.lever], lim), v = stop ? Math.min(top, Math.sqrt(2 * acc * 0.4 * Math.max(0, left - 40))) : top; wx = ((g.x - u.x) / d) * v; wy = ((g.y - u.y) / d) * v; if (left > 70) want = Math.atan2(g.y - u.y, g.x - u.x);
      if (stop && left < 150 && speedOf(u) < 24) { u.to = null; if (u.side === 'own') { if (u.battle && u.target != null) u.man = 'bug'; else { const c4 = this.carry(u); u.lever = 0; u.vx = c4.vx; u.vy = c4.vy; } this.events.push({ t: 'da', id: u.id }); } }
    } else { drive = u.lever > 0 && !u.to; if (drive) { const c4 = this.carry(u); wx = c4.vx; wy = c4.vy; } }
    const dash = u.dash > 0 && !u.sys.antrieb?.out; if (dash) { wx = Math.cos(u.dashA) * V * 1.15; wy = Math.sin(u.dashA) * V * 1.15; drive = true; u.thr = 1; }
    const w = wrap(want - u.ang), was = u.ang; if (u.lever > 0 || u.battle) u.ang = wrap(u.ang + clamp(w, -turn * dt, turn * dt)); void was;
    if (drive) {
      // Schub wirkt nach vorn voll, quer und zurück schwächer
      const ex = wx - u.vx, ey = wy - u.vy, e = Math.hypot(ex, ey), f = dash ? DASH.k : 0.45 + 0.55 * Math.max(0, e ? (ex * Math.cos(u.ang) + ey * Math.sin(u.ang)) / e : 1), k = e ? Math.min(1, (acc * f * dt) / e) : 0; u.vx += ex * k; u.vy += ey * k;
      if (!u.to && !G && u.side === 'own' && !dash) { const c4 = this.carry(u); if (Math.hypot(u.vx - c4.vx, u.vy - c4.vy) < 4) { u.vx = c4.vx; u.vy = c4.vy; u.lever = 0; } }
    } else if (u.side !== 'own') { const k = Math.min(1, dt / 12); u.vx -= u.vx * k; u.vy -= u.vy * k; }
    u.x += u.vx * dt; u.y += u.vy * dt;
    const M = this.moon; if (M && c.id !== 'staffel') { const d = dist(u, M), R = M.r + 160 + c.L * 0.2; if (d < R) { const nx = (u.x - M.x) / d, ny = (u.y - M.y) / d, vn = u.vx * nx + u.vy * ny; u.x = M.x + nx * R; u.y = M.y + ny * R; if (vn < 0) { u.vx -= vn * nx; u.vy -= vn * ny; } if (u.side === 'own' && this.t - this.moonSaid > 20) { this.moonSaid = this.t; u.bang = Math.max(u.bang, 3); this.events.push({ t: 'mond', id: u.id }); } } }
    if (u.side === 'own' && c.id !== 'koeder') {
      for (const k of ['x', 'y'] as const) if (Math.abs(u[k]) > this.H) { u[k] = Math.sign(u[k]) * this.H; if (k === 'x') u.vx = 0; else u.vy = 0; }
      // im Asteroidenfeld schlagen bei schneller Fahrt Brocken an den Rumpf: das hört man weit
      const v = speedOf(u); if (this.zoneAt(u)?.kind === 'feld' && v > c.v * 0.7 && u.knock <= 0 && this.r() < dt * 0.12 * (v / c.v)) { u.knock = 11; this.knocks++; u.bang = 5; u.hull = Math.max(u.hullMax * 0.2, u.hull - u.hullMax * (0.01 + 0.012 * (v / c.v))); this.events.push({ t: 'stein', id: u.id }); }
    }
  }
  /** Richtung vom Gegner weg, möglichst in Deckung */
  private away(u: Unit, a: number): number { let best = a + Math.PI, bs = -9; for (const z of this.zones) { if (z.kind === 'mond') continue; const d = dist(u, z), b = Math.atan2(z.y - u.y, z.x - u.x), k = -Math.cos(b - a) + (d < z.r ? 1.2 : 1) - d / 16000; if (d < 15000 && k > 0.4 && k > bs) { bs = k; best = d < z.r * 0.4 ? best : b; } } const x = u.x + Math.cos(best) * 3000, y = u.y + Math.sin(best) * 3000; return Math.abs(x) > this.H || Math.abs(y) > this.H ? Math.atan2(-u.y, -u.x) * 0.5 + best * 0.5 : best; }
  /** nächster bekannter Gegner, falls kein Ziel befohlen ist */
  private menace(u: Unit): P2 | null { let b: P2 | null = null, bd = 22000; for (const c of this.contacts.values()) { const q = this.get(c.id); if (u.side !== 'own' || !q || q.side !== 'heg' || q.beaten || q.dead || !armed(q)) continue; const d = dist(u, c); if (d < bd) { bd = d; b = c; } } return b; }
  private apart(dt: number): void { const L = this.units.filter((u) => !u.dead && !u.gone && u.cls.v && u.cls.id !== 'staffel' && u.cls.id !== 'koeder'); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.mood === 'tankt' && b.mood === 'tankt') continue; const R = (a.cls.L + b.cls.L) * 0.42, d = dist(a, b); if (d < R && d > 1) { const k = ((R - d) / R) * 60 * dt, nx = (a.x - b.x) / d, ny = (a.y - b.y) / d, wa = b.cls.L / (a.cls.L + b.cls.L); a.x += nx * k * wa * 2; a.y += ny * k * wa * 2; b.x -= nx * k * (1 - wa) * 2; b.y -= ny * k * (1 - wa) * 2; } } }

  // ---------- Waffen ----------

  private lead(u: Unit, T: { x: number; y: number; vx: number; vy: number }, v: number): { x: number; y: number; t: number } { let t = dist(u, T) / v; for (let i = 0; i < 3; i++) t = Math.hypot(T.x + (T.vx - u.vx * 0) * t - u.x, T.y + T.vy * t - u.y) / v; return { x: T.x + T.vx * t, y: T.y + T.vy * t, t }; }
  private gauss(): number { return (this.r() + this.r() + this.r() - 1.5) * 0.82; }
  private shoot(u: Unit, from: P2, a: number, g: { v: number; dmg: number; spread: number; range: number; color: string }, o: { big: number; bow: boolean; n: number; q: number; pd: number | null; tgt: number | null }): void {
    const own = u.side === 'own', b = a + this.gauss() * g.spread * 3.3 * o.q * u.mod.aim, v = g.v * (0.99 + this.r() * 0.02), f = own ? 1 : this.LV.dmg;
    this.shells.push({ id: this.ids++, x: from.x, y: from.y, px: from.x, py: from.y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, dmg: g.dmg * 1.3 * f * (0.85 + this.r() * 0.3), left: g.range * 1.25, from: u.id, side: u.side, color: g.color, big: o.big, pd: o.pd, ok: this.r() < 0.34, aim: u.target === o.tgt ? u.aim : null, tgt: o.tgt, sneak: own && this.naive(o.tgt) });
    u.flash = Math.max(u.flash, o.pd != null ? 1.2 : 4.5); if (own && o.pd == null) { this.shots++; this.fired = true; } this.events.push({ t: 'schuss', id: u.id, x: from.x, y: from.y, a: b, big: o.big, color: g.color, bow: o.bow, n: o.n, pd: o.pd != null });
  }
  private weapons(u: Unit, dt: number): void {
    if (u.cls.id === 'staffel') return;
    const live = u.ready >= 1, re = EN[u.energy].re * u.mod.re, T = live && u.fire ? this.sight(u, u.target) : null, d = T ? dist(u, T) : 1e9, free = T ? this.los(u, T) : false;
    // Hauptkanonen im Bug
    const B = u.cls.bow, w = u.bow;
    if (B) {
      const hurt = u.sys.bug ? (u.sys.bug.out ? 99 : 1.6 - 0.6 * (u.sys.bug.hp / u.sys.bug.max)) : 1; w.cd -= dt / (re * Math.min(hurt, 1.6));
      if (w.left > 0) { w.gap -= dt; if (w.gap <= 0) { w.gap = B.gap; w.left--; const i = w.n++ % B.at.length, [su, sv] = B.at[i], p = spot(u, su, sv), L = T ? this.lead(u, T, B.v) : null, a = L ? u.ang + clamp(wrap(Math.atan2(L.y - p.y, L.x - p.x) - u.ang), -B.arc, B.arc) : u.ang; this.shoot(u, p, a, B, { big: B.dmg, bow: true, n: i, q: T?.q ?? 1.5, pd: null, tgt: T?.id ?? null }); } }
      else if (u.charge) this.charging(u, T, d, free, B, dt);
      else if (u.use.bug && hurt < 90 && w.cd <= 0) {
        const L = T && free && d < B.range ? this.lead(u, T, B.v) : null, on = !!L && Math.abs(wrap(Math.atan2(L.y - u.y, L.x - u.x) - u.ang)) < B.arc * 0.8;
        if (u.heavy ? live && this.guess(u, u.target) : u.cls.salvo && on) this.ignite(u); else if (on) { w.left = B.n; w.gap = 0; w.cd = B.reload; }
      }
    } else if (u.cls.salvo?.xl) {
      // Drillingstürme laden gemeinsam
      const g = GUNS4.xl; w.cd -= dt / re; if (u.charge) this.charging(u, T, d, free, null, dt);
      else if (T && free && live && w.cd <= 0 && d < g.range && d > XL_MIN && !u.sys.bug?.out) this.ignite(u);
    }
    // Türme: erst anfliegende Torpedos, dann das befohlene Ziel, sonst was in Reichweite ist
    for (let i = 0; i < u.mounts.length; i++) {
      const D = u.cls.mounts[i], m = u.mounts[i], g = GUNS4[D.size], sy = u.sys[D.sys], out = !!sy?.out, trio = D.size === 'xl' && !!u.cls.salvo?.xl; m.cd -= dt / (re * (u.side === 'own' && u.man === 'breit' ? BREIT : 1) * (sy && !out ? 1.5 - 0.5 * (sy.hp / sy.max) : 1)); m.rec = Math.max(0, m.rec - dt * 3); if (!live || out || m.off) continue;
      const p = spot(u, D.u, D.v); let A: { a: number; pd: number | null; q: number; id: number | null } | null = null;
      if (D.size === 's' || D.size === 'm') { let bd = 2500; for (const k of this.torps) { if (k.side === u.side || k.gone) continue; const e = dist(k, p); if (e < bd) { const L = this.lead({ ...u, x: p.x, y: p.y }, { x: k.x, y: k.y, vx: Math.cos(k.ang) * k.v, vy: Math.sin(k.ang) * k.v }, g.v), a = Math.atan2(L.y - p.y, L.x - p.x); if (Math.abs(wrap(a - u.ang - D.c)) < D.arc + 0.6) { bd = e; A = { a, pd: k.id, q: 0.4, id: null }; } } } }
      if (trio) { const L = u.charge?.at ?? (T ? this.lead(u, T, g.v) : null), a = L ? Math.atan2(L.y - p.y, L.x - p.x) : 0; if (L && Math.abs(wrap(a - u.ang - D.c)) < D.arc) A = { a, pd: null, q: 0.8, id: T?.id ?? u.target }; }
      else if (!A && u.fire && u.use.tur) {
        const X = (k: ReturnType<Sim['sight']>): boolean => { if (!k || dist(p, k) > g.range || !this.los(p, k)) return false; const L = this.lead({ ...u, x: p.x, y: p.y }, k, g.v), a = Math.atan2(L.y - p.y, L.x - p.x); if (Math.abs(wrap(a - u.ang - D.c)) >= D.arc) return false; A = { a, pd: null, q: k.q, id: k.id }; return true; };
        if (!X(T)) { let bd = g.range; let best: ReturnType<Sim['sight']> = null; for (const q of this.units) { if (q.dead || q.gone || q.beaten || q.side === u.side || q.side === 'frei' || q.mute || q.id === u.target) continue; const e = dist(q, p); if (e < bd) { const k = this.sight(u, q.id); if (k) { bd = e; best = k; } } } X(best); }
      }
      const goal = A ? wrap((A as { a: number }).a - u.ang) : D.c * 0.7; m.goal = goal; const cw = wrap(goal - m.ang); m.ang = wrap(m.ang + clamp(cw, -g.turn * dt, g.turn * dt));
      if (m.left > 0) { m.gap -= dt; if (m.gap <= 0) { m.gap = 0.09; m.left--; const s = (m.left - (g.n - 1) / 2) * D.r * 0.5, S = u.cls.L / (2 * u.cls.hl), b = u.ang + m.ang, tip = D.belly ? bisZumRand(D.belly, D.u, D.v, Math.sin(m.ang), -Math.cos(m.ang)) : D.tip, q = { x: p.x + Math.cos(b) * tip * S - Math.sin(b) * s * S, y: p.y + Math.sin(b) * tip * S + Math.cos(b) * s * S }; m.rec = 1; const K = A as { a: number; pd: number | null; q: number; id: number | null } | null; this.shoot(u, q, K && Math.abs(wrap(K.a - b)) < 0.2 ? K.a : b, trio ? { ...g, dmg: g.dmg * u.cls.salvo!.k } : g, { big: g.dmg * (trio ? 1.5 : 1), bow: false, n: i, q: K?.q ?? 1.4, pd: K?.pd ?? null, tgt: K?.id ?? null }); } }
      else if (trio ? u.volley && A && Math.abs(cw) < 0.12 && m.cd <= 0 : A && m.cd <= 0 && Math.abs(cw) < 0.06) { m.left = g.n; m.gap = 0; m.cd = trio ? 6 : g.reload * (0.92 + this.r() * 0.16) * ((A as { pd: number | null }).pd != null ? 0.55 : 1); }
    }
  }
  /** Rohre beginnen sichtbar zu laden */
  private ignite(u: Unit): void { const S = u.cls.salvo, own = u.side === 'own'; u.charge = { t: 0, max: own ? HEAVY.sec : S!.sec, at: null, hurt: 0, k: own ? HEAVY.k : S!.k }; u.volley = false; this.events.push({ t: 'laden', id: u.id, sec: u.charge.max, tgt: u.target ?? -1 }); }
  private charging(u: Unit, T: ReturnType<Sim['sight']>, d: number, free: boolean, B: BowDef | null, dt: number): void {
    const C = u.charge!, own = u.side === 'own', v = B?.v ?? GUNS4.xl.v, range = B?.range ?? GUNS4.xl.range, w = u.bow;
    if (u.sys.bug?.out || u.ready < 1 || (own && (u.target == null || !u.use.bug)) || (!own && !C.at && !T)) { this.fizzle(u, false); return; }
    C.t += dt; C.hurt = Math.max(0, C.hurt - dt * (u.sys.bug?.max ?? 0) * 0.012);
    // die Hegemonie legt den Zielpunkt früh fest: Wer danach Kurs oder Fahrt ändert, ist beim Einschlag woanders
    if (!own && !C.at && T && C.t >= C.max * HEAVY.lock) { const rest = C.max - C.t, L = this.lead(u, { ...T, x: T.x + T.vx * rest, y: T.y + T.vy * rest }, v); C.at = { x: L.x, y: L.y }; }
    if (C.t < C.max) return;
    if (B) {
      const L = own ? (T && free && d < B.range ? this.lead(u, T, B.v) : null) : C.at; if (!L) return; if (Math.abs(wrap(Math.atan2(L.y - u.y, L.x - u.x) - u.ang)) > B.arc * 0.8) { if (!own && C.t > C.max + 4) this.fizzle(u, false); return; }
      const n = B.at.length; for (let i = 0; i < B.n; i++) { const [su, sv] = B.at[i % n], p = spot(u, su, sv - Math.floor(i / n) * 0.03), a = u.ang + clamp(wrap(Math.atan2(L.y - p.y, L.x - p.x) - u.ang), -B.arc, B.arc); this.shoot(u, p, a, { ...B, dmg: B.dmg * C.k }, { big: B.dmg * C.k, bow: true, n: i % n, q: (T?.q ?? 1) * 0.7, pd: null, tgt: T?.id ?? u.target }); }
      w.n += B.n; w.cd = B.reload * (own ? HEAVY.re : 1); u.charge = null; u.heavy = false; this.events.push({ t: 'salve', id: u.id }); void range;
    } else {
      if (!u.volley) { u.volley = true; C.hurt = 0; for (let i = 0; i < u.mounts.length; i++) if (u.cls.mounts[i].size === 'xl') u.mounts[i].cd = 0; this.events.push({ t: 'salve', id: u.id }); }
      if (C.t > C.max + 2.2) { u.charge = null; u.volley = false; w.cd = GUNS4.xl.reload; }
    }
  }
  /** Ladung bricht ab; hit: durch Treffer */
  private fizzle(u: Unit, hit: boolean): void { u.charge = null; u.heavy = false; u.volley = false; u.bow.cd = Math.max(u.bow.cd, (u.cls.bow?.reload ?? GUNS4.xl.reload) * (hit ? 0.8 : 0.3)); if (hit) this.events.push({ t: 'gestoert', id: u.id }); }
  private moveShells(dt: number): void {
    for (const s of this.shells) {
      const v = Math.hypot(s.vx, s.vy); s.px = s.x; s.py = s.y; s.x += s.vx * dt; s.y += s.vy * dt; s.left -= v * dt;
      if (s.pd != null) { const k = this.torps.find((q) => q.id === s.pd); if (!k || k.gone) { if (s.left > 600) s.left = 600; } else if (dist(k, s) < v * dt + 60) { s.left = 0; if (s.ok || (this.get(s.from)?.guns4 ?? 1) > 1 && this.r() < 0.3) { k.hp -= 34; if (k.hp <= 0) { k.gone = true; this.events.push({ t: 'torptot', x: k.x, y: k.y }); } } } continue; }
      const M = this.moon; if (M && dist(s, M) < M.r) { s.left = 0; this.events.push({ t: 'felsen', x: s.x, y: s.y, big: s.big }); continue; }
      const z = this.zoneAt(s); if (z?.kind === 'feld' && this.r() < 1 - Math.exp(-(v * dt) / 11000)) { s.left = 0; this.events.push({ t: 'felsen', x: s.x, y: s.y, big: s.big }); continue; }
      const W = this.units.find((u) => this.hulk(u) && Math.abs(u.x - s.x) < u.cls.L && Math.abs(u.y - s.y) < u.cls.L && this.enters(u, s.px, s.py, s.x, s.y)); if (W && this.r() < 0.75) { s.left = 0; this.events.push({ t: 'felsen', x: s.x, y: s.y, big: s.big }); continue; }
      for (const u of this.units) {
        if (u.side === s.side || u.dead || u.gone || u.mute || (u.beaten === 'ergeben' && s.tgt !== u.id) || (u.side === 'frei' && s.tgt !== u.id) || Math.abs(u.x - s.x) > u.cls.L + v * dt || Math.abs(u.y - s.y) > u.cls.L + v * dt) continue;
        const q = this.enters(u, s.px, s.py, s.x, s.y); if (!q) continue; s.left = 0; if (s.side === 'own') this.hits++; this.hurt(u, s.dmg, q, Math.atan2(s.vy, s.vx), s.from, s.aim, false, s.sneak); break;
      }
    }
    this.shells = this.shells.filter((s) => s.left > 0);
  }
  /** erster Punkt, an dem eine Strecke den Rumpf trifft (Ellipse) */
  private enters(u: Unit, x0: number, y0: number, x1: number, y1: number): P2 | null {
    const c = Math.cos(u.ang), s = Math.sin(u.ang), A = u.cls.L * 0.5, B = u.cls.L * u.cls.w, f = (x: number, y: number): [number, number] => { const dx = x - u.x, dy = y - u.y; return [(dx * c + dy * s) / A, (-dx * s + dy * c) / B]; }, [ax, ay] = f(x0, y0), [bx, by] = f(x1, y1), dx = bx - ax, dy = by - ay, a = dx * dx + dy * dy, b = ax * dx + ay * dy, k = ax * ax + ay * ay - 1;
    if (k <= 0) return { x: x0, y: y0 }; const D = b * b - a * k; if (D < 0 || a === 0) return null; const t = (-b - Math.sqrt(D)) / a; return t < 0 || t > 1 ? null : { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t };
  }
  private hurt(u: Unit, dmg: number, at: P2, dir: number, by: number, aim: SysId | null, torp: boolean, sneak = false): void {
    const sec = secOf(u, at.x, at.y), F = this.get(by); u.calm[sec] = 0; if (F) { F.dealt += dmg; u.lastBy = by; } u.taken += dmg; if (torp) u.felt.torp += dmg; else if (sec === 2) u.felt.rear += dmg; if (sneak) u.felt.sneak++; if (this.firstBlood < 0) this.firstBlood = this.t;
    if (u.side === 'own' && !u.battle && armed(u)) { this.setBattle([u], true); if (F && !F.dead) u.target ??= F.id; }
    // Einschlag etwas im Rumpf statt am Rand, bei gezieltem Feuer nahe dem Bauteil
    const S = u.cls.L / (2 * u.cls.hl), c = Math.cos(u.ang), s = Math.sin(u.ang), dx = at.x - u.x, dy = at.y - u.y, deep = 0.25 + this.r() * 0.5; let su = ((-dx * s + dy * c) / S) * (1 - deep), sv = -((dx * c + dy * s) / S) * (1 - deep * 0.35);
    if (sneak && this.naive(u.id)) this.strike(u, aim);
    const left0 = this.soak(u, dmg, sec); let left = left0; if (u.charge && torp) { u.charge.hurt = 1e9; }
    if (left <= 0.5) { if (u.charge && torp && !u.volley) this.fizzle(u, true); this.events.push({ t: 'treffer', id: u.id, by, x: at.x, y: at.y, a: dir, dmg, shield: true, sec, u: 0.5 + ((-dx * s + dy * c) / S), v: 0.5 - (dx * c + dy * s) / S, torp }); return; }
    // Bug ist gepanzert, das Heck nicht
    left *= sec === 0 ? 0.78 : sec === 2 ? 1.35 : 1; const at4 = u.cls.at, aimed = !!aim && !!at4[aim] && this.r() < 0.55, keys = Object.keys(at4) as SysId[];
    if (aimed) { const L = u.cls.mods?.[aim!]?.map(([a, b]): [number, number] => [a, b]) ?? [at4[aim!]!], q = L[Math.floor(this.r() * L.length)]; su = q[0] - 0.5 + (this.r() - 0.5) * 0.06; sv = q[1] - 0.5 + (this.r() - 0.5) * 0.06; }
    const hit = aimed ? aim! : keys.length ? keys.reduce((b, k) => (Math.hypot(at4[k]![0] - 0.5 - su, at4[k]![1] - 0.5 - sv) < Math.hypot(at4[b]![0] - 0.5 - su, at4[b]![1] - 0.5 - sv) ? k : b)) : null, p = hit ? u.sys[hit] : null;
    if (p && hit && !p.out) { const bite = left * (aimed ? 0.75 : 0.36); p.hp -= bite; if (hit === 'bug' && u.charge && u.cls.folk !== 'xenon') u.charge.hurt += bite; if (p.hp <= 0) { p.hp = 0; p.out = true; this.events.push({ t: 'ausfall', id: u.id, sys: hit }); this.tear(u, hit); } }
    u.hull -= left * (aimed ? 0.75 : 1); if (u.charge && !u.volley && u.charge.hurt > (u.sys.bug?.max ?? 1e9) * 0.1) this.fizzle(u, true);
    this.events.push({ t: 'treffer', id: u.id, by, x: u.x + c * (-sv * S) - s * (su * S), y: u.y + s * (-sv * S) + c * (su * S), a: dir, dmg: left, shield: false, sec, u: 0.5 + su, v: 0.5 + sv, torp });
    if (u.cls.id === 'staffel') { const n = Math.max(0, Math.ceil((u.hull / u.hullMax) * 4)); if (n < u.n && n > 0) { u.n = n; u.torps = Math.min(u.torps, n); this.events.push({ t: 'bomber', id: u.id, n }); } }
    else if (u.cls.L > 300 && left > 18 && u.fires < 4 && this.r() < 0.1 + left / 900) { u.fires++; this.events.push({ t: 'feuer', id: u.id }); }
    if (u.hull <= 0) this.kill(u, by); else this.breaks(u);
  }
  /** Schild fängt ab, was er kann; zurück kommt, was den Rumpf trifft */
  private soak(u: Unit, dmg: number, sec: Sec): number {
    const load = EN[u.energy].abs * u.mod.abs, all = u.shield[0] + u.shield[1] + u.shield[2] + u.shield[3];
    if (u.foc != null && u.focT >= 1) {
      // gebündelt: Diese Seite zehrt von allen vier Vorräten, die anderen sind offen
      if (sec !== u.foc || all <= 0) return dmg; const k = load * FOC.abs, take = Math.min(all, dmg * k), f = (all - take) / all; for (let i = 0; i < 4; i++) u.shield[i] *= f;
      if (all - take <= u.shMax * 0.02) { u.shield.fill(0); u.foc = null; u.focT = 1; u.over = FOC.over * u.mod.over; u.boost = false; this.events.push({ t: 'kollaps', id: u.id }); } return dmg - take / k;
    }
    const sh = u.shield[sec], k = load * (u.focT < 1 ? 1.3 : 1); if (sh <= 0) return dmg; const take = Math.min(sh, dmg * k); u.shield[sec] = sh - take;
    if (u.shield[sec] <= 0.01) { u.shield[sec] = 0; if (dmg > 5 && (sh > u.shMax * 0.12 || dmg > u.shMax * 0.05)) this.events.push({ t: 'schildweg', id: u.id, sec }); } return dmg - take / k;
  }
  /** fällt eine Turmgruppe aus, reißt es einen ihrer Türme ganz ab; er kommt in diesem Einsatz nicht wieder. Der letzte bleibt immer stehen */
  private tear(u: Unit, s: SysId): void { if (s !== 'turmL' && s !== 'turmR') return; const L = u.mounts.map((_, i) => i).filter((i) => u.cls.mounts[i].sys === s && !u.mounts[i].off); if (L.length < 2) return; const i = L[Math.floor(this.r() * L.length)]; u.mounts[i].off = true; u.mounts[i].left = 0; this.events.push({ t: 'abriss', id: u.id, i }); }
  /** erster Treffer auf ein ahnungsloses Schiff: Das gewählte Bauteil fällt aus, die Besatzung braucht lange, bis sie kämpfen kann */
  private strike(u: Unit, aim: SysId | null): void { const s = aim && u.sys[aim] ? aim : u.sys.schild ? 'schild' : null, p = s ? u.sys[s]! : null; u.alerted = true; u.shock = SHOCK; if (p) { p.hp = 0; p.out = true; if (s) this.tear(u, s); } if (armed(u)) { u.battle = true; u.boost = true; } this.events.push({ t: 'ueberrascht', id: u.id, sys: s }); }
  /** angeschlagene Gegner geben auf oder fliehen; was genau, bestimmt die Klasse */
  private breaks(u: Unit): void {
    if (u.cls.folk === 'xenon' || u.cls.folk === 'khaak') return; if (u.side !== 'heg' || u.beaten || u.cls.id === 'staffel' || u.cls.id === 'boje' || u.cls.id === 'depot' || u.tag.includes('stur') || u.tag === 'senk') return; const h = u.hull / u.hullMax;
    if (u.cls.id === 'versorger') { if (h < 0.42 || (u.sys.antrieb?.out && h < 0.8)) this.yield4(u); return; }
    const run = u.cls.folk === 'pirat' ? 0.4 : u.habit === 'abstand' ? 0.45 : u.habit === 'draengt' ? 0.15 : 0.24; if ((h < 0.24 && u.sys.antrieb?.out) || h < 0.13) this.yield4(u); else if (h < run && u.mood !== 'flucht') { u.mood = 'flucht'; u.t = 0; this.events.push({ t: 'flucht', id: u.id }); }
  }
  private yield4(u: Unit): void { u.beaten = 'ergeben'; u.mood = 'ergeben'; u.lever = 0; u.battle = false; u.to = null; this.events.push({ t: 'ergeben', id: u.id }); }
  kill(u: Unit, by: number | null): void { if (u.dead) return; u.dead = true; u.hull = 0; u.beaten = 'zerstört'; u.vx *= 0.6; u.vy *= 0.6; if (u.side === 'own' && u.cls.id !== 'koeder') this.losses++; void by; this.events.push({ t: 'tot', id: u.id, x: u.x, y: u.y }); }
  private moveTorps(dt: number): void {
    for (const k of this.torps) {
      if (k.gone) continue; const T = this.get(k.tgt); k.v = Math.min(TORP.v, k.v + 60 * dt); k.left -= k.v * dt;
      if (k.side === 'own' && T?.side === 'heg' && T.cls.id !== 'koeder') { const L = this.units.find((u) => u.side === 'heg' && u.cls.id === 'koeder' && !u.gone && !u.dead && dist(u, k) < 1200); if (L && this.r() < dt * 0.25) { k.tgt = L.id; continue; } }
      if (T && !T.dead && !T.gone && !(T.beaten === 'ergeben')) {
        const d = dist(k, T), near = d < 3600, G = near || k.side === 'heg' ? T : this.contacts.get(T.id) ?? T, t = d / TORP.v, a = Math.atan2(G.y + T.vy * t * 0.8 - k.y, G.x + T.vx * t * 0.8 - k.x), hide = near && this.zoneAt(T)?.kind === 'wolke' ? 0.3 : 1; k.ang = wrap(k.ang + clamp(wrap(a - k.ang), -TORP.turn * hide * dt, TORP.turn * hide * dt));
        // der Gegner bemerkt anlaufende Torpedos spät und macht sich dann gefechtsbereit
        if (!k.seen && d < 9000 && k.side === 'heg') { k.seen = true; this.events.push({ t: 'torpwarn', id: T.id }); }
        if (k.side === 'own' && d < 3300 && !T.battle && armed(T) && T.side === 'heg') { T.battle = true; T.boost = true; if (T.mood !== 'kampf') { T.mood = 'horcht'; T.t = 0; T.lever = 2; T.to = { x: T.x + Math.cos(T.ang) * 3000, y: T.y + Math.sin(T.ang) * 3000 }; } }
      }
      const x0 = k.x, y0 = k.y; k.x += Math.cos(k.ang) * k.v * dt; k.y += Math.sin(k.ang) * k.v * dt; const M = this.moon; if (M && dist(k, M) < M.r) k.left = 0;
      if (k.left <= 0) { k.gone = true; this.events.push({ t: 'torptot', x: k.x, y: k.y }); continue; }
      for (const u of this.units) { if (u.side === k.side || u.dead || u.gone || u.mute || u.side === 'frei' || u.cls.id === 'staffel' || dist(u, k) > u.cls.L) continue; const q = this.enters(u, x0, y0, k.x, k.y); if (!q) continue; k.gone = true; if (k.side === 'own') this.hits++; this.events.push({ t: 'boom', x: q.x, y: q.y, big: k.small ? 1 : 1.8 }); this.hurt(u, k.dmg, q, k.ang, k.from, this.get(k.from)?.target === u.id ? this.get(k.from)!.aim : null, true, k.sneak); break; }
    }
    this.torps = this.torps.filter((k) => !k.gone);
  }

  // ---------- Bemerken und Lauschen ----------

  /** bemerkt die Hegemonie eines der eigenen Schiffe? */
  private notice(dt: number): void {
    const P = this.units.filter((u) => u.side === 'own' && !u.dead && !u.gone);
    for (const q of this.units) {
      if (q.side !== 'heg' || q.dead || q.gone || q.beaten || !q.cls.ear) continue; const keen = this.regie.ear(q);
      for (const p of P) {
        const d = this.way(q, p), was = q.aw.get(p.id) ?? 0, R = Math.max(this.seenR(p) * q.cls.ear * keen * (q.mood === 'tankt' || q.mood === 'dock' ? 0.75 : 1), p.flash > 0 && this.folk !== 'khaak' ? 13000 : 0, was >= 1 && q.ready >= 1 && p.cls.id !== 'koeder' ? this.reach(q) * 1.12 : 0) * (was >= 1 ? 1.2 : 1), h = d < R;
        const a = clamp(was + (h ? 0.09 + 0.5 * (1 - d / R) : was >= 1 ? -0.09 : -0.05) * (p.flash > 0 && h ? 4 : 1) * dt, 0, 1); q.aw.set(p.id, a); if (h) q.hears.add(p.id); else q.hears.delete(p.id);
        if (was < 0.4 && a >= 0.4 && !this.tracks.has(p.id) && p.cls.id !== 'koeder' && p.flash <= 0 && armed(q)) this.events.push({ t: 'aufmerksam', id: q.id, of: p.id, why: this.why(p) });
        if (a >= 1 && h) this.raise(q, p, this.why(p));
      }
    }
    for (const [id, k] of this.tracks) if (this.t - k.t > 150) this.tracks.delete(id);
  }
  /** sicher bemerkt: alle erfahren den Ort */
  private raise(q: Unit, p: Unit, why: string): void { const k = this.tracks.get(p.id); if ((!k || this.t - k.t > 25) && p.cls.id !== 'koeder') { this.alarms++; this.events.push({ t: 'alarm', id: q.id, of: p.id, why }); } this.tracks.set(p.id, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, t: this.t }); }
  private moveWaves(dt: number): void {
    for (const w of this.waves) {
      w.r += WAVE_V * dt;
      if (w.own) { for (const q of this.units) { const d = dist(q, w); if (q.side !== 'own' && !q.gone && !q.dead && !w.done.has(q.id) && d < w.r) { w.done.add(q.id); if (this.way(q, w) < w.max) this.learn(q, d < 11000 ? 4 : 3, 0); } } continue; }
      const q = this.get(w.by)!; for (const p of this.own) {
        if (w.done.has(p.id) || dist(p, w) >= w.r) continue; w.done.add(p.id); const d = dist(p, w), hit = this.way(p, w) < this.echoR(p);
        if (d < 20000 && this.los(p, w)) { this.learn(q, 2, 250); if (this.t - (this.echoed.get(q.id) ?? -99) > 4) { this.echoed.set(q.id, this.t); this.events.push({ t: 'fremdscan', x: w.x, y: w.y, hit: hit ? p.id : null }); } }
        if (hit) { const was = q.aw.get(p.id) ?? 0, a = Math.min(1, was + 0.5); q.aw.set(p.id, a); if (was < 0.4 && !this.tracks.has(p.id)) this.events.push({ t: 'aufmerksam', id: q.id, of: p.id, why: 'das Echo auf seinen Scan' }); if (a >= 1) this.raise(q, p, 'das Echo auf seinen Scan'); }
      }
    }
    this.waves = this.waves.filter((w) => w.r < Math.max(w.max, w.own ? 0 : 20000));
  }
  /** Wissen über ein Schiff auffrischen */
  learn(q: Unit, k: number, err: number): void {
    let c = this.contacts.get(q.id); const was = c ? Math.floor(c.k) : 0;
    if (!c) { c = { id: q.id, k: 0, x: q.x, y: q.y, vx: 0, vy: 0, ang: q.ang, err: 9000, at: this.t, now: true }; this.contacts.set(q.id, c); }
    c.k = Math.max(c.k, k); c.at = this.t; c.now = true;
    if (err < c.err || err < 400) { const a = this.r() * 6.28; c.err = err; if (err < 60) { c.x = q.x; c.y = q.y; } else { c.x = q.x + Math.cos(a) * err * 0.5; c.y = q.y + Math.sin(a) * err * 0.5; } }
    c.vx = q.vx; c.vy = q.vy; c.ang = q.ang; const now = Math.floor(c.k); if (!was && now) this.events.push({ t: 'kontakt', id: q.id }); if (now > was && now > 1) this.events.push({ t: 'stufe', id: q.id, k: now });
  }
  private listen(dt: number): void {
    for (const c of this.contacts.values()) { const fix = this.get(c.id)!.cls.v === 0; c.now = fix || this.t - c.at < 1; if (fix) continue; c.x += c.vx * dt; c.y += c.vy * dt; if (!c.now) c.err = Math.min(7000, c.err + (18 + Math.hypot(c.vx, c.vy) * 0.22) * dt); }
    // vierter Wert: Feuerleitung gefechtsbereiter Schiffe, hält ein erkanntes Ziel in Reichweite scharf
    const E: [number, number, number, number][] = [...this.own.map((p): [number, number, number, number] => [p.x, p.y, HEAR[p.lever] * (0.35 + 0.65 * p.cls.ear) * (p.cls.ear ? 1 : 0), p.battle && p.ready >= 1 ? this.reach(p) * 1.12 : 0]), ...this.probes.map((z): [number, number, number, number] => [z.x, z.y, 1.35, 0])];
    for (const q of this.units) {
      if (q.side === 'own' || q.cls.id === 'tor') continue; const c = this.contacts.get(q.id); if (q.gone) { if (c && this.t - c.at > 40) this.contacts.delete(q.id); continue; }
      const R = Math.max(q.dead ? 9000 : q.cls.id === 'wrack' ? 4600 : q.cls.id === 'boje' || q.cls.id === 'depot' || q.cls.id === 'brut' ? 11000 * q.cls.loud : this.noise(q, q.thr) * (q.cls.id === 'versorger' ? 2.1 : 1.3), q.scanLoud > 0 ? 15000 : 0, q.mood === 'tankt' ? 10000 : 0, q.flash > 0 ? BEEP_R : 0, q.beaten === 'ergeben' ? 12000 : 0);
      // ein erkanntes Schiff, das still liegt, verliert man nicht wieder aus den Augen
      const still = !!c && c.k >= 3 && speedOf(q) < 8; let s = 0, eye = false, near = 1e9; for (const [x, y, hear, fc] of E) { const o = { x, y }, d = this.way(q, o); if (d === Infinity) continue; near = Math.min(near, d); s = Math.max(s, (R * hear * (this.storm > 0 ? 0.6 : 1)) / Math.max(1, d)); if (still && d < 11000 && hear > 0) s = Math.max(s, 3.2); if (d < fc && c && c.k >= 2) s = Math.max(s, 2.7); if ((q.cls.id === 'wrack' ? dist(q, o) : d) < SIGHT * 1.35 && hear > 0) eye = true; } if (eye) s = Math.max(s, 3.4); if (s < 1) continue;
      const cap = q.guise && near > 3600 ? Math.min(2, s < 1.35 ? 1 : 2) : s < 1.35 ? 1 : s < 1.8 ? 2 : s < 2.6 ? 3 : 4, k = Math.max(c?.k ?? 0, Math.min(cap, Math.max(1, (c?.k ?? 0.98) + dt * 0.18 * Math.min(3, s)))), err = clamp(3600 / (s * s) - (q.flash > 0 ? 700 : 330), 0, 3200), e0 = c ? Math.max(err, c.err - dt * 460) : Math.max(err, 1600);
      if (c) { const go = Math.min(1, dt * (e0 < 200 ? 2.5 : 0.35)); c.x += (q.x - c.x) * go; c.y += (q.y - c.y) * go; c.err = e0; if (e0 < 60) { c.x = q.x; c.y = q.y; } } this.learn(q, k, c ? 1e9 : e0);
    }
  }

  // ---------- Verhalten der Hegemonie ----------

  go(q: Unit, m: Mood, to: P2 | null, l: Lever): void { if (q.mood !== m) q.t = 0; q.mood = m; q.to = to; q.route = []; q.lever = l; q.man = 'kurs'; }
  private fresh(q: Unit, age: number, far: number): { id: number; d: number; k: Track } | null { let b: { id: number; d: number; k: Track } | null = null; for (const [id, k] of this.tracks) { const u = this.get(id); if (!u || u.dead || u.gone || this.t - k.t > age) continue; const d = dist(q, k) * (q.target === id ? 0.75 : 1) * (u.cls.id === 'frachter' ? (q.tag === 'jaeger' ? 0.8 : 1) : 1) * (0.6 + 0.4 * (u.hull / u.hullMax)); if (d < far && (!b || d < b.d)) b = { id, d, k }; } return b; }
  /** Punkt nahe dem letzten bekannten Ort: je länger die Suche, desto weiter draußen */
  private hunt(q: Unit, k: Track): P2 { const age = this.t - k.t, a = this.r() * 6.28, R = 1000 + Math.min(6800, age * 48) * this.r(), g = { x: clamp(k.x + k.vx * Math.min(age, 20) + Math.cos(a) * R, -this.H, this.H), y: clamp(k.y + k.vy * Math.min(age, 20) + Math.sin(a) * R, -this.H, this.H) }; this.clear(g, 700); void q; return g; }
  /** zurück zur eigentlichen Aufgabe */
  private resume(q: Unit): void { q.battle = false; q.target = null; q.aim = null; this.go(q, q.role, q.role === 'runde' ? q.loop[q.leg] ?? null : q.role === 'faehrt' ? q.loop[0] ?? null : null, q.role === 'runde' ? 2 : q.role === 'faehrt' ? 2 : 0); }
  private think(q: Unit, dt: number): void {
    if (q.cls.id === 'kristall') this.hopping(q, dt); const id = q.cls.id; if (id === 'brut') { const F = this.fresh(q, 8, 12000); q.battle = !!F; q.target = F?.id ?? null; q.mood = F ? 'kampf' : 'liegt'; return; } if (id === 'boje' || id === 'depot') { q.battle = id === 'depot' && !!this.fresh(q, 6, 16000); if (q.battle) { q.target = this.fresh(q, 6, 16000)!.id; if (q.ready >= 1) q.boost = false; } this.scanning(q, dt, 1); return; }
    if (id === 'staffel') { this.squadron(q); return; }
    const near = q.to ? dist(q, q.to) < 320 : true;
    if (q.mood === 'flucht') { if (!q.to || q.t < 0.1) { const a = Math.atan2(q.y, q.x) + (this.r() - 0.5) * 0.5; q.to = { x: Math.cos(a) * this.H * 1.7, y: Math.sin(a) * this.H * 1.7 }; } q.lever = 3; q.man = 'kurs'; q.energy = 'antrieb'; q.battle = armed(q); const f = this.fresh(q, 6, 9000); q.target = f?.id ?? null; if (Math.max(Math.abs(q.x), Math.abs(q.y)) > this.H * 1.04) { q.gone = true; q.beaten = 'entkommen'; this.events.push({ t: 'weg', id: q.id }); } return; }
    if (!armed(q)) {
      // Versorger: rufen Hilfe und fahren schneller, wenn jemand in der Nähe ist
      if (q.mood === 'faehrt') { const f = this.fresh(q, 20, 9000); q.lever = f || q.tag.includes('eilig') ? 3 : (q.loop.length ? 2 : 3); if (near) { q.leg++; q.to = q.loop[q.leg] ?? null; if (!q.to && q.loop.length) { q.gone = true; q.beaten = 'entkommen'; this.events.push({ t: 'weg', id: q.id }); } } }
      return;
    }
    // Kampf: frische Spur in Reichweite ihrer Zuständigkeit
    const help = this.level === 1 ? 0.55 : this.level === 2 ? 0.75 : 1, far = (q.role === 'folgt' ? 13000 : q.role === 'dock' ? 15000 : 18000) * help, F = this.fresh(q, 12, far);
    if (F) { if (q.mood !== 'kampf') { if (q.habit && !q.greeted) { q.greeted = true; this.events.push({ t: 'gruss', id: q.id }); } q.mood = 'kampf'; q.t = 0; q.battle = true; q.boost = true; if (this.LV.skill < 1.2) q.aim = this.r() < 0.5 ? 'schild' : 'antrieb'; } this.fight(q, F, dt); }
    else if (q.mood === 'kampf') { const k = this.latest(); this.go(q, 'sucht', k && q.habit !== 'lauert' ? this.hunt(q, k) : null, q.habit === 'lauert' ? 0 : 2); q.target = null; q.battle = true; if (q.habit === 'lauert') this.show4(q); if (q.habit === 'taeuscht') this.lure4(q); }
    else if (q.mood === 'sucht') { const k = this.latest(); if (!k || this.t - k.t > (q.cls.folk === 'xenon' ? 22 : q.role === 'folgt' ? 45 : 100) * help) { this.resume(q); this.events.push({ t: 'ruhig', id: q.id }); } else if (q.habit === 'lauert' && q.t < 75) { q.lever = 0; q.to = null; return; } else if (near) q.to = this.hunt(q, k); q.lever = q.cls.id === 'wachboot' ? 3 : 2; }
    else { const k = this.latest(), A = Math.max(0, ...q.aw.values()); if (k && this.t - k.t < 30 && dist(q, k) < far && q.role !== 'folgt') { this.go(q, 'sucht', this.hunt(q, k), 2); q.battle = true; q.boost = true; }
      else if (q.mood === 'horcht') { if (q.t > 14 && A < 0.3) this.resume(q); }
      else if (A > 0.4 && (q.mood === 'runde' || q.mood === 'wache')) { const p = [...q.aw].sort((a, b) => b[1] - a[1])[0], u = this.get(p[0]); this.go(q, 'horcht', null, 0); if (u) q.ang = wrap(q.ang + clamp(wrap(Math.atan2(u.y - q.y, u.x - q.x) - q.ang), -0.3, 0.3)); }
      else if (q.mood === 'runde') { if (near && q.loop.length) q.leg = (q.leg + 1) % q.loop.length; q.to = q.loop[q.leg] ?? null; q.lever = 2; }
      else if (q.mood === 'folgt') { const L = this.get(q.leader); if (!L || L.dead || L.gone || L.beaten) { const N = this.units.find((u) => u.side === 'heg' && u.cls.id === 'versorger' && !u.dead && !u.gone && !u.beaten); if (N) q.leader = N.id; else { q.role = 'runde'; q.loop = [{ x: q.x, y: q.y }, { x: 0, y: 0 }]; this.go(q, 'runde', q.loop[1], 2); } } else { const c = Math.cos(L.ang), s = Math.sin(L.ang); q.to = { x: L.x + L.vx * 14 + c * q.slot.x - s * q.slot.y, y: L.y + L.vy * 14 + s * q.slot.x + c * q.slot.y }; q.lever = dist(q, q.to) > 900 ? 3 : 2; } }
      else if (q.mood === 'faehrt') { if (near) { q.leg++; q.to = q.loop[q.leg] ?? null; if (!q.to && q.loop.length) { q.gone = true; q.beaten = 'entkommen'; this.events.push({ t: 'weg', id: q.id }); } } } }
    if (q.habit === 'scannt') { this.scanning(q, dt, this.LV.ping / 32); if (q.scanLoud > 6.9) this.show4(q); } else if (q.cls.id === 'wachboot' || (q.mood === 'sucht' && !q.cls.folk)) this.scanning(q, dt, q.mood === 'sucht' || q.mood === 'kampf' ? 2 : 1);
  }
  private latest(): Track | null { let b: Track | null = null; for (const k of this.tracks.values()) if (!b || k.t > b.t) b = k; return b; }
  private scanning(q: Unit, dt: number, k: number): void { q.ping -= dt * k; if (q.ping <= 0) { q.ping = this.LV.ping * (q.cls.id === 'boje' ? 0.7 : 1); q.scanLoud = 7; this.waves.push({ x: q.x, y: q.y, r: 0, max: PING_R * (q.cls.id === 'boje' ? 1.3 : 1), own: false, by: q.id, done: new Set() }); } }
  private fight(q: Unit, F: { id: number; d: number; k: Track }, dt: number): void {
    const T = this.get(F.id)!, d = dist(q, T), sh = q.shield.map((v) => v / Math.max(1, q.shMax)), low = sh[secOf(q, T.x, T.y)] < 0.12; q.target = F.id; q.fire = true; q.lever = d > q.dist * 1.5 ? 3 : 2;
    q.dist = q.cls.pref * (this.LV.skill > 1.25 ? 1.05 : 1); q.man = q.cls.bow ? 'bug' : 'breit'; if (low && this.LV.skill < 1.2) q.dist *= 1.18;
    // Bugschild leer: Die Hegemonie zeigt eine Weile die Breitseite und schießt nur mit den Türmen
    if (q.cls.bow && q.foc == null && !q.charge) { if (q.swing <= 0 && q.shield[0] < q.shMax * 0.12 && Math.max(q.shield[1], q.shield[3]) > q.shMax * 0.35) { q.swing = 26; q.turnDir = q.shield[1] > q.shield[3] ? -1 : 1; } if (q.swing > 0) q.man = 'breit'; }
    this.guard(q, dt); this.manners(q, T, d);
    if (q.cls.id === 'wachboot') { q.man = 'breit'; }
    // Energie nach Lage; wer am Heck hängt, soll abgeschüttelt werden
    q.energy = secOf(q, T.x, T.y) === 2 && d < 3200 && this.LV.skill < 1.2 ? 'antrieb' : sh.filter((v) => v < 0.2).length > 1 && this.LV.skill < 1.3 ? 'schild' : d > this.reach(q) ? 'antrieb' : this.LV.skill < 1 || (this.LV.skill < 1.1 && Math.min(...sh) > 0.5) ? 'waffe' : 'gleich';
    if (q.torps > 0 && q.torpCd <= 0 && d < 7500 && d > 1500 && q.t > 14 && this.r() < dt * 0.1) this.torpedo(q);
  }
  /** Gewohnheiten der Kommandanten (kommandanten.ts) */
  private manners(q: Unit, T: Unit, d: number): void {
    switch (q.habit) {
      case 'draengt': q.dist *= 0.55; q.swing = 0; if (q.cls.bow) q.man = 'bug'; q.lever = d > q.dist * 1.2 ? 3 : 2; if (d < q.cls.pref * 0.75) this.show4(q); return;
      case 'abstand': q.dist = Math.min(this.reach(q) * 0.92, q.dist * 1.4); if (d < q.dist * 0.75) { q.man = 'ab'; q.lever = 3; } if (q.t > 25 && d > q.cls.pref) this.show4(q); return;
      case 'heck': if (!q.charge && d < 5600 && T.cls.v > 0) { q.man = 'heck'; q.swing = 0; if (q.t > 20) this.show4(q); } return;
      case 'taeuscht': if (q.shield.reduce((a, b) => a + b, 0) < q.shMax * 1.6 || q.hull < q.hullMax * 0.75) this.lure4(q); return;
      case 'mauert': if (q.foc != null && q.focT >= 1) this.show4(q); return;
    }
  }
  /** Täuschkörper der Hegemonie: sendet wie ein großes Schiff und zieht Torpedos an */
  private lure4(q: Unit): void { if (!q.lures || q.lureT > 0) return; q.lures--; q.lureT = 55; const a = q.ang + Math.PI * (0.6 + 0.8 * this.r()), k = this.add('koeder', 'heg', 'Täuschkörper', q.x, q.y, { ang: a, lever: 3, life: 95, mood: 'faehrt', role: 'faehrt', guise: q.cls.id }); k.vx = q.vx + Math.cos(a) * 60; k.vy = q.vy + Math.sin(a) * 60; k.to = { x: q.x + Math.cos(a) * 60000, y: q.y + Math.sin(a) * 60000 }; this.show4(q); }
  /** Schilde bündeln: nur solange alle Bedrohungen auf derselben Seite stehen; in der Zange geht es nicht */
  private guard(q: Unit, dt: number): void {
    if (q.habit === 'draengt') { if (q.foc != null) this.bundle([q], null); return; } if ((this.LV.skill > 1.35 && q.habit !== 'mauert') || !q.shMax || q.cls.id === 'wachboot') return; q.think -= dt * (q.habit === 'mauert' ? 2.4 : 1); if (q.think > 0) return; q.think = this.LV.skill > 1.2 ? 9 : this.LV.skill > 1.12 ? 6.5 : this.LV.skill > 1.07 ? 5 : 4;
    const S = new Set<Sec>(); for (const [id, k] of this.tracks) { const u = this.get(id); if (u && !u.dead && !u.gone && armed(u) && this.t - k.t < 10 && dist(q, k) < 9500) S.add(secOf(q, k.x, k.y)); } for (const k of this.torps) if (k.side === 'own' && k.tgt === q.id && dist(k, q) < 3000) S.add(secOf(q, k.x, k.y));
    const all = q.shield.reduce((a, b) => a + b, 0) / (q.shMax * 4), goal = S.size === 1 && all > (q.foc == null ? 0.45 : this.LV.skill < 1.07 ? 0.2 : 0) ? [...S][0] : null; if (goal !== q.foc) this.bundle([q], goal ?? q.foc);
  }
  /** Bomberstaffel: anfliegen, Torpedos werfen, zum Träger zurück, neu laden */
  private squadron(q: Unit): void {
    const C = this.get(q.home); q.battle = true; q.man = 'kurs'; q.lever = 3; if (q.mood === 'liegt' || q.mood === 'wache') return;
    if (q.torps > 0) { const F = this.fresh(q, 30, 30000); if (!F) { if (C) q.to = { x: C.x + 700, y: C.y + 700 }; return; } q.mood = 'anflug'; q.target = F.id; const T = this.get(F.id)!; q.to = { x: F.k.x, y: F.k.y }; if (dist(q, T) < q.cls.pref + 900 && Math.abs(wrap(Math.atan2(T.y - q.y, T.x - q.x) - q.ang)) < 0.5) { this.torpedo(q); q.mood = 'zurueck'; } }
    else if (C && !C.dead && !C.beaten) { q.mood = 'zurueck'; q.to = { x: C.x, y: C.y }; if (dist(q, C) < 900) { q.t = q.home === C.id && q.mood === 'zurueck' ? q.t : 0; if (q.torpCd <= 0) { q.torps = q.n; q.torpCd = 40; } } }
    else { const a = Math.atan2(q.y, q.x); q.to = { x: Math.cos(a) * this.H * 1.6, y: Math.sin(a) * this.H * 1.6 }; if (Math.max(Math.abs(q.x), Math.abs(q.y)) > this.H * 1.02) { q.gone = true; q.beaten = 'entkommen'; } }
  }
  /** Kha’ak springen: erst flimmert die Stelle hinter unserem Heck, zweieinhalb Sekunden später sind sie dort */
  private hopping(q: Unit, dt: number): void {
    q.hopCd = Math.max(0, (q.hopCd ?? 9) - dt); if (q.hop) { q.hop.t -= dt; if (q.hop.t <= 0) { const a = { x: q.x, y: q.y }, T = this.get(q.target); q.x = q.hop.x; q.y = q.hop.y; q.hop = null; q.vx = q.vy = 0; if (T) q.ang = Math.atan2(T.y - q.y, T.x - q.x); this.learn(q, 3, 0); this.events.push({ t: 'kasprung', id: q.id, a, b: { x: q.x, y: q.y } }); } return; }
    const T = this.get(q.target); if (q.mood !== 'kampf' || !T || q.hopCd > 0 || q.charge) return; const hurt = q.shield.reduce((a, b) => a + b, 0) < q.shMax * 1.2, far = dist(q, T) > 5200; if (!hurt && !far) return; const a = T.ang + Math.PI + (this.r() - 0.5) * 0.7, p = { x: clamp(T.x + Math.cos(a) * 2100, -this.H, this.H), y: clamp(T.y + Math.sin(a) * 2100, -this.H, this.H) }; this.clear(p, 500); q.hop = { ...p, t: 2.5 }; q.hopCd = 26; this.events.push({ t: 'flimmer', id: q.id, ...p });
  }
  /** Staffel startet von ihrem Träger */
  launch(C: Unit, name: string): Unit { const o = C.cls.folk === 'khaak' ? SWARM : C.cls.folk === 'pirat' ? WING : null, q = this.add('staffel', 'heg', name, C.x, C.y, { ...(o ? { cls: { ...CLASSES.staffel, ...o } } : {}), ang: C.ang, home: C.id, mood: 'anflug', role: 'anflug', battle: true, ready: 1, fem: true }); this.events.push({ t: 'start', id: q.id }); return q; }
}
/** Länge der Strecke eines Strahls durch einen Kreis */
function chord(a: P2, ux: number, uy: number, d: number, z: P2 & { r: number }): number { const t = (z.x - a.x) * ux + (z.y - a.y) * uy, h2 = z.r * z.r - ((z.x - a.x) ** 2 + (z.y - a.y) ** 2 - t * t); if (h2 <= 0) return 0; const h = Math.sqrt(h2); return Math.max(0, Math.min(d, t + h) - Math.max(0, t - h)); }
export function mid(us: P2[]): P2 { return { x: us.reduce((a, u) => a + u.x, 0) / (us.length || 1), y: us.reduce((a, u) => a + u.y, 0) / (us.length || 1) }; }
export const sysOk = works;
