/**
 * „Die Jagd“: mehrere Halte bis zur Richtmaß. Die Dragon nimmt Schäden, Vorräte und Verletzte mit; jede Entscheidung
 * kostet Stunden, und die Stunden bestimmen, wie die Richtmaß am Ende dasteht. Nur Regeln und Texte, keine Oberfläche.
 *
 * Jedes Schiff jagt anders, der Gegner bleibt derselbe: Die Mamba holt auf und wird spät gesehen, trägt aber wenig und
 * entert nicht. Der Waran ist langsam und von weitem zu sehen, die Richtmaß ruft Geleit. So gleicht die Lage aus, was
 * die Größe vorgibt (Werte pace, sight, kits in duelShip.ts).
 */
import { clamp, rng, type Level } from './common';
import { FRESH, type Carry, type FoeId, type Scene, type Setup } from './duelFoe';
import { FISH, duelShip } from './duelGear';
import { DUEL_SHIPS, type DuelShipId } from './duelShip';
import type { Outcome, SysId } from './duelSim';

export type StopKind = 'wrack' | 'funk' | 'frachter' | 'dock' | 'schleier' | 'rate' | 'xenon' | 'khaak' | 'richtmass';
export interface Stop { kind: StopKind; name: string; /** Fahrzeit (h): davon hängt ab, wie viel Vorsprung sie verliert */ way: number; /** nach dieser Stunde ist es zu spät */ until?: number }
/** eine Zeile im Fahrtenbuch */
export interface LogLine { h: number; text: string }
export interface Hunt {
  v: 1; level: Level; seed: number; /** Schiff, mit dem die Jagd begann (fehlt: Dragon) */ with?: DuelShipId;
  cols: Stop[][]; /** gewählter Halt je Spalte */ route: number[];
  /** karte: Kurs wählen; halt: Entscheidung; folge: was daraus wurde; ende */
  phase: 'karte' | 'halt' | 'folge' | 'ende';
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

const NAMES: Record<StopKind, string[]> = {
  wrack: ['Kettwig 9', 'Halde Süd', 'Erzfrachter Tolm'], funk: ['Relais 14', 'Relais 22', 'Boje Drei'], frachter: ['Frachter Sulka Tann', 'Frachter Graue Elsa'],
  dock: ['Außendock Zyarth', 'Dock Vier'], schleier: ['Ionenfeld', 'Das Flimmern'], rate: ['Letzte Rate'], xenon: ['Xenon P'], khaak: ['Kristallfeld'], richtmass: ['Richtmaß'],
};
export const STOP_SUB: Record<StopKind, string> = { wrack: 'Wrack', funk: 'Funkstelle', frachter: 'Notruf', dock: 'Werft', schleier: 'Abkürzung', rate: 'Gefecht oder Zoll', xenon: 'Gefecht', khaak: 'Gefecht, Beute', richtmass: 'Ziel' };

export function newHunt(level: Level, seed: number, ship: DuelShipId = duelShip()): Hunt {
  const r = rng(seed ^ 0x7a6d), used = new Set<string>();
  // kein Name zweimal auf derselben Karte
  const stop = (kind: StopKind, way: number, until?: number): Stop => { const pool = NAMES[kind].filter((q) => !used.has(q)), name = pool[Math.floor(r() * pool.length)]; used.add(name); return { kind, way, name, ...(until ? { until } : {}) }; };
  const mix = <T,>(a: T[]): T[] => a.map((q) => [r(), q] as const).sort((x, y) => x[0] - y[0]).map((q) => q[1]);
  return {
    v: 1, level, seed, with: ship, phase: 'karte', route: [], lead: HUNT_STYLE[ship].lead, hours: 0, ship: fresh(ship), foe: { hull: 1, scars: [], torps: null, met: 0 }, note: '', gains: [], won: false,
    // auf jeder Etappe stehen ein Gefecht und mindestens ein ruhigerer Halt zur Wahl
    cols: [mix([stop('rate', 2), stop('funk', 2), stop('wrack', 1)]), mix([stop('xenon', 1), stop('frachter', 2, 6), stop('schleier', 1)]), mix([stop('dock', 3, 11), r() < 0.5 ? stop('wrack', 2, 8) : stop('funk', 1, 8), stop('khaak', 2)]), [stop('richtmass', 1)]],
    log: [{ h: 0, text: `Abflug. Die Richtmaß ist ${HUNT_STYLE[ship].lead} Stunden voraus und will zum Sprungtor.` }, { h: 0, text: HUNT_STYLE[ship].log }],
  };
}
/** wie ein Schiff jagt: kurz für die Auswahl, dazu die erste Zeile im Fahrtenbuch */
export const HUNT_STYLE: Record<DuelShipId, { /** Vorsprung beim Abflug (h) */ lead: number; short: string; text: string; log: string }> = {
  mamba: { lead: 10, short: 'holt auf, trifft sie unvorbereitet', text: 'Startet später, holt aber je Etappe eine Stunde mehr auf und wird erst spät bemerkt. Zwei Flicksätze, keine Torpedos, niemand zum Entern.', log: 'Als letzte aus dem Dock: eine Mamba, vier Leute, zwei Flicksätze. Mehr passt nicht hinein. Auf dem Schirm der Richtmaß sind wir ein Fleck unter vielen.' },
  dragon: { lead: 7, short: 'ausgewogen, mit Torpedos', text: 'So schnell wie die Richtmaß, Torpedos an Bord, Platz für fünf Flicksätze. Wer zu viel Zeit lässt, trifft auf ein Geleit.', log: 'Dragon voll bestückt, fünf Torpedos. Ihre Abgasspur ist noch warm.' },
  cobra: { lead: 7, short: 'viel Vorrat, viele Türme', text: 'So schnell wie die Richtmaß. Sechs Flicksätze und vier Türme halten auch gegen Geleitjäger durch.', log: 'Cobra beladen bis unter die Decke. Der Koch hat gefragt, für wie viele Tage.' },
  sturmfregatte: { lead: 7, short: 'langsam, sie ruft Geleit', text: 'Verliert je Etappe eine Stunde und ist von weitem zu sehen: Die Richtmaß holt Verstärkung. Dafür hält er viel aus, und die Werkstatt repariert unterwegs.', log: 'Der Waran braucht elf Minuten, bis er Fahrt hat. Verstecken können wir 400 Meter Schiff nicht.' },
};
/** unbeschädigtes Schiff mit dem, was es an Bord hat */
const fresh = (id: DuelShipId = 'dragon'): Carry => ({ ...structuredCopy(FRESH), torp: DUEL_SHIPS[id].torps, sys: Object.fromEntries(Object.keys(DUEL_SHIPS[id].body.at).map((k) => [k, 1])) as Carry['sys'] });
export const huntShip = (h: Hunt) => DUEL_SHIPS[h.with ?? 'dragon'];
const structuredCopy = <T,>(q: T): T => JSON.parse(JSON.stringify(q)) as T;

export const stopAt = (h: Hunt): Stop | null => (h.route.length ? h.cols[h.route.length - 1][h.route[h.route.length - 1]] : null);
/** Fahrt zum nächsten Halt: 3 h schafft sie in derselben Zeit; wer den kurzen Weg nimmt oder schneller fliegt, holt auf */
export const gainOf = (h: Hunt, s: Stop): number => 3 - s.way + huntShip(h).pace;
/** Geleitjäger, die sie bis jetzt um sich gesammelt hat: je mehr Zeit und je größer der Verfolger, desto mehr */
export function escortOf(h: Hunt): number {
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
  n.ship.hull = Math.min(1, n.ship.hull + (huntShip(n).id === 'sturmfregatte' ? 0.16 : 0.08));
  const wing = escortOf(n);
  if (wing > was) n.log.push({ h: n.hours, text: `Funk mitgehört: Die Richtmaß fordert vom Träger Lotrecht Geleit an. Jetzt ${wing} Jäger.` });
  for (const id of Object.keys(n.ship.sys) as SysId[]) if (n.ship.sys[id] > 0) n.ship.sys[id] = Math.min(1, n.ship.sys[id] + 0.3);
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
function wait(n: Hunt, h: number): void { n.hours += h; addLead(n, h); if (h) n.gains.push(`Vorsprung +${h} h`); }
function gain(n: Hunt, h: number): void { const was = n.lead; addLead(n, -h); if (was !== n.lead) n.gains.push(`Vorsprung −${was - n.lead} h`); }
function scar(n: Hunt, r: () => number): SysId | null { const free = (['schild', 'bug', 'turmL', 'turmR', 'antrieb'] as SysId[]).filter((q) => !n.foe.scars.includes(q)); if (!free.length) return null; const q = free[Math.floor(r() * free.length)]; n.foe.scars.push(q); return q; }
const PART: Record<SysId, string> = { bug: 'Bugkanonen, Verschluss 2', turmL: 'Drehkranz Backbord', turmR: 'Drehkranz Steuerbord', antrieb: 'Düsenring, Größe 4', schild: 'Generator, Spule 3' };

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
const stepsOf = (h: Hunt, s: Stop): Scenes => (lateAt(s, h.come ?? h.hours) && LATE[s.kind]) || STOPS[s.kind];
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
      { label: 'Reaktor in Gang bringen', hint: '3 Stunden · ihre Ärztin versorgt unsere Leute, 1 Flicksatz', go: (n) => { wait(n, 3); heal(n); give(n, { kits: 1, hull: 0.1 }); n.lane = true; n.gains.push('Sie kennen den Weg durch die Minen vor dem Tor'); return 'Um kurz nach vier lief die Lüftung wieder. Die Ärztin hat gleich bei uns weitergemacht.'; } },
      { label: 'Flicksatz dalassen', hint: '−1 Flicksatz · sie kennen eine Abkürzung', ...(h.ship.kits ? {} : { no: 'kein Flicksatz an Bord' }), go: (n) => { give(n, { kits: -1 }); gain(n, 3); return 'Zum Dank kam eine Kurskarte: durch das alte Fahrwasser, das keiner mehr benutzt.'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren', go: (n) => { n.log.push({ h: n.hours, text: 'Notruf auf Kanal 9 nicht beantwortet.' }); return 'Der Notruf lief noch zwanzig Minuten auf dem Lautsprecher. Dann hat jemand den Kanal gewechselt.'; } },
    ],
  },
  dock: {
    text: () => 'Zwei freie Arme, ein müder Werftmeister. „Rot? Ihr seid das mit der Richtmaß. Die war gestern hier und wollte einen Drehkranz. Hab ich nicht.“',
    steps: () => [
      { label: 'Alles instand setzen', hint: '5 Stunden · Schiff wie neu, Vorräte voll', go: (n) => { wait(n, 5); n.ship = { ...fresh(n.with), kits: Math.max(n.ship.kits, 2), torp: Math.max(n.ship.torp, huntShip(n).torps), hurt: n.ship.hurt }; heal(n); n.gains.push('Schiff wie neu'); return 'Fünf Stunden, drei Schweißer. Der Lack passt nicht ganz, der Rest schon.'; } },
      { label: 'Nur Hülle und Systeme', hint: '2 Stunden · Hülle +40 %, alle Systeme', go: (n) => { wait(n, 2); give(n, { hull: 0.4 }); for (const id of Object.keys(n.ship.sys) as SysId[]) n.ship.sys[id] = 1; n.gains.push('Alle Systeme'); return 'Platten drauf, Systeme durchgemessen. „Kommt wieder, wenn ihr Zeit habt.“'; } },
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
      { label: 'Zoll zahlen', hint: '−1 Flicksatz', ...(h.ship.kits ? {} : { no: 'kein Flicksatz an Bord' }), go: (n) => { give(n, { kits: -1 }); return '„Beehrt uns wieder.“ Im Hintergrund hat ein Hund gebellt.'; } },
      { label: 'Umfahren', hint: '3 Stunden', go: (n) => { wait(n, 3); return 'Drei Stunden durch Staub, und Kantor hat die ganze Zeit gewinkt.'; } },
    ],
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

/** wie wir sie antreffen, je nach Vorsprung: vier verschiedene Schlussgefechte */
export interface Ready { scene: Scene; name: string; text: string; /** worauf es ankommt */ rule: string; hull: number; torps: number; cargo: Cargo; tone: 'gut' | 'normal' | 'schlecht' | 'knapp'; /** bis zu diesem Vorsprung */ max: number }
export const READY: Ready[] = [
  { scene: 'ruhe', max: 2, name: 'am Tanker', text: 'Sie hängt am Tanker, die Wartungsklappen offen, Schilde unten. Elf Leute sind draußen am Rumpf. Noch hat uns niemand gesehen.', rule: 'Schilde unten, Antrieb kalt', hull: 0.9, torps: 4, cargo: 'ganz', tone: 'gut' },
  { scene: 'offen', max: 5, name: 'gefechtsklar', text: 'Sie hat uns kommen sehen und gewendet. Bug voraus, Türme besetzt.', rule: 'offenes Gefecht, ihre Ladung ist noch an Bord', hull: 1, torps: 6, cargo: 'ganz', tone: 'normal' },
  { scene: 'falle', max: 8, name: 'im Hinterhalt', text: 'Sie hatte Zeit. Zwischen uns und ihr liegen Minen, dahinter steht ein Geschützturm, den sie aus dem eigenen Rumpf gebaut hat.', rule: 'erst durch die Minen, dann gegen sie. Ein Teil der Ladung ist schon weg', hull: 1, torps: 6, cargo: 'halb', tone: 'schlecht' },
  { scene: 'tor', max: 12, name: 'kurz vor dem Tor', text: 'Sie wendet nicht. Volle Fahrt auf das Sprungtor, die Ladung an Bord. Zerstören müssen wir sie nicht: Ohne Antrieb kommt sie nirgendwo hin.', rule: 'Antrieb ausschalten, bevor sie durch ist', hull: 1, torps: 8, cargo: 'ganz', tone: 'knapp' },
];
/** Vorsprung, bis zu dem die ersten drei Lagen gelten: kleine Schiffe kommen näher heran, große sieht sie früh */
const NEAR: Partial<Record<DuelShipId, [number, number, number]>> = { mamba: [2, 6, 9], sturmfregatte: [0, 3, 6] };
/** dem Waran läuft sie nicht davon, sie holt Verstärkung und stellt sich */
const BACKED: Ready = { scene: 'offen', max: 12, name: 'hinter der Senkblei', text: 'Sie ist nicht mehr allein. Zwischen uns und ihr liegt quer die Senkblei, 420 Meter Fregatte, die Schotten schon dicht. Dahinter lädt die Richtmaß in aller Ruhe um.', rule: 'erst die Fregatte, dann die Richtmaß. Ein Teil der Ladung ist umgeladen', hull: 0.85, torps: 4, cargo: 'halb', tone: 'knapp' };
/** steht die Senkblei zwischen uns und ihr? */
export const guarded = (h: Hunt): boolean => stopAt(h)?.kind === 'richtmass' && !h.guard && !h.beyond && !h.foe.met && readyOf(h).name === BACKED.name;
export function readyList(h: Hunt): Ready[] {
  const me = huntShip(h).id, m = NEAR[me];
  return (me === 'sturmfregatte' ? [...READY.slice(0, 3), BACKED] : READY).map((q, i) => (m && i < 3 ? { ...q, max: m[i] } : q));
}
export const readyOf = (h: Hunt): Ready => { const L = readyList(h); return L.find((q) => h.lead <= q.max) ?? L[3]; };

export const stopText = (h: Hunt): string => { const s = stopAt(h); return s ? stepsOf(h, s).text(h) : ''; };
export const choices = (h: Hunt): Choice[] => { const s = stopAt(h); return s && h.phase === 'halt' ? stepsOf(h, s).steps(h).map((c) => ({ ...c, hint: loot(h, c.hint) })) : []; };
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
  const s = stopAt(h), c = s && h.phase === 'halt' ? stepsOf(h, s).steps(h)[i] : null;
  if (!s || !c?.go || c.no) return h;
  const n = structuredCopy(h);
  n.gains = []; const said = c.go(n, dice(h)); n.note = said;
  if (n.phase === 'halt' && !c.stay) n.phase = 'folge';
  if (!n.won) n.log.push({ h: n.hours, text: `${s.name}: ${c.label}.` });
  return n;
}
/** kommen wir hier zu spät an? */
export const lateAt = (s: Stop, hour: number): boolean => s.until !== undefined && hour > s.until;
/** nach der Folge weiter zur Karte */
export function onward(h: Hunt): Hunt { if (h.phase !== 'folge') return h; const n = structuredCopy(h); n.phase = 'karte'; n.gains = []; n.note = ''; return n; }

// ---------- Gefechte ----------

/** Jäger der Senkblei */
const GUARD_WING = 2;
export const foeAt = (h: Hunt): FoeId | null => { const s = stopAt(h); if (h.phase === 'halt' && guarded(h)) return 'senkblei'; return h.phase === 'halt' && s && (s.kind === 'rate' || s.kind === 'xenon' || s.kind === 'khaak' || s.kind === 'richtmass') ? s.kind : null; };
export function setupOf(h: Hunt): Setup | null {
  const foe = foeAt(h);
  if (!foe) return null;
  // den Waran nimmt keiner allein an; die Mamba überrascht auch sie
  const big = huntShip(h).sight >= 1;
  if (foe === 'senkblei') return { foe, carry: h.ship, wing: GUARD_WING };
  if (foe !== 'richtmass') return { foe, carry: h.ship, foeHull: big ? 1 : huntShip(h).sight <= 0 ? 0.65 : 0.8, wing: big ? 2 : 0 };
  const wing = escortOf(h);
  const q = readyOf(h);
  if (h.guard && !h.foe.met) return { foe, carry: h.ship, foeHull: q.hull, foeScars: h.foe.scars, foeTorps: q.torps, wing: 0 };
  if (h.beyond) return { foe, carry: h.ship, foeHull: Math.max(0.8, Math.min(1, h.foe.hull + 0.2)), foeScars: h.foe.scars, foeTorps: 6, scene: 'falle', lane: h.lane, wing };
  if (h.foe.met) return { foe, carry: h.ship, foeHull: Math.min(0.85, h.foe.hull + 0.25), foeScars: h.foe.scars, foeTorps: h.foe.torps ?? 2, wing };
  return { foe, carry: h.ship, foeHull: q.hull, foeScars: h.foe.scars, foeTorps: q.torps, scene: h.alarm ? 'offen' : q.scene, close: h.close, lane: h.lane, wing: q.scene === 'ruhe' ? 0 : wing };
}
export interface FightEnd { how: Outcome; carry: Carry; foe: { hull: number; scars: SysId[]; torps: number }; loot: boolean; /** sie ist durchs Sprungtor */ through?: boolean }
/** Art des Angriffs merken, bevor das Gefecht beginnt */
export function prepare(h: Hunt, i: number): Hunt { return { ...h, close: !!choices(h)[i]?.close }; }
export function afterFight(h: Hunt, e: FightEnd): Hunt {
  const foe = foeAt(h), s = stopAt(h);
  if (!foe || !s) return h;
  const n = structuredCopy(h);
  n.ship = structuredCopy(e.carry); n.gains = []; n.phase = 'folge'; n.hours += 1;
  const line = (text: string) => n.log.push({ h: n.hours, text });
  if (e.how === 'verloren') { n.phase = 'ende'; n.won = false; n.note = foe === 'richtmass' || foe === 'senkblei' ? 'Die Richtmaß hat die Rettungskapsel eingesammelt und nichts dazu gesagt.' : 'Die Kapsel trieb neun Stunden, bis ein Erzfrachter sie aufnahm. Die Richtmaß war da längst weg.'; line(`${huntShip(n).name} verloren gegen ${foe === 'xenon' ? 'einen Xenon P' : foe === 'khaak' ? 'eine Kha’ak-Korvette' : foe === 'rate' ? 'die Letzte Rate' : foe === 'senkblei' ? 'die Senkblei' : 'die Richtmaß'}.`); return n; }
  if (foe === 'senkblei') {
    // sie steht noch da, jetzt allein
    n.guard = true; n.alarm = false; n.phase = 'halt'; n.note = '';
    line({ aufgebracht: 'Senkblei aufgebracht. Dahinter liegt die Richtmaß.', zerstoert: 'Senkblei zerstört. Dahinter liegt die Richtmaß.' }[e.how as 'aufgebracht'] ?? 'Senkblei ist gesprungen. Die Richtmaß hat sie zurückgelassen.'); return n;
  }
  if (foe === 'rate') {
    if (e.how === 'entkommen') { wait(n, 2); n.note = 'Sie ist gesprungen. Keine Beute, und Kantor hat auf dem offenen Kanal gleich erzählt, wer da kommt.'; line('Letzte Rate entkommen, die Richtmaß ist gewarnt.'); return n; }
    if (e.how === 'loesegeld') { give(n, { kits: 1, torp: 2 }); n.note = 'Alles lag wie versprochen vor der Schleuse. Auf dem Flicksatz klebte noch das Preisschild.'; line('Letzte Rate hat sich freigekauft.'); return n; }
    give(n, { kits: 1, torp: 2, mis: 0.5 }); if (e.loot) give(n, { kits: 1, mis: 0.3 });
    n.note = e.how === 'aufgebracht' ? 'Neunzehn Mann und ein Hund sitzen im Beiboot. Kantor hat uns das Zollbuch dagelassen, die letzte Eintragung ist die Richtmaß.' : 'Das Beiboot kam rechtzeitig weg. Aus dem Laderaum trieben Kisten, die meisten heil.';
    line(e.how === 'aufgebracht' ? 'Letzte Rate aufgebracht.' : 'Letzte Rate zerstört.'); return n;
  }
  if (foe === 'khaak') { give(n, { mis: 0.5, torp: 1 }); n.note = 'Als sie zerbrach, wurden alle Kristalle im Feld gleichzeitig dunkel. Einer davon liegt jetzt bei uns im Laderaum und ist noch warm.'; line('Kha’ak-Korvette zerstört.'); return n; }
  if (foe === 'xenon') { gain(n, 3); give(n, { kits: 1 }); n.note = 'Zwischen den Trümmern liegt freie Bahn. Er hatte ihren Kurs gespeichert, auf die Sekunde.'; line('Xenon P zerstört.'); return n; }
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
  n.note = e.how === 'aufgebracht' ? 'Einundvierzig Leute, ein Schiff mit laufendem Reaktor. Der Kommandant hat seine Mütze auf dem Pult liegen lassen.' : e.how === 'zerstoert' ? 'Von der Richtmaß ist ein Bugstück geblieben, vierzehn Meter, die Kennung noch lesbar.' : 'Beim zweiten Mal hat sie keine Spur hinterlassen. Elf Tage später steht sie wieder in der Meldeliste.';
  line({ aufgebracht: 'Richtmaß aufgebracht.', zerstoert: 'Richtmaß zerstört.', entkommen: 'Richtmaß endgültig verloren.' }[e.how as 'aufgebracht' | 'zerstoert' | 'entkommen'] ?? 'Ende der Jagd.');
  return n;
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
