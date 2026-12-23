/**
 * „Die Jagd“: mehrere Halte bis zur Richtmaß. Die Dragon nimmt Schäden, Vorräte und Verletzte mit; jede Entscheidung
 * kostet Stunden, und die Stunden bestimmen, wie die Richtmaß am Ende dasteht. Nur Regeln und Texte, keine Oberfläche.
 *
 * Jedes Schiff jagt anders, der Gegner bleibt derselbe: Die Mamba holt auf und wird spät gesehen, trägt aber wenig und
 * entert nicht. Der Waran ist langsam und von weitem zu sehen, die Richtmaß ruft Geleit. So gleicht die Lage aus, was
 * die Größe vorgibt (Werte pace, sight, kits in duelShip.ts).
 *
 * Drei Ziele: die Richtmaß, die Senkblei, ein Kha’ak-Nest. Das Ziel handelt selbst (MOVES): es vermint Zufahrten, plündert
 * Halte, wirft Ladung ab, setzt ein Kopfgeld aus oder meldet sich. Entscheidungen kommen zurück (flags): Wem man half, der
 * taucht im Schlussgefecht auf; wer davonkam, fliegt dort für die andere Seite.
 */
import { clamp, rng, type Level } from './common';
import { FRESH, type Carry, type FoeId, type Scene, type Setup } from './duelFoe';
import { FISH, duelShip } from './duelGear';
import { DUEL_SHIPS, isHeavy, type DuelShipId } from './duelShip';
import type { Outcome, SysId } from './duelSim';
import { PRIZES, sailing } from './duelFleet';
import { NAMES as MATES, JOBS } from './duelCrew';
import { duelPast } from './duelMemory';

export type StopKind = 'wrack' | 'funk' | 'frachter' | 'dock' | 'schleier' | 'rate' | 'xenon' | 'khaak' | 'richtmass' | 'senkblei' | 'nest' | 'kisten' | 'konvoi' | 'geode';
export type GoalId = 'richtmass' | 'senkblei' | 'nest';
export interface Stop { /** Zufahrt vermint; Kopfgeld: so viele Jäger zusätzlich; schon geplündert */ mined?: boolean; bounty?: number; looted?: boolean; kind: StopKind; name: string; /** Fahrzeit (h): davon hängt ab, wie viel Vorsprung sie verliert */ way: number; /** nach dieser Stunde ist es zu spät */ until?: number }
/** eine Zeile im Fahrtenbuch */
export interface LogLine { h: number; text: string }
export interface Hunt {
  v: 1; level: Level; seed: number; /** Schiff, mit dem die Jagd begann (fehlt: Dragon) */ with?: DuelShipId;
  cols: Stop[][]; /** gewählter Halt je Spalte */ route: number[];
  /** karte: Kurs wählen; halt: Entscheidung; folge: was daraus wurde; ende */
  phase: 'karte' | 'halt' | 'folge' | 'ende' | 'ereignis';
  /** Ziel (fehlt: Richtmaß); was es schon getan hat; Neuigkeit auf der Karte; laufendes Ereignis; Folgen früherer Entscheidungen */
  goal?: GoalId; moves?: MoveId[]; news?: { text: string; from: 'ziel' | 'crew'; /** betroffener Halt der nächsten Spalte */ at?: number }; event?: EventId; flags?: Flag[]; /** Frachter, dem wir geholfen haben */ friend?: string; /** Ladung abgeworfen, eingesammelt; Prise gewonnen */ dropped?: boolean; crates?: boolean; /** Änderung an der Hülle der mitfliegenden Prise, die Oberfläche trägt sie ein */ mend?: number; after?: 'halt';
  /** Vorsprung der Richtmaß (h) und verstrichene Zeit */ lead: number; hours: number;
  ship: Carry; /** was wir über sie wissen bzw. ihr schon angetan haben */ foe: { hull: number; scars: SysId[]; torps: number | null; met: number };
  note: string; gains: string[]; log: LogLine[]; won: boolean;
  /** Übergabe verlangt und abgelehnt: sie ist gewarnt; gleich längsseits gehen; Weg durch die Minen bekannt; sie ist durchs Tor */
  /** Stunde der Ankunft am Halt */ come?: number; alarm?: boolean; /** ihre Fregatte ist geschlagen, sie steht allein da */ guard?: boolean; close?: boolean; lane?: boolean; beyond?: boolean;
  /** was von ihrer Ladung geborgen wurde (am Ende) */ cargo?: Cargo;
}
export type Cargo = 'ganz' | 'halb' | 'weg';
export const CARGO: Record<Cargo, { name: string; text: string; parts: number }> = {
  ganz: { name: 'Ladung vollständig', text: '212 Kisten, Siegel unversehrt, dazu der Datenkern.', parts: 5 },
  halb: { name: 'Ladung zur Hälfte', text: 'Den Rest hatte sie schon ausgeladen, der Datenkern ist gelöscht.', parts: 2 },
  weg: { name: 'Ladung weg', text: 'Der Frachtraum war leer und ausgefegt.', parts: 0 },
};

export type Flag = 'geholfen' | 'ignoriert' | 'zoll' | 'kantorWeg' | 'namen' | 'gereizt' | 'schweisser' | 'spitzel' | 'lied' | 'kristall';
export type MoveId = 'minen' | 'pluendern' | 'abwurf' | 'kopfgeld' | 'anruf' | 'passagier' | 'knistern';
export type EventId = 'anruf' | 'passagier' | 'knistern';
/** Ladung am Ende, je Ziel anders erzählt */
const HAUL: Partial<Record<GoalId, Record<Cargo, { name: string; text: string }>>> = {
  senkblei: {
    ganz: { name: 'Patrouillenbuch vollständig', text: 'Neun Wochen Routen, Zeiten und Rufzeichen, auf den Meter genau.' },
    halb: { name: 'Patrouillenbuch zur Hälfte', text: 'Die Seiten ab Woche fünf hat jemand sauber herausgetrennt.' },
    weg: { name: 'Kein Patrouillenbuch', text: 'Sie fährt ihre Runde weiter, vermutlich pünktlich.' },
  },
  nest: {
    ganz: { name: 'Das Feld ist still', text: 'Die Bergleute haben am selben Abend wieder angefangen zu klopfen.' },
    halb: { name: 'Das Feld ist ruhiger', text: 'Kanal 9 ist frei. Auf dem Fels steht trotzdem niemand gern.' },
    weg: { name: 'Das Nest wächst weiter', text: 'Der Fels ist seit gestern vier Meter breiter.' },
  },
};
export const cargoOf = (h: Hunt): { name: string; text: string; parts: number } | null => (h.cargo ? { ...CARGO[h.cargo], ...HAUL[goalOf(h)]?.[h.cargo] } : null);
export const has = (h: Hunt, f: Flag): boolean => !!h.flags?.includes(f);
const flag = (n: Hunt, f: Flag): void => { if (!has(n, f)) (n.flags ??= []).push(f); };
export interface GoalInfo { name: string; title: string; text: string; /** Leiste oben */ meter: string; foe: FoeId; der: string; face: { id: string; kind: 'mensch' | 'khaak'; color: string }; who: string; log: string }
export const HUNT_GOALS: Record<GoalId, GoalInfo> = {
  richtmass: { name: 'Richtmaß', title: 'Die Richtmaß stellen', text: 'Korvette mit 212 Kisten an Bord, unterwegs zum Sprungtor. Hol sie ein, bevor sie durch ist.', meter: 'Vorsprung', foe: 'richtmass', der: 'der Richtmaß', who: 'Kommandant der Richtmaß', face: { id: 'kommandant-richtmass', kind: 'mensch', color: '#8fb8ff' }, log: '' },
  senkblei: { name: 'Senkblei', title: 'Die Senkblei abfangen', text: 'Fregatte auf Patrouille. Sie ist langsam, aber jede Stunde bringt ihr weitere Schiffe. Such unterwegs, was sie schwächt.', meter: 'Vorsprung', foe: 'senkblei', der: 'der Senkblei', who: 'Kommandant der Senkblei', face: { id: 'kommandant-senkblei', kind: 'mensch', color: '#8fb8ff' }, log: 'Die Senkblei hat vor neun Stunden Boje Drei passiert. 420 Meter, sechs Türme, keine Eile.' },
  nest: { name: 'Kha’ak-Nest', title: 'Das Nest im Gestein', text: 'Es schläft noch. Jede Stunde Lärm weckt mehr davon. Schnell und leise sein zählt mehr als stark sein.', meter: 'Unruhe', foe: 'khaak', der: 'des Nests', who: 'Kanal 9', face: { id: 'khaak', kind: 'khaak', color: '#c77dff' }, log: 'Drei Bergleute, eine Skizze, ein Kreuz. „Wir haben nur geklopft“, steht darunter.' },
};
export const goalOf = (h: Hunt): GoalId => h.goal ?? 'richtmass';
const isGoal = (k: StopKind): boolean => k === 'richtmass' || k === 'senkblei' || k === 'nest';

const NAMES: Record<StopKind, string[]> = {
  senkblei: ['Senkblei'], nest: ['Das Nest'], kisten: ['Treibende Kisten'], konvoi: ['Versorger Lot 4', 'Versorger Lot 7'], geode: ['Offene Geode', 'Taube Druse'],
  wrack: ['Kettwig 9', 'Halde Süd', 'Erzfrachter Tolm'], funk: ['Relais 14', 'Relais 22', 'Boje Drei'], frachter: ['Frachter Sulka Tann', 'Frachter Graue Elsa'],
  dock: ['Außendock Zyarth', 'Dock Vier'], schleier: ['Ionenfeld', 'Das Flimmern'], rate: ['Letzte Rate'], xenon: ['Xenon P'], khaak: ['Kristallfeld'], richtmass: ['Richtmaß'],
};
export const STOP_SUB: Record<StopKind, string> = { wrack: 'Wrack', funk: 'Funkstelle', frachter: 'Notruf', dock: 'Werft', schleier: 'Abkürzung', rate: 'Gefecht oder Zoll', xenon: 'Gefecht', khaak: 'Gefecht, Beute', richtmass: 'Ziel', senkblei: 'Ziel', nest: 'Ziel', kisten: 'abgeworfen', konvoi: 'Versorger', geode: 'Kristalle' };

export function newHunt(level: Level, seed: number, ship: DuelShipId = duelShip(), goal: GoalId = 'richtmass'): Hunt {
  const r = rng(seed ^ 0x7a6d), used = new Set<string>();
  // kein Name zweimal auf derselben Karte
  const stop = (kind: StopKind, way: number, until?: number): Stop => { const pool = NAMES[kind].filter((q) => !used.has(q)), name = pool[Math.floor(r() * pool.length)]; used.add(name); return { kind, way, name, ...(until ? { until } : {}) }; };
  const mix = <T,>(a: T[]): T[] => a.map((q) => [r(), q] as const).sort((x, y) => x[0] - y[0]).map((q) => q[1]);
  return {
    v: 1, level, seed, with: ship, phase: 'karte', route: [], goal, moves: [], flags: [], lead: goal === 'nest' ? 1 : HUNT_STYLE[ship].lead + (goal === 'senkblei' ? 1 : 0), hours: 0, ship: fresh(ship), foe: { hull: 1, scars: [], torps: null, met: 0 }, note: '', gains: [], won: false,
    // auf jeder Etappe stehen ein Gefecht und mindestens ein ruhigerer Halt zur Wahl
    cols: goal === 'senkblei' ? [mix([stop('rate', 2), stop('funk', 2), stop('konvoi', 1)]), mix([stop('dock', 3), stop('frachter', 2, 7), stop('schleier', 1)]), mix([stop('konvoi', 2), stop('khaak', 2), r() < 0.5 ? stop('wrack', 1) : stop('funk', 1)]), [stop('senkblei', 1)]]
      : goal === 'nest' ? [mix([stop('wrack', 2), stop('funk', 1), stop('xenon', 1)]), mix([stop('geode', 2), stop('frachter', 2, 5), stop('schleier', 1)]), mix([stop('khaak', 1), stop('dock', 3), stop('geode', 2)]), [stop('nest', 1)]]
      : [mix([stop('rate', 2), stop('funk', 2), stop('wrack', 1)]), mix([stop('xenon', 1), stop('frachter', 2, 6), stop('schleier', 1)]), mix([stop('dock', 3, 11), r() < 0.5 ? stop('wrack', 2, 8) : stop('funk', 1, 8), stop('khaak', 2)]), [stop('richtmass', 1)]],
    log: goal !== 'richtmass' ? [{ h: 0, text: HUNT_GOALS[goal].log }, { h: 0, text: HUNT_STYLE[ship].log.replace(/Auf dem Schirm der Richtmaß sind wir ein Fleck unter vielen\.|Ihre Abgasspur ist noch warm\./, '').trim() }] : [{ h: 0, text: `Abflug. Die Richtmaß ist ${HUNT_STYLE[ship].lead} Stunden voraus und will zum Sprungtor.` }, { h: 0, text: HUNT_STYLE[ship].log }],
  };
}
/** wie ein Schiff jagt: kurz für die Auswahl, dazu die erste Zeile im Fahrtenbuch */
export const HUNT_STYLE: Record<DuelShipId, { /** Vorsprung beim Abflug (h) */ lead: number; short: string; text: string; log: string }> = {
  mamba: { lead: 11, short: 'holt auf, trifft sie unvorbereitet', text: 'Startet später, holt aber je Etappe eine Stunde mehr auf und wird erst spät bemerkt. Zwei Flicksätze, keine Torpedos, niemand zum Entern.', log: 'Als letzte aus dem Dock: eine Mamba, vier Leute, zwei Flicksätze. Mehr passt nicht hinein. Auf dem Schirm der Richtmaß sind wir ein Fleck unter vielen.' },
  balaur: { lead: 11, short: 'holt auf, schlägt zu und ist weg', text: 'Holt je Etappe eine Stunde mehr auf. Vier Kanonen statt Raketen, zwei Flicksätze, niemand zum Entern.', log: 'Balaur klar. Der Pilot hat einen Tankschlauch abgerissen, weil er nicht warten wollte. Auf dem Schirm der Richtmaß sind wir ein Fleck unter vielen.' },
  chimera: { lead: 10, short: 'schnell, mit der schwersten Salve der Jäger', text: 'Holt je Etappe eine Stunde mehr auf. Fünf Kanonen, zwei Flicksätze, niemand zum Entern. Breit genug, dass man sie eher bemerkt.', log: 'Chimera, fünf Rohre, frisch gerichtet. Die Werft wollte das fünfte behalten. Auf dem Schirm der Richtmaß sind wir ein Fleck unter vielen.' },
  klapperschlange: { lead: 8, short: 'ein Zerstörer, den jeder kommen sieht', text: 'Verliert je Etappe zwei Stunden, und jede Funkstelle meldet ihn. Ankommen ist das Schwierige, nicht das Gefecht.', log: 'Klapperschlange, 92 Leute, zehn Flicksätze. Zum Ablegen hat das Dock zwei Schlepper gebraucht.' },
  dragon: { lead: 8, short: 'ausgewogen, mit Torpedos', text: 'So schnell wie die Richtmaß, Torpedos an Bord, Platz für fünf Flicksätze. Wer zu viel Zeit lässt, trifft auf ein Geleit.', log: 'Dragon voll bestückt, fünf Torpedos. Ihre Abgasspur ist noch warm.' },
  cobra: { lead: 8, short: 'viel Vorrat, viele Türme', text: 'So schnell wie die Richtmaß. Sechs Flicksätze und vier Türme halten auch gegen Geleitjäger durch.', log: 'Cobra beladen bis unter die Decke. Der Koch hat gefragt, für wie viele Tage.' },
  sturmfregatte: { lead: 8, short: 'langsam, sie ruft Geleit', text: 'Verliert je Etappe eine Stunde und ist von weitem zu sehen: Die Richtmaß holt Verstärkung. Dafür hält er viel aus, und die Werkstatt repariert unterwegs.', log: 'Der Waran braucht elf Minuten, bis er Fahrt hat. Verstecken können wir 400 Meter Schiff nicht.' },
};
/** unbeschädigtes Schiff mit dem, was es an Bord hat */
const fresh = (id: DuelShipId = 'dragon'): Carry => ({ ...structuredCopy(FRESH), torp: DUEL_SHIPS[id].torps, sys: Object.fromEntries(Object.keys(DUEL_SHIPS[id].body.at).map((k) => [k, 1])) as Carry['sys'] });
export const huntShip = (h: Hunt) => DUEL_SHIPS[h.with ?? 'dragon'];
const structuredCopy = <T,>(q: T): T => JSON.parse(JSON.stringify(q)) as T;

export const stopAt = (h: Hunt): Stop | null => (h.route.length ? h.cols[h.route.length - 1][h.route[h.route.length - 1]] : null);
/** Fahrt zum nächsten Halt: 3 h schafft sie in derselben Zeit; wer den kurzen Weg nimmt oder schneller fliegt, holt auf */
/** beim Nest zählt Lärm statt Vorsprung: kurze Wege wecken nichts, lange schon */
export const gainOf = (h: Hunt, s: Stop): number => (goalOf(h) === 'nest' ? 1 - s.way + Math.max(0, huntShip(h).pace) : 3 - s.way + huntShip(h).pace);
/** Geleitjäger, die sie bis jetzt um sich gesammelt hat: je mehr Zeit und je größer der Verfolger, desto mehr */
export function escortOf(h: Hunt): number {
  if (goalOf(h) === 'nest') return readyOf(h).tone === 'gut' ? 0 : Math.min(8, 2 + Math.round(h.lead / 2));
  if (goalOf(h) === 'senkblei') return Math.min(4, Math.max(0, Math.ceil((h.lead - 3) / 2)));
  const w = huntShip(h).sight, free = w >= 1 ? 0 : 9 - 4 * w, step = w >= 1 ? 1.5 : 4, max = w >= 1 ? 6 : 2;
  return h.beyond || h.foe.met ? (w >= 1 && !h.guard ? 3 : 0) : Math.min(max, Math.ceil(Math.max(0, h.lead - free) / step));
}
const addLead = (h: Hunt, n: number): void => { h.lead = clamp(h.lead + n, 0, 12); };
export function travel(h: Hunt, i: number): Hunt {
  const n = structuredCopy(h), s = n.cols[n.route.length]?.[i];
  if (!s || n.phase !== 'karte') return h;
  const was = escortOf(n);
  n.route.push(i); n.hours += s.way; addLead(n, -gainOf(h, s)); n.phase = 'halt'; n.come = n.hours; n.note = ''; n.gains = [];
  // unterwegs arbeitet die Besatzung: etwas Hülle, angeschlagene Systeme (ausgefallene brauchen einen Flicksatz)
  n.ship.hull = Math.min(1, n.ship.hull + ((isHeavy(huntShip(n).id) ? 0.16 : 0.08) + (has(n, 'schweisser') ? 0.08 : 0)));
  const wing = escortOf(n);
  if (wing > was && goalOf(n) !== 'nest') n.log.push({ h: n.hours, text: `Funk mitgehört: Die ${HUNT_GOALS[goalOf(n)].name} fordert vom Träger Lotrecht Geleit an. Jetzt ${wing} Jäger.` });
  for (const id of Object.keys(n.ship.sys) as SysId[]) if (n.ship.sys[id] > 0) n.ship.sys[id] = Math.min(1, n.ship.sys[id] + 0.3);
  n.news = undefined; if (n.moves) foeMove(n, dice(n));
  return n;
}
/** Flicksatz auf der Karte einsetzen: ein Viertel Hülle, alle Systeme wieder in Gang */
export const canPatch = (h: Hunt): boolean => h.phase !== 'ende' && h.ship.kits > 0 && (h.ship.hull < 0.85 || Object.values(h.ship.sys).some((q) => q < 0.6));
export function patch(h: Hunt): Hunt {
  if (!canPatch(h)) return h;
  const n = structuredCopy(h);
  n.ship.kits--; n.ship.hull = Math.min(1, n.ship.hull + 0.25);
  for (const id of Object.keys(n.ship.sys) as SysId[]) n.ship.sys[id] = Math.max(0.75, n.ship.sys[id]);
  n.log.push({ h: n.hours, text: 'Flicksatz verbraucht, Schiff läuft wieder rund.' });
  return n;
}

// ---------- Entscheidungen ----------

export interface Choice { /** nach der Entscheidung am Halt bleiben */ stay?: boolean; label: string; /** Folgen, soweit absehbar */ hint: string; fight?: FoeId; /** Schlussgefecht beginnt längsseits */ close?: boolean; /** warum es gerade nicht geht */ no?: string }
interface Step extends Choice { go?: (n: Hunt, r: () => number) => string }
/** Vorräte dazu: Flicksätze, Torpedos, Raketen (Anteil), Hülle; meldet, was wirklich dazukam */
function give(n: Hunt, q: { kits?: number; torp?: number; mis?: number; hull?: number }): void {
  const s = n.ship, me = huntShip(n);
  // ohne Torpedos oder Werfer werden aus der Beute Platten für den Rumpf
  if (q.torp && !me.torps) q = { ...q, torp: 0, hull: (q.hull ?? 0) + 0.05 * q.torp };
  if (q.mis && !me.missiles) q = { ...q, mis: 0, hull: (q.hull ?? 0) + 0.15 * q.mis };
  if (q.kits) { const k = Math.min(me.kits, s.kits + q.kits) - s.kits; if (k) n.gains.push(`${k > 0 ? '+' : '−'}${Math.abs(k)} Flicksatz`); else if (q.kits > 0) n.gains.push('Kein Platz für mehr Flicksätze'); s.kits += k; }
  if (q.torp) { const k = Math.min(FISH.torpedo.stock + 2, s.torp + q.torp) - s.torp; if (k > 0) n.gains.push(`+${k} ${k > 1 ? 'Torpedos' : 'Torpedo'}`); s.torp += Math.max(0, k); }
  if (q.mis) { const k = Math.min(1, s.mis + q.mis) - s.mis; if (k > 0.01) n.gains.push(`Raketen +${Math.round(k * 100)} %`); s.mis += k; }
  if (q.hull) { const k = clamp(s.hull + q.hull, 0.05, 1) - s.hull; if (Math.abs(k) > 0.005) n.gains.push(`Hülle ${k > 0 ? '+' : '−'}${Math.round(Math.abs(k) * 100)} %`); s.hull += k; }
}
function wait(n: Hunt, h: number): void { n.hours += h; addLead(n, h); if (h) louder(n, h); }
/** Vorsprung oder, beim Nest, Unruhe */
const louder = (n: Hunt, k: number): void => { n.gains.push(goalOf(n) === 'nest' ? `Unruhe ${k > 0 ? '+' : '−'}${Math.abs(k)}` : `Vorsprung ${k > 0 ? '+' : '−'}${Math.abs(k)} h`); };
function gain(n: Hunt, h: number): void { const was = n.lead; addLead(n, -h); if (was !== n.lead) louder(n, n.lead - was); }
function scar(n: Hunt, r: () => number): SysId | null { const free = (['schild', 'bug', 'turmL', 'turmR', 'antrieb'] as SysId[]).filter((q) => !n.foe.scars.includes(q)); if (!free.length) return null; const q = free[Math.floor(r() * free.length)]; n.foe.scars.push(q); return q; }
const PART: Record<SysId, string> = { bug: 'Bugkanonen, Verschluss 2', turmL: 'Drehkranz Backbord', turmR: 'Drehkranz Steuerbord', antrieb: 'Düsenring, Größe 4', schild: 'Generator, Spule 3' };

const mend = (n: Hunt, k: number): void => { const P = sailing(); if (!P) return; const was = P.hull, d = clamp(was + k, 0.12, 1) - was; if (Math.abs(d) < 0.01) return; n.mend = d; n.gains.push(`${PRIZES[P.id].name} ${d > 0 ? '+' : '−'}${Math.round(Math.abs(d) * 100)} %`); };
const heal = (n: Hunt): void => { if (n.ship.hurt.some(Boolean)) { n.ship.hurt = [false, false, false, false]; n.gains.push('Verletzte versorgt'); } };
type Scenes = { text: (h: Hunt) => string; steps: (h: Hunt) => Step[] };
/** dieselben Halte, wenn man zu spät kommt */
const LATE: Partial<Record<StopKind, Scenes>> = {
  frachter: {
    text: () => 'Kanal 9 ist still. Der Frachter liegt noch da, Lichter aus. Die Luft war vor uns zu Ende.',
    steps: () => [
      { label: 'An Bord gehen', hint: '1 Stunde · Logbuch und Vorräte', go: (n, r) => { wait(n, 1); give(n, { kits: 1 }); const q = scar(n, r); if (q) n.gains.push(`Schwachstelle: ${PART[q]}`); return 'Elf Leute in der Messe, warm angezogen. Im Logbuch stehen neun Rufe an die Richtmaß, mit Uhrzeit und Peilung.'; } },
      { label: 'Kennung notieren und weiter', hint: 'keine Zeit verloren', go: (n) => { n.log.push({ h: n.hours, text: 'Frachter gefunden, zu spät.' }); return 'Elf Namen, eine Position. Das melden wir, wenn wir zurück sind.'; } },
    ],
  },
  wrack: {
    text: () => 'Hier war schon jemand. Die Luken sind aufgesägt, die Werfer ausgebaut, an der Schleuse klebt eine Quittung: „Letzte Rate, Bergung, bar.“',
    steps: () => [
      { label: 'Reste durchsuchen', hint: '2 Stunden · ein paar Raketen', go: (n) => { wait(n, 2); give(n, { mis: 0.2 }); return 'Zwei Kisten hinter der Verkleidung haben sie übersehen.'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren', go: () => 'Bezahlt hat natürlich niemand.' },
    ],
  },
  funk: {
    text: () => 'Der Mast ist geknickt, der Speicher ausgebrannt. Saubere Arbeit, eine einzige Salve aus dem Vorbeiflug.',
    steps: () => [{ label: 'Weiterfliegen', hint: 'hier ist nichts mehr zu holen', go: () => 'Sie räumt hinter sich auf. Sie rechnet also mit uns.' }],
  },
  dock: {
    text: () => 'Beide Arme hängen schief. „Die Hegemonie hat uns den Kran gesprengt, damit euch keiner flickt“, sagt der Werftmeister. „Ihr müsst nehmen, was da ist.“',
    steps: () => [
      { label: 'Von Hand flicken lassen', hint: '3 Stunden · Hülle +30 %', go: (n) => { wait(n, 3); give(n, { hull: 0.3 }); return 'Drei Leute, ein Schweißgerät, viel Fluchen.'; } },
      { label: 'Kisten mitnehmen', hint: '1 Stunde · 1 Flicksatz, 1 Torpedo', go: (n) => { wait(n, 1); give(n, { kits: 1, torp: 1 }); return '„Schreib ich auf ihre Rechnung.“'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren', go: () => 'Er hat uns die Hand gegeben. Das macht er sonst nie.' },
    ],
  },
};
const stepsOf = (h: Hunt, s: Stop): Scenes => (goalOf(h) === 'nest' && NEST[s.kind]) || halt(h, s);
const halt = (h: Hunt, s: Stop): Scenes => ((s.looted || lateAt(s, h.come ?? h.hours)) && LATE[s.kind]) || STOPS[s.kind];
/** dieselben Orte, wenn es zum Nest geht: niemand flieht, dafür hört etwas zu */
const NEST: Partial<Record<StopKind, Scenes>> = {
  funk: {
    text: () => 'Das Relais sendet seine Kennung, dazwischen liegt ein zweiter Takt. Letzter Eintrag im Wartungsbuch, vier Tage alt: „Störung kommt von draußen. Bleibe über Nacht.“ Die Koje ist gemacht.',
    steps: () => [
      { label: 'Den Takt mitschneiden', hint: '2 Stunden · Nilai glaubt, dass das Nest darauf hört', go: (n) => { wait(n, 2); flag(n, 'lied'); n.gains.push('Aufnahme an Bord'); return 'Elf Töne, Pause, elf Töne. Nach der dritten Runde hat jemand mitgeklopft. Von uns war es keiner.'; } },
      { label: 'Relais abschalten', hint: 'vielleicht wird es dann ruhiger', go: (n, r) => { if (r() < 0.65) { gain(n, 3); return 'Die Kennung brach mitten im Wort ab. Danach war es zum ersten Mal seit Tagen still.'; } wait(n, 1); return 'Die Kennung ist aus. Der zweite Takt läuft weiter, etwas näher als vorhin.'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren', go: () => 'Wir haben das Licht in der Koje ausgemacht und die Schleuse zugezogen.' },
    ],
  },
  frachter: {
    text: () => 'Notruf auf Kanal 9: Reaktor steht, die Luft geht zu Ende, elf Leute. An der Bordwand kleben Splitter, klein wie Fingernägel. Vorgestern waren es drei, sagen sie, heute zählen sie nicht mehr.',
    steps: (h) => STOPS.frachter.steps(h),
  },
  dock: {
    text: () => '„Zu dem Fels wollt ihr?“ Der Werftmeister wischt sich die Hände ab, länger als nötig. „Letzte Woche waren drei hier zum Tanken. Einer ist wiedergekommen. Der redet nicht.“',
    steps: (h) => STOPS.dock.steps(h),
  },
  schleier: {
    text: () => 'Ein Ionenfeld zwischen uns und dem Fels. Drinnen knistern die Leitungen so laut, dass uns draußen niemand hört.',
    steps: () => [
      { label: 'Mitten hindurch', hint: 'Unruhe −3 · kostet Hülle, der Generator leidet', go: (n) => { gain(n, 3); give(n, { hull: -0.12 }); n.ship.sys.schild = Math.min(n.ship.sys.schild, 0.45); n.gains.push('Generator angeschlagen'); return 'Sechs Sicherungen, ein Kabelbrand. Auf der anderen Seite war Kanal 9 leer.'; } },
      { label: 'Am Rand entlang', hint: '1 Stunde · ungefährlich', go: (n) => { wait(n, 1); return 'Langsam und langweilig. Genau richtig.'; } },
    ],
  },
  xenon: {
    text: () => 'Ein einzelner Xenon P steht quer vor dem Geröll und tastet Fels für Fels ab. Er sucht dasselbe wie wir. Teilen will er nicht.',
    steps: (h) => STOPS.xenon.steps(h),
  },
};
const STOPS: Record<StopKind, Scenes> = {
  wrack: {
    text: () => 'Antrieb kalt, Luken offen. Auf Deck 3 brennt noch Licht. Die Schleppkupplung ist sauber durchtrennt, dahinter fehlt die ganze Ladung.',
    steps: () => [
      { label: 'Gründlich ausschlachten', hint: '3 Stunden · Flicksatz, Raketen, 1 Torpedo', go: (n, r) => {
        wait(n, 3); give(n, { kits: 1, mis: 0.4, torp: 1 });
        if (r() < 0.25) { const i = Math.floor(r() * 4); n.ship.hurt[i] = true; n.gains.push('Jemand verletzt'); return 'Im Maschinenraum stand noch Druck auf der Leitung. Die Teile sind an Bord, aber jemand hat sich verbrannt.'; }
        return 'Vier Mann, drei Stunden, zwei volle Schlitten. In der Messe standen noch sechs Teller auf dem Tisch.';
      } },
      { label: 'Nur die Raketen holen', hint: '1 Stunde · Raketen', go: (n) => { wait(n, 1); give(n, { mis: 0.4 }); return 'Die Werfer waren geladen. Hier hat niemand mehr geschossen.'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren', go: () => 'Das Licht auf Deck 3 brennt weiter.' },
    ],
  },
  funk: {
    text: () => 'Die Richtmaß hat hier vor kurzem gesendet. Der Speicher ist nicht gelöscht, nur das Siegel fehlt.',
    steps: () => [
      { label: 'Speicher auswerten', hint: '2 Stunden · zeigt eine Schwachstelle', go: (n, r) => { wait(n, 2); const q = scar(n, r); if (!q) return 'Nichts, was wir nicht schon wussten.'; n.gains.push(`Schwachstelle: ${PART[q]}`); return `Eine Bestellung für Ersatzteile, dringend: „${PART[q]}“. Zweimal gemahnt, nie geliefert.`; } },
      { label: 'Falschen Tanker melden', hint: '1 Stunde · bremst sie, wenn sie es glaubt', go: (n, r) => { wait(n, 1); if (r() < 0.7) { gain(n, 5); return 'Sie hat bestätigt. Jetzt wartet sie an einem Treffpunkt auf ein Tankschiff, das es nicht gibt.'; } wait(n, 1); return 'Gegenfrage nach dem Tageskode. Wir hatten keinen. Sie fliegt jetzt schneller.'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren', go: () => 'Das Relais funkt weiter seine Kennung, alle vierzig Sekunden.' },
    ],
  },
  frachter: {
    text: () => 'Notruf auf Kanal 9: Reaktor steht, die Luft geht zu Ende, elf Leute. Die Richtmaß ist vor ihnen vorbeigeflogen und hat nicht geantwortet.',
    steps: (h) => [
      { label: 'Reaktor in Gang bringen', hint: '3 Stunden · ihre Ärztin versorgt unsere Leute, 1 Flicksatz', go: (n) => { wait(n, 3); heal(n); give(n, { kits: 1, hull: 0.1 }); n.lane = true; flag(n, 'geholfen'); n.friend = stopAt(n)!.name; n.gains.push(goalOf(n) === 'richtmass' ? 'Sie kennen den Weg durch die Minen vor dem Tor' : 'Sie haben sich unsere Kennung aufgeschrieben'); return 'Um kurz nach vier lief die Lüftung wieder. Die Ärztin hat gleich bei uns weitergemacht.'; } },
      { label: 'Flicksatz dalassen', hint: '−1 Flicksatz · sie kennen eine Abkürzung', ...(h.ship.kits ? {} : { no: 'kein Flicksatz an Bord' }), go: (n) => { give(n, { kits: -1 }); gain(n, 3); return 'Zum Dank kam eine Kurskarte: durch das alte Fahrwasser, das keiner mehr benutzt.'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren', go: (n) => { flag(n, 'ignoriert'); n.log.push({ h: n.hours, text: 'Notruf auf Kanal 9 nicht beantwortet.' }); return 'Der Notruf lief noch zwanzig Minuten auf dem Lautsprecher. Dann hat jemand den Kanal gewechselt.'; } },
    ],
  },
  dock: {
    text: () => 'Zwei freie Arme, ein müder Werftmeister. „Rot? Ihr seid das mit der Richtmaß. Die war gestern hier und wollte einen Drehkranz. Hab ich nicht.“',
    steps: () => [
      { label: 'Alles instand setzen', hint: '5 Stunden · Schiff wie neu, Vorräte voll', go: (n) => { wait(n, 5); n.ship = { ...fresh(n.with), kits: Math.max(n.ship.kits, 2), torp: Math.max(n.ship.torp, huntShip(n).torps), hurt: n.ship.hurt }; heal(n); n.gains.push('Schiff wie neu'); mend(n, 0.5); return 'Fünf Stunden, drei Schweißer. Der Lack passt nicht ganz, der Rest schon.'; } },
      { label: 'Nur Hülle und Systeme', hint: '2 Stunden · Hülle +40 %, alle Systeme', go: (n) => { wait(n, 2); give(n, { hull: 0.4 }); for (const id of Object.keys(n.ship.sys) as SysId[]) n.ship.sys[id] = 1; n.gains.push('Alle Systeme'); mend(n, 0.25); return 'Platten drauf, Systeme durchgemessen. „Kommt wieder, wenn ihr Zeit habt.“'; } },
      { label: 'Nur laden', hint: '1 Stunde · Raketen voll, 2 Torpedos', go: (n) => { wait(n, 1); give(n, { mis: 1, torp: 2 }); return 'Der Kran lief schon, als wir festmachten.'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren', go: () => 'Der Werftmeister hat uns nachgesehen und den Kopf geschüttelt.' },
    ],
  },
  schleier: {
    text: () => 'Vier Stunden Umweg oder mitten hindurch. Drinnen knistern die Leitungen, und das Peilgerät zeigt überallhin.',
    steps: () => [
      { label: 'Mitten hindurch', hint: 'holt 3 Stunden auf · kostet Hülle, der Generator leidet', go: (n) => { gain(n, 3); give(n, { hull: -0.12 }); n.ship.sys.schild = Math.min(n.ship.sys.schild, 0.45); n.gains.push('Generator angeschlagen'); return 'Sechs Sicherungen, ein Kabelbrand. Aber auf der anderen Seite stand ihre Abgasspur noch deutlich im Raum.'; } },
      { label: 'Am Rand entlang', hint: '1 Stunde · ungefährlich', go: (n) => { wait(n, 1); return 'Langsam und langweilig. Genau richtig.'; } },
    ],
  },
  rate: {
    text: () => 'Quer in der Fahrrinne liegt die Letzte Rate. Bo Kantor verlangt einen Flicksatz Zoll. Kommt sie davon, warnt sie die Richtmaß.',
    steps: (h) => [
      { label: 'Kämpfen', hint: 'Beute: Flicksatz, 2 Torpedos, Raketen', fight: 'rate' },
      { label: 'Zoll zahlen', hint: '−1 Flicksatz', ...(h.ship.kits ? {} : { no: 'kein Flicksatz an Bord' }), go: (n) => { flag(n, 'zoll'); give(n, { kits: -1 }); return '„Beehrt uns wieder.“ Im Hintergrund hat ein Hund gebellt.'; } },
      { label: 'Umfahren', hint: '3 Stunden', go: (n) => { wait(n, 3); return 'Drei Stunden durch Staub, und Kantor hat die ganze Zeit gewinkt.'; } },
    ],
  },
  kisten: {
    text: () => 'Siebzehn Kisten, in einer Reihe, als hätte sie jemand im Vorbeifliegen abgezählt. Auf jeder klebt ein Siegel. Auf der dritten klebt noch etwas anderes.',
    steps: () => [
      { label: 'Einsammeln', hint: '1 Stunde · die Ladung zählt am Ende wieder ganz', go: (n, r) => { wait(n, 1); n.crates = true; n.gains.push('Kisten an Bord'); if (r() < 0.45) { give(n, { hull: -0.2 }); const i = Math.floor(r() * 4); n.ship.hurt[i] = true; n.gains.push('Jemand verletzt'); return 'Bei Kiste drei war der Deckel nicht vernagelt, sondern verdrahtet. Sechzehn haben wir trotzdem.'; } return 'Siebzehn Kisten, siebzehn Siegel. Das Ding auf Nummer drei war nur ein Kaugummi.'; } },
      { label: 'Erst mit der Sonde prüfen', hint: '2 Stunden · sicher', go: (n) => { wait(n, 2); n.crates = true; n.gains.push('Kisten an Bord'); give(n, { mis: 0.3 }); return 'Nummer drei war verdrahtet. Den Zünder haben wir ausgebaut, den Sprengstoff behalten.'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren, die Kisten bleiben hier', go: () => 'Sie wird gewusst haben, dass wir überlegen. Allein das hat sie drei Minuten gekostet und uns fünf.' },
    ],
  },
  konvoi: {
    text: () => 'Ein Versorger der Hegemonie, allein, die Positionslichter vorschriftsmäßig. An der Bordwand steht ein Wiegeplan mit Uhrzeiten. Die Senkblei steht drauf, für heute.',
    steps: (h) => [
      { label: 'Mit falscher Kennung anlegen', hint: 'keine Zeit verloren · 60 Prozent, dass es klappt', go: (n, r) => { if (r() < 0.6) { give(n, { kits: 1, torp: 1, mis: 0.4 }); const q = scar(n, r); if (q) n.gains.push(`Schwachstelle: ${PART[q]}`); return 'Der Lademeister hat dreimal auf die Liste gesehen und zweimal auf uns. Dann hat er unterschrieben.'; } addLead(n, 2); louder(n, 2); return '„Kennung ist von gestern.“ Danach ging alles sehr schnell, und sie wissen jetzt, dass wir kommen.'; } },
      { label: 'Ihre Torpedos unbrauchbar machen', hint: '2 Stunden · die Senkblei bekommt keinen Nachschub', go: (n) => { wait(n, 2); n.foe.torps = 2; n.gains.push('Senkblei fast ohne Torpedos'); return 'Zwei Leute, ein Schraubenschlüssel, vierzehn Zünder. Von außen sieht man nichts.'; } },
      { label: 'Lotsen umstimmen', hint: h.ship.kits ? '−1 Flicksatz · er nennt ihr nächstes Etappenziel' : 'kein Flicksatz an Bord', ...(h.ship.kits ? {} : { no: 'kein Flicksatz an Bord' }), go: (n) => { give(n, { kits: -1 }); gain(n, 4); return '„Ich habe eine Schwester auf Relais 14“, sagte er. „Von mir haben Sie das nicht.“'; } },
      { label: 'Vorbeifliegen', hint: 'keine Zeit verloren', go: () => 'Er hat uns gegrüßt, wie es die Vorschrift verlangt.' },
    ],
  },
  geode: {
    text: () => 'Ein Fels, aufgeplatzt wie eine Nuss. Innen stehen Kristalle in Ringen, und wenn man das Triebwerk abstellt, hört man sie. Vaska sagt, das sei Einbildung. Vaska hat Gänsehaut.',
    steps: () => [
      { label: 'Ton aufzeichnen', hint: '2 Stunden · Nilai glaubt, dass das Nest darauf hört', go: (n) => { wait(n, 2); flag(n, 'lied'); n.gains.push('Aufnahme an Bord'); return 'Elf Töne, dann Pause, dann wieder elf. Nach der vierten Runde hat das ganze Schiff mitgesummt, ohne es zu merken.'; } },
      { label: 'Kristalle brechen', hint: '1 Stunde · Flicksatz und Raketen, aber laut', go: (n) => { wait(n, 2); n.hours -= 1; give(n, { kits: 1, mis: 0.4 }); return 'Beim ersten Schlag wurde es im ganzen Fels dunkel. Beim zweiten hat etwas zurückgeklopft.'; } },
      { label: 'Umkehren', hint: 'keine Zeit verloren', go: () => 'Das Summen hat noch eine Stunde angehalten. Im Rumpf, nicht im Funk.' },
    ],
  },
  senkblei: {
    text: (h) => (h.alarm ? 'Keine Antwort. Auf ihrem Vorschiff werden Schotten geschlossen, eins nach dem anderen, von vorn nach hinten.' : `${readyOf(h).text}${has(h, 'geholfen') ? ' Auf Kanal 9 meldet sich der Frachter: Er ist in der Nähe, falls man ihn braucht.' : ''}`),
    steps: (h) => {
      const z = readyOf(h);
      return [
        { label: z.scene === 'ruhe' && !h.alarm ? 'Anschleichen und feuern' : 'Angreifen', hint: h.alarm ? 'sie ist gewarnt' : z.rule, fight: 'senkblei' },
        ...(h.alarm ? [] : [{ label: 'Übergabe verlangen', hint: `gelingt selten ohne einen Schuss${h.foe.scars.length ? ', aber wir kennen ihre Schwachstellen' : ''}`, stay: true, go: (n: Hunt, r: () => number) => { if (r() < 0.12 + 0.1 * n.foe.scars.length + (sailing() ? 0.12 : 0)) { n.phase = 'ende'; n.won = true; n.cargo = 'ganz'; n.log.push({ h: n.hours, text: 'Senkblei ohne einen Schuss übernommen.' }); return '„Sie nennen mir den Namen meines defekten Generators.“ Pause. „Ich habe hundertachtzig Leute und keinen Grund, sie für ein Bauteil zu verlieren. Schleuse zwei.“'; } n.alarm = true; return ''; } }]),
        { label: 'Abdrehen', hint: 'Schiff und Leute heil nach Hause', go: (n: Hunt) => { n.phase = 'ende'; n.won = false; n.cargo = 'weg'; return 'Sie hat uns nachgesehen, ohne zu drehen. 420 Meter haben das nicht nötig.'; } },
      ];
    },
  },
  nest: {
    text: (h) => (h.beyond ? 'Die Wächterin ist zerbrochen. Dahinter öffnet sich der Fels, so hoch wie eine Werfthalle. In der Mitte hängt ein Kristall, groß wie ein Beiboot, und leuchtet im Takt eines sehr langsamen Pulses.' : readyOf(h).text),
    steps: (h) => (h.beyond ? [
      { label: 'Ladungen legen und sprengen', hint: 'das Nest ist Geschichte', go: (n) => { n.phase = 'ende'; n.won = true; n.cargo = 'ganz'; return 'Es gab keinen Knall. Das Licht ging aus, und dann war der Fels einfach nur noch Fels.'; } },
      { label: 'Den großen Kristall mitnehmen', hint: 'sicher ein Beuteteil, aber alle werden wach', go: (n, r) => { n.phase = 'ende'; n.won = true; n.cargo = 'halb'; flag(n, 'kristall'); if (r() < 0.5) give(n, { hull: -0.25 }); return 'Vier Mann, ein Netz, und hinter uns wurde es hell. Wir haben nicht nachgezählt, wie viele es waren.'; } },
      { label: 'In Ruhe lassen', hint: 'niemand weiß, was dann passiert', go: (n) => { n.phase = 'ende'; n.won = true; n.cargo = 'halb'; n.log.push({ h: n.hours, text: 'Nest nicht gesprengt.' }); return 'Wir sind rückwärts hinausgeflogen, Licht aus. Der Puls ist langsamer geworden. Seit wir zurück sind, knistert Kanal 9 nicht mehr.'; } },
    ] : [
      ...(has(h, 'lied') && h.lead > 2 ? [{ label: 'Die Aufnahme abspielen', hint: 'elf Töne, Pause, elf Töne', stay: true, go: (n: Hunt) => { n.flags = n.flags!.filter((q) => q !== 'lied'); n.lead = Math.max(0, n.lead - 6); n.gains.push('Unruhe −6'); return ''; } }] : []),
      { label: 'Die Wächterin angreifen', hint: readyOf(h).rule, fight: 'khaak' as FoeId },
      { label: 'Abdrehen', hint: 'Schiff und Leute heil nach Hause', go: (n) => { n.phase = 'ende'; n.won = false; n.cargo = 'weg'; return 'Drei Bergleute haben gefragt, ob es noch da ist. Wir haben gesagt: ja. Mehr wollten sie nicht wissen.'; } },
    ]),
  },
  xenon: {
    text: () => 'Ein einzelner Xenon P auf Gegenkurs, Schilde oben. Er hat die Richtmaß durchgelassen. Uns nicht.',
    steps: () => [
      { label: 'Kämpfen', hint: 'freie Bahn: holt 3 Stunden auf, dazu 1 Flicksatz', fight: 'xenon' },
      { label: 'Antrieb aus und warten', hint: '3 Stunden', go: (n) => { wait(n, 3); return 'Drei Stunden ohne Licht und Heizung. Er ist in achthundert Metern Abstand vorbeigezogen.'; } },
      { label: 'Durchbrechen', hint: 'keine Zeit verloren · kostet Hülle und ein System', go: (n, r) => { give(n, { hull: -0.22 }); const ids = (['turmL', 'turmR', 'schild', 'antrieb'] as SysId[]).filter((k) => k in n.ship.sys), id = ids[Math.floor(r() * ids.length)]; n.ship.sys[id] = Math.min(n.ship.sys[id], 0.3); n.gains.push('Ein System angeschlagen'); return 'Volle Kraft, ein Fass rollte durch den Gang, dann waren wir vorbei.'; } },
    ],
  },
  khaak: {
    text: () => 'Zwischen den Felsen wachsen Kristalle, mannshoch, alle in dieselbe Richtung. Davor steht eine Kha’ak-Korvette und rührt sich nicht. Das Funkgerät knistert im Takt.',
    steps: () => [
      { label: 'Kämpfen', hint: 'Beute aus ihrem Rumpf, wenn genug davon übrig bleibt, dazu Raketen', fight: 'khaak' },
      { label: 'Am Rand schürfen', hint: '1 Stunde · 1 Flicksatz, sie könnte aufwachen', go: (n, r) => { wait(n, 1); give(n, { kits: 1 }); if (r() < 0.35) { give(n, { hull: -0.15 }); return 'Beim dritten Splitter ging ein Strahl quer über die Steuerbordseite. Wir haben den Schlitten zurückgelassen und den Rest behalten.'; } return 'Vierzig Minuten in Socken auf dem Schlitten, damit nichts klappert. Sie hat sich nicht gerührt.'; } },
      { label: 'Umfliegen', hint: '2 Stunden', go: (n) => { wait(n, 2); return 'Weiter Bogen, Licht aus. Das Knistern hat erst nach zwei Stunden aufgehört.'; } },
    ],
  },
  richtmass: {
    text: (h) => (h.guard && !h.foe.met && !h.beyond ? (h.alarm ? 'Keine Antwort. Sie dreht den Bug zu uns.' : 'Hinter der Senkblei liegt die Richtmaß, die Frachtluken offen. Zum Schließen hatte sie keine Zeit.') : h.beyond ? 'Auf der anderen Seite ist es still. Die Ladung ist weg, die Frachtluken stehen offen. Vor ihr liegen Minen, sie hat uns erwartet.' : h.foe.met ? 'Da ist sie wieder. Die Platten sind frisch geflickt, und diesmal fliegt sie nicht weiter.' : h.alarm ? 'Kein Wort. Dann gehen drüben alle Positionslichter aus, und der Tanker reißt sich los.' : readyOf(h).text),
    steps: (h) => {
      if (guarded(h)) return [
        { label: 'Die Senkblei angreifen', hint: `Fregatte, 420 Meter, dazu ${GUARD_WING} Jäger. Danach kommt die Richtmaß`, fight: 'senkblei' },
        { label: 'Abdrehen', hint: 'Schiff und Leute heil nach Hause', go: (n) => { n.phase = 'ende'; n.won = false; n.cargo = 'weg'; return 'Der Waran hat gewendet, elf Minuten lang, und niemand hat uns verfolgt. Auf dem offenen Kanal hat jemand gelacht.'; } },
      ];
      if (h.guard && !h.foe.met) return [
        { label: 'Übergabe verlangen', hint: 'ihre Fregatte ist geschlagen, das macht Eindruck', go: (n, r) => { if (r() < 0.6) { n.phase = 'ende'; n.won = true; n.cargo = 'halb'; n.log.push({ h: n.hours, text: 'Richtmaß nach dem Gefecht mit der Senkblei übernommen.' }); return '„Sie haben die Senkblei geschlagen.“ Eine lange Pause. „Ich lasse die Schleuse öffnen.“'; } n.alarm = true; return ''; }, stay: true, ...(h.alarm ? { no: 'abgelehnt' } : {}) },
        { label: 'Angreifen', hint: 'sie ist allein, unser Schiff so, wie es jetzt ist', fight: 'richtmass' },
      ];
      if (h.beyond) return [{ label: 'Durch die Minen', hint: h.lane ? 'der Frachter hat uns eine Gasse genannt' : 'ihre Ladung ist schon weg', fight: 'richtmass' }, { label: 'Umkehren', hint: 'Schiff und Leute heil nach Hause', go: (n) => { n.phase = 'ende'; n.won = false; n.cargo = 'weg'; return 'Zurück durchs Tor, bevor es zugeht. Niemand hat etwas gesagt, bis der Kaffee fertig war.'; } }];
      if (h.foe.met || h.alarm) return [{ label: 'Angreifen', hint: h.alarm ? 'sie ist gewarnt, aber noch nicht fertig' : 'angeschlagen, wie wir sie verlassen haben', fight: 'richtmass' }];
      const z = readyOf(h);
      if (z.scene === 'ruhe') return [
        { label: 'Anschleichen und feuern', hint: 'der erste Schuss gehört uns, ihre Systeme sind kalt', fight: 'richtmass' },
        { label: 'Längsseits gehen und entern', hint: 'schnell, aber ihre Leute sind alle an Bord', fight: 'richtmass', close: true, ...(huntShip(h).board ? {} : { no: 'kein Enterkommando an Bord' }) },
        { label: 'Übergabe verlangen', hint: 'gelingt mitunter ohne einen Schuss, sonst ist sie gewarnt', stay: true, go: (n, r) => {
          // bekannte Schwachstellen machen Eindruck
          if (r() < 0.35 + 0.12 * n.foe.scars.length) { n.phase = 'ende'; n.won = true; n.cargo = 'ganz'; n.log.push({ h: n.hours, text: 'Richtmaß ohne einen Schuss übernommen.' }); return 'Lange nichts. Dann die Stimme des Kommandanten, sehr ruhig: „Einundvierzig Leute, elf davon draußen am Rumpf. Ich übergebe das Schiff.“'; }
          n.alarm = true; return '';
        } },
      ];
      return [{ label: z.scene === 'tor' ? 'Hinterher' : z.scene === 'falle' ? 'In die Minen' : 'Stellen', hint: z.rule, fight: 'richtmass' }];
    },
  },
};

// ---------- Eigene Züge des Ziels ----------

const EVENT_NAME: Record<EventId, string> = { anruf: 'Anruf', passagier: 'Blinder Passagier', knistern: 'Das Knistern' };
/** verminte Zufahrt: vor dem eigentlichen Halt zu entscheiden */
const MINED: Scenes = {
  text: (h) => (goalOf(h) === 'nest' ? 'Zwischen uns und dem Halt hängen Splitter, tausende, fast durchsichtig. Einer hat eben die Richtung geändert.' : `Die Zufahrt ist vermint. Frisch, die Schutzkappen treiben noch daneben. Sie hat gewusst, dass wir hier halten.`),
  steps: () => {
    const P = sailing(), nm = P ? PRIZES[P.id].name : '';
    return [
      { label: 'Mitten hindurch', hint: 'keine Zeit verloren · kann Hülle kosten', go: (n, r) => { if (r() < 0.55) { give(n, { hull: -0.2 }); return 'Die erste ging neben Deck zwei hoch, die zweite unter Deck zwei. Es heißt jetzt anders.'; } return 'Jorun hat vier Minuten lang nicht geatmet. Wir anderen auch nicht.'; } },
      { label: 'Räumen', hint: '2 Stunden · was wir entschärfen, behalten wir', go: (n) => { wait(n, 2); give(n, { kits: 1, mis: 0.3 }); return 'Elf Stück, von Hand. Orrek hat jeder einen Namen gegeben, bevor er sie aufgeschraubt hat.'; } },
      ...(P ? [{ label: `Die ${nm} voranschicken`, hint: 'keine Zeit verloren, sie räumt mit den Türmen und bekommt den Rest ab', go: (n: Hunt) => { mend(n, -0.15); return `Die ${nm} hat sich quer davorgelegt und geschossen, bis nichts mehr blinkte. „War das alles?“, kam es über Funk.`; } }] : []),
    ];
  },
};
const EVENTS: Record<EventId, Scenes> = {
  anruf: {
    text: (h) => (goalOf(h) === 'senkblei' ? `„Unbekanntes Schiff. Sie folgen uns seit ${h.hours} Stunden im selben Abstand. Ich lasse das vermerken. Nennen Sie mir einen Grund, es bei einem Vermerk zu belassen.“` : has(h, 'ignoriert') ? '„Sie haben den Notruf auf Kanal 9 auch gehört. Und sind weitergeflogen, wie ich. Also sparen wir uns, wer von uns der Gute ist. Kehren Sie um.“' : '„Sie sind hartnäckig. Ich habe Befehl, die Kisten durchs Tor zu bringen, und keinen Befehl, Sie zu töten. Noch nicht. Kehren Sie um.“'),
    steps: (h) => [
      { label: '„Was ist in den Kisten?“', hint: 'vielleicht sagt er mehr, als er will', go: (n, r) => { flag(n, 'namen'); if (r() < 0.6) { const q = scar(n, r); if (q) n.gains.push(`Schwachstelle: ${PART[q]}`); } return goalOf(h) === 'senkblei' ? 'Lange Stille. „Listen“, sagt die Stimme dann. „Man hat uns gesagt, wir sollen sie nicht lesen. Ich habe eine gelesen.“ Der Kanal ist danach noch neun Sekunden offen geblieben. Nilai hat alles mitgeschnitten.' : 'Lange Stille. „Namen“, sagt er dann. „Zweihundertzwölf Kisten voll Namen.“ Der Kanal ist danach noch neun Sekunden offen geblieben. Nilai hat alles mitgeschnitten.'; } },
      { label: '„Wir kommen.“', hint: 'er macht sich bereit, aber er macht auch Fehler', go: (n) => { flag(n, 'gereizt'); gain(n, 3); return 'Er hat aufgelegt, bevor der Satz zu Ende war. Zehn Minuten später hat sie den Kurs geändert, auf den kürzeren, schlechteren.'; } },
      { label: 'Schweigen und peilen', hint: 'Nilai braucht dreißig Sekunden Sendung', go: (n, r) => { if (r() < 0.65) { gain(n, 4); return 'Er hat einundvierzig Sekunden geredet. Zwölf hätten gereicht.'; } wait(n, 1); return 'Er hat nach neun Sekunden aufgehört. Er wusste genau, warum.'; } },
    ],
  },
  passagier: {
    text: () => 'Seit gestern fehlen drei Rationen. Vaska hat jemanden hinter den Kühlrohren gefunden, vom Wrack mitgekommen, Schweißbrille um den Hals, beide Hände oben. „Ich wollte fragen. Ihr hattet es eilig.“',
    steps: () => [
      { label: 'An Bord behalten', hint: 'jemand, der schweißen kann. Oder jemand, der sendet', go: (n, r) => { if (r() < 0.7) { flag(n, 'schweisser'); give(n, { hull: 0.15 }); n.gains.push('Schweißt ab jetzt unterwegs mit'); return 'Am Abend war das Leck an Schott sechs dicht, das wir seit zwei Jahren suchen.'; } flag(n, 'spitzel'); addLead(n, 3); louder(n, 3); return 'In der Nacht ging eine Sendung raus, elf Sekunden, verschlüsselt. Danach war das Beiboot weg und die Schweißbrille lag auf dem Tisch.'; } },
      { label: 'Am nächsten Halt absetzen', hint: 'keine Fragen, keine Folgen', go: () => 'Mit zwei Rationen und einer Decke. „Verständlich“, war alles.' },
      { label: 'Ausfragen', hint: '1 Stunde · vielleicht weiß er etwas', go: (n, r) => { wait(n, 1); const q = scar(n, r); if (q) n.gains.push(`Schwachstelle: ${PART[q]}`); return 'Hat zwei Jahre auf einer Werft der Hegemonie Nähte gezogen. Und hat ein gutes Gedächtnis für schlechte Nähte.'; } },
    ],
  },
  knistern: {
    text: () => 'Nilai hat die Kopfhörer abgenommen und auf den Tisch gelegt. „Es ist nicht zufällig. Es antwortet. Nur nicht uns.“',
    steps: () => [
      { label: 'Zurücksenden', hint: 'dieselbe Folge, nur langsamer', go: (n, r) => { if (r() < 0.5) { gain(n, 3); return 'Es wurde still. Vier Stunden lang, auf allen Kanälen. So still, dass der Koch gefragt hat, ob das Funkgerät kaputt ist.'; } addLead(n, 2); louder(n, 2); return 'Es hat geantwortet. Diesmal uns.'; } },
      { label: 'Aufzeichnen', hint: '1 Stunde · kann am Nest nützen', go: (n) => { wait(n, 1); flag(n, 'lied'); n.gains.push('Aufnahme an Bord'); return 'Elf Töne, Pause, elf Töne. Nilai hat die Rolle mit „nicht abspielen“ beschriftet und unterstrichen.'; } },
      { label: 'Funkgerät aus', hint: 'leise weiter', go: () => 'Ohne das Knistern war es fast schlimmer.' },
    ],
  },
};
/** nach jeder Fahrt handelt auch das Ziel: höchstens einmal dasselbe, passend dazu, wie nah wir sind */
function foeMove(n: Hunt, r: () => number): void {
  const c = n.route.length, next = n.cols[c], goal = goalOf(n), nest = goal === 'nest', done = n.moves!;
  if (!next || n.foe.met) return;
  const last = isGoal(next[0].kind), plain = next.filter((q) => !isGoal(q.kind)), pool: [MoveId, number][] = [];
  const can = (id: MoveId, w: number) => { if (!done.includes(id)) pool.push([id, w]); };
  if (!last) {
    can('minen', n.lead < 5 ? 3 : 1.6);
    if (!nest && plain.some((q) => LATE[q.kind] && !q.looted)) can('pluendern', n.lead > 5 ? 3 : 1.4);
    if (goal === 'richtmass' && plain.some((q) => ['funk', 'wrack', 'schleier', 'dock'].includes(q.kind))) can('abwurf', n.lead < 6 ? 3 : 1);
    if (plain.some((q) => ['rate', 'xenon', 'khaak'].includes(q.kind))) can('kopfgeld', 1.8);
  }
  if (!nest && c > 1) can('anruf', 2.6);
  if (nest) can('knistern', 2.6);
  if (n.log.some((q) => /ausschlachten/.test(q.text))) can('passagier', 4);
  if (!pool.length || r() < 0.12) return;
  let x = r() * pool.reduce((a, [, w]) => a + w, 0), id = pool[0][0]; for (const [k, w] of pool) { x -= w; if (x <= 0) { id = k; break; } }
  done.push(id);
  const who = `Die ${HUNT_GOALS[goal].name}`, news = (text: string, from: 'ziel' | 'crew' = 'ziel', q?: Stop) => { n.news = { text, from, ...(q ? { at: next.indexOf(q) } : {}) }; n.log.push({ h: n.hours, text }); }, pick = (f: (q: Stop) => boolean) => { const l = plain.filter(f); return l[Math.floor(r() * l.length)]; };
  if (id === 'minen') { const q = pick(() => true); q.mined = true; news(nest ? `${q.name}: Davor hängt ein Splitterfeld, das gestern nicht auf der Karte war.` : `${q.name}: Die Zufahrt ist vermint, das war ${who.replace('Die', 'die')}. Ein Schürfer hat es auf Kanal 9 gemeldet, bevor er auflegte.`, 'ziel', q); }
  else if (id === 'pluendern') { const q = pick((k) => !!LATE[k.kind] && !k.looted); q.looted = true; news(`${q.name}: Rauch auf dem Schirm. ${who} war schon dort, viel ist da nicht mehr zu holen.`, 'ziel', q); }
  else if (id === 'abwurf') { const q = pick((k) => ['funk', 'wrack', 'schleier', 'dock'].includes(k.kind)); Object.assign(q, { kind: 'kisten', name: NAMES.kisten[0], way: 1, until: undefined, mined: false, looted: false }); n.dropped = true; addLead(n, 2); news(`${who} wirft Ladung ab, um schneller zu werden. Siebzehn Kisten treiben auf unserem Weg.`, 'ziel', q); }
  else if (id === 'kopfgeld') { const q = pick((k) => ['rate', 'xenon', 'khaak'].includes(k.kind)); q.bounty = q.kind === 'rate' ? 2 : 3; news(q.kind === 'rate' ? 'Auf Kanal 3 läuft eine Liste. Wir stehen oben, 4.000 Credits. Kantor hat sich zwei Jäger dazugeholt.' : `${q.name}: Dort ist es voller geworden, drei Kontakte mehr als vorhin.`, 'crew', q); }
  else { n.event = id; n.phase = 'ereignis'; }
  // Zoll bezahlt: Kantor hält Wort und schickt eine Karte
  if (has(n, 'zoll') && !n.lane && r() < 0.5) { n.lane = true; n.log.push({ h: n.hours, text: 'Kantor schickt eine Minenkarte. „Quittung liegt bei.“' }); n.news ??= { text: 'Kantor schickt eine Minenkarte vom Sprungtor. „Quittung liegt bei.“', from: 'crew' }; }
}

/** wie wir sie antreffen, je nach Vorsprung: vier verschiedene Schlussgefechte */
export interface Ready { scene: Scene; name: string; text: string; /** worauf es ankommt */ rule: string; hull: number; torps: number; cargo: Cargo; tone: 'gut' | 'normal' | 'schlecht' | 'knapp'; /** bis zu diesem Vorsprung */ max: number }
export const READY: Ready[] = [
  { scene: 'ruhe', max: 2, name: 'am Tanker', text: 'Sie hängt am Tanker, die Wartungsklappen offen, Schilde unten. Elf Leute sind draußen am Rumpf. Noch hat uns niemand gesehen.', rule: 'Schilde unten, Antrieb kalt', hull: 0.9, torps: 4, cargo: 'ganz', tone: 'gut' },
  { scene: 'offen', max: 5, name: 'gefechtsklar', text: 'Sie hat uns kommen sehen und gewendet. Bug voraus, Türme besetzt.', rule: 'offenes Gefecht, ihre Ladung ist noch an Bord', hull: 1, torps: 6, cargo: 'ganz', tone: 'normal' },
  { scene: 'falle', max: 8, name: 'im Hinterhalt', text: 'Sie hatte Zeit. Zwischen uns und ihr liegen Minen, dahinter steht ein Geschützturm, den sie aus dem eigenen Rumpf gebaut hat.', rule: 'erst durch die Minen, dann gegen sie. Ein Teil der Ladung ist schon weg', hull: 1, torps: 6, cargo: 'halb', tone: 'schlecht' },
  { scene: 'tor', max: 12, name: 'kurz vor dem Tor', text: 'Sie wendet nicht. Volle Fahrt auf das Sprungtor, die Ladung an Bord. Zerstören müssen wir sie nicht: Ohne Antrieb kommt sie nirgendwo hin.', rule: 'Antrieb ausschalten, bevor sie durch ist', hull: 1, torps: 8, cargo: 'ganz', tone: 'knapp' },
];
/** Vorsprung, bis zu dem die ersten drei Lagen gelten: kleine Schiffe kommen näher heran, große sieht sie früh */
const NEAR: Partial<Record<DuelShipId, [number, number, number]>> = { mamba: [2, 6, 9], balaur: [2, 6, 9], chimera: [2, 5, 8], sturmfregatte: [0, 3, 6], klapperschlange: [0, 2, 5] };
/** dem Waran läuft sie nicht davon, sie holt Verstärkung und stellt sich */
const BACKED: Ready = { scene: 'offen', max: 12, name: 'hinter der Senkblei', text: 'Sie ist nicht mehr allein. Zwischen uns und ihr liegt quer die Senkblei, 420 Meter Fregatte, die Schotten schon dicht. Dahinter lädt die Richtmaß in aller Ruhe um.', rule: 'erst die Fregatte, dann die Richtmaß. Ein Teil der Ladung ist umgeladen', hull: 0.85, torps: 4, cargo: 'halb', tone: 'knapp' };
/** steht die Senkblei zwischen uns und ihr? */
export const guarded = (h: Hunt): boolean => stopAt(h)?.kind === 'richtmass' && !h.guard && !h.beyond && !h.foe.met && readyOf(h).name === BACKED.name;
const READY_SENK: Ready[] = [
  { scene: 'ruhe', max: 3, name: 'beim Auftanken', text: 'Sie liegt am Tanker, 420 Meter, alle Klappen offen. Auf dem Rumpf laufen Leute mit Schläuchen. Die Türme stehen auf null Grad.', rule: 'Schilde unten, Antrieb kalt, der erste Schuss gehört uns', hull: 0.88, torps: 6, cargo: 'ganz', tone: 'gut' },
  { scene: 'offen', max: 7, name: 'auf Patrouille', text: 'Volle Fahrt voraus, Türme besetzt, Abstände wie mit dem Zirkel gezogen. Sie hat uns gemeldet, bevor wir sie gesehen haben.', rule: 'offenes Gefecht', hull: 1, torps: 9, cargo: 'ganz', tone: 'normal' },
  { scene: 'offen', max: 12, name: 'im Geschwader', text: 'Neben ihr läuft jetzt die Korvette Winkelmaß, davor zwei Bomber. Aus der Patrouille ist ein Geschwader geworden, und es fährt auf uns zu.', rule: 'offenes Gefecht gegen ein ganzes Geschwader', hull: 1, torps: 9, cargo: 'halb', tone: 'knapp' },
];
const READY_NEST: Ready[] = [
  { scene: 'ruhe', max: 3, name: 'schlafend', text: 'Alles dunkel. Vor der Öffnung treibt eine Korvette, die Kristalle matt wie Kohle. Der Ton auf Kanal 9 ist so tief, dass man ihn eher spürt.', rule: 'die Wächterin schläft, der erste Schuss gehört uns', hull: 0.9, torps: 0, cargo: 'ganz', tone: 'gut' },
  { scene: 'offen', max: 7, name: 'halb wach', text: 'Einzelne Lichter im Fels, dann mehr. Die Wächterin hat sich zu uns gedreht. Um sie herum lösen sich Splitter, die keine sind.', rule: 'offenes Gefecht gegen die Wächterin und ihre Jäger', hull: 1, torps: 0, cargo: 'ganz', tone: 'normal' },
  { scene: 'offen', max: 12, name: 'im Schwarm', text: 'Der ganze Fels leuchtet. Es sieht aus wie eine Stadt bei Nacht, bis man merkt, dass sich die Lichter bewegen.', rule: 'der Schwarm ist draußen', hull: 1.1, torps: 0, cargo: 'halb', tone: 'knapp' },
];
export function readyList(h: Hunt): Ready[] {
  if (goalOf(h) === 'senkblei') return READY_SENK;
  if (goalOf(h) === 'nest') return READY_NEST;
  const me = huntShip(h).id, m = NEAR[me];
  return (isHeavy(me) ? [...READY.slice(0, 3), BACKED] : READY).map((q, i) => (m && i < 3 ? { ...q, max: m[i] } : q));
}
export const readyOf = (h: Hunt): Ready => { const L = readyList(h); return L.find((q) => h.lead <= q.max) ?? L[L.length - 1]; };

/** was gerade zu entscheiden ist: ein Ereignis, eine verminte Zufahrt oder der Halt selbst */
function sceneOf(h: Hunt): Scenes | null {
  if (h.phase === 'ereignis' && h.event) return EVENTS[h.event];
  const s = stopAt(h);
  return s ? (s.mined && h.phase === 'halt' ? MINED : stepsOf(h, s)) : null;
}
export const stopText = (h: Hunt): string => tell(h, sceneOf(h)?.text(h) ?? '');
export const choices = (h: Hunt): Choice[] => { const s = sceneOf(h); return s && (h.phase === 'halt' || h.phase === 'ereignis') ? s.steps(h).map((c) => ({ ...c, label: tell(h, c.label), hint: tell(h, loot(h, c.hint)) })) : []; };
/** Texte ans Ziel und an die Besatzung anpassen: Wer gefallen ist, taucht auch in den Geschichten nicht mehr auf */
function tell(h: Hunt, t: string): string {
  const now = duelPast().crew.mates;
  JOBS.forEach((j, i) => { t = t.replaceAll(MATES[j][0].split(' ')[0], now[i].name.split(' ')[0]); });
  const s = stopAt(h), goal = goalOf(h);
  if (goal === 'senkblei' && s && !isGoal(s.kind)) t = t.replaceAll('Richtmaß', 'Senkblei');
  if (goal === 'nest') t = t.replace(/holt (\d) Stunden auf/, 'Unruhe −$1');
  return t;
}
/** Beute im Hinweistext, wie sie auf diesem Schiff ankommt */
function loot(h: Hunt, t: string): string {
  const me = huntShip(h);
  if (!me.torps) t = t.replace(/(\d Torpedos?|1 Torpedo)/, me.missiles ? 'Rumpfplatten' : '§');
  if (!me.missiles) t = t.replace(/(ein paar )?Raketen( voll)?/, 'Rumpfplatten').replace(/, §|§, /, '').replace('§', 'Rumpfplatten');
  return t;
}
/** Zufall eines Halts: fest je Jagd und Etappe, damit Neuladen nichts ändert */
const dice = (h: Hunt): (() => number) => rng(h.seed + h.route.length * 977 + h.hours * 31);
export function decide(h: Hunt, i: number): Hunt {
  const s = stopAt(h), c = s && (h.phase === 'halt' || h.phase === 'ereignis') ? sceneOf(h)!.steps(h)[i] : null;
  if (!s || !c?.go || c.no) return h;
  const n = structuredCopy(h);
  const ev = h.phase === 'ereignis', mined = !ev && !!s.mined;
  n.gains = []; n.mend = undefined; n.note = tell(h, c.go(n, dice(h)));
  // Ereignis und Minen liegen vor dem Halt: danach geht es dort weiter
  if (ev) { n.phase = 'folge'; n.after = 'halt'; } else if (mined) { stopAt(n)!.mined = false; n.phase = 'folge'; n.after = 'halt'; }
  else if (n.phase === 'halt' && !c.stay) n.phase = 'folge';
  if (!n.won) n.log.push({ h: n.hours, text: tell(h, `${ev ? EVENT_NAME[h.event!] : s.name}: ${c.label}${/[.“]$/.test(c.label) ? '' : '.'}`) });
  if (ev) n.event = undefined;
  return n;
}
/** kommen wir hier zu spät an? */
export const lateAt = (s: Stop, hour: number): boolean => s.until !== undefined && hour > s.until;
/** nach der Folge weiter zur Karte */
export function onward(h: Hunt): Hunt { if (h.phase !== 'folge') return h; const n = structuredCopy(h); n.phase = n.after ?? 'karte'; n.after = undefined; n.gains = []; n.note = ''; return n; }

// ---------- Gefechte ----------

/** Jäger der Senkblei */
const GUARD_WING = 2;
export const foeAt = (h: Hunt): FoeId | null => { const s = stopAt(h); if (h.phase === 'halt' && guarded(h)) return 'senkblei'; return h.phase === 'halt' && s && (s.kind === 'rate' || s.kind === 'xenon' || s.kind === 'khaak' || s.kind === 'richtmass' || s.kind === 'senkblei') && !s.mined ? s.kind : h.phase === 'halt' && s?.kind === 'nest' && !h.beyond ? 'khaak' : null; };
export function setupOf(h: Hunt): Setup | null {
  const foe = foeAt(h);
  if (!foe) return null;
  // den Waran nimmt keiner allein an; die Mamba überrascht auch sie
  const big = huntShip(h).sight >= 1;
  const at = stopAt(h)!, back = has(h, 'kantorWeg') && sailing()?.id !== 'rate', friend = has(h, 'geholfen') ? h.friend : undefined;
  if (at.kind === 'senkblei') { const q = readyOf(h), sc = h.alarm ? 'offen' : q.scene, sq = q.tone === 'knapp'; return { foe, carry: h.ship, foeHull: q.hull, foeScars: h.foe.scars, foeTorps: h.foe.torps ?? q.torps, scene: sc, wing: sc === 'ruhe' ? 0 : escortOf(h), ...(sq ? { boots: 1, bombers: 2 } : {}), ...(sc !== 'ruhe' ? { friend, turncoat: back && !sq } : {}) }; }
  if (at.kind === 'nest') { const q = readyOf(h), k = escortOf(h); return { foe, carry: h.ship, foeHull: q.hull, scene: q.scene, wing: Math.ceil(k * 0.7), bombers: q.tone === 'knapp' ? 4 : Math.floor(k * 0.3), ...(q.tone === 'knapp' ? { boots: 1 } : {}), friend: q.scene === 'offen' ? friend : undefined }; }
  if (foe === 'senkblei') return { foe, carry: h.ship, wing: GUARD_WING, friend };
  if (foe !== 'richtmass') return { foe, carry: h.ship, foeHull: big ? 1 : huntShip(h).sight <= 0 ? 0.65 : 0.8, wing: (big ? 2 : 0) + (at.bounty ?? 0) };
  const wing = escortOf(h);
  const q = readyOf(h);
  if (h.guard && !h.foe.met) return { foe, carry: h.ship, foeHull: q.hull, foeScars: h.foe.scars, foeTorps: q.torps, wing: 0 };
  if (h.beyond) return { foe, carry: h.ship, foeHull: Math.max(0.8, Math.min(1, h.foe.hull + 0.2)), foeScars: h.foe.scars, foeTorps: 6, scene: 'falle', lane: h.lane, wing };
  if (h.foe.met) return { foe, carry: h.ship, foeHull: Math.min(0.85, h.foe.hull + 0.25), foeScars: h.foe.scars, foeTorps: h.foe.torps ?? 2, wing };
  return { foe, carry: h.ship, foeHull: q.hull, foeScars: h.foe.scars, foeTorps: q.torps, scene: h.alarm ? 'offen' : q.scene, close: h.close, lane: h.lane, wing: q.scene === 'ruhe' ? 0 : wing, ...((h.alarm ? 'offen' : q.scene) === 'offen' ? { friend, turncoat: back } : {}) };
}
export interface FightEnd { how: Outcome; carry: Carry; foe: { hull: number; scars: SysId[]; torps: number }; loot: boolean; /** sie ist durchs Sprungtor */ through?: boolean; /** Prise genommen, ausgeschlachtet, ziehen gelassen */ deal?: 'prise' | 'teil' | 'frei' | null }
/** Art des Angriffs merken, bevor das Gefecht beginnt */
export function prepare(h: Hunt, i: number): Hunt { return { ...h, close: !!choices(h)[i]?.close }; }
export function afterFight(h: Hunt, e: FightEnd): Hunt { const n = fought(h, e); if (n !== h) n.note = tell(h, n.note); return n; }
function fought(h: Hunt, e: FightEnd): Hunt {
  const foe = foeAt(h), s = stopAt(h), goal = goalOf(h);
  if (!foe || !s) return h;
  const n = structuredCopy(h);
  n.ship = structuredCopy(e.carry); n.gains = []; n.phase = 'folge'; n.hours += 1;
  const line = (text: string) => n.log.push({ h: n.hours, text: tell(h, text) });
  if (e.how === 'verloren' && goal !== 'richtmass') { n.phase = 'ende'; n.won = false; n.cargo = 'weg'; n.note = goal === 'nest' ? 'Die Kapsel trieb neun Stunden. Etwas hat in der Zeit elfmal angeklopft, in gleichen Abständen.' : foe === 'senkblei' ? '„Name, Dienstgrad, Schuhgröße“, hat der Mann an Schleuse zwei gefragt. Es war ein Formular.' : 'Die Kapsel trieb neun Stunden, bis ein Erzfrachter sie aufnahm. Die Senkblei hat in der Zeit zwei Bojen vermessen.'; line(`${huntShip(n).name} verloren.`); return n; }
  if (e.how === 'verloren') { n.phase = 'ende'; n.won = false; n.note = foe === 'richtmass' || foe === 'senkblei' ? 'Die Richtmaß hat die Rettungskapsel eingesammelt und nichts dazu gesagt.' : 'Die Kapsel trieb neun Stunden, bis ein Erzfrachter sie aufnahm. Die Richtmaß war da längst weg.'; line(`${huntShip(n).name} verloren gegen ${foe === 'xenon' ? 'einen Xenon P' : foe === 'khaak' ? 'eine Kha’ak-Korvette' : foe === 'rate' ? 'die Letzte Rate' : foe === 'senkblei' ? 'die Senkblei' : 'die Richtmaß'}.`); return n; }
  if (s.kind === 'senkblei') {
    n.phase = 'ende'; n.won = e.how !== 'entkommen'; n.cargo = !n.won ? 'weg' : h.alarm ? 'ganz' : readyOf(h).cargo;
    n.note = e.deal === 'prise' ? 'Hundertachtzig Leute in vier Reihen an Schleuse zwei. Elf von uns sind drüben geblieben und suchen seither den Lichtschalter.' : e.how === 'aufgebracht' ? 'Hundertachtzig Leute in vier Reihen an Schleuse zwei. Der Letzte hat das Licht ausgemacht.' : e.how === 'zerstoert' ? 'Sie ist zwischen Turm vier und fünf gebrochen. Beide Hälften haben noch eine Weile Kurs gehalten.' : 'Sie ist gesprungen. An der Stelle treibt ein Vermessungsstab, sauber beschriftet, mit unserem Kennzeichen.';
    line({ aufgebracht: 'Senkblei hat aufgegeben.', zerstoert: 'Senkblei zerstört.', entkommen: 'Senkblei entkommen.' }[e.how as 'aufgebracht'] ?? 'Ende der Jagd.'); echo(n); return n;
  }
  if (s.kind === 'nest') { n.beyond = true; n.phase = 'halt'; n.note = ''; line('Wächterin zerstört. Der Weg ins Nest ist frei.'); return n; }
  if (foe === 'senkblei') {
    // sie steht noch da, jetzt allein
    n.guard = true; n.alarm = false; n.phase = 'halt'; n.note = '';
    line({ aufgebracht: 'Senkblei hat aufgegeben. Dahinter liegt die Richtmaß.', zerstoert: 'Senkblei zerstört. Dahinter liegt die Richtmaß.' }[e.how as 'aufgebracht'] ?? 'Senkblei ist gesprungen. Die Richtmaß hat sie zurückgelassen.'); return n;
  }
  if (foe === 'rate') {
    if (e.how === 'entkommen') { flag(n, 'kantorWeg'); wait(n, 2); n.note = 'Sie ist gesprungen. Keine Beute, und Kantor hat auf dem offenen Kanal gleich erzählt, wer da kommt.'; line('Letzte Rate entkommen, die Richtmaß ist gewarnt.'); return n; }
    if (e.deal === 'prise') { n.note = 'Neunzehn Mann im Beiboot, ein Hund, der nicht mitwollte. Die Bezahlt fliegt jetzt hinter uns, noch nach Hund riechend, aber mit unserer Kennung.'; give(n, { kits: 1 }); line('Letzte Rate als Beuteschiff genommen.'); return n; }
    if (e.deal === 'frei') { flag(n, 'zoll'); give(n, { kits: 1 }); n.note = 'Kantor hat lange nichts gesagt. Dann: „Das schreibe ich mir auf.“ Einen Flicksatz hat er trotzdem dagelassen.'; line('Letzte Rate ziehen lassen.'); return n; }
    if (e.how === 'loesegeld') { give(n, { kits: 1, torp: 2 }); n.note = 'Alles lag wie versprochen vor der Schleuse. Auf dem Flicksatz klebte noch das Preisschild.'; line('Letzte Rate hat sich freigekauft.'); return n; }
    give(n, { kits: 1, torp: 2, mis: 0.5 }); if (e.loot) give(n, { kits: 1, mis: 0.3 });
    n.note = e.how === 'aufgebracht' ? 'Neunzehn Mann und ein Hund sitzen im Beiboot. Kantor hat uns das Zollbuch dagelassen, die letzte Eintragung ist die Richtmaß.' : 'Das Beiboot kam rechtzeitig weg. Aus dem Laderaum trieben Kisten, die meisten heil.';
    line(e.how === 'aufgebracht' ? 'Letzte Rate aufgebracht.' : 'Letzte Rate zerstört.'); return n;
  }
  if (foe === 'khaak') { give(n, { mis: 0.5, torp: 1 }); n.note = 'Als sie zerbrach, wurden alle Kristalle im Feld gleichzeitig dunkel. Einer davon liegt jetzt bei uns im Laderaum und ist noch warm.'; line('Kha’ak-Korvette zerstört.'); return n; }
  if (foe === 'xenon') { gain(n, 3); give(n, { kits: 1 }); n.note = goal === 'nest' ? 'In seinem Speicher lag eine Karte des Gerölls, feiner als unsere. Ein Fels darauf ist rot.' : 'Zwischen den Trümmern liegt freie Bahn. Er hatte ihren Kurs gespeichert, auf die Sekunde.'; line('Xenon P zerstört.'); return n; }
  if (e.through) {
    // durchs Tor: die Ladung ist verloren, aber wir können hinterher
    n.foe = { hull: e.foe.hull, scars: [...new Set([...n.foe.scars, ...e.foe.scars])], torps: 6, met: 1 }; n.beyond = true; n.phase = 'halt';
    n.note = ''; n.come = n.hours; line('Richtmaß ist durchs Sprungtor. Wir sind hinterher.'); return n;
  }
  if (e.how === 'entkommen' && !n.foe.met) {
    // sie springt angeschlagen davon: zwei weitere Halte, dann die letzte Begegnung
    const r = rng(n.seed ^ 0x33), used = new Set(n.cols.flat().map((q) => q.name)), stop = (kind: StopKind, way: number): Stop => { const pool = kind === 'richtmass' ? NAMES[kind] : NAMES[kind].filter((q) => !used.has(q)); return { kind, way, name: pool[Math.floor(r() * pool.length)] }; };
    n.foe = { hull: e.foe.hull, scars: [...new Set([...n.foe.scars, ...e.foe.scars])], torps: e.foe.torps, met: 1 }; n.lead = 4;
    n.alarm = false; n.cols.push([stop('dock', 3), stop('wrack', 1), stop('frachter', 2)], [stop('richtmass', 1)]);
    n.note = 'Gesprungen, aber nicht weit: Die Abgasspur ist unterbrochen, sie zieht Kühlmittel hinter sich her. Vier Stunden, dann haben wir sie wieder.';
    line('Richtmaß angeschlagen entkommen. Wir bleiben dran.'); return n;
  }
  n.phase = 'ende'; n.won = e.how !== 'entkommen'; n.cargo = !n.won || n.beyond ? 'weg' : h.foe.met || h.guard ? 'halb' : h.alarm ? 'ganz' : readyOf(h).cargo;
  n.note = e.deal === 'prise' ? 'Einundvierzig Leute im Beiboot, ihr Schiff fliegt jetzt neben uns. Die Mütze des Kommandanten hat unser Mann drüben aufbehalten.' : e.how === 'aufgebracht' ? 'Einundvierzig Leute, ein Schiff mit laufendem Reaktor. Der Kommandant hat seine Mütze auf dem Pult liegen lassen.' : e.how === 'zerstoert' ? 'Von der Richtmaß ist ein Bugstück geblieben, vierzehn Meter, die Kennung noch lesbar.' : 'Beim zweiten Mal hat sie keine Spur hinterlassen. Elf Tage später steht sie wieder in der Meldeliste.';
  // abgeworfene Ladung zählt nur, wenn wir sie eingesammelt haben
  if (n.won && n.cargo && !n.beyond) n.cargo = h.crates ? 'ganz' : h.dropped && n.cargo === 'ganz' ? 'halb' : n.cargo;
  line({ aufgebracht: 'Richtmaß hat aufgegeben.', zerstoert: 'Richtmaß zerstört.', entkommen: 'Richtmaß endgültig verloren.' }[e.how as 'aufgebracht' | 'zerstoert' | 'entkommen'] ?? 'Ende der Jagd.'); echo(n);
  return n;
}
/** letzte Zeile im Fahrtenbuch: was aus unseren Entscheidungen wurde */
function echo(n: Hunt): void {
  if (has(n, 'namen')) n.log.push({ h: n.hours, text: 'Die Kisten sind geöffnet. Namen, 212 Listen, die älteste ist 31 Jahre alt. Drei davon tragen den Namen Zhin.' });
  else if (has(n, 'ignoriert')) n.log.push({ h: n.hours, text: 'Auf dem Rückweg am Notruf vorbei. Es ruft niemand mehr.' });
  else if (has(n, 'geholfen')) n.log.push({ h: n.hours, text: `${n.friend ?? 'Der Frachter'} hat eine Kiste Obst an die Schleuse gestellt. Ohne Zettel.` });
  if (has(n, 'schweisser')) n.log.push({ h: n.hours, text: 'Der blinde Passagier will bleiben. Vaska hat schon einen Spind geräumt.' });
}

// ---------- Speichern ----------

const KEY = 'x4-sektorbau-jagd', BEST = 'x4-sektorbau-jagd-beste';
let mem: Hunt | null = null;
export function hunt(): Hunt | null {
  try { const q = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null') as Hunt | null; if (q?.v === 1) return q; } catch { /* Speicher nicht verfügbar */ }
  return mem;
}
export function saveHunt(h: Hunt | null): void {
  mem = h;
  try { if (h) globalThis.localStorage?.setItem(KEY, JSON.stringify(h)); else globalThis.localStorage?.removeItem(KEY); } catch { /* bleibt bis zum Neuladen */ }
}
/** Bestwert: gewonnene Jagden und die kürzeste */
export interface HuntBest { won: number; hours: number | null }
export function huntBest(): HuntBest { try { return { won: 0, hours: null, ...(JSON.parse(globalThis.localStorage?.getItem(BEST) ?? '{}') as Partial<HuntBest>) }; } catch { return { won: 0, hours: null }; } }
export function countHunt(h: Hunt): void {
  if (!h.won) return;
  const b = huntBest();
  try { globalThis.localStorage?.setItem(BEST, JSON.stringify({ won: b.won + 1, hours: Math.min(h.hours, b.hours ?? Infinity) })); } catch { /* Speicher nicht verfügbar */ }
}
