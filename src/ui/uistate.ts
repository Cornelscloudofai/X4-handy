import { defaultPlan, type PlanSettings } from '../engine/planner';
import type { SellModal } from './sellView';
import type { BuyModal } from './buyView';
import type { ChartSpec } from './charts';
import type { LedgerFilter, NewsFilter } from './newsView';

export type SelKind = 'station' | 'ship' | 'field' | 'trade' | 'gate' | 'npc' | 'npcst' | 'sector' | 'hostile' | 'wreck' | 'streife' | 'haendler' | 'signal';
export interface Selection { kind: SelKind; id: string }

const PLAN_KEY = 'x4-sektorbau-planer-v1';

export type PanelType = 'stations' | 'fleet' | 'missions' | 'market' | 'more' | 'station' | 'ship' | 'ware' | 'sector' | 'planner' | 'blueprints' | 'news' | 'ledger';
export interface Panel { type: PanelType; id?: string; tab?: string; back?: Panel | null }

export type Modal =
  /** Stationsblatt mit Person, Beziehung und Vorhaben (unterwegs.ts) */
  | { type: 'besuch'; key: string }
  | { type: 'modules'; station: string; cat: string; at?: number }
  | { type: 'buyShip'; station: string; role: 'miner' | 'trader' | 'fighter' | 'all'; /** gewählte Schiffsklasse im Schauraum */ sel?: string }
  | { type: 'confirm'; title: string; text: string; action: string; args: Record<string, string>; danger?: boolean; label: string }
  | { type: 'rename'; station: string }
  | { type: 'offline'; seconds: number; credits: number; produced: Record<string, number>; modules: number }
  | { type: 'welcome'; /** 0 Geschichte vor dem Prolog, 2 Wahl des Anfangs */ step?: number }
  | { type: 'help'; topic?: string }
  | { type: 'wareIcons' }
  | { type: 'shipArt' }
  | ({ type: 'loadout' } & import('./loadoutView').LoModal)
  | ({ type: 'heavy' } & import('./heavyView').HeavyModal)
  | ({ type: 'duelHunt' } & import('./duelHuntView').DuelHuntModal)
  | ({ type: 'duelHangar' } & import('./duelHangar').DuelHangarModal)
  | { type: 'superseded' }
  | { type: 'zentrale' }
  | { type: 'lage' }
  | { type: 'devtools'; level: 1 | 2 | 3 | 4 | 5 }
  | import('./simView').SimHome
  | import('./simView').SimGame
  | import('./logbookView').Flugbuch
  | { type: 'chart'; spec: ChartSpec; hours: number }
  | { type: 'alerts' }
  | { type: 'akte' }
  /** Spielstand als Text; noFile: weil sich hier keine Datei speichern lässt */
  | { type: 'export'; text?: string; noFile?: boolean }
  | import('./slotView').SlotModal
  /** Automatische Sicherungen: Liste, ausgewählte zum Wiederherstellen */
  | { type: 'backups'; list?: import('./backup').BackupMeta[]; confirm?: number; note?: string }
  | { type: 'import'; error?: string }
  | { type: 'home'; ship: string }
  | { type: 'courier'; contract: number; station?: string }
  | { type: 'planPick'; group: string; back?: boolean }
  | { type: 'vendor'; sector: string; npc?: string; vendor?: string }
  | { type: 'storage'; station: string; ware: string; back?: Modal }
  | { type: 'buildMove'; station: string; ware: string; toBuild?: number; toStation?: number }
  | { type: 'planBuild' }
  | { type: 'planDiagram' }
  | SellModal
  | { type: 'explore'; key: string }
  | { type: 'reparatur'; ship: string }
  | { type: 'survey'; field: string }
  | { type: 'autoWares'; ship: string }
  | BuyModal;

export interface UIState {
  view: 'sector' | 'galaxy';
  sector: string;
  selection: Selection | null;
  /** Nachrichtenblatt: Filter und Zeitpunkt, bis zu dem beim Öffnen gelesen war (für „NEU“) */
  newsFilter?: NewsFilter;
  newsSeenBefore?: number;
  /** Kontobuch: Filter */
  ledgerFilter?: LedgerFilter;
  /** Schiff, dem die Kamera folgt */
  follow?: string;
  /** Kinoansicht läuft: Karte ohne Hilfslinien, Namen und Markierungen */
  cine?: boolean;
  placing: { x: number; z: number; valid: boolean; msg: string; set: boolean } | null;
  /** Kampfschiff: Zielpunkt auf der Karte wählen (Flieg zu, Patrouille) */
  /** Befehlsebene für Kampfschiffe: ausgewählte Gruppe (Lasso oder Antippen), offene Befehlskugel, Befehl, der auf sein
   *  Ziel wartet (bei Patrouille mit aufgezogenem Kreis), laufende Geste (Halten mit Ring, Lasso) */
  group: string[];
  orbOpen: boolean;
  /** Seite, zu der die Befehle aus der Kugel strahlen (1 rechts, −1 links), und eingefrorene Lage der offenen Kugel */
  orbSide: 1 | -1;
  orbAt: [number, number] | null;
  order: { kind: 'move' | 'patrol' | 'guard' | 'escort' | 'attack' | 'dock'; x?: number; z?: number; r?: number } | null;
  gesture: { kind: 'hold'; x: number; y: number; t0: number } | { kind: 'lasso'; pts: [number, number][] } | null;
  /** Kartenebene Handelsrouten: Flugwege und feste Versorgungsrouten der eigenen Schiffe (Standard an) */
  routes: boolean;
  /** Kartenebene Warenflüsse: gemessene Mengen zwischen Stationen, Märkten und Feldern (Standard aus) */
  flows: boolean;
  /** Auswahl der Kartenebenen unter der Werkzeugleiste geöffnet */
  layerMenu: boolean;
  /** Warenfilter der Flusslinien ('' = alle Waren) */
  /** Warenflüsse: angehakte Waren (leer = alle) und ob die Liste aufgeklappt ist */
  flowWares: string[];
  flowList: boolean;
  galaxySel: string | null;
  reducedMotion: boolean;
  /** Beschriftungsdichte der Karte 0 (wenig) bis 100 (viel), Standard 50 */
  labelDensity: number;
  /** Kapitelziel auf der Karte eingeklappt */
  objMin?: boolean;
  /** Ereignisleiste eingeklappt (nur der Viertelkreis rechts unten); incSeen: höchste gesehene Ereignis-Nummer */
  incMin?: boolean;
  incSeen?: number;
  /** Zoomstufe 0 (weit) … 1 (nah) für den Schieber der Zoom-Leiste */
  zoomFrac?: number;
  /** Sektor-Hintergrund: Bilder (Standard) oder erzeugte Himmel */
  bgMode: 'image' | 'procedural';
  /** Stil der Warensymbole: leuchtend (gefüllt) oder Linie */
  iconStyle: 'glow' | 'line';
  /** Offener Flugplan (flugplan.ts) und zuletzt gewähltes „immer wieder“/„einmal“ */
  fp?: import('./flugplan').FlugplanUI | null;
  fpOft?: boolean;
  /** Zuletzt losgeschickter Plan je Schiff: Beim nächsten Öffnen steht er wieder da */
  fpLetzt?: Record<string, { ware: string; von: string | null; nach: string[] }>;
  /** Geführter Anfang: gerade eingeschaltete Teile (ihr Feld in der Leiste leuchtet) */
  neuAn?: string[];
  panel: Panel | null;
  modal: Modal | null;
  paused: boolean;
  marketSector: string;
  marketGroup: string;
  saveStatus: string;
  /** letztes Speichern gescheitert */
  saveBad?: boolean;
  /** Spielstände (slots.ts): das laufende Spiel, die Liste, Meldung auf der Seite; slotsOff: der Browser erlaubt keine Liste */
  slot?: import('./slots').SlotIdent | null;
  slots?: import('./slots').SlotMeta[];
  slotNote?: string;
  slotsOff?: boolean;
  /** Willkommen, noch kein Spiel begonnen: es wird nichts gespeichert */
  fresh?: boolean;
  /** Kein Spielstand, aber eine automatische Sicherung gefunden (Angebot im Willkommensdialog) */
  restoreHint?: { id: number; created: number; label: string } | null;
  plan: PlanSettings;
  planZoom: number;
  planFocus: string;
  planChain: boolean;
  /** Suchtext je Liste (modules, blueprints, vendor, picker) */
  search: Record<string, string>;
  /** Moduldialog: nur Module mit Bauplan */
  ownedOnly: boolean;
  /** Moduldialog: Reihenfolge der Liste */
  modulFolge: 'az' | 'za' | 'preis';
  planEnergy: boolean;
  planSource: string;
  planDetails: boolean;
  dg: { x: number; y: number; k: number };
}

export const ui: UIState = {
  view: 'sector',
  sector: 'zhin',
  selection: null,
  placing: null,
  group: [],
  orbOpen: false,
  orbSide: 1,
  orbAt: null,
  order: null,
  gesture: null,
  routes: initialLayers().routes,
  flows: initialLayers().flows,
  layerMenu: false,
  flowWares: [],
  flowList: false,
  galaxySel: null,
  reducedMotion: initialReducedMotion(),
  labelDensity: initialLabelDensity(),
  incMin: (() => { try { return globalThis.localStorage?.getItem('x4-sektorbau-incmin') === '1'; } catch { return false; } })(),
  incSeen: 0,
  objMin: (() => { try { return globalThis.localStorage?.getItem('x4-sektorbau-objmin') === '1'; } catch { return false; } })(),
  bgMode: initialBgMode(),
  iconStyle: initialIconStyle(),
  panel: null,
  modal: null,
  paused: false,
  marketSector: 'zhin',
  marketGroup: 'all',
  saveStatus: '',
  plan: loadPlan(),
  planZoom: 0.8,
  planFocus: '',
  planChain: false,
  search: {},
  ownedOnly: false,
  modulFolge: 'az',
  planEnergy: true,
  planSource: 'draft',
  planDetails: false,
  dg: { x: 0, y: 0, k: 1 },
};

function loadPlan(): PlanSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAN_KEY) ?? 'null');
    if (raw && Array.isArray(raw.targets)) return { ...defaultPlan(), ...raw };
  } catch {
    /* Speicher nicht verfügbar */
  }
  return defaultPlan();
}

export function savePlan(): void {
  try {
    localStorage.setItem(PLAN_KEY, JSON.stringify(ui.plan));
  } catch {
    /* Speicher nicht verfügbar */
  }
}

export const SPEEDS = [1, 5, 20, 60];

/** Animationen: gespeicherte Wahl, sonst die Systemeinstellung „Bewegung reduzieren“ */
function initialReducedMotion(): boolean {
  try {
    const v = localStorage.getItem('x4-sektorbau-effects');
    if (v) return v === 'reduced';
  } catch {
    /* Speicher nicht verfügbar */
  }
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function saveMotionSetting(reduced: boolean): void {
  try {
    localStorage.setItem('x4-sektorbau-effects', reduced ? 'reduced' : 'full');
  } catch {
    /* Speicher nicht verfügbar */
  }
}

function initialLabelDensity(): number {
  try {
    const v = Number(localStorage.getItem('x4-sektorbau-labels'));
    if (localStorage.getItem('x4-sektorbau-labels') !== null && Number.isFinite(v)) return Math.max(0, Math.min(100, v));
  } catch {
    /* Speicher nicht verfügbar */
  }
  return 50;
}

export function saveLabelDensity(v: number): void {
  try {
    localStorage.setItem('x4-sektorbau-labels', String(v));
  } catch {
    /* Speicher nicht verfügbar */
  }
}

function initialBgMode(): 'image' | 'procedural' {
  try {
    if (localStorage.getItem('x4-sektorbau-bg') === 'procedural') return 'procedural';
  } catch {
    /* Speicher nicht verfügbar */
  }
  return 'image';
}

export function saveBgMode(v: 'image' | 'procedural'): void {
  try {
    localStorage.setItem('x4-sektorbau-bg', v);
  } catch {
    /* Speicher nicht verfügbar */
  }
}

function initialLayers(): { routes: boolean; flows: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem('x4-sektorbau-layers') ?? 'null');
    if (v && typeof v === 'object') return { routes: v.routes !== false, flows: v.flows === true };
  } catch {
    /* Speicher nicht verfügbar */
  }
  return { routes: true, flows: false };
}

export function saveLayers(v: { routes: boolean; flows: boolean }): void {
  try {
    localStorage.setItem('x4-sektorbau-layers', JSON.stringify({ routes: v.routes, flows: v.flows }));
  } catch {
    /* Speicher nicht verfügbar */
  }
}

function initialIconStyle(): 'glow' | 'line' {
  try {
    if (localStorage.getItem('x4-sektorbau-icons') === 'glow') return 'glow';
  } catch {
    /* Speicher nicht verfügbar */
  }
  return 'line';
}

export function saveIconStyle(v: 'glow' | 'line'): void {
  try {
    localStorage.setItem('x4-sektorbau-icons', v);
  } catch {
    /* Speicher nicht verfügbar */
  }
}
