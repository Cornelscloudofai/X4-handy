// Rahmen der Minispiele: Vollbild-Ebene über dem Spiel mit eigener Leinwand und Schleife,
// Einführung (Besonderheit der Runde, Nebenziele), Punktezeile mit Kombo, Pause, Auswertung mit Sternen,
// Rekorden und Abzeichen. Das Hauptspiel ruht, solange ein Minispiel offen ist.
import { camPanelHtml } from './camPanel';
import { funkPanel, setFunkMode, type FunkMode } from './funk';
import { sfx } from '../ui/sound';
import { preloadSamples } from '../audio/engine';
import { skipTitle } from '../audio/music';
import { esc } from '../ui/dom';
import { daySeed, rng, type GameCfg, type GameResult, type Gear, type GoalDef, type Level, type MiniGame, type Mode, type Mutator, type Place, type Rules } from './common';
import { DUEL_GOALS, CARGO_GOALS, CARGO_MUTATORS, GAS_GOALS, GAS_MUTATORS, HIGHWAY_GOALS, HIGHWAY_MUTATORS, ORBIT_GOALS, ORBIT_MUTATORS, ORE_GOALS, ORE_MUTATORS, PIPES_GOALS, PIPES_MUTATORS, SHOOTER_GOALS, SHOOTER_MUTATORS } from './menuInfo';
import { earnParts, modStats, partsFor } from './mods';
import { recordKey, type Mission } from './missions';
import { logFlight } from './logbook';
import { DEFAULT_LOADOUT, ROLES, SHIPS, applyLoadout, controlMode, fogTest, modsOff, setModsOff, loadout, loadoutChanged, loadoutLabel, savedLoadouts, setControlMode, setEnemyTune, setFogTest, type ControlMode, type Loadout } from './loadout';
import { AKTE, readPrologMark } from './prologMark';
import { loadScreen } from './loadScreen';
import { abwarten, malprobe, probenStand } from '../render/malproben';
import { rucklerBild, rucklerStart, rucklerText, rucklerZahl } from './ruckler';
import { begin as loadBegin, finish as loadFinish, release as loadRelease, cold, late, loading as isLoading, progress } from '../render/ladestand';
import { refreshTunePanel, tuneFromSlider, tunePanel, tuneToSlider } from './tunePanel';
import { artPic } from '../ui/menuArt';
import { hudScale } from '../ui/hudScale';
import { SCHOOL_CTRLS, SCHOOL_NAME, SCHOOL_SUB, type SchoolCtrl } from './flightSchool';
import { best, bestPoints, dailyBest, hasBadge, recordResult, today, totalStars, UNLOCK, type RecordOutcome } from './records';

export type MiniKind = 'pipes' | 'ore' | 'gas' | 'cargo' | 'highway' | 'orbit' | 'pirates' | 'xenon' | 'khaak' | 'heg' | 'duell' | 'stille';

export interface MiniOpts {
  level: Level;
  /** gleich nach dem Öffnen die Kampftasten anordnen (aus den Einstellungen); „Fertig“ schließt wieder */
  layout?: boolean;
  seed?: number;
  /** Ware des Spiels (Rohr-Puzzle: Ware des Moduls; Abbau: Rohstoff) */
  ware?: string;
  /** Ausrüstung im Kampf */
  gear?: Gear;
  /** Besonderheit: Kennung, null = keine, undefined = zufällig (jede zweite Runde) */
  mutator?: string | null;
  mode?: Mode;
  /** Kampf: Einsatz (sonst Geleitschutz) */
  mission?: Mission;
  /** Stille Fahrt: Einsatz und Schiffe */
  stille?: import('./common').StilleCfg;
  /** Schweres Gefecht: Halt der laufenden Jagd */
  hunt?: boolean;
  /** Schweres Gefecht mit einem Großschiff von der Sektorkarte */
  world?: import('./duelWorld').DuelWorld;
  /** Kampf aus der Spielwelt: Schauplatz */
  place?: Place;
  /** Kampf mit einem bestimmten eigenen Schiff (Großkampfschiff aus dem Sektor) und seiner Hülle beim Start */
  loadout?: Loadout;
  startHull?: number;
  /** Kampf: Flugschule für diese Steuerung (ohne Gegner, ohne Wertung) */
  school?: SchoolCtrl;
  /** Kampf: spielbarer Anfang „Der Angriff auf Zhin“ – startet sofort, ohne Startkarte und ohne Wertung */
  prolog?: boolean;
  /** Kampf: spielbarer Anfang ab dem gemerkten Akt */
  prologMark?: import('./prologMark').PrologMark | null;
}

export const MINI_INFO: Record<MiniKind, { name: string; sub: string; icon: string; chain?: string; endless?: string }> = {
  pipes: { name: 'Störung beheben', sub: 'Rohr-Puzzle: Leitungen drehen, bis alle Module versorgt sind', icon: 'wrench', chain: 'Leitungskette: Netz um Netz gegen die Uhr' },
  ore: { name: 'Reiche Erzader', sub: 'Bergbau: Mit dem Laser den Adern folgen, ohne zu überhitzen', icon: 'miner' },
  gas: { name: 'Gasströme', sub: 'Mit dem Sammeltrichter Gas fangen und am Mutterschiff sichern', icon: 'miner' },
  cargo: { name: 'Frachtraum', sub: 'Laden in Schwerelosigkeit: Impuls, Masse, Schwerpunkt', icon: 'box' },
  highway: { name: 'Superhighway', sub: 'Im Feldstrom nach Newton: Seitenschub, Drift, Gegenschub', icon: 'trader' },
  orbit: { name: 'Orbit-Andocken', sub: 'Nach Kepler zur Station: Wer aufholen will, muss bremsen', icon: 'trader' },
  pirates: { name: 'Piratenangriff', sub: 'Kampf: Den Frachter bis zum Sprungtor beschützen', icon: 'warn', endless: 'Endloser Geleitschutz: Wie viele Wellen hältst du?' },
  xenon: { name: 'Xenon-Schwarm', sub: 'Kampf: Xenon greifen in Schwärmen an', icon: 'target', endless: 'Endlose Xenon-Abwehr: Wie viele Wellen hältst du?' },
  khaak: { name: 'Kha’ak-Invasion', sub: 'Kampf: Späher-Cluster, Kyon-Strahlen und ein Brutschiff', icon: 'target', endless: 'Endlose Kha’ak-Invasion: Wie viele Wellen hältst du?' },
  heg: { name: 'Hegemonie-Vorstoß', sub: 'Kampf: Jägerstaffeln im Dreieck, Korvetten, Fregatten und ein Zerstörer', icon: 'target', endless: 'Endloser Hegemonie-Vorstoß: Wie viele Wellen hältst du?' },
  duell: { name: 'Schweres Gefecht', sub: 'Ein einziger Gegner: Schildseiten, geladene Salven, Angriffe lesen, Schäden auf beiden Seiten', icon: 'target' },
  stille: { name: 'Stille Fahrt', sub: 'Du kommandierst bis zu drei schwere Schiffe: suchen, anschleichen, aus Kilometern Entfernung zuschlagen', icon: 'target' },
};
/** Spiele der Heute-Leiste und der Zählung (das Schwere Gefecht läuft als Prototyp daneben) */
export const MINI_KINDS = (Object.keys(MINI_INFO) as MiniKind[]).filter((k) => k !== 'duell' && k !== 'stille');

export function mutatorsOf(kind: MiniKind): Mutator[] {
  if (kind === 'duell' || kind === 'stille') return [];
  return kind === 'pipes' ? PIPES_MUTATORS : kind === 'ore' ? ORE_MUTATORS : kind === 'gas' ? GAS_MUTATORS : kind === 'cargo' ? CARGO_MUTATORS : kind === 'highway' ? HIGHWAY_MUTATORS : kind === 'orbit' ? ORBIT_MUTATORS : SHOOTER_MUTATORS;
}

export function goalsOf(kind: MiniKind): GoalDef[] {
  if (kind === 'duell') return DUEL_GOALS;
  if (kind === 'stille') return [];
  return kind === 'pipes' ? PIPES_GOALS : kind === 'ore' ? ORE_GOALS : kind === 'gas' ? GAS_GOALS : kind === 'cargo' ? CARGO_GOALS : kind === 'highway' ? HIGHWAY_GOALS : kind === 'orbit' ? ORBIT_GOALS : SHOOTER_GOALS;
}

/** Tagesaufgabe: fester Startwert und feste Besonderheit für heute, Stufe 3 */
export function dailyOpts(kind: MiniKind, date = today()): MiniOpts {
  const seed = daySeed(date, kind);
  const list = mutatorsOf(kind);
  const r = rng(seed ^ 0x9e37);
  return { level: 3, seed, mutator: list[Math.floor(r() * list.length)]?.id ?? null, mode: 'daily' };
}

function resolve(kind: MiniKind, o: MiniOpts): GameCfg {
  const seed = o.seed ?? Math.floor(Math.random() * 1e9);
  let mutator = o.mutator;
  if (mutator === undefined) {
    const list = mutatorsOf(kind);
    mutator = list.length && Math.random() < 0.5 ? list[Math.floor(Math.random() * list.length)].id : null;
  }
  // eigenes Schiff aus dem Sektor: Steuerung und Werkstatt-Mods wie gespeichert
  const own = o.loadout ? { loadout: o.loadout, controls: controlMode(), mods: modStats(o.loadout.ship), startHull: o.startHull } : {};
  if (o.prolog) return { level: 1, seed, mutator: null, mode: 'normal', mission: 'station', fog: false, prolog: true, prologMark: o.prologMark, place: o.place, controls: controlMode(), loadout: { ...DEFAULT_LOADOUT, wing: {} } };
  if (o.school) return { level: 1, seed, gear: o.gear, mutator: null, mode: 'normal', mission: 'ueberleben', school: o.school, fog: false };
  return { level: o.level, seed, ware: o.ware, gear: o.gear, mutator, mode: o.mode ?? 'normal', mission: o.mission, place: o.place, ...(o.hunt ? { hunt: true } : {}), ...(o.stille ? { stille: o.stille } : {}), ...(o.world ? { world: o.world } : {}), ...own };
}

/** Feedback aus dem Pausenmenü (setzt die App; Ort im Spiel und Leinwand fürs Bildschirmfoto) */
let feedbackHook: ((context: string, canvas: HTMLCanvasElement) => void) | null = null;
export function setMinigameFeedback(f: (context: string, canvas: HTMLCanvasElement) => void): void {
  feedbackHook = f;
}

type Factory = (c: GameCfg) => MiniGame;
/** Spiele werden erst geladen, wenn man sie startet (oder im Hintergrund nach dem Start) – das Hauptspiel startet schneller */
const LOAD: Record<MiniKind, () => Promise<Factory>> = {
  pipes: () => import('./pipes').then((m) => (c) => new m.PipesGame(c)),
  ore: () => import('./ore').then((m) => (c) => new m.OreGame(c)),
  gas: () => import('./gas').then((m) => (c) => new m.GasGame(c)),
  cargo: () => import('./cargo').then((m) => (c) => new m.CargoGame(c)),
  highway: () => import('./highway').then((m) => (c) => new m.HighwayGame(c)),
  orbit: () => import('./orbit').then((m) => (c) => new m.OrbitGame(c)),
  pirates: () => import('./shooter').then((m) => (c) => new m.ShooterGame(c, 'pirate')),
  xenon: () => import('./shooter').then((m) => (c) => new m.ShooterGame(c, 'xenon')),
  khaak: () => import('./shooter').then((m) => (c) => new m.ShooterGame(c, 'khaak')),
  heg: () => import('./shooter').then((m) => (c) => new m.ShooterGame(c, 'heg')),
  duell: () => import('./duel').then((m) => (c) => new m.DuelGame(c)),
  stille: () => import('./stille/game').then((m) => (c) => new m.StilleGame(c)),
};
const ready: Partial<Record<MiniKind, Factory>> = {};
const loading: Partial<Record<MiniKind, Promise<Factory>>> = {};

function loadKind(kind: MiniKind): Promise<Factory> {
  loading[kind] ??= LOAD[kind]().then((f) => (ready[kind] = f)).catch((e) => { delete loading[kind]; throw e; });
  return loading[kind]!;
}

/** Alle Spiele im Hintergrund nachladen (danach starten sie sofort, auch ohne Netz) */
export function preloadMinigames(): void {
  for (const k of Object.keys(LOAD) as MiniKind[]) void loadKind(k).catch(() => {});
}

/** Willkommensbildschirm: die Bilder des spielbaren Anfangs schon holen, während man noch liest */
export function warmPrologStage(): void { void import('./prologStage').then((m) => m.warmProlog()).catch(() => {}); }

/** Kampf: Gegnerstärke lässt sich im Pausenmenü verstellen */
function retunable(g: MiniGame): g is MiniGame & { retune(): void } {
  return typeof (g as { retune?: unknown }).retune === 'function';
}

function create(kind: MiniKind, c: GameCfg): MiniGame {
  return ready[kind]!(c);
}

/** kurzer Hinweis, solange ein Spiel nachgeladen wird */
function loadingNote(text: string | null): void {
  let el = document.getElementById('mg-loading');
  if (!text) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'mg-loading';
    el.className = 'mg-loading';
    (document.getElementById('app') ?? document.body).appendChild(el);
  }
  el.textContent = text;
}

/**
 * load: wartet auf die Bilder, die man gleich sieht (Ladebalken); hold: kurz angehalten (Pause-Taste) – das Spielfeld bleibt
 * sichtbar, kein Menü; pause: Pausenmenü
 */
type Phase = 'intro' | 'load' | 'play' | 'hold' | 'pause' | 'end';

interface Session {
  kind: MiniKind;
  opts: MiniOpts;
  cfg: GameCfg;
  game: MiniGame;
  phase: Phase;
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dpr: number;
  /** HUD-Größe beim letzten Messen */
  k: number;
  w: number;
  h: number;
  last: number;
  raf: number;
  hudKey: string;
  subKey: string;
  result: GameResult | null;
  /** gutgeschriebene Modteile dieser Runde */
  parts?: number;
  outcome: RecordOutcome | null;
  /** Zeile auf dem Endbildschirm, wenn im Flugbuch etwas Neues steht */
  book?: string;
  onDone?: (r: GameResult | null) => void;
  /** Wiederholen erlaubt (Vorschau) */
  replay: boolean;
  /** Bilder hintereinander, in denen nichts mehr fehlte; Ladebild, solange es zu sehen ist */
  calm: number;
  /** so viele Bilder noch hinter dem Ladebild bleiben, wenn alles gerechnet ist */
  nach?: number;
  /** Logik- und Zeichenzeit des letzten Bilds im laufenden Spiel (Ruckler-Bericht) */
  ran?: [number, number] | null;
  /** in diesem Start werden noch Formen vorgezeichnet */
  proben: boolean;
  screen?: ReturnType<typeof loadScreen>;
}

let cur: Session | null = null;

export function minigameOpen(): boolean {
  return !!cur;
}

/** Zurück-Taste: im Spiel pausieren, sonst schließen. true = behandelt */
export function minigameBack(): boolean {
  if (!cur) return false;
  if (cur.phase === 'play') setPhase('pause');
  else if (cur.phase === 'pause' || cur.phase === 'hold') setPhase('play');
  else close(cur.phase === 'end' ? cur.result : null);
  return true;
}

export function openMinigame(kind: MiniKind, opts: MiniOpts, onDone?: (r: GameResult | null) => void, replay = false): void {
  // Bewegte Titelbilder dahinter anhalten: Sie sind im Kampf nicht zu sehen und kosten Rechenzeit
  document.querySelectorAll<HTMLVideoElement>('video.film-loop').forEach((v) => v.pause());
  skipTitle();
  if (!ready[kind]) {
    if (document.getElementById('mg-loading')) return;
    loadingNote('Lade …');
    loadKind(kind).then(() => { loadingNote(null); openMinigame(kind, opts, onDone, replay); }).catch(() => {
      loadingNote('Laden fehlgeschlagen – Verbindung prüfen');
      setTimeout(() => loadingNote(null), 2500);
    });
    return;
  }
  if (cur) close(null);
  const root = document.createElement('div');
  root.id = 'minigame';
  root.className = 'mg';
  root.innerHTML = `<canvas class="mg-canvas"></canvas>
    <div class="mg-top"><div class="mg-title"></div><div class="mg-hud"></div>
      ${turnable(kind) ? `<button class="mg-pause mg-rot" data-mg="rot" aria-label="Querformat: Spielfeld drehen"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="17" rx="2"/><path d="M3.5 13.5a8.5 8.5 0 0 0 7 7.5M8.5 21l2 0 .1-2.3"/></svg></button>` : ''}
      <button class="mg-pause" data-mg="pause" aria-label="Pause"><svg width="20" height="20" viewBox="0 0 20 20"><rect x="5" y="4" width="3.2" height="12" rx="1"/><rect x="11.8" y="4" width="3.2" height="12" rx="1"/></svg></button></div>
    <div class="mg-sub"></div>
    <div class="mg-perf" hidden></div>
    <div class="mg-layer" hidden></div>`;
  (document.getElementById('app') ?? document.body).appendChild(root);
  const canvas = root.querySelector('canvas')!;
  const cfg = resolve(kind, opts);
  // ab hier zählt jedes angeforderte Bild für den Ladebalken
  loadBegin();
  const game = create(kind, cfg);
  // gemerkte Drehung nur, solange die Seite selbst hochkant steht (dreht sie mit, braucht es keine)
  if (turnable(kind)) applyRot(root, window.innerWidth < window.innerHeight ? readRot() : 0);
  cur = { kind, opts, cfg, game, phase: 'intro', root, canvas, ctx: canvas.getContext('2d')!, dpr: 1, k: 1, w: 1, h: 1, last: 0, raf: 0, hudKey: '', subKey: '', result: null, outcome: null, onDone, replay, calm: 0, proben: probenStand() < 1 };
  root.querySelector('.mg-title')?.addEventListener('pointerdown', perfTap);
  (root.querySelector('.mg-title') as HTMLElement).innerHTML = `<small>${esc(game.eyebrow)}</small><b>${esc(game.title)}</b>`;
  game.mount?.(root);
  resize();
  bindInput(cur);
  // hinter der Startkarte bleibt es dunkel, bis alles da ist: auch dort keine Platzhalter
  const cover = document.createElement('div');
  cover.className = 'mg-dunkel';
  root.querySelector('.mg-layer')!.before(cover);
  setPhase(cfg.prolog ? 'play' : 'intro');
  if (opts.layout) startLayout(cur);
  cur.raf = requestAnimationFrame(loop);
  if (turnable(kind)) allowTurn(true);
  sfx.open();
  (window as unknown as { __mg: unknown }).__mg = { get game() { return cur?.game; }, get phase() { return cur?.phase; }, get cfg() { return cur?.cfg; }, late, cold, /** Prüfungen: ohne Ladebild sofort los */ start: () => { if (isLoading()) loadDone(); setPhase('play'); } };
}

/**
 * Installierte App: sonst fest im Hochformat – im Kampf darf das Handy gedreht werden. Geht nur, wo der Browser
 * das Sperren erlaubt (installierte App, Vollbild); sonst dreht der Browser ohnehin frei
 */
function allowTurn(on: boolean): void {
  const o = (globalThis.screen as (Screen & { orientation?: { lock?: (m: string) => Promise<void> } }) | undefined)?.orientation;
  try { o?.lock?.(on ? 'any' : 'portrait')?.catch?.(() => undefined); } catch { /* nicht unterstützt */ }
}

/** Spiele, die sich auch quer spielen lassen */
const turnable = (kind: MiniKind) => combat(kind) || kind === 'duell' || kind === 'stille';
const combat = (kind: MiniKind) => kind === 'pirates' || kind === 'xenon' || kind === 'khaak' || kind === 'heg';

/**
 * Querformat per Knopf: Viele Hüllen (Claude-App, installierte App auf dem iPhone, Drehsperre) lassen die Seite
 * nicht drehen. Dann dreht das Spiel sein Feld selbst um 90° – Handy quer halten, Knopf antippen
 * (0 = hochkant, 90 = im Uhrzeigersinn, −90 = gegen den Uhrzeigersinn; wird gemerkt)
 */
type Rot = 0 | 90 | -90;
const ROT_KEY = 'x4-sektorbau-kampf-dreh';
function readRot(): Rot {
  try { const v = Number(globalThis.localStorage?.getItem(ROT_KEY)); return v === 90 || v === -90 ? v : 0; } catch { return 0; }
}
function applyRot(root: HTMLElement, rot: Rot): void {
  root.dataset.rot = String(rot);
  root.classList.toggle('rot', rot !== 0);
}
function rotOf(s: Session): Rot {
  const v = Number(s.root.dataset.rot);
  return v === 90 || v === -90 ? v : 0;
}
function cycleRot(s: Session): void {
  // zuerst die übliche Haltung (Oberkante nach links gekippt), dann andersherum, dann wieder hochkant
  const next: Rot = rotOf(s) === 0 ? 90 : rotOf(s) === 90 ? -90 : 0;
  applyRot(s.root, next);
  try { globalThis.localStorage?.setItem(ROT_KEY, String(next)); } catch { /* Speicher nicht verfügbar */ }
  resize();
}

function close(r: GameResult | null): void {
  const s = cur;
  if (!s) return;
  s.game.phase?.('end');
  loadRelease();
  cancelAnimationFrame(s.raf);
  if (turnable(s.kind)) allowTurn(false);
  s.root.remove();
  s.game.dispose?.();
  cur = null;
  s.onDone?.(r);
}

function resize(): void {
  const s = cur;
  if (!s) return;
  const r = s.root.getBoundingClientRect();
  // volle Bildschirmauflösung (moderne Handys haben 3 Bildpunkte je CSS-Pixel), sonst wirkt alles verwaschen
  s.dpr = Math.min(window.devicePixelRatio || 1, 3);
  // gedrehtes Feld: Maße ohne Drehung (Breite und Höhe des Bildschirms vertauscht)
  s.w = Math.max(1, s.root.offsetWidth || r.width);
  s.h = Math.max(1, s.root.offsetHeight || r.height);
  s.canvas.width = Math.round(s.w * s.dpr);
  s.canvas.height = Math.round(s.h * s.dpr);
  // HUD-Größe: das Spiel rechnet in HUD-Pixeln (größer gestellt = größere Anzeigen und Knöpfe, kleiner = mehr Spielfeld)
  s.k = hudScale();
  // linker Sicherheitsrand des Geräts (Kerbe, abgerundete Ecken im Querformat), soweit er ins Spielfeld ragt –
  // Bedienelemente am linken Rand bleiben so immer ganz sichtbar
  const inset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-left')) || 0;
  const g = s.game as { safeL?: number };
  if ('safeL' in g) g.safeL = rotOf(s) ? 0 : Math.max(0, inset - r.left) / s.k;
  // Unterkante der Leiste oben (Titel, Anzeigen, Pause; samt Sicherheitsrand) – nur darüber bleiben Tasten gesperrt
  const bar = s.root.querySelector('.mg-top') as HTMLElement | null, gt = s.game as { topBar?: number };
  if (bar && 'topBar' in gt) gt.topBar = (bar.offsetTop + bar.offsetHeight) / s.k;
  s.game.resize(s.w / s.k, s.h / s.k);
}

window.addEventListener('resize', () => resize());
document.addEventListener('visibilitychange', () => { if (document.hidden && cur?.phase === 'play') setPhase('pause'); });
// PC: Tastatur an das laufende Spiel (gedrückt nur im Spiel, losgelassen immer, damit keine Taste „hängt“)
window.addEventListener('keydown', (e) => {
  if (cur?.phase !== 'play' || !cur.game.key || e.ctrlKey || e.metaKey || e.altKey) return;
  if (cur.game.key(e.code, true, e.repeat)) e.preventDefault();
});
window.addEventListener('keyup', (e) => { cur?.game.key?.(e.code, false, false); });
window.addEventListener('blur', () => { cur?.game.key?.('*', false, false); });

function bindInput(s: Session): void {
  const pos = (e: PointerEvent): [number, number] => {
    const r = s.canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    // gedrehtes Feld: Bildschirmpunkt in Spielfeldpunkt zurückdrehen
    const rot = rotOf(s);
    const [x, y] = rot === 90 ? [sy, r.width - sx] : rot === -90 ? [r.height - sy, sx] : [sx, sy];
    return [x / s.k, y / s.k];
  };
  // PC: Spiele mit eigener Maussteuerung bekommen Mausereignisse samt Taste (Bewegung auch ohne gedrückte Taste) –
  // nur bei echter Maus (feiner Hauptzeiger); auf Touch-Geräten bleiben es Sticks, auch wenn ein Browser Berührungen
  // als Mausereignisse meldet
  const fine = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  const mouse = (e: PointerEvent) => fine && e.pointerType === 'mouse' && !!s.game.mouse;
  // angehalten (Pause-Taste): Spiele mit freier Kamera lassen sich weiter umsehen
  const live = () => s.phase === 'play' || (s.phase === 'hold' && !!s.game.look);
  s.canvas.addEventListener('pointerdown', (e) => {
    if (!live()) return;
    s.canvas.setPointerCapture?.(e.pointerId);
    if (mouse(e)) s.game.mouse!('down', ...pos(e), e.button);
    else s.game.pointerDown(e.pointerId, ...pos(e));
    e.preventDefault();
  });
  s.canvas.addEventListener('pointermove', (e) => {
    if (!live()) return;
    if (mouse(e)) s.game.mouse!('move', ...pos(e), -1);
    else s.game.pointerMove(e.pointerId, ...pos(e));
  });
  const up = (e: PointerEvent) => { if (mouse(e)) s.game.mouse!('up', ...pos(e), e.button); else s.game.pointerUp(e.pointerId, ...pos(e)); };
  s.canvas.addEventListener('contextmenu', (e) => { if (s.game.mouse) e.preventDefault(); });
  s.canvas.addEventListener('wheel', (e) => { if (live() && s.game.wheel) { s.game.wheel(e.deltaY); e.preventDefault(); } }, { passive: false });
  if (s.game.mouse && fine) s.canvas.style.cursor = 'crosshair';
  s.canvas.addEventListener('pointerup', up);
  s.canvas.addEventListener('pointercancel', up);
  // Entwicklungswerkzeug im Pausenmenü des Kampfs: Regler wirken sofort auf alle Gegner im Feld
  s.root.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset?.change !== 'enemy-tune' || !retunable(s.game)) return;
    setEnemyTune({ [el.dataset.key === 'shield' ? 'shield' : 'hull']: tuneFromSlider(Number(el.value)) });
    s.game.retune();
    refreshTunePanel(s.root, s.cfg.level);
    e.stopPropagation();
  });
  // Das Spiel möchte sich selbst neu starten (Rückblick: ab einer Stelle neu versuchen)
  s.root.addEventListener('mg-again', (e) => { if (cur !== s) return; const { kind, opts, onDone, replay } = s, o = (e as CustomEvent<Partial<MiniOpts>>).detail; onDone?.(s.result); s.onDone = undefined; close(null); openMinigame(kind, { ...opts, ...o }, onDone, replay); });
  s.root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-mg]');
    if (!b || cur !== s) return;
    sfx.tap();
    switch (b.dataset.mg) {
      case 'start':
        // erste Kämpfe: Auswahl der Steuerung auf der Startkarte – „Nicht mehr fragen“ gilt ab jetzt
        if (s.root.querySelector('.mg-ctrl-pick')) setAskControls(!askChecked);
        setPhase('play');
        break;
      case 'resume': setPhase('play'); break;
      case 'ruckler': rucklerZeigen(b); break;
      case 'layout': startLayout(s); break;
      case 'funk': { setFunkMode(b.dataset.m as FunkMode); const box = b.closest('.mg-funk'); if (box && s.game.funk) box.outerHTML = funkPanel(s.game.funk()); break; }
      case 'ask-toggle': askChecked = (b as HTMLInputElement).checked; return;
      // Pause-Taste: nur anhalten (ohne Menü); nochmal tippen setzt fort
      case 'pause': if (s.phase === 'play') setPhase(s.cfg.prolog ? 'pause' : 'hold'); else if (s.phase === 'hold') setPhase('play'); break;
      case 'menu': if (s.phase === 'hold') setPhase('pause'); break;
      case 'rot': cycleRot(s); break;
      case 'quit': close(s.phase === 'end' ? s.result : null); break;
      case 'abort': finish(s, s.game.abort()); break;
      // Spiel ist gespeichert: ohne Wertung schließen
      case 'park': close(null); break;
      // langsames Netz: nicht länger warten
      case 'nowait': loadDone(); setPhase('play'); break;
      case 'feedback': feedbackHook?.(`Minispiel: ${s.game.eyebrow} · ${s.game.title} · Stufe ${s.cfg.level}${s.cfg.mission && s.cfg.mission !== 'geleit' ? ` · Einsatz ${s.cfg.mission}` : ''}${s.cfg.stille ? ` · Einsatz ${s.cfg.stille.mission}` : ''}`, s.game.shot?.(s.canvas) ?? s.canvas); break;
      case 'fog-test': {
        const on = !fogTest();
        setFogTest(on);
        const g = s.game as unknown as { setFogTest?: (on: boolean) => void };
        g.setFogTest?.(on);
        b.classList.toggle('on', on);
        b.textContent = on ? 'An' : 'Aus';
        break;
      }
      case 'mods-test': {
        const on = !modsOff();
        setModsOff(on);
        (s.game as unknown as { modsChanged?: () => void }).modsChanged?.();
        b.classList.toggle('on', on);
        b.textContent = on ? 'An' : 'Aus';
        break;
      }
      case 'tune-reset': {
        setEnemyTune({ hull: 1, shield: 1 });
        if (retunable(s.game)) s.game.retune();
        for (const r of s.root.querySelectorAll<HTMLInputElement>('input[data-change="enemy-tune"]')) r.value = String(tuneToSlider(1));
        refreshTunePanel(s.root, s.cfg.level);
        break;
      }
      case 'ctrl': showChooser(s); break;
      case 'lo': showLoadouts(s); break;
      case 'lo-pick': pickLoadout(s, Number(b.dataset.i)); break;
      case 'ctrl-back': setPhase('intro'); break;
      case 'ctrl-pick': pickControls(s, b.dataset.c as SchoolCtrl); break;
      case 'ctrl-try': tryControls(s, b.dataset.c as SchoolCtrl); break;
      case 'again': {
        const { kind, opts, onDone, replay } = s;
        onDone?.(s.result);
        s.onDone = undefined;
        close(null);
        // Tagesaufgabe bleibt gleich, sonst neue Runde mit neuer Besonderheit
        openMinigame(kind, opts.mode === 'daily' ? opts : { ...opts, seed: undefined, mutator: undefined, ...(opts.stille ? { stille: { ...opts.stille, weiter: undefined } } : {}) }, onDone, replay);
        break;
      }
    }
  });
}

// ---------- Steuerung wählen ----------

/** Vor dem Kampf fragen, bis „Nicht mehr fragen“ angehakt ist (der Haken steht anfangs schon) */
const ASK_KEY = 'x4-sektorbau-steuerwahl';
function askControls(): boolean {
  try { return globalThis.localStorage?.getItem(ASK_KEY) !== 'nie'; } catch { return false; }
}
function setAskControls(on: boolean): void {
  try { if (on) globalThis.localStorage?.removeItem(ASK_KEY); else globalThis.localStorage?.setItem(ASK_KEY, 'nie'); } catch { /* Speicher nicht verfügbar */ }
}
/** Haken „Nicht mehr fragen“ (bleibt erhalten, wenn das Spiel nach einer Wahl neu aufgebaut wird) */
let askChecked = true;

const CTRL_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="7" cy="14" r="4.5"/><circle cx="7" cy="14" r="1.4" fill="currentColor"/><circle cx="17.5" cy="14" r="4.5"/><path d="M17.5 9.5v-3"/></svg>';

/**
 * Kleine Vorschau je Steuerung: Sticks bzw. Tasten, ein Daumen macht die Bewegung vor (CSS-Animation, siehe
 * .ctrl-prev in styles.css)
 */
function ctrlPreview(c: SchoolCtrl): string {
  const stick = (x: number, cls: string) => `<circle cx="${x}" cy="40" r="20" class="pv-ring"/><circle cx="${x}" cy="40" r="8" class="pv-knob ${cls}"/>`;
  const body = c === 'eins'
    ? `${stick(34, 'pv-circle')}<circle cx="118" cy="44" r="12" class="pv-btn"/><circle cx="118" cy="44" r="12" class="pv-tap"/>`
    : c === 'zwei'
      ? `${stick(34, 'pv-up')}${stick(112, 'pv-aim')}`
      : c === 'lenk'
        ? `${stick(34, 'pv-up')}<line x1="88" y1="46" x2="136" y2="46" class="pv-axis"/><line x1="88" y1="32" x2="136" y2="32" class="pv-fire"/><circle cx="112" cy="46" r="8" class="pv-knob pv-steer"/>`
        : ['W', 'A', 'S', 'D'].map((k, i) => `<rect x="${[34, 14, 34, 54][i]}" y="${[14, 36, 36, 36][i]}" width="18" height="18" rx="4" class="pv-key ${k === 'W' ? 'pv-lit' : ''}"/><text x="${[43, 23, 43, 63][i]}" y="${[27, 49, 49, 49][i]}" class="pv-txt">${k}</text>`).join('') + '<rect x="100" y="16" width="26" height="38" rx="13" class="pv-key"/><line x1="113" y1="16" x2="113" y2="30" class="pv-axis"/><rect x="100.5" y="16.5" width="12" height="14" rx="6" class="pv-tap pv-mouse"/>';
  return `<svg class="ctrl-prev" viewBox="0 0 150 80" aria-hidden="true">${body}</svg>`;
}

/** Startkarte der ersten Kämpfe: vier kleine Kacheln, Üben in der Flugschule, Haken „Nicht mehr fragen“ */
function ctrlPick(s: Session): string {
  const cur = s.cfg.controls ?? controlMode();
  return `<div class="mg-ctrl-pick"><small>Steuerung wählen</small><div class="ctrl-tiles">${SCHOOL_CTRLS.filter((c) => c !== 'pc').map((c) => `<button class="ctrl-tile ${c === cur ? 'on' : ''}" data-mg="ctrl-pick" data-c="${c}" aria-pressed="${c === cur}">${ctrlPreview(c)}<b>${esc(SCHOOL_NAME[c])}</b></button>`).join('')}</div>
    <p class="small muted">${esc(SCHOOL_SUB[cur])}. Am PC gelten Tastatur und Maus von selbst. <button class="linkish" data-mg="ctrl-try" data-c="${cur}">In der Flugschule üben</button></p>
    <label class="mg-ask"><input type="checkbox" data-mg="ask-toggle" ${askChecked ? 'checked' : ''}> Nicht mehr fragen – später über „Steuerung“ auf dieser Karte</label></div>`;
}

/** Knopf „Ausrüstung: …“ auf der Startkarte: Name des eingebauten Loadouts, sonst das Schiff */
function loChip(): string {
  const sv = savedLoadouts(), q = sv.active != null ? sv.list[sv.active] : null, changed = loadoutChanged();
  const name = q ? `${q.name}${changed ? ' (geändert)' : ''}` : SHIPS[loadout().ship].name;
  return `<button class="mg-ctrl-chip" data-mg="lo"${q ? ` style="--c:${ROLES[q.tag].color}"` : ''}>${LO_ICON}Ausrüstung: ${esc(name)}<em>wechseln</em></button>`;
}
const LO_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l4 9 5 4-9 3-9-3 5-4z"/></svg>';

/** Liste der Loadouts vor dem Start: antippen baut ein und lädt den Kampf neu */
function showLoadouts(s: Session): void {
  const layer = s.root.querySelector<HTMLElement>('.mg-layer')!;
  const sv = savedLoadouts(), list = sv.list.map((q, i) => [q, i] as const).filter(([q]) => !!q);
  layer.hidden = false;
  layer.innerHTML = `<div class="mg-card mg-chooser"><small class="eyebrow">Ausrüstung</small><h2>Loadout wählen</h2>
    <p class="small muted">Eingebaut: ${esc(loadoutLabel())}</p>
    ${list.length ? `<div class="ctrl-cards">${list.map(([q, i]) => `<div class="ctrl-card lo-pick ${sv.active === i ? 'on' : ''}" style="--c:${ROLES[q!.tag].color}">
      <div class="ctrl-txt"><b><i class="lo-dot"></i>${esc(q!.name)}</b><small>${esc(ROLES[q!.tag].name)} · ${esc(loadoutLabel(q!.lo))}</small></div>
      <div class="ctrl-btns"><button class="btn small ${sv.active === i ? 'primary' : ''}" data-mg="lo-pick" data-i="${i}">${sv.active === i && !loadoutChanged() ? 'Eingebaut' : 'Einbauen'}</button></div></div>`).join('')}</div>`
      : '<p>Noch keine Loadouts gespeichert. Im Hangar oben unter „Loadouts“ mit „+ Speichern“ anlegen – Schiff und komplette Ausrüstung auf einen Tipp.</p>'}
    <div class="mg-actions"><button class="btn primary" data-mg="ctrl-back">Zurück</button></div></div>`;
}

/** Loadout einbauen und den Kampf damit neu aufbauen */
function pickLoadout(s: Session, i: number): void {
  if (!applyLoadout(i)) return;
  const { kind, opts, onDone, replay } = s;
  s.onDone = undefined;
  close(null);
  openMinigame(kind, opts, onDone, replay);
}

function showChooser(s: Session): void {
  const layer = s.root.querySelector<HTMLElement>('.mg-layer')!;
  const cur = s.cfg.controls ?? controlMode();
  layer.hidden = false;
  layer.innerHTML = `<div class="mg-card mg-chooser"><small class="eyebrow">Steuerung</small><h2>Wie willst du fliegen?</h2>
    <p class="small muted">Jede Steuerung hat in der Flugschule eine eigene Übung (etwa zwei Minuten, ohne Gegner). Umstellen kannst du jederzeit – hier über „Steuerung“ oder in den Einstellungen.</p>
    <div class="ctrl-cards">${SCHOOL_CTRLS.map((c) => `<div class="ctrl-card ${c === cur ? 'on' : ''}">${ctrlPreview(c)}
      <div class="ctrl-txt"><b>${esc(SCHOOL_NAME[c])}</b><small>${esc(SCHOOL_SUB[c])}</small></div>
      <div class="ctrl-btns">${c === 'pc' ? '<span class="small muted">am PC von selbst aktiv</span>' : `<button class="btn ${c === cur ? 'primary' : ''} small" data-mg="ctrl-pick" data-c="${c}">${c === cur ? 'Gewählt' : 'Wählen'}</button>`}<button class="btn ghost small" data-mg="ctrl-try" data-c="${c}">In der Flugschule üben</button></div></div>`).join('')}</div>
    <div class="mg-actions"><button class="btn primary" data-mg="ctrl-pick" data-c="${cur}">Weiter mit ${esc(SCHOOL_NAME[cur])}</button></div></div>`;
}

/** Steuerung übernehmen: das Spiel wird mit ihr neu aufgebaut (die Steuerung steht ab dem Bau fest) */
function pickControls(s: Session, c: SchoolCtrl): void {
  if (c === 'pc') { setPhase('intro'); return; }
  const now = s.cfg.controls ?? controlMode();
  setControlMode(c as ControlMode);
  if (c === now) { setPhase('intro'); return; }
  const { kind, opts, onDone, replay } = s;
  s.onDone = undefined;
  close(null);
  openMinigame(kind, opts, onDone, replay);
}

/** In der Flugschule üben, danach zurück zu diesem Kampf */
function tryControls(s: Session, c: SchoolCtrl): void {
  if (c !== 'pc') setControlMode(c as ControlMode);
  const { kind, opts, onDone, replay } = s;
  s.onDone = undefined;
  close(null);
  openMinigame('pirates', { level: 1, gear: opts.gear, school: c }, () => openMinigame(kind, opts, onDone, replay), false);
}

/** Schlüssel für Rekorde: Spielart, dazu der Einsatz */
const keyOf = (s: Session): string => (s.cfg.stille ? `${s.kind}@${s.cfg.stille.mission}` : recordKey(s.kind, s.cfg.mission));

function finish(s: Session, r: GameResult): void {
  s.result = r;
  // spielbarer Anfang: keine Auswertung, die Geschichte geht sofort weiter (erst nach diesem Bild schließen)
  if (s.cfg.prolog) { s.phase = 'end'; setTimeout(() => { if (cur === s) close(r); }, 0); return; }
  // Flugschule: reine Übung – keine Rekorde, Abzeichen oder Modteile
  if (s.cfg.school) { s.outcome = null; s.parts = 0; setPhase('end'); return; }
  // neuer Versuch aus dem Rückblick: weder Rekord noch Modteile
  if (s.cfg.stille?.weiter?.probe) { s.outcome = null; s.parts = 0; setPhase('end'); return; }
  // Gefechte der Jagd: mitgebrachte Schäden, daher keine Rekorde, aber Modteile
  if (s.cfg.hunt || s.cfg.stille?.lage || s.cfg.stille?.feldzug) { s.outcome = null; s.parts = earnParts(partsFor(r.stars, 'normal')); setPhase('end'); return; }
  s.outcome = recordResult(keyOf(s), s.cfg.level, s.cfg.mode ?? 'normal', r);
  s.parts = earnParts(partsFor(r.stars, s.cfg.mode ?? 'normal'));
  s.book = bookLine(s, r);
  setPhase('end');
}

/** Eintrag ins Flugbuch (nur Kampf); liefert einen Satz, wenn es für dieses Schiff etwas Neues gibt */
function bookLine(s: Session, r: GameResult): string | undefined {
  const q = r.duel;
  if (!q && !combat(s.kind)) return undefined;
  const ship = q?.ship ?? s.cfg.loadout?.ship ?? loadout().ship, name = SHIPS[ship as keyof typeof SHIPS]?.name ?? ship, lv = s.cfg.level, mode = s.cfg.mode ?? 'normal';
  const n = logFlight(ship, q ? `duell@${q.foe}` : recordKey(s.kind, s.cfg.mission), lv, mode, { ...r, how: q?.how, hullLeft: q?.hull ?? r.hullLeft }, today());
  if (mode !== 'normal') return undefined;
  const what = n.first ? `Stufe ${lv} zum ersten Mal mit ${name} geschafft` : n.better ? `${name} auf Stufe ${lv} jetzt mit ${r.stars} von 3 Sternen` : '';
  return [what, n.rank ? `Neuer Rang für ${name}: ${n.rank}` : ''].filter(Boolean).join(' · ') || undefined;
}

const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.2l-5.8 3.2 1.2-6.5L2.6 9.4l6.5-.8z"/></svg>';
const fmtPts = (n: number) => Math.round(n).toLocaleString('de-DE');
const MODE_LABEL: Record<Mode, string> = { normal: '', daily: 'Tagesaufgabe', chain: 'Kette', endless: 'Endlos' };

function mutatorBox(m: Mutator | null): string {
  return m ? `<div class="mg-mut-box"><div><b>${esc(m.name)}</b><span>${esc(m.desc)}</span></div><em class="num">×${String(m.mult).replace('.', ',')}</em></div>` : '';
}

const STARS = (n: number) => `<span class="mg-rs" aria-label="${n} Stern${n > 1 ? 'e' : ''}">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;

/** Wertung vor dem Start und in der Pause: wofür es Sterne und Punkte gibt, was Sterne bringen */
function rulesBox(r: Rules | undefined, kind: string, mode: Mode, open: boolean, mission = false): string {
  if (!r) return '';
  const factor = mode === 'daily' || mode === 'chain' || mode === 'endless' ? 2 : 1;
  const have = totalStars(kind);
  const next = have < UNLOCK[4] ? `Stufe 4 ab ${UNLOCK[4]} ★` : have < UNLOCK[5] ? `Stufe 5 ab ${UNLOCK[5]} ★` : '';
  return `<details class="mg-rules"${open ? ' open' : ''}><summary>Wertung: Sterne und Punkte</summary>
    <div class="mg-rule-list">${r.stars.map((t, i) => `<div>${STARS(i + 1)}<span>${esc(t)}</span></div>`).join('')}</div>
    <small>Punkte</small><ul>${r.points.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="mg-rule-note">Jeder Stern bringt ${factor === 2 ? '2 Modteile' : '1 Modteil'}. ${mission ? 'Die Sterne zählen für den Einsatz; Stufe 4 und 5 schaltest du im Geleitschutz frei.' : kind === 'duell' || kind === 'stille' ? 'Alle Stufen sind offen.' : mode === 'normal' ? `Die besten Sterne je Stufe zählen für die nächsten Stufen – bisher ${have} ★${next ? `, ${next}` : ''}.` : 'Punkte zählen für den Rekord.'}</p></details>`;
}

/** Auswertung: welche Sterne erreicht sind (mit deinem Wert) und woraus sich die Punkte zusammensetzen */
function resultDetail(r: GameResult): string {
  const stars = r.starRules?.length ? `<div class="mg-rule-list end">${r.starRules.map((q, i) => `<div class="${q.ok ? 'ok' : 'no'}">${STARS(i + 1)}<span>${esc(q.text)}${q.got ? `<em>${esc(q.got)}</em>` : ''}</span><b>${q.ok ? '✓' : ''}</b></div>`).join('')}</div>` : '';
  const nextStar = r.starRules?.find((q) => !q.ok);
  const hint = nextStar ? `<p class="mg-next">Nächster Stern: ${esc(nextStar.text)}</p>` : '';
  const rows = r.breakdown?.filter(([, v]) => v !== 0) ?? [];
  const pts = rows.length ? `<div class="mg-breakdown"><small>Punkte im Einzelnen</small>${rows.map(([k, v]) => `<div><span>${esc(k)}</span><b class="num">${v > 0 ? '+' : ''}${fmtPts(v)}</b></div>`).join('')}<div class="sum"><span>Gesamt</span><b class="num">${fmtPts(r.points)}</b></div></div>` : '';
  return stars + hint + pts;
}

/**
 * Kampfprotokoll: je Waffe, Turmgruppe, Raketen und Staffel der angerichtete Schaden (Balken und Anteil), Treffer und
 * Schüsse (Trefferquote, nur wo gezählt) und Abschüsse – zum Vergleichen und Ausprobieren der Ausrüstung
 */
function reportBox(r: GameResult): string {
  const rows = r.report ?? [];
  if (!rows.length) return '';
  const total = rows.reduce((a, q) => a + q.dmg, 0) || 1, top = Math.max(...rows.map((q) => q.dmg), 1);
  const body = rows.map((q) => {
    const share = Math.round((q.dmg / total) * 100);
    const acc = q.shots ? `${fmtPts(q.hits)} / ${fmtPts(q.shots)} · ${Math.round((Math.min(q.hits, q.shots) / q.shots) * 100)} %` : q.hits ? `${fmtPts(q.hits)} Treffer` : 'Dauerstrahl';
    return `<div class="mg-rep-row"><div class="mg-rep-h"><span>${esc(q.name)}</span><b class="num">${fmtPts(q.dmg)}</b></div>
      <i style="--p:${((q.dmg / top) * 100).toFixed(1)}%"></i>
      <div class="mg-rep-s"><span>${share} % des Schadens</span><span>${acc}</span><span>${q.kills ? `${q.kills} ${q.kills > 1 ? 'Abschüsse' : 'Abschuss'}` : '–'}</span></div></div>`;
  }).join('');
  return `<details class="mg-report" open><summary>Kampfprotokoll</summary>${body}<p class="mg-rep-note">Schaden an Schild und Hülle; Treffer / Schüsse je Geschoss, Lanze oder Rakete.</p></details>`;
}

/** Spiel mit verschiebbaren Tasten (Kampf) */
function layoutable(g: MiniGame): g is MiniGame & { layoutEdit(on: boolean, done?: () => void): void } {
  return typeof (g as { layoutEdit?: unknown }).layoutEdit === 'function';
}
/** Tasten anordnen: Spiel läuft weiter angezeigt, steht aber still; „Fertig“ führt zurück ins Pausenmenü */
function startLayout(s: Session): void {
  if (!layoutable(s.game)) return;
  if (isLoading()) loadDone();
  setPhase('play');
  s.game.layoutEdit(true, () => { if (cur !== s) return; if (s.opts.layout) close(null); else setPhase('pause'); });
}

/** Bilder fertig. Kampf- und Werkzeugklänge (groß, Sonniss) erst danach laden: Die Bilder haben Vorrang, Eiliges holt sich der Klang selbst */
function loadDone(): void { loadFinish(); void preloadSamples(undefined, 'sn-'); }
/** alles da, was man gleich sieht? Erst nach einigen gezeichneten Bildern sicher: Jedes kann noch etwas anfordern */
const loaded = (s: Session): boolean => !isLoading() || (s.calm >= 4 && probenStand() >= 1);
/** je Bild, solange der Lauf offen ist: Stand mitzählen, Ladebalken nachführen, zum Schluss losspielen */
function loadStep(s: Session): void {
  const { done, all } = progress();
  s.calm = done >= all ? s.calm + 1 : 0;
  // das letzte Viertel des Balkens: Formen vorzeichnen, damit der Grafikchip mitten im Spiel nichts mehr übersetzen muss
  if (s.phase === 'load') s.screen?.set((all ? done / all : 1) * (s.proben ? 0.75 : 1) + (s.proben ? 0.25 * probenStand() : 0), 1);
  if (s.calm >= 4 && !malprobe(s.phase === 'load' ? 40 : 14)) return;
  if (s.calm >= 4 && s.phase === 'load' && s.game.warm && (s.nach ?? 3) > 0) {
    // erst warten, bis der Grafikchip die Rechnungen des letzten Bilds fertig hat; nach der letzten noch ein paar Bilder lang
    abwarten();
    if (!s.game.warm()) return;
    s.nach = (s.nach ?? 3) - 1;
    if (s.nach > 0) return;
  } else if (s.calm >= 4 && s.game.warm && !s.game.warm()) return;
  if (loaded(s)) { s.root.querySelector('.mg-dunkel')?.classList.add('weg'); if (s.phase === 'load') setPhase('play'); else loadDone(); }
}

/** Was zuletzt gesprochen wurde, zum Nachlesen in der Pause (neueste Zeile unten) */
/** Hängt es ab und zu? Dann lässt sich in der Pause ein Bericht kopieren, der sagt, wann und wobei (bleibt sonst unsichtbar) */
const rucklerKnopf = (): string => (rucklerZahl() ? `<button class="mg-ruckler" data-mg="ruckler">Ruckler-Bericht kopieren (${rucklerZahl()})</button>` : '');
function rucklerZeigen(b: HTMLElement): void {
  const s = cur;
  if (!s) return;
  const text = rucklerText(`${s.game.title} · ${s.canvas.width}×${s.canvas.height}`), feld = document.createElement('textarea');
  feld.className = 'mg-ruckler-text'; feld.readOnly = true; feld.value = text;
  const markieren = () => { b.replaceWith(feld); feld.focus(); feld.select(); };
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { b.textContent = 'Kopiert. Einfach in den Chat einfügen.'; }, markieren); else markieren();
}
const talkLog = (l: readonly (readonly [string, string, string])[]): string => (l.length ? `<small class="eyebrow">Zuletzt im Funk</small><div class="mg-gespraech">${l.map(([n, c, t]) => `<p><b style="color:${c}">${esc(n)}</b>${esc(t)}</p>`).join('')}</div>` : '');

function setPhase(p: Phase): void {
  const s = cur;
  if (!s) return;
  if (p === 'play' && !loaded(s) && s.phase === 'intro') p = 'load';
  if (p === 'play' && (s.phase === 'intro' || s.phase === 'load')) rucklerStart(performance.now());
  if (p === 'load') {
    s.phase = p;
    s.root.classList.add('loading');
    s.root.querySelector<HTMLElement>('.mg-layer')!.hidden = true;
    const m = s.cfg.prologMark;
    s.screen = loadScreen(s.root, s.cfg.prolog ? { title: 'Der Angriff auf Zhin', sub: m ? `Weiter bei „${AKTE[m.akt - 1]}“` : 'Tag 214, kurz nach drei Uhr nachts', night: !m } : { title: s.game.title, sub: s.game.eyebrow });
    return;
  }
  if (s.phase === 'load') { s.root.classList.remove('loading'); s.screen?.close(); s.screen = undefined; }
  if (p === 'play') { if (isLoading()) loadDone(); s.root.querySelector('.mg-dunkel')?.classList.add('weg'); }
  s.phase = p;
  s.game.phase?.(p === 'play' ? 'play' : p === 'end' ? 'end' : 'pause');
  s.game.look?.(p === 'hold');
  const layer = s.root.querySelector<HTMLElement>('.mg-layer')!;
  layer.classList.toggle('klar', p === 'intro' && !!s.game.introHtml);
  s.root.classList.toggle('playing', p === 'play');
  s.root.classList.toggle('holding', p === 'hold');
  if (p === 'play') {
    layer.hidden = true;
    layer.innerHTML = '';
    s.last = 0;
    return;
  }
  layer.hidden = false;
  const g = s.game;
  const mode = s.cfg.mode ?? 'normal';
  if (p === 'intro') {
    if (g.introHtml) { layer.innerHTML = g.introHtml(); return; }
    const rk = keyOf(s);
    const rec = mode === 'daily' ? dailyBest(s.kind) : mode === 'normal' ? best(rk, s.cfg.level)?.points ?? null : bestPoints(rk, mode);
    if (s.cfg.school) {
      layer.innerHTML = `<div class="mg-card">${artPic(s.kind, 'mg-intro-art')}<small class="eyebrow">${esc(g.eyebrow)}</small><h2>${esc(g.title)}</h2><p>${esc(g.intro)}</p>
        <ul class="mg-controls">${g.controls.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
        <div class="mg-actions"><button class="btn ghost" data-mg="quit">Zurück</button><button class="btn primary" data-mg="start">Losfliegen</button></div></div>`;
      return;
    }
    const ask = combat(s.kind) && askControls();
    const ctrlChip = !combat(s.kind) ? '' : ask ? ctrlPick(s) : `<button class="mg-ctrl-chip" data-mg="ctrl">${CTRL_ICON}Steuerung: ${esc(SCHOOL_NAME[s.cfg.controls ?? controlMode()])}<em>ändern</em></button>`;
    // Simulator: Loadout vor dem Start wechseln (Einsätze mit eigenem Schiff aus dem Sektor haben ihre feste Ausrüstung)
    const chip = ctrlChip + (combat(s.kind) && !s.cfg.loadout && !s.cfg.school ? loChip() : '');
    layer.innerHTML = `<div class="mg-card">${artPic(s.kind, 'mg-intro-art')}<small class="eyebrow">${esc(g.eyebrow)}${MODE_LABEL[mode] ? ' · ' + MODE_LABEL[mode] : ''} · Stufe ${s.cfg.level}</small><h2>${esc(g.title)}</h2>${chip}<p>${esc(g.intro)}</p>
      ${mutatorBox(g.mutator)}
      <ul class="mg-controls">${g.controls.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      ${g.goals.length ? `<div class="mg-goals"><small>Nebenziele</small>${g.goals.map((q) => `<div class="${hasBadge(rk, q.id) ? 'has' : ''}"><i></i>${esc(q.text)}${hasBadge(rk, q.id) ? '<em>Abzeichen</em>' : ''}</div>`).join('')}</div>` : ''}
      ${rulesBox(g.rules, s.kind, mode, false, !!s.cfg.mission && s.cfg.mission !== 'geleit')}
      ${rec ? `<p class="mg-rec">Rekord: <b class="num">${fmtPts(rec)}</b> Punkte</p>` : ''}
      <div class="mg-actions"><button class="btn ghost" data-mg="quit">Zurück</button><button class="btn primary" data-mg="start">Start</button></div></div>`;
  } else if (p === 'hold') {
    // angehalten: Spielfeld bleibt frei (umsehen: ziehen, zwei Finger zoomen); oben nur ein Hinweis und „Menü“ –
    // weiter geht es mit der Pause-Taste rechts oben
    layer.innerHTML = `<div class="mg-hold"><b>Pause</b><small>${s.game.look ? 'Ziehen zum Umsehen · zwei Finger zoomen · ' : ''}Pause-Taste setzt fort</small><button class="btn ghost" data-mg="menu">Menü</button></div>`;
  } else if (p === 'pause' && s.cfg.prolog) {
    layer.innerHTML = `<div class="mg-card"><small class="eyebrow">Pause</small><h2>${esc(g.title)}</h2>
      ${talkLog(g.talkLog?.() ?? [])}
      <div class="mg-actions col"><button class="btn primary" data-mg="resume">Weiter</button><button class="btn ghost" data-mg="park">${readPrologMark() ? 'Später weiterspielen' : 'Aufhören (beginnt dann von vorn)'}</button></div>${rucklerKnopf()}</div>`;
    const box = layer.querySelector('.mg-gespraech'); if (box) box.scrollTop = box.scrollHeight;
  } else if (p === 'pause') {
    layer.innerHTML = `<div class="mg-card"><small class="eyebrow">Pause</small><h2>${esc(g.title)}</h2>
      ${g.camCtrl ? `<div class="mg-cam"><small class="eyebrow">Kamera, Lenkung und Licht · wirkt sofort</small>${camPanelHtml(g.camCtrl())}</div>` : ''}
      ${g.pauseHtml?.() ?? ''}
      ${g.funk ? funkPanel(g.funk()) : ''}
      ${retunable(g) ? tunePanel(s.cfg.level, { reset: 'data-mg="tune-reset"', fog: 'data-mg="fog-test"', mods: 'data-mg="mods-test"', note: 'Wirkt sofort auf alle Gegner im Feld (angeschlagene bleiben anteilig angeschlagen) und auf alle, die noch kommen. Wird gemerkt.' }) : ''}
      ${g.goals.length ? `<div class="mg-goals">${g.goals.map((q) => `<div class="${q.done ? 'done' : ''}"><i></i>${esc(q.text)}</div>`).join('')}</div>` : ''}
      ${rulesBox(g.rules, s.kind, mode, true, !!s.cfg.mission && s.cfg.mission !== 'geleit')}
      <div class="mg-actions col"><button class="btn primary" data-mg="resume">Weiter</button>${layoutable(g) ? '<button class="btn ghost" data-mg="layout">Tasten und Sticks</button>' : ''}${g.later ? '<button class="btn ghost" data-mg="park">Später weiterspielen</button>' : ''}<button class="btn ghost" data-mg="abort">${s.cfg.world ? 'Abdrehen' : 'Aufgeben'}</button>${feedbackHook ? '<button class="btn ghost" data-mg="feedback">Feedback geben</button>' : ''}</div></div>`;
  } else {
    const r = s.result!;
    const o = s.outcome;
    if (r.school) {
      layer.innerHTML = `<div class="mg-card end ${r.success ? 'win' : 'lose'}"><small class="eyebrow">Flugschule</small><h2>${esc(r.headline)}</h2>
        <div class="mg-lines">${r.lines.map(([k, v]) => `<div><small>${esc(k)}</small><b class="num">${esc(v)}</b></div>`).join('')}</div>
        <p class="small muted">Reine Übung: kein Einfluss auf Rekorde, Sterne oder Modteile.</p>
        <div class="mg-actions">${s.replay ? '<button class="btn ghost" data-mg="again">Nochmal</button>' : ''}<button class="btn primary" data-mg="quit">${s.replay ? 'Fertig' : 'Weiter zum Einsatz'}</button></div></div>`;
      if (r.success) sfx.success();
      return;
    }
    layer.innerHTML = `<div class="mg-card end ${r.success ? 'win' : 'lose'}"><small class="eyebrow">${r.success ? 'Geschafft' : 'Nicht geschafft'}</small><h2>${esc(r.headline)}</h2>
      <div class="mg-stars">${[1, 2, 3].map((i) => `<span class="${i <= r.stars ? 'on' : ''}" style="--d:${i * 0.18}s">${STAR}</span>`).join('')}</div>
      <div class="mg-points"><b class="num">${fmtPts(r.points)}</b><span>Punkte</span>${o?.newRecord ? '<em>Neuer Rekord!</em>' : o?.previous ? `<small>Rekord ${fmtPts(o.previous)}</small>` : ''}</div>
      ${(r.quests ?? []).map((q) => `<div class="mg-quest" style="--c:${q.color}"><small>Aufgabe geschafft: ${esc(q.title)}</small><b>Neue Fähigkeit für ${esc(q.ship)}: ${esc(q.name)}</b><span>${esc(q.text.charAt(0).toUpperCase() + q.text.slice(1))}.</span><em>Im Gefechtshangar kannst du sie auswählen.</em></div>`).join('')}
      ${s.book ? `<div class="mg-book"><small>Flugbuch</small>${esc(s.book)}</div>` : ''}
      ${s.parts ? `<div class="mg-parts"><i></i>+${s.parts} Modteil${s.parts > 1 ? 'e' : ''} für Schiffsmodifikationen</div>` : ''}
      ${resultDetail(r)}
      <div class="mg-lines">${r.lines.map(([k, v]) => `<div><small>${esc(k)}</small><b class="num">${esc(v)}</b></div>`).join('')}</div>
      ${reportBox(r)}
      ${r.goals.length ? `<div class="mg-goals">${r.goals.map((q) => `<div class="${q.done ? 'done' : ''}"><i></i>${esc(q.text)}${o?.newBadges.includes(q.id) ? '<em>Neues Abzeichen</em>' : ''}</div>`).join('')}</div>` : ''}
      <div class="mg-actions">${s.replay && !s.cfg.stille?.weiter?.probe ? '<button class="btn ghost" data-mg="again">Nochmal</button>' : ''}${s.game.endHtml?.() ?? ''}<button class="btn primary" data-mg="quit">${s.cfg.hunt ? 'Weiter' : 'Fertig'}</button></div></div>`;
    if (r.success) sfx.success(); else sfx.fail();
  }
}

/**
 * Messanzeige (versteckter Entwicklerschalter, fünfmal schnell auf den Titel tippen): Bildrate, Zeit für Logik und
 * Zeichnen je Bild (geglättet) und Angaben des Spiels. Gemessen wird nur die Zeit im Skript – wartet der Browser auf die
 * Grafik, landet das in der Bildzeit, nicht in „Zeichnen“.
 */
const PERF_KEY = 'x4-sektorbau-messen';
const perf = { on: false, frame: 16, upd: 0, draw: 0, shown: 0, taps: [] as number[] };
try { perf.on = localStorage.getItem(PERF_KEY) === '1'; } catch { /* ohne Speicher aus */ }
function perfTap(): void {
  const now = performance.now();
  perf.taps = [...perf.taps.filter((t) => now - t < 2000), now];
  if (perf.taps.length < 5) return;
  perf.taps = [];
  perf.on = !perf.on;
  try { localStorage.setItem(PERF_KEY, perf.on ? '1' : '0'); } catch { /* nur für diese Sitzung */ }
}
function perfShow(s: NonNullable<typeof cur>, now: number): void {
  const el = s.root.querySelector('.mg-perf') as HTMLElement | null;
  if (!el) return;
  el.hidden = !perf.on;
  if (!perf.on || now - perf.shown < 250) return;
  perf.shown = now;
  const extra = s.game.perfInfo?.() ?? '';
  el.textContent = `${Math.round(1000 / perf.frame)} fps · Bild ${perf.frame.toFixed(1)} ms · Logik ${perf.upd.toFixed(1)} · Zeichnen ${perf.draw.toFixed(1)}${extra ? `\n${extra}` : ''}`;
}

function loop(now: number): void {
  const s = cur;
  if (!s) return;
  if (s.last && now > s.last) perf.frame = perf.frame * 0.9 + (now - s.last) * 0.1;
  const p0 = performance.now();
  const dt = s.last ? Math.min(0.05, (now - s.last) / 1000) : 0;
  const gap = s.last ? now - s.last : 0;
  s.last = now;
  let logik = 0;
  if (s.phase === 'hold') s.game.lookStep?.(dt);
  if (s.phase === 'play') {
    s.game.update(dt);
    logik = performance.now() - p0;
    perf.upd = perf.upd * 0.9 + logik * 0.1;
    const r = s.game.result();
    if (r) finish(s, r);
  }
  const ctx = s.ctx;
  ctx.setTransform(s.dpr * s.k, 0, 0, s.dpr * s.k, 0, 0);
  // Bilder beim Verkleinern sauber glätten (sonst flimmern und verschwimmen die Schiffsbilder)
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const d0 = performance.now();
  s.game.draw(ctx, now);
  const malen = performance.now() - d0;
  perf.draw = perf.draw * 0.9 + malen * 0.1;
  // die Zeiten gehören zum vorigen Bild: gap ist der Abstand von dort bis hier
  if (s.phase === 'play' && s.ran && !isLoading()) rucklerBild(now, gap, s.ran[0], s.ran[1], () => { const l = s.game.talkLog?.().at(-1); return `${s.game.stelle?.() ?? s.kind}${l ? `, zuletzt „${l[2].slice(0, 28)}“` : ''}`; });
  s.ran = s.phase === 'play' ? [logik, malen] : null;
  perfShow(s, now);
  if (isLoading()) loadStep(s);
  // Statusleiste und Punktezeile nur bei Änderung neu schreiben
  const items = s.game.hud();
  const key = items.map((i) => i.label + i.value + (i.warn ? '!' : '')).join('|');
  if (key !== s.hudKey) {
    s.hudKey = key;
    (s.root.querySelector('.mg-hud') as HTMLElement).innerHTML = items.map((i) => `<div class="${i.warn ? 'warn' : ''}"><small>${esc(i.label)}</small><b class="num">${esc(i.value)}</b></div>`).join('');
  }
  if (s.cfg.prolog) s.root.classList.toggle('cine', !!s.game.cine);
  const g = s.game, combo = g.combo(), done = g.goals.filter((q) => q.done).length;
  const sub = `${Math.round(g.points())}|${combo}|${done}`;
  if (sub !== s.subKey && !s.cfg.school && !g.quiet) {
    s.subKey = sub;
    (s.root.querySelector('.mg-sub') as HTMLElement).innerHTML = `<span class="mg-pts"><b class="num">${fmtPts(g.points())}</b> Punkte</span>
      ${combo > 1 ? `<span class="mg-combo num" style="--k:${Math.min(1, (combo - 1) / 3)}">×${String(combo).replace('.', ',')}</span>` : ''}
      ${g.goals.length ? `<span class="mg-goalcount">${g.goals.map((q) => `<i class="${q.done ? 'on' : ''}"></i>`).join('')}</span>` : ''}
      ${g.mutator ? `<span class="mg-mut">${esc(g.mutator.name)}</span>` : ''}`;
  }
  s.raf = requestAnimationFrame(loop);
}
