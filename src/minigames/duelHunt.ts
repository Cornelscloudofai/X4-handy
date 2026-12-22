/**
 * „Die Jagd“: mehrere Halte bis zur Richtmaß. Die Dragon nimmt Schäden, Vorräte und Verletzte mit; jede Entscheidung
 * kostet Stunden, und die Stunden bestimmen, wie die Richtmaß am Ende dasteht. Nur Regeln und Texte, keine Oberfläche.
 */
import { clamp, rng, type Level } from './common';
import { FRESH, type Carry, type FoeId, type Setup } from './duelFoe';
import { FISH } from './duelGear';
import type { Outcome, SysId } from './duelSim';

export type StopKind = 'wrack' | 'funk' | 'frachter' | 'dock' | 'schleier' | 'rate' | 'xenon' | 'richtmass';
export interface Stop { kind: StopKind; name: string; /** Fahrzeit (h): davon hängt ab, wie viel Vorsprung sie verliert */ way: number }
/** eine Zeile im Fahrtenbuch */
export interface LogLine { h: number; text: string }
export interface Hunt {
  v: 1; level: Level; seed: number;
  cols: Stop[][]; /** gewählter Halt je Spalte */ route: number[];
  /** karte: Kurs wählen; halt: Entscheidung; folge: was daraus wurde; ende */
  phase: 'karte' | 'halt' | 'folge' | 'ende';
  /** Vorsprung der Richtmaß (h) und verstrichene Zeit */ lead: number; hours: number;
  ship: Carry; /** was wir über sie wissen bzw. ihr schon angetan haben */ foe: { hull: number; scars: SysId[]; torps: number | null; met: number };
  note: string; gains: string[]; log: LogLine[]; won: boolean;
}

const NAMES: Record<StopKind, string[]> = {
  wrack: ['Kettwig 9', 'Halde Süd', 'Erzfrachter Tolm'], funk: ['Relais 14', 'Relais 22', 'Boje Drei'], frachter: ['Frachter Sulka Tann', 'Frachter Graue Elsa'],
  dock: ['Außendock Zyarth', 'Dock Vier'], schleier: ['Ionenfeld', 'Das Flimmern'], rate: ['Letzte Rate'], xenon: ['Xenon P'], richtmass: ['Richtmaß'],
};
export const STOP_SUB: Record<StopKind, string> = { wrack: 'Wrack', funk: 'Funkstelle', frachter: 'Notruf', dock: 'Werft', schleier: 'Abkürzung', rate: 'Gefecht oder Zoll', xenon: 'Gefecht', richtmass: 'Ziel' };

export function newHunt(level: Level, seed: number): Hunt {
  const r = rng(seed ^ 0x7a6d), used = new Set<string>();
  // kein Name zweimal auf derselben Karte
  const stop = (kind: StopKind, way: number): Stop => { const pool = NAMES[kind].filter((q) => !used.has(q)), name = pool[Math.floor(r() * pool.length)]; used.add(name); return { kind, way, name }; };
  const mix = <T,>(a: T[]): T[] => a.map((q) => [r(), q] as const).sort((x, y) => x[0] - y[0]).map((q) => q[1]);
  return {
    v: 1, level, seed, phase: 'karte', route: [], lead: 7, hours: 0, ship: structuredCopy(FRESH), foe: { hull: 1, scars: [], torps: null, met: 0 }, note: '', gains: [], won: false,
    // auf jeder Etappe stehen ein Gefecht und mindestens ein ruhigerer Halt zur Wahl
    cols: [mix([stop('rate', 2), stop('funk', 2), stop('wrack', 1)]), mix([stop('xenon', 1), stop('frachter', 2), stop('schleier', 1)]), mix([stop('dock', 3), r() < 0.5 ? stop('wrack', 2) : stop('funk', 1)]), [stop('richtmass', 1)]],
    log: [{ h: 0, text: 'Abflug. Die Richtmaß ist sieben Stunden voraus.' }],
  };
}
const structuredCopy = <T,>(q: T): T => JSON.parse(JSON.stringify(q)) as T;

export const stopAt = (h: Hunt): Stop | null => (h.route.length ? h.cols[h.route.length - 1][h.route[h.route.length - 1]] : null);
/** Fahrt zum nächsten Halt: 3 h schafft sie in derselben Zeit; wer den kurzen Weg nimmt, holt auf */
export const gainOf = (s: Stop): number => 3 - s.way;
const addLead = (h: Hunt, n: number): void => { h.lead = clamp(h.lead + n, 0, 12); };
export function travel(h: Hunt, i: number): Hunt {
  const n = structuredCopy(h), s = n.cols[n.route.length]?.[i];
  if (!s || n.phase !== 'karte') return h;
  n.route.push(i); n.hours += s.way; addLead(n, -gainOf(s)); n.phase = 'halt'; n.note = ''; n.gains = [];
  // unterwegs arbeitet die Besatzung: etwas Hülle, angeschlagene Systeme (ausgefallene brauchen einen Flicksatz)
  n.ship.hull = Math.min(1, n.ship.hull + 0.08);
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

export interface Choice { label: string; /** Folgen, soweit absehbar */ hint: string; fight?: FoeId; /** warum es gerade nicht geht */ no?: string }
interface Step extends Choice { go?: (n: Hunt, r: () => number) => string }
/** Vorräte dazu: Flicksätze, Torpedos, Raketen (Anteil), Hülle; meldet, was wirklich dazukam */
function give(n: Hunt, q: { kits?: number; torp?: number; mis?: number; hull?: number }): void {
  const s = n.ship;
  if (q.kits) { const k = Math.min(5, s.kits + q.kits) - s.kits; if (k) n.gains.push(`${k > 0 ? '+' : '−'}${Math.abs(k)} Flicksatz`); s.kits += k; }
  if (q.torp) { const k = Math.min(FISH.torpedo.stock + 2, s.torp + q.torp) - s.torp; if (k > 0) n.gains.push(`+${k} ${k > 1 ? 'Torpedos' : 'Torpedo'}`); s.torp += Math.max(0, k); }
  if (q.mis) { const k = Math.min(1, s.mis + q.mis) - s.mis; if (k > 0.01) n.gains.push(`Raketen +${Math.round(k * 100)} %`); s.mis += k; }
  if (q.hull) { const k = clamp(s.hull + q.hull, 0.05, 1) - s.hull; if (Math.abs(k) > 0.005) n.gains.push(`Hülle ${k > 0 ? '+' : '−'}${Math.round(Math.abs(k) * 100)} %`); s.hull += k; }
}
function wait(n: Hunt, h: number): void { n.hours += h; addLead(n, h); if (h) n.gains.push(`Vorsprung +${h} h`); }
function gain(n: Hunt, h: number): void { const was = n.lead; addLead(n, -h); if (was !== n.lead) n.gains.push(`Vorsprung −${was - n.lead} h`); }
function scar(n: Hunt, r: () => number): SysId | null { const free = (['schild', 'bug', 'turmL', 'turmR', 'antrieb'] as SysId[]).filter((q) => !n.foe.scars.includes(q)); if (!free.length) return null; const q = free[Math.floor(r() * free.length)]; n.foe.scars.push(q); return q; }
const PART: Record<SysId, string> = { bug: 'Bugkanonen, Verschluss 2', turmL: 'Drehkranz Backbord', turmR: 'Drehkranz Steuerbord', antrieb: 'Düsenring, Größe 4', schild: 'Generator, Spule 3' };

const heal = (n: Hunt): void => { if (n.ship.hurt.some(Boolean)) { n.ship.hurt = [false, false, false, false]; n.gains.push('Verletzte versorgt'); } };
const STOPS: Record<StopKind, { text: (h: Hunt) => string; steps: (h: Hunt) => Step[] }> = {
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
    text: () => 'Notruf auf Kanal 9: Reaktor steht, Luft für acht Stunden, elf Leute. Die Richtmaß ist vor ihnen vorbeigeflogen und hat nicht geantwortet.',
    steps: (h) => [
      { label: 'Reaktor in Gang bringen', hint: '3 Stunden · ihre Ärztin versorgt unsere Leute, 1 Flicksatz', go: (n) => { wait(n, 3); heal(n); give(n, { kits: 1, hull: 0.1 }); return 'Um kurz nach vier lief die Lüftung wieder. Die Ärztin hat gleich bei uns weitergemacht.'; } },
      { label: 'Flicksatz dalassen', hint: '−1 Flicksatz · sie kennen eine Abkürzung', ...(h.ship.kits ? {} : { no: 'kein Flicksatz an Bord' }), go: (n) => { give(n, { kits: -1 }); gain(n, 3); return 'Zum Dank kam eine Kurskarte: durch das alte Fahrwasser, das keiner mehr benutzt.'; } },
      { label: 'Weiterfliegen', hint: 'keine Zeit verloren', go: (n) => { n.log.push({ h: n.hours, text: 'Notruf auf Kanal 9 nicht beantwortet.' }); return 'Der Notruf lief noch zwanzig Minuten auf dem Lautsprecher. Dann hat jemand den Kanal gewechselt.'; } },
    ],
  },
  dock: {
    text: () => 'Zwei freie Arme, ein müder Werftmeister. „Rot? Ihr seid das mit der Richtmaß. Die war gestern hier und wollte einen Drehkranz. Hab ich nicht.“',
    steps: () => [
      { label: 'Alles instand setzen', hint: '5 Stunden · Schiff wie neu, Vorräte voll', go: (n) => { wait(n, 5); n.ship = { ...structuredCopy(FRESH), kits: Math.max(n.ship.kits, 2), torp: Math.max(n.ship.torp, FRESH.torp), hurt: n.ship.hurt }; heal(n); n.gains.push('Schiff wie neu'); return 'Fünf Stunden, drei Schweißer. Der Lack passt nicht ganz, der Rest schon.'; } },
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
      { label: 'Durchbrechen', hint: 'keine Zeit verloren · kostet Hülle und ein System', go: (n, r) => { give(n, { hull: -0.22 }); const id = (['turmL', 'turmR', 'schild', 'antrieb'] as SysId[])[Math.floor(r() * 4)]; n.ship.sys[id] = Math.min(n.ship.sys[id], 0.3); n.gains.push('Ein System angeschlagen'); return 'Volle Kraft, ein Fass rollte durch den Gang, dann waren wir vorbei.'; } },
    ],
  },
  richtmass: {
    text: (h) => (h.foe.met ? 'Da ist sie wieder. Die Platten sind frisch geflickt, und diesmal fliegt sie nicht weiter.' : readyOf(h).text),
    steps: () => [{ label: 'Stellen', hint: '', fight: 'richtmass' }],
  },
};

/** wie sie beim Eintreffen dasteht: je weniger Vorsprung, desto weniger war sie vorbereitet */
export function readyOf(h: Hunt): { name: string; text: string; hull: number; torps: number; tone: 'gut' | 'normal' | 'schlecht' } {
  if (h.lead <= 2) return { name: 'überrascht', text: 'Sie liegt mit offenen Wartungsklappen still. Zwei Leute sind draußen am Rumpf und sehen uns zuerst.', hull: 0.82, torps: 3, tone: 'gut' };
  if (h.lead <= 6) return { name: 'gefechtsklar', text: 'Sie hat uns kommen sehen und gewendet. Bug voraus, Türme besetzt.', hull: 1, torps: 6, tone: 'normal' };
  return { name: 'verstärkt', text: 'Sie hatte Zeit. Zusätzliche Platten am Bug, die Torpedorohre stehen schon offen.', hull: 1.18, torps: 9, tone: 'schlecht' };
}

export const stopText = (h: Hunt): string => { const s = stopAt(h); return s ? STOPS[s.kind].text(h) : ''; };
export const choices = (h: Hunt): Choice[] => { const s = stopAt(h); return s && h.phase === 'halt' ? STOPS[s.kind].steps(h) : []; };
/** Zufall eines Halts: fest je Jagd und Etappe, damit Neuladen nichts ändert */
const dice = (h: Hunt): (() => number) => rng(h.seed + h.route.length * 977 + h.hours * 31);
export function decide(h: Hunt, i: number): Hunt {
  const s = stopAt(h), c = s && h.phase === 'halt' ? STOPS[s.kind].steps(h)[i] : null;
  if (!s || !c?.go || c.no) return h;
  const n = structuredCopy(h);
  n.gains = []; n.note = c.go(n, dice(h)); n.phase = 'folge';
  n.log.push({ h: n.hours, text: `${s.name}: ${c.label}.` });
  return n;
}
/** nach der Folge weiter zur Karte */
export function onward(h: Hunt): Hunt { if (h.phase !== 'folge') return h; const n = structuredCopy(h); n.phase = 'karte'; n.gains = []; n.note = ''; return n; }

// ---------- Gefechte ----------

export const foeAt = (h: Hunt): FoeId | null => { const s = stopAt(h); return h.phase === 'halt' && s && (s.kind === 'rate' || s.kind === 'xenon' || s.kind === 'richtmass') ? s.kind : null; };
export function setupOf(h: Hunt): Setup | null {
  const foe = foeAt(h);
  if (!foe) return null;
  if (foe !== 'richtmass') return { foe, carry: h.ship, foeHull: 0.8 };
  const q = readyOf(h);
  return { foe, carry: h.ship, foeHull: h.foe.met ? Math.min(0.85, h.foe.hull + 0.25) : q.hull, foeScars: h.foe.scars, foeTorps: h.foe.met ? h.foe.torps ?? 2 : q.torps };
}
export interface FightEnd { how: Outcome; carry: Carry; foe: { hull: number; scars: SysId[]; torps: number }; loot: boolean }
export function afterFight(h: Hunt, e: FightEnd): Hunt {
  const foe = foeAt(h), s = stopAt(h);
  if (!foe || !s) return h;
  const n = structuredCopy(h);
  n.ship = structuredCopy(e.carry); n.gains = []; n.phase = 'folge'; n.hours += 1;
  const line = (text: string) => n.log.push({ h: n.hours, text });
  if (e.how === 'verloren') { n.phase = 'ende'; n.won = false; n.note = foe === 'richtmass' ? 'Die Richtmaß hat die Rettungskapsel eingesammelt und nichts dazu gesagt.' : 'Die Kapsel trieb neun Stunden, bis ein Erzfrachter sie aufnahm. Die Richtmaß war da längst weg.'; line(`Dragon verloren gegen ${foe === 'xenon' ? 'einen Xenon P' : foe === 'rate' ? 'die Letzte Rate' : 'die Richtmaß'}.`); return n; }
  if (foe === 'rate') {
    if (e.how === 'entkommen') { wait(n, 2); n.note = 'Sie ist gesprungen. Keine Beute, und Kantor hat auf dem offenen Kanal gleich erzählt, wer da kommt.'; line('Letzte Rate entkommen, die Richtmaß ist gewarnt.'); return n; }
    if (e.how === 'loesegeld') { give(n, { kits: 1, torp: 2 }); n.note = 'Alles lag wie versprochen vor der Schleuse. Auf dem Flicksatz klebte noch das Preisschild.'; line('Letzte Rate hat sich freigekauft.'); return n; }
    give(n, { kits: 1, torp: 2, mis: 0.5 }); if (e.loot) give(n, { kits: 1, mis: 0.3 });
    n.note = e.how === 'aufgebracht' ? 'Neunzehn Mann und ein Hund sitzen im Beiboot. Kantor hat uns das Zollbuch dagelassen, die letzte Eintragung ist die Richtmaß.' : 'Das Beiboot kam rechtzeitig weg. Aus dem Laderaum trieben Kisten, die meisten heil.';
    line(e.how === 'aufgebracht' ? 'Letzte Rate aufgebracht.' : 'Letzte Rate zerstört.'); return n;
  }
  if (foe === 'xenon') { gain(n, 3); give(n, { kits: 1 }); n.note = 'Zwischen den Trümmern liegt freie Bahn. Er hatte ihren Kurs gespeichert, auf die Sekunde.'; line('Xenon P zerstört.'); return n; }
  if (e.how === 'entkommen' && !n.foe.met) {
    // sie springt angeschlagen davon: zwei weitere Halte, dann die letzte Begegnung
    const r = rng(n.seed ^ 0x33), used = new Set(n.cols.flat().map((q) => q.name)), stop = (kind: StopKind, way: number): Stop => { const pool = kind === 'richtmass' ? NAMES[kind] : NAMES[kind].filter((q) => !used.has(q)); return { kind, way, name: pool[Math.floor(r() * pool.length)] }; };
    n.foe = { hull: e.foe.hull, scars: [...new Set([...n.foe.scars, ...e.foe.scars])], torps: e.foe.torps, met: 1 }; n.lead = 4;
    n.cols.push([stop('dock', 3), stop('wrack', 1), stop('frachter', 2)], [stop('richtmass', 1)]);
    n.note = 'Gesprungen, aber nicht weit: Die Abgasspur ist unterbrochen, sie zieht Kühlmittel hinter sich her. Vier Stunden, dann haben wir sie wieder.';
    line('Richtmaß angeschlagen entkommen. Wir bleiben dran.'); return n;
  }
  n.phase = 'ende'; n.won = e.how !== 'entkommen';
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
