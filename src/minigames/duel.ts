/**
 * „Schweres Gefecht“: Darstellung, Steuerung und Klang des Duells. Die Regeln stehen in duelSim.ts; hier wird nur
 * gezeigt, was dort geschieht. Schiffsbilder, Effekt-Ebene, Wracks und Klänge sind die des übrigen Kampfs.
 */
import invasionUrl from '../assets/music/kampf-invasion.mp3';
import armadaUrl from '../assets/music/kampf-hegemonie-iron-armada.mp3';
import { playGameTrack, type GameTrack } from '../audio/music';
import { sustain } from '../audio/ambience';
import { sfx } from '../ui/sound';
import { drawJet } from '../render/engineFx';
import { explodeFx, type ExplStyle } from '../render/explFx';
import { flakCloud } from '../render/flakFx';
import { ZAP_COLOR, hitFx, muzzleFx } from '../render/weaponFx';
import { enemySprite, preloadSprites, projectileSprite, shipSprite, turretSprite, type EngineDef } from '../render/shipArt';
import { BattleBackdrop, fogVeil } from './battleBg';
import { drawBelow } from './bgGL';
import { camSettings } from './camSettings';
import { ScarSheet, hullContour, scheme, sysIcon, type SysKind } from './capital';
import { buzz, clamp, drawButton, drawStick, fmtTime, Particles, rgba, rng, setGoal, TOP, type GameCfg, type GameResult, type Goal, type HudItem, type Level, type MiniGame, type Rules } from './common';
import { drawWreck, makePiece, preloadCover, updateWrecks, warmLights, warmWreck, type Wreck } from './cover';
import { ACT_NAME, DuelSim, ENERGY_NAME, MIN_CHARGE, alive, facing, shipStick, sideAt, sysOf, toWorld, walzeAt, WALZE_R, wrap, type DEvent, type DInput, type DuelShip, type Energy, type Outcome, type Part, type Side, type SysId, type Who } from './duelSim';
import { DATA, GOALS, JOBS, JOB_COLOR, JOB_NAME, type Job } from './duelCrew';
import { DuelFilm, type Cam } from './duelFilm';
import { LTURRETS, X4_LENGTH } from './loadout';
import { drawFace, slug, type Face } from '../render/portraits';
import { storyPic } from './stille/who';
import { FOES, SCENES, oddsOf, canScene, duelFoe, duelScene, duelWing, wingSetup, type Foe } from './duelFoe';
import { CMD_DT, CMD_SLOW, recognize, type Pt } from './gestures';
import { ARMS, bears, mountAng, muzzle, newMounts, type ArmId, type Mount } from './duelArms';
import { BRIDGE, BRIDGE_CD } from './duelBridge';
import { HELP_ALLY, HELP_OVER, HELP_SOLO, ORDER_INFO, hullGap, SLOW_REGEN, orderIcon, readOrder, type Drawn } from './duelOrders';
import { afterFight, foeAt, hunt, saveHunt, setupOf, stopAt, type Hunt } from './duelHunt';
import { DUEL_SHIPS, ODDS_K, ROHR, SPECIAL } from './duelShip';
import { settleQuests } from './duelQuests';
import { isTorp, partAt } from './duelTricks';
import { TRICK_ICON, drawTricks, trickFx, trickSparks } from './duelTrickView';
import { today } from './records';
import { GRADE, PARTS, duelMods, salvage } from './duelLoot';
import { ALLY_ORDER, HOLD_T } from './duelAlly';
import type { DuelWorld } from './duelWorld';
import { funkMode, type FunkLine } from './funk';
import { PRIZES, fleet, fleetAfter, hasRoom, isPrize, oweUs, sailing, takePrize, type Prize, type PrizeId } from './duelFleet';
import { FISH, GUNS, ORDER_NAME, ORDER_TEXT, TURS, duelGear, duelShip, type DuelGear, type Gun, type TurId } from './duelGear';
import { crewOnly, duelPast, remember, savePast, strangerTo, type DuelPast } from './duelMemory';
import { BOLT_STRIDE, fxGL, rgbOf, type FxGL } from './fxGL';
import { DUEL_GOALS } from './menuInfo';
import { stickSettings } from './stickSettings';

const FONT = '"Chakra Petch", Barlow, sans-serif', TEXT = 'Barlow, sans-serif';
const TEAL = '#6fe0d0', AMBER = '#ffc070', RED = '#ff6a5a', STEEL = '#a9c8ff';
const SYS_ICON: Record<SysId, SysKind> = { bug: 'kern', turmL: 'bruecke', turmR: 'bruecke', antrieb: 'antrieb', schild: 'schild' };
/** Licht der Szene (Richtung), wie im übrigen Kampf */
const LIGHT = -2.3;
/** Zoom, für den die Wracks belichtet werden (nächste Kameraeinstellung) */
const WZ = 1.2;
const ION = ZAP_COLOR.stoerblitz;
const VEIL_RGB: [number, number, number] = [126, 118, 214];

interface Stick { id: number; ox: number; oy: number; kx: number; ky: number }
interface Look { img: HTMLImageElement | null; engines: EngineDef; sheet: ScarSheet | null; /** Brandherde (Bildanteile von der Mitte) */ burns: { u: number; v: number; s: number; t: number; /** erlischt, sobald dieses Teil geflickt ist */ p?: Part }[]; /** Aufleuchten des Schilds am Einschlag */ hits: { side: Side; u: number; v: number; t: number }[]; /** Drehung der Türme (Welt) */ tur: number[]; hidden: boolean }
/** aus dem Rumpf gerissene Platte */
interface Plate { cv: HTMLCanvasElement; x: number; y: number; vx: number; vy: number; rot: number; vr: number; w: number; h: number; t: number }
interface Flare { x: number; y: number; r: number; color: string; t: number; max: number; k: number }
interface Btn { x: number; y: number; w: number; h: number; go: () => void }

interface Line { id: number; s: Pt[]; w: Pt[]; up: boolean }
const DREW = 'x4-sektorbau-duell-zeichnen';
const MAN_LABEL = { bahn: 'Angriffsbahn', halten: 'hält Stellung', sturm: 'Sturmangriff', ramme: 'Rammstoß', jagd: 'jagt Geleit', holen: 'birgt' } as const;
/** Meldungen, die auch bei „Nur Wichtiges“ im Bild stehen */
const WARN = /Torpedo|Sprung|springt|Rammkurs|Feuer an Bord|brennt|Reaktor|Druck|Kapsel|verletzt|gefallen|ausgefallen|Schild weg|offen|Achtung|Minen?\b|ergibt|gibt auf/i;
export class DuelGame implements MiniGame {
  eyebrow = 'Schweres Gefecht';
  title = 'Die Richtmaß';
  intro = '';
  readonly controls = [
    'Linker Stick, aus Sicht deines Schiffs: nach oben geradeaus, zur Seite seitwärts, nach unten rückwärts. Er dreht das Schiff nicht. Es ist schwer und gleitet nach.',
    'Rechter Stick innen: Bug drehen. Bis in den Ring: Salve laden. Loslassen feuert, voll geladen am härtesten.',
    'Ausweichstoß: Taste über dem linken Stick, oder den linken Stick zweimal kurz antippen.',
    'Kündigt der Gegner einen Angriff an, hast du zwei Möglichkeiten: ausweichen, sobald die Ziellinie rot wird, oder ihn vorher mit einer vollen Salve unterbrechen.',
    'Die Richtmaß lernt dazu: Weichst du immer zur selben Seite aus, hält sie dorthin vor (gestrichelte Linien). Unterbrichst du sie oft, täuscht sie Angriffe an. Eine Finte erkennst du am flackernden Leuchten.',
    'Waffen (Taste über dem rechten Stick): wechselt zwischen deinen Bugwaffen. Eingebaut werden sie im Gefechtshangar auf der Spielseite. Mit der Grundausstattung: Pulslaser öffnet die Seite, Bolzen reißt den Rumpf auf, Störblitz legt durch die offene Seite Systeme lahm.',
    'Tasten rechts am Rand: Raketen und die Fähigkeit deines Schiffs. Dragon: Torpedo. Mamba: Nachbrenner. Cobra: Feuerleitung. Waran: Durchbrand. Der Vorrat an Raketen und Torpedos ist begrenzt. Die Störrakete hält fest, wer sich absetzen oder wegspringen will.',
    'Türme und Module: Jeder Turm, jedes Triebwerk und jede Startbucht fällt einzeln aus. Tipp ein Teil an, dann halten Zielhilfe und Türme darauf. Der Gegner flickt, aber nur wenige Teile zugleich und jedes Mal langsamer: Viel auf einmal zu zerstören lohnt sich. Deine eigenen Türme flickt die Maschine, für Module brauchst du Flicksätze.',
    'Türme (Taste neben dem Ausweichstoß): Abwehr schießt Torpedos ab, Niederhalten hindert ihre Schildseite am Nachladen, Systeme beschießt Bauteile durch die offene Seite. Auf seiner eigenen Seite schießt ein Turm schneller.',
    'Entern: Solange ihr Antrieb läuft, dreht dir der Gegner immer die volle Schildseite zu. Zerstör den Antrieb am Heck, am besten tippst du ihn an, dann halten Zielhilfe und Türme darauf. Danach treibt der Gegner, bis der Notantrieb zündet. Neben dem Rumpf sind zwei Bereiche markiert: Flieg selbst in den Bereich an der offenen Seite und nimm Fahrt raus, dann erscheint „Entern“ (Taste E).',
    'Im fremden Schiff: Je heiler die Hülle, desto mehr Leute wehren sich. Elf gehen rüber, bei drei ist Schluss und das Kommando kommt zurück. Wer fällt, fehlt beim nächsten Versuch. Ein Ausweichstoß holt alle sofort zurück.',
    'Schlachtfeld: Ein Treffer setzt Wracks in Bewegung. Im Ionenschleier verliert sie dich aus den Augen, dafür laden keine Schilde.',
    'Besatzung: Zum Flicken und Entern schickst du jemanden, der Platz bleibt so lange leer. Verletzte arbeiten langsamer.',
    'Schilde, Waffen, Antrieb: antippen gibt einem System mehr Energie, die anderen bekommen weniger.',
    'Befehle zeichnen: Streich ins freie Feld (hochkant die obere Hälfte, quer die Mitte), tippe auf die Karte des Beuteschiffs oder drück G. Die Zeit läuft solange langsamer. Eine Linie ab deinem Schiff ist dein eigener Kurs, die Brücke fliegt ihn, bis du den linken Stick nimmst. Um den Gegner gezogen kreist dein Schiff um ihn. Ein System antippen: Türme zuerst dorthin.',
    'Zeichnen für das Beuteschiff: Linie = Angriffsbahn, zwei Linien = beide Schiffe, Linie in den Gegner = Rammstoß, Zickzack = Sturmangriff, Gegner umkreisen = Flanke, dich umkreisen = Deckung, Linie zu dir = Mein Ziel, Geleit umkreisen oder antippen = Geleit jagen. Taste V wechselt die Dauerbefehle.',
    'Brücke wechseln: Taste neben der Karte des Beuteschiffs, eine Linie von Schiff zu Schiff oder Taste B, alle acht Sekunden. Du steuerst dann das Beuteschiff, lädst seine Bugwaffe und hast seine eigene Fähigkeit. Dein Schiff bleibt neben dir und feuert nur aus den Türmen. Geht dein eigenes Schiff verloren, kämpfst du auf dem Beuteschiff weiter. Verloren ist das Gefecht erst, wenn beide weg sind.',
    'Verband: Ergibt sich der Gegner, kannst du sein Schiff als Beuteschiff behalten. Es fliegt danach neben dir. Trifft es mit dir dieselbe Schildseite, zählt der Treffer doppelt. Wird es zerstört, treibt sein Kommandant 24 Sekunden in einer Kapsel, fahr hin und hol ihn.',
  ];
  readonly mutator = null;
  readonly goals: Goal[] = DUEL_GOALS.map((g) => ({ ...g, done: false }));
  readonly rules: Rules = {
    stars: ['Den Gegner besiegen oder in die Flucht schlagen', 'Ihn zerstören oder zur Übergabe bringen', 'Dazu mindestens die halbe eigene Hülle behalten'],
    points: ['Übergabe 3 000, Zerstörung 2 400, Flucht 1 000', 'Bis 1 500 für die eigene Hülle', '100 je unterbrochenem Angriff, 500 je Stufe', '150 je Jäger, 300 je Bomber, 700 je Boot, 300 für eine gemeisterte Notlage', '60 je Doppeltreffer, 150 je Rammstoß, 400 für eine geborgene Kapsel; mit Beuteschiff im Verband drei Viertel der Punkte', 'Mit dem kleineren Schiff mehr: gewagt +40 %, tollkühn +120 %, überlegen −30 %'],
  };
  /** keine Punkte- und Kombozeile während des Gefechts */
  readonly quiet = true;
  safeL = 0;
  topBar = 64;

  readonly sim: DuelSim;
  private past: DuelPast; private gear: DuelGear;
  readonly foe: Foe; /** Gefecht als Halt der Jagd */ private hunt: Hunt | null; /** Gefecht aus dem großen Spiel */ private world: DuelWorld | null;
  private level: Level;
  private seed: number; /** Prise, die mitfliegt */ private fleetIn: Prize | null = null;
  private w = 390; private h = 844; private t = 0;
  private camX = 0; private camY = 300; private zoom = 0.7; private camInit = false;
  private fx = new Particles();
  private looks: Record<Who, Look> = { p: newLook(4), e: newLook(4), a: newLook(6) };
  /** Ionenwolken am Einschlag des Störblitzes (Lage im Schiffsbild) */ private ions: { dx: number; dy: number; t: number }[] = [];
  private plates: Plate[] = []; private flares: Flare[] = []; private halves: Wreck[] = [];
  private shake = 0; private kickX = 0; private kickY = 0; private red = 0;
  private L: Stick | null = null; private R: Stick | null = null; private lastTapL = -9;
  private keys = new Set<string>(); private mouseAt: [number, number] | null = null; private mouseDown = false; private pc = false;
  private btns: Btn[] = [];
  private radio: { from: 'e' | 'crew'; text: string; t: number; hot: boolean; job?: Job; as?: { name: string; ship: string; id: string } } | null = null;
  /** Vorspann; Rest der Zeitlupe (s) */ private film: DuelFilm | null; private slo = 0;
  private track: GameTrack | null = null;
  private boom = 0; private broke: Partial<Record<Who, boolean>> = {};
  private backdrop: BattleBackdrop | null = null; private hudCv: HTMLCanvasElement | null = null; private hullCv: HTMLCanvasElement | null = null;
  private emitBuf = new Float32Array(7 * 128); private boltBuf = new Float32Array(BOLT_STRIDE * 256);
  private res: GameResult | null = null; private engV = 0; private beatT = 0;
  private rnd = Math.random;
  private goneAt = Infinity; private gunT = -9; private orderT = -9;
  /** Lanzen, Strahlen und Entladungen, die gerade verglühen */
  private rails: { x: number; y: number; x2: number; y2: number; col: string; t: number; max: number; w: number; zack: boolean; glow?: boolean; seed: number }[] = [];

  constructor(cfg: GameCfg) {
    this.level = cfg.level; this.seed = cfg.seed;
    const W = (this.world = this.inWorld = cfg.world ?? null), H = (this.hunt = cfg.hunt && !W ? hunt() : null), set = W?.setup ?? (H && setupOf(H)), id = set?.foe ?? duelFoe(), known = W?.past ?? duelPast();
    // Gedächtnis hat nur die Richtmaß; den anderen ist man fremd
    const q = (this.past = id === 'richtmass' ? known : strangerTo(known)), F = (this.foe = FOES[id]), fl = fleet();
    this.sim = new DuelSim(H?.level ?? cfg.level, cfg.seed, q, (this.gear = duelGear(W?.ship ?? H?.with)), { ...(set ?? { foe: id, scene: canScene(duelShip(), duelScene()) ? duelScene() : 'offen', ...wingSetup(duelWing(), id) }), mods: duelMods(W?.ship ?? H?.with ?? duelShip()), ally: (this.fleetIn = W ? W.ally : sailing(fl)), captain: W?.captain ?? fl.captain, room: W?.room ?? hasRoom(id, fl), debts: W?.debts ?? fl.debts });
    this.level = H?.level ?? cfg.level;
    this.title = id === 'xenon' ? F.name : `Die ${F.name}`; this.intro = this.named(F.intro);
    if (H) this.eyebrow = `Die Jagd · ${stopAt(H)?.name ?? ''}`;
    if (W) this.eyebrow = `${W.place} · ${W.shipName}`;
    if (q.n) this.intro = `Begegnung ${q.n + 1} mit der Richtmaß, bisher ${q.won} zu ${q.n - q.won} für dich. ${{ zerstoert: `Sie fliegt mit Rumpf ${q.lost + 1}.`, aufgebracht: 'Beim letzten Mal hat sie dir das Schiff übergeben.', entkommen: 'Beim letzten Mal ist sie entkommen, die Schäden sind nur geflickt.', loesegeld: '', verloren: `Beim letzten Mal hat sie dein Schiff zerstört.` }[q.last ?? 'verloren']}${q.dishonor ? ' Du hast auf sie geschossen, als sie sich ergeben hatte. Eine Übergabe gibt es heute nicht.' : ''}${Math.abs(q.side) > 0.6 ? ' Sie weiß, zu welcher Seite du gern ausweichst.' : ''}`;
    const Z = SCENES.find((k) => k.id === this.sim.scene)!;
    if (Z.id !== 'offen') this.intro = `${Z.name}: ${{ ruhe: 'Ihre Schilde sind unten, der Antrieb ist kalt, niemand hat dich bemerkt. Mit deinem ersten Schuss geht der Alarm los, dann hast du 14 Sekunden, bis Geschütze und Schilde wieder laufen, und 20, bis sie fahren kann.', falle: 'Zwischen dir und ihr liegen Minen. Sie zünden kurz nach dem Annähern: ausweichen, abschießen oder den Türmen „Abwehr“ befehlen. Der Geschützturm in der Mitte zielt sichtbar, bevor er feuert. Ist der Weg frei, kommt sie selbst.', tor: 'Du musst sie nicht zerstören. Jeder Treffer ins Heck bremst sie. Steht der Antrieb, ist das Tor für sie erledigt und es geht ohne Uhr weiter. Ihr Heckschild lädt auf der Flucht nicht nach. Laden bremst dich: Energie auf „Antrieb“ hält dich dran.' }[Z.id]}`;
    // echtes Schiff, echte Folgen: auf der Startkarte steht, womit man hineingeht
    if (W) this.intro += ` Du fliegst ${W.shipName}, Hülle ${Math.round((W.setup.carry?.hull ?? 1) * 100)} %.${(W.setup.foeHull ?? 1) < 0.97 ? ` ${id === 'xenon' ? 'Er' : 'Sie'} ist angeschlagen, Hülle ${Math.round((W.setup.foeHull ?? 1) * 100)} %.` : ''}${W.ally ? ` An deiner Seite: ${PRIZES[W.ally.id].name}.` : ''}${W.note ? ` ${W.note}` : ''} Schäden bleiben. „Abdrehen“ im Pausenmenü beendet das Gefecht, dein Schiff behältst du.`;
    this.film = DuelFilm.start(id);
    this.fx.max = 4000;
    preloadCover(); this.sprites();
    // auf sie wartet der Ladebalken; ein Bundesgenosse kommt frühestens nach einer Weile, bis dahin ist der Rest nachgeladen
    preloadSprites(/^(split-turm-|split-rakete-ki$|heg-torpedo-ki$)/);
    if (this.sim.gate) projectileSprite('sprungtor-ki');
    if (this.sim.tanker) projectileSprite('frachter-m-ki');
    if (this.sim.scene === 'falle' || this.sim.gate) projectileSprite('mine-ki');
  }

  /** Bild und Zustand des Bundesgenossen, sobald einer da ist (auch mitten im Gefecht) */
  private meetAlly(): void {
    const a = this.sim.ally; if (!a) return;
    if (this.allyS !== a.s) { this.allyS = a.s; this.looks.a = newLook(6); this.allyF = a.F; }
    const l = this.looks.a;
    if (!l.img) { const q = enemySprite(a.F.art, a.F.side); if (q) { l.img = q.img; l.engines = q.engines; } }
    if (l.img && !l.sheet && l.img.complete && l.img.naturalWidth && typeof document !== 'undefined') l.sheet = new ScarSheet(l.img);
  }
  private allyF: Foe | null = null; /** kurze Worte über einem Ereignis */ private floats: { x: number; y: number; t: number; text: string; col: string }[] = [];
  private sprites(): void {
    if (!this.looks.p.img) { const s = shipSprite(this.sim.me.art, 'split-jaeger-s'); if (s && !s.pending && (!s.fallback || this.sim.me.id === 'mamba')) { this.looks.p.img = s.img; this.looks.p.engines = s.engines; } }
    if (!this.looks.e.img) { const s = enemySprite(this.foe.art, this.foe.side); if (s) { this.looks.e.img = s.img; this.looks.e.engines = s.engines; } }
    for (const l of [this.looks.p, this.looks.e]) if (l.img && !l.sheet && l.img.complete && l.img.naturalWidth && typeof document !== 'undefined') {
      l.sheet = new ScarSheet(l.img);
      // geflickte Stellen vom letzten Mal bleiben als Narben zu sehen
      if (l === this.looks.e) for (const id of this.past.scars) { const q = sysOf(this.sim.e, id); for (const [du, dv, r] of [[0, 0, 0.026], [0.03, 0.045, 0.016], [-0.025, -0.05, 0.014]]) l.sheet.stamp(q.u + du, q.v + dv, r, q.v * 9 + du * 40); }
    }
  }

  // ---------- Rahmen ----------

  points(): number { return this.res?.points ?? 0; }
  combo(): number { return 1; }
  hud(): HudItem[] { return []; }
  resize(w: number, h: number): void { this.w = w; this.h = h; }
  private get quer(): boolean { return this.w > this.h; }
  result(): GameResult | null { 
    const s = this.sim;
    if (!this.res && s.done) {
      this.res = this.sum(s.outcome!);
      this.settle();
    }
    return this.res;
  }
  abort(): GameResult {
    const r = this.sum('verloren', true);
    if (this.hunt) this.report('verloren');
    if (this.world) { r.lines.push(...this.toWorld('abgebrochen', this.sim.outcome ? this.past : this.crewNow(false))); r.headline = 'Abgedreht'; }
    return r;
  }
  /** Ausgang an die Jagd melden: Schäden, Vorräte und Verletzte gehen mit */
  private report(how: Outcome): void {
    const s = this.sim, H = this.hunt;
    if (H && foeAt(H)) saveHunt(afterFight(H, { how, carry: s.carry, foe: s.foeState, loot: s.loot, through: s.through, deal: s.deal }));
    this.hunt = null;
  }
  /** Ergebnis ins große Spiel melden (einmal); Zeilen über die Folgen */
  private toWorld(how: Outcome | 'abgebrochen', past: DuelPast): [string, string][] {
    const W = this.world, s = this.sim; this.world = null;
    if (!W) return [];
    return W.done({ how, hull: s.carry.hull, through: s.through, foe: s.foeState, deal: s.deal, captain: s.prizeBy, ally: this.fleetIn ? { hull: s.allyHull ?? (s.ally && !s.ally.loan ? s.ally.s.hull / s.ally.s.hullMax : this.fleetIn.hull), lost: s.allyLost } : null, paid: s.paid, past, wings: s.stats.wings });
  }
  /** Besatzung nach einem abgebrochenen Gefecht: Verletzte erholen sich, Gefallene werden ersetzt */
  private crewNow(lost: boolean): DuelPast { return crewOnly(this.inWorld!.past, this.sim.mates, lost); }
  private readonly inWorld: DuelWorld | null;
  private settle(): void {
    const s = this.sim, V = this.inWorld, L = this.res!.lines, known = V?.past ?? duelPast(), own = this.foe.id === 'richtmass';
    const q = own ? remember(this.past, { how: s.outcome!, dishonor: s.dishonor, side: s.habit.side, breaks: s.stats.breaks, broken: s.e.sys.filter((k) => k.hp <= 0).map((k) => k.id), mates: s.mates, data: s.data }) : crewOnly(known, s.mates, s.outcome === 'verloren');
    if (own && s.through) q.won = this.past.won;
    if (!V) savePast(q);
    const won = settleQuests({ ship: s.me.id, foe: this.foe.id, level: this.level, how: s.outcome!, through: s.through, hull: Math.max(0, s.p.hull / s.p.hullMax), time: s.open ? s.t - s.openAt : 0, lost: s.stats.own, parts: s.stats.parts, drive: sysOf(s.e, 'antrieb').parts.every((k) => k.lost > 0), wings: s.stats.wings, salvos: s.stats.salvos, boards: s.stats.boards, alone: !this.fleetIn }, today());
    if (won.length) this.res!.quests = won.map((k) => ({ title: k.title, ship: s.me.name, name: SPECIAL[k.gives].name, text: SPECIAL[k.gives].text, color: SPECIAL[k.gives].color }));
    this.report(s.outcome!);
    const conseq = this.toWorld(s.outcome!, q);
    // Beute: ein Teil aus dem besiegten Schiff
    if (V) { if (s.deal === 'frei') L.unshift(['Ziehen lassen', `${this.foe.souls} fliegen nach Hause. So etwas spricht sich herum.`]); }
    else if (s.deal === 'prise' && isPrize(this.foe.id)) { takePrize(this.foe.id, s.prizeBy ?? 'steuer'); const P = PRIZES[this.foe.id]; L.unshift([`Beuteschiff: ${P.name}, früher ${P.was}`, `${P.text} Sie fliegt ab jetzt mit, der Platz des Kommandanten bei uns bleibt solange leer. Verband auf der Spielseite.`]); }
    else if (s.deal === 'frei' && isPrize(this.foe.id)) { oweUs(this.foe.id); L.unshift(['Ziehen lassen', `${this.foe.souls} fliegen nach Hause. So etwas spricht sich herum.`]); }
    if (V) { /* echte Schiffe: siehe toWorld */ } else if (this.fleetIn || s.paid) fleetAfter({ hull: s.allyHull, lost: s.allyLost, paid: s.paid }); else if (fleet().ships.length) fleetAfter({ hull: null, lost: false, paid: null });
    if (s.wreck && s.outcome !== 'verloren') L.push([`${s.me.name} aufgegeben`, 'Sie treibt noch, der Rumpf hält. Wir haben sie ins Schlepp genommen, mit 12 Prozent Hülle und kalten Systemen.']);
    if (s.allyLost && this.fleetIn) L.push(['Beuteschiff verloren', `Die ${PRIZES[this.fleetIn.id].name} ist zerstört. ${s.stats.rescued ? 'Der Kommandant ist geborgen.' : ''}`]);
    const part = s.through || (s.deal && s.deal !== 'teil') ? null : salvage(this.foe.id, s.outcome!, Math.random);
    if (part) { const P = PARTS[part.id]; L.unshift([part.isNew ? 'Beute, neu' : 'Beute, verbessert', `${P.name} (${GRADE[part.grade - 1].name}). ${P.text}${part.isNew ? ' Einbauen im Gefechtshangar.' : ''}`]); }
    const dead = s.mates.filter((m, i) => q.crew.mates[i].name !== m.name), hurt = s.mates.filter((m) => m.state === 'verletzt' && !dead.includes(m));
    L.push(['Besatzung', dead.length ? `gefallen: ${dead.map((m) => m.name).join(', ')}` : hurt.length ? `verletzt: ${hurt.map((m) => m.name).join(', ')}` : 'alle unverletzt']);
    if (dead.length) L.push([dead.length > 1 ? 'Es rücken nach' : 'Es rückt nach', s.mates.flatMap((m, i) => (dead.includes(m) ? [q.crew.mates[i].name] : [])).join(', ')]);
    if (s.data) { const d = DATA[this.past.data % DATA.length]; L.push([`Datenkern: ${d.title}`, d.text]); }
    // Folgen im großen Spiel zuerst
    if (conseq.length) L.unshift(...conseq);
    if (own) L.push(['Begegnungen mit der Richtmaß', `${q.n}, davon ${q.won} gewonnen`], ['Das weiß sie jetzt über dich', Math.abs(q.side) > 0.6 ? 'weicht meist zur selben Seite aus' : s.habit.n ? 'weicht mal hierhin, mal dorthin aus' : 'noch nichts Brauchbares']);
  }
  private named(t: string): string { return t.replace(/Dragon/g, DUEL_SHIPS[this.gear.ship ?? 'dragon'].name); }
  /** Machart der Explosionen: Fraktion des Schiffs, dem sie gehören */
  private get foeStyle(): ExplStyle { return this.foe.side === 'pirat' ? 'pirate' : this.foe.side; }
  private get foeTone(): number { return this.foe.side === 'heg' ? 3 : this.foe.side === 'xenon' ? 2 : this.foe.side === 'khaak' ? 1 : 0; }
  /** Explosion in der Machart der Fraktion, wie im Welleneinsatz; rad: Größe in Spielpunkten */
  private boomFx(who: Who, x: number, y: number, rad: number, vx: number, vy: number): void {
    const st = who === 'p' ? 'std' : this.foeStyle;
    explodeFx(this.fx, st, x, y, who === 'p' ? '#ff9a4a' : this.foe.shield, rad / 26, rad, vx, vy);
    this.flare(x, y, Math.max(180 * this.ks(who), rad * 6), st === 'xenon' ? '#ff5a40' : st === 'heg' ? '#8fb8ff' : '#ffa04a', 0.55 + Math.min(0.8, rad / 200), 0.85);
  }
  /** Größe der Effekte am Schiff: ein Treffer auf der Mamba darf sie nicht verdecken, auf dem Waran soll er zu sehen sein */
  private ship(who: Who): DuelShip { return who === 'p' ? this.sim.p : who === 'e' ? this.sim.e : (this.allyS ?? this.sim.p); }
  /** Bundesgenosse, auch noch kurz nach seinem Ende */ private allyS: DuelShip | null = null;
  private ks(who: Who): number { return clamp((this.ship(who).hl / 86) ** 0.65, 0.42, 1.7); }
  /** Größe der Geschosse: eigene nach dem Schiff, gegnerische nach der Wucht ihrer Rohre */
  private bs(from: Who): number { return from === 'p' ? this.sim.me.fx : this.foe.pow > 1 ? 1.4 : 1; }
  /** eigene Raketen: auf der Mamba kleiner, auf dem Waran größer */
  private get fishK(): number { return clamp(this.sim.me.fx, 0.55, 1.25); }
  private tint(who: Who): string { return who === 'e' ? this.foe.shield : TEAL; }
  perfInfo(): string { return `Teilchen ${this.fx.list.length} · ${this.sim.mode}${this.sim.act ? ` ${this.sim.act.kind}` : ''}`; }

  private sum(how: Outcome, aborted = false): GameResult {
    const s = this.sim, hull = Math.max(0, s.p.hull / s.p.hullMax), win = how !== 'verloren' && !s.through, beat = how === 'zerstoert' || how === 'aufgebracht' || how === 'loesegeld', F = this.foe, nom = F.id === 'xenon' ? 'Der Xenon P' : `Die ${F.name}`;
    if (beat && how === 'aufgebracht') setGoal(this.goals, 'uebergabe', true);
    if (win && s.p.sys.every((q) => q.hp > 0)) setGoal(this.goals, 'heil', true);
    const st: [string, number][] = win ? [[{ aufgebracht: 'Übergabe', zerstoert: 'Zerstört', loesegeld: 'Lösegeld', entkommen: 'In die Flucht geschlagen', verloren: '' }[how], { aufgebracht: 3000, zerstoert: 2400, loesegeld: 2000, entkommen: 1000, verloren: 0 }[how]], ['Eigene Hülle', Math.round(hull * 1500)], ['Unterbrochene Angriffe', s.stats.breaks * 100], ...(s.stats.caught ? [['Auf der Flucht festgehalten', s.stats.caught * 200] as [string, number]] : []), ...(s.data ? [['Datenkern geborgen', 1200] as [string, number]] : []), ...(s.stats.shoved ? [['Mit Wracks gerammt', s.stats.shoved * 400] as [string, number]] : []), ['Stufe', this.level * 500]] : [];
    if (win && s.stats.wings) st.push([`Begleitschiffe abgeschossen: ${s.stats.wings}`, s.stats.bounty]);
    if (win && s.stats.combos) st.push([`Doppeltreffer: ${s.stats.combos}`, 60 * s.stats.combos]);
    if (win && s.wreck) st.push(['Vom Beuteschiff aus gewonnen', 800]);
    if (win && s.stats.rams) st.push([`Rammstöße des Beuteschiffs: ${s.stats.rams}`, 150 * s.stats.rams]);
    if (s.stats.rescued) st.push(['Kapsel geborgen', 400]);
    if (win && s.stats.saved) st.push(['Notlage gemeistert', 300]);
    // wer mit dem kleineren Schiff gewinnt, bekommt mehr
    { const o = oddsOf(s.me.id, F.id, duelWing()), k = ODDS_K[o] * (this.fleetIn ? 0.75 : 1); if (win && !this.eyebrow.startsWith('Die Jagd') && !this.inWorld && k !== 1) st.push([`Kräfteverhältnis: ${o}${this.fleetIn ? ', mit Verband' : ''}`, Math.round((st.reduce((a, [, v]) => a + v, 0) * (k - 1)) / 10) * 10]); }
    if (s.dishonor) st.push(['Auf ein Schiff geschossen, das sich ergeben hat', -1500]);
    const points = Math.max(0, st.reduce((a, [, v]) => a + v, 0)), dur = s.open ? s.t - s.openAt : 0;
    const starRules = [{ text: this.rules.stars[0], ok: win }, { text: this.rules.stars[1], ok: beat }, { text: this.rules.stars[2], ok: beat && hull >= 0.5, got: `${Math.round(hull * 100)} %` }];
    return {
      success: win, stars: starRules.filter((q) => q.ok).length as 0 | 1 | 2 | 3, score: Math.round(hull * 100), points,
      headline: aborted ? 'Gefecht abgebrochen' : { zerstoert: `${nom} ist zerbrochen`, aufgebracht: `${nom} gibt auf`, loesegeld: `${nom} hat sich freigekauft`, entkommen: s.through ? `${nom} ist durchs Tor` : `${nom} ist gesprungen`, verloren: `Deine ${this.sim.me.name} ist verloren` }[how],
      lines: [['Dauer des Gefechts', fmtTime(dur)], ['Salven getroffen', `${s.stats.hits} von ${s.stats.salvos}`], ['Angriffe unterbrochen', String(s.stats.breaks)], ['Türme und Module zerstört', `${s.stats.parts}${s.stats.mended ? `, ${s.stats.mended} davon geflickt` : ''}`], ...(s.stats.fooled ? [['Sie in die Irre geführt', String(s.stats.fooled)] as [string, string]] : []), ['Eigene Hülle', `${Math.round(hull * 100)} %`]],
      goals: this.goals, breakdown: st, starRules,
      duel: { ship: s.me.id, foe: F.id, hull, how: aborted ? 'abgebrochen' : win ? { zerstoert: 'Gegner zerstört', aufgebracht: 'Gegner hat aufgegeben', loesegeld: 'Lösegeld bekommen', entkommen: 'Gegner ist geflohen', verloren: '' }[how] : how === 'verloren' ? 'eigenes Schiff verloren' : 'Gegner ist durchs Tor entkommen' },
      // welche Waffe wie viel ausgerichtet hat
      report: [...s.by].map(([name, q]) => ({ name, dmg: Math.round(q.dmg), hits: q.hits, shots: q.shots, kills: 0 })).filter((q) => q.shots > 0).sort((a, b) => b.dmg - a.dmg),
    };
  }

  phase(p: 'play' | 'pause' | 'end'): void {
    if (p === 'play') this.track?.resume(); else if (p === 'pause') this.track?.pause(); else { this.track?.stop(3); this.track = null; }
    // aus dem laufenden Gefecht heraus geschlossen: gilt als Abdrehen
    if (p === 'end' && this.world && !this.res && this.sim.t > 1) this.toWorld('abgebrochen', this.crewNow(false));
    if (p !== 'play') { this.keys.clear(); this.mouseDown = false; this.L = this.R = null; }
  }

  // ---------- Eingabe ----------

  private get stickR(): number { return (this.quer ? 52 : 58) * stickSettings().size; }
  private home(side: 'l' | 'r'): [number, number] {
    const R = this.stickR, y = this.h - R - (this.quer ? 22 : 44);
    return side === 'l' ? [this.safeL + R + 20, y] : [this.w - R - 20, y];
  }
  /** ab hier (Anteil des Radius) lädt der rechte Stick */
  private get ring(): number { return Math.min(0.86, stickSettings().fire - 0.08); }

  private hitBtn(x: number, y: number): boolean {
    for (const b of this.btns) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.go(); return true; }
    return false;
  }
  pointerDown(id: number, x: number, y: number): void {
    this.pc = false;
    if (y < this.topBar) return;
    if (this.film) { this.film.skip(); return; }
    const c = this.card; if (c && x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) { if (this.cmd?.full) { this.closeCmd(); sfx.close(); } else { this.openCmd(true); this.pend = { id, s: [[x, y]], w: [this.toField(x, y)], up: false }; } return; }
    if (this.cmd && (this.cmd.full || this.freeAt(x, y)) && !this.cmd.strokes.some((q) => q.id === id)) { this.addStroke(id, x, y); return; }
    if (this.hitBtn(x, y)) return;
    if (this.canDraw && this.freeAt(x, y)) { if (!this.pend) this.pend = { id, s: [[x, y]], w: [this.toField(x, y)], up: false }; return; }
    const left = x < this.w / 2, [hx, hy] = this.home(left ? 'l' : 'r');
    if (y < this.h * (this.quer ? 0.3 : 0.5)) return;
    const near = Math.hypot(x - hx, y - hy) < this.stickR * 1.15, q: Stick = { id, ox: near ? hx : x, oy: near ? hy : y, kx: 0, ky: 0 };
    if (left && !this.L) {
      // zweimal kurz antippen: Ausweichstoß in die Richtung des zweiten Tipps
      if (this.t - this.lastTapL < 0.32) { this.L = q; this.pointerMove(id, x, y); this.dodge(); this.lastTapL = -9; return; }
      this.lastTapL = this.t; this.L = q;
    } else if (!left && !this.R) this.R = q; else return;
    this.pointerMove(id, x, y);
  }
  pointerMove(id: number, x: number, y: number): void {
    if (this.drawMove(id, x, y)) return;
    const s = this.L?.id === id ? this.L : this.R?.id === id ? this.R : null;
    if (!s) return;
    const R = this.stickR;
    let dx = (x - s.ox) / R, dy = (y - s.oy) / R;
    const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    s.kx = dx; s.ky = dy;
  }
  pointerUp(id: number): void { if (this.drawUp(id)) return; if (this.L?.id === id) this.L = null; if (this.R?.id === id) this.R = null; }
  mouse(kind: 'down' | 'move' | 'up', x: number, y: number, button: number): void {
    this.pc = true; this.mouseAt = [x, y];
    if (this.film) { if (kind === 'down') this.film.skip(); return; }
    // im Zeichenmodus (Taste G) zeichnet die Maus
    if (kind === 'move' ? this.drawMove(97, x, y) : kind === 'up' ? this.drawUp(97) : false) return;
    if (this.cmd?.full) { if (kind === 'down' && button === 0) this.pointerDown(97, x, y); if (kind === 'down') this.pc = true; return; }
    if (kind === 'down' && button === 0) { if (!this.hitBtn(x, y)) this.mouseDown = true; }
    if (kind === 'down' && button === 2) this.dodge();
    if (kind === 'up' && button === 0) this.mouseDown = false;
  }
  key(code: string, down: boolean, repeat: boolean): boolean {
    if (code === '*') { this.keys.clear(); this.mouseDown = false; return false; }
    if (this.film && down && !repeat && (code === 'Space' || code === 'Enter')) { this.film.skip(); return true; }
    const move = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(code);
    if (move) { if (down) this.keys.add(code); else this.keys.delete(code); return true; }
    const e: Partial<Record<string, Energy>> = { Digit1: 'schild', Digit2: 'waffen', Digit3: 'antrieb' };
    if (down && !repeat && code === 'KeyQ') { this.swap(); return true; }
    if (down && !repeat && code === 'KeyC') { this.command(); return true; }
    if (down && !repeat && code === 'KeyG') { if (this.cmd) { this.closeCmd(); sfx.close(); } else this.openCmd(true); return true; }
    if (down && !repeat && code === 'KeyB') { this.bridge(); return true; }
    if (down && !repeat && code === 'KeyV') { this.sim.setAllyOrder(); this.allyT = this.t; return true; }
    if (down && !repeat && code === 'KeyT') { this.launch('torpedo'); return true; }
    if (down && !repeat && code === 'KeyR') { this.launch('missile'); return true; }
    if (down && !repeat && code === 'KeyE') { this.board(); return true; }
    if (!down || repeat) return code === 'Space' || code === 'KeyF' || !!e[code];
    if (code === 'Space') this.dodge(); else if (code === 'KeyF') this.fix(); else if (e[code]) this.setEnergy(e[code]!); else return false;
    return true;
  }
  private stick(): [number, number] {
    const k = this.keys, on = (a: string, b: string) => (k.has(a) || k.has(b) ? 1 : 0);
    const x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), y = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp');
    if (x || y) { const l = Math.hypot(x, y); return [x / l, y / l]; }
    return this.L ? [this.L.kx, this.L.ky] : [0, 0];
  }
  /** Prüfwerkzeuge: ein Testspieler übernimmt die Eingabe */
  auto: ((s: DuelSim) => DInput) | null = null;
  private input(): DInput {
    if (this.auto) return this.auto(this.sim);
    const p = this.sim.flag, [mx, my] = shipStick(p.ang, ...this.stick());
    if (this.pc && this.mouseAt) {
      const [px, py] = this.toScreen(p.x, p.y);
      return { mx, my, aim: Math.atan2(this.mouseAt[1] - py, this.mouseAt[0] - px), charge: this.mouseDown };
    }
    const r = this.R, l = r ? Math.hypot(r.kx, r.ky) : 0;
    return { mx, my, aim: r && l > 0.18 ? Math.atan2(r.ky, r.kx) : null, charge: l >= this.ring || (l > this.ring - 0.12 && this.sim.charge > 0), turn: clamp(0.25 + (0.75 * (l - 0.18)) / Math.max(0.1, stickSettings().full - 0.18), 0.25, 1) };
  }
  private dodge(): void { const [x, y] = shipStick(this.sim.flag.ang, ...this.stick()); if (this.sim.dodge(x, y)) buzz(18); }
  private fix(): void { if (this.sim.repair()) sfx.accept(); else sfx.deny(); }
  private swap(): void { this.sim.nextGun(); }
  private command(): void { this.sim.setOrder(); }
  private launch(what: 'missile' | 'torpedo'): void { if (what === 'torpedo' ? this.sim.special() : this.sim.launch(what)) buzz(what === 'torpedo' ? 45 : 25); else sfx.deny(); }
  private board(): void { if (this.sim.startBoard()) { sfx.accept(); buzz(30); } }
  private bridge(): void { if (this.sim.switchBridge()) { sfx.accept(); buzz(60); } else sfx.deny(); }
  private setEnergy(e: Energy): void { this.sim.setEnergy(e); sfx.toggle(this.sim.energy === e); }

  // ---------- Ablauf ----------

  /** Vorspann: das Gefecht steht still, nur Triebwerke, Kamera und Ton laufen */
  private playFilm(dt: number): void {
    const F = this.film!, s = this.sim, was = F.t, at = (q: number) => was < q && F.t + dt >= q;
    if (at(0.02)) { s.p.push = 0.8; if (s.scene === 'offen' || s.scene === 'tor') s.e.push = 0.8; if (this.foe.crew) sfx.radioStatic(); sfx.thunder(0.35, 0); }
    if (at(0.4)) sfx.heavyShot('massdriver', -0.2);
    if (F.full && at(F.cut[0])) sfx.thrust(0);
    if (F.full) for (let i = 0; i < 4; i++) if (at(F.cut[1] + 0.25 + i * 0.16)) sfx.valve();
    F.t += dt; this.fx.update(dt); this.updateCam(dt); this.audio(dt);
    if (F.done) this.film = null;
  }
  update(dt: number): void {
    const s = this.sim, real = dt;
    this.t += dt;
    if (this.film) { this.playFilm(dt); return; }
    // Zeitlupe beim entscheidenden Treffer: fällt schnell ab und zieht wieder an
    dt *= this.tickCmd(real);
    if (this.slo > 0) { this.slo -= dt; dt *= 0.2 + 0.8 * clamp(1 - this.slo / 0.5, 0, 1); }
    s.update(dt, this.input());
    const ev = s.events.splice(0);
    for (const e of ev) this.onEvent(e);
    // was sich im Raum bewegt, folgt der gedehnten Zeit des Gefechts
    const k = s.freeze > 0 ? 0.05 : s.slow > 0 ? 0.4 : 1, wd = dt * k;
    this.fx.update(wd);
    updateWrecks(s.cover, wd);
    for (const h of this.halves) { const q = h.piece!; q.t += wd; h.x += q.vx * wd; h.y += q.vy * wd; h.rot += h.vr * wd; q.vx *= 1 - wd * 0.25; q.vy *= 1 - wd * 0.25; }
    for (const q of this.plates) { q.t += wd; q.x += q.vx * wd; q.y += q.vy * wd; q.rot += q.vr * wd; q.vx *= 1 - wd * 0.3; q.vy *= 1 - wd * 0.3; }
    this.plates = this.plates.filter((q) => q.t < 26);
    for (const f of this.flares) f.t += wd;
    this.flares = this.flares.filter((f) => f.t < f.max);
    for (const q of this.ions) q.t += wd;
    this.ions = this.ions.filter((q) => q.t < 2.5);
    for (const q of this.rails) q.t += wd;
    this.rails = this.rails.filter((q) => q.t < q.max);
    for (let i = 0; i < this.tRec.length; i++) this.tRec[i] = Math.max(0, this.tRec[i] - wd * 9);
    this.shake = Math.max(0, this.shake - dt * 2.4); this.red = Math.max(0, this.red - dt * 1.4);
    this.kickX *= 1 - Math.min(1, dt * 7); this.kickY *= 1 - Math.min(1, dt * 7);
    this.meetAlly();
    for (const who of ['p', 'e'] as const) this.updateLook(who, wd);
    if (s.ally) this.updateLook('a', wd);
    for (const q of this.floats) q.t += real; this.floats = this.floats.filter((q) => q.t < 1.3);
    // Rauchfahnen der eigenen Raketen und Torpedos
    trickSparks(this.fx, s, dt, (u, v) => this.at(s.e, u, v));
    for (const q of s.fish) if (q.t > 0 && this.rnd() < wd * (q.kind === 'schwarm' ? 26 : 46)) { const K = FISH[q.kind]; this.fx.add({ x: q.x - Math.cos(q.ang) * K.size * 0.5, y: q.y - Math.sin(q.ang) * K.size * 0.5, vx: (this.rnd() - 0.5) * 12, vy: (this.rnd() - 0.5) * 12, kind: 'smoke', color: '#6c6662', size: K.size * (0.16 + this.rnd() * 0.16), max: 0.7 + this.rnd() * 0.7, alpha: 0.42, solid: true }); }
    for (const b of s.bolts) if (b.fuse && this.rnd() < wd * 30) this.fx.add({ x: b.x, y: b.y, vx: b.vx * 0.04, vy: b.vy * 0.04, kind: 'smoke', color: '#5c5048', size: 4 + this.rnd() * 3, max: 0.4 + this.rnd() * 0.3, alpha: 0.32, solid: true });
    // Reißzahn: glühende Plasmafetzen lösen sich vom Geschoss, wie im Welleneinsatz
    for (const b of s.bolts) if (b.gun === 'reisszahn') for (let k = 0; k < 4; k++) { const f = this.rnd() * wd; this.fx.add({ x: b.x - b.vx * f + (this.rnd() - 0.5) * 5, y: b.y - b.vy * f + (this.rnd() - 0.5) * 5, vx: -b.vx * 0.04 + (this.rnd() - 0.5) * 40, vy: -b.vy * 0.04 + (this.rnd() - 0.5) * 40, kind: 'fire', color: this.rnd() < 0.35 ? '#ffe2a8' : this.rnd() < 0.6 ? '#ff9a3c' : '#ff5a24', size: 5 + this.rnd() * 5, max: 0.16 + this.rnd() * 0.2, drag: 1.5 }); }
    if (s.rays.length) sustain('duell-kristall', 'beam', 0.6);
    for (const q of s.rays) if (this.rnd() < wd * 40) { const a = Math.atan2(q.y - q.y2, q.x - q.x2) + (this.rnd() - 0.5) * 1.6, v = 80 + this.rnd() * 200; this.fx.add({ x: q.x2, y: q.y2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: 'spark', color: this.rnd() < 0.5 ? '#ffffff' : this.foe.shield, size: 1.6, max: 0.2 + this.rnd() * 0.3, drag: 1.5 }); }
    this.updateCam(real);
    if (this.radio) { this.radio.t += real; if (this.radio.t > 2.4 + this.radio.text.length * 0.045 && !s.ask) this.radio = null; }
    if (this.t > this.goneAt) this.looks.e.hidden = true;
    this.audio(dt);
    if (s.outcome === 'zerstoert' || (s.outcome === 'verloren' && !s.wreck)) this.dying(s.outcome === 'zerstoert' ? s.e : s.p, wd);
  }

  private updateLook(who: Who, dt: number): void {
    const l = this.looks[who], s = this.ship(who), R = this.rnd;
    // Steuerdüsen: beim Quer- und Rückwärtsflug bläst es sichtbar aus der Gegenseite
    if (!this.sim.board && !l.hidden && !this.sim.over) {
      const col = who === 'p' ? '#ffb070' : '#9fe0ff', jet = (f: number, r: number, df: number, dr: number, k: number) => {
        if (R() > dt * 46 * k) return;
        const [x, y] = toWorld(s, f, r), c = Math.cos(s.ang), n = Math.sin(s.ang), v = 90 + R() * 90, j = (R() - 0.5) * 34, vf = df * v + (dr ? j : 0), vr = dr * v + (df ? j : 0);
        this.fx.add({ x, y, vx: s.vx + vf * c - vr * n, vy: s.vy + vf * n + vr * c, kind: R() < 0.55 ? 'flash' : 'spark', color: col, size: (R() < 0.55 ? 8 : 1.6) * this.ks(who), max: 0.2 + R() * 0.14, drag: 2.5, alpha: 0.8 });
      };
      if (Math.abs(s.lat) > 0.25) for (const f of [0.5, -0.45]) jet(s.hl * f, -Math.sign(s.lat) * s.hw * 0.75, 0, -Math.sign(s.lat), Math.abs(s.lat));
      if (s.rev > 0.25) for (const r of [-0.4, 0.4]) jet(s.hl * 0.8, s.hw * r, 1, 0, s.rev);
    }
    l.hits.forEach((h) => { h.t += dt; }); l.hits = l.hits.filter((h) => h.t < 0.6);
    if (l.hidden) return;
    if (l.burns.some((b) => b.p && b.p.hp > 0)) l.burns = l.burns.filter((b) => !b.p || b.p.hp <= 0);
    for (const b of l.burns) {
      b.t += dt;
      if (R() > dt * 9 * b.s) continue;
      const [x, y] = this.at(s, b.u, b.v), hot = b.t < 5;
      if (hot && R() < 0.5) this.fx.add({ x, y, vx: s.vx * 0.6 + (R() - 0.5) * 16, vy: s.vy * 0.6 + (R() - 0.5) * 16, kind: 'fire', color: '#ff8a3a', size: (7 * b.s + R() * 5) * this.ks(who), max: 0.5 + R() * 0.4, drag: 0.6, alpha: 0.5 });
      this.fx.add({ x, y, vx: s.vx * 0.4 + (R() - 0.5) * 14, vy: s.vy * 0.4 + (R() - 0.5) * 14, kind: 'smoke', color: '#33343a', size: (13 * b.s + R() * 12) * this.ks(who), max: 1.8 + R() * 1.6, drag: 0.5, alpha: 0.5, solid: true });
    }
    // Türme schwenken träge zum Gegner bzw. zum Ziel des angekündigten Angriffs
    const o = who === 'e' ? this.sim.prey : this.sim.e, tor = this.sim.order === 'abwehr' ? this.sim.torps[0] : undefined, tx = who === 'p' && tor ? tor.x : o.x, ty = who === 'p' && tor ? tor.y : o.y, want = Math.atan2(ty - s.y, tx - s.x);
    for (let i = 0; i < l.tur.length; i++) l.tur[i] = wrap(l.tur[i] + clamp(wrap(want - l.tur[i]), -1.6 * dt, 1.6 * dt));
  }

  /** ruhige Kamera: hält beide Schiffe im freien Teil des Bilds, so nah wie möglich */
  private updateCam(dt: number): void {
    // solange ein Strich entsteht, steht das Bild still, damit er dort liegt, wo der Finger war
    if (this.cmd?.strokes.length && this.camInit) return;
    // Merkzettel offen: beide Schiffe rücken über ihn, in echter Zeit trotz Zeitlupe
    if (this.cmd?.full) dt = Math.min(0.05, dt / CMD_DT) * 1.6;
    const c = this.wantCam(), F = this.film;
    if (F) {
      const s = this.sim, m = s.mines[0], q = F.cam(s.p, s.e, this.h, c, s.gate ?? (s.scene === 'falle' && m ? { x: m.x, y: m.y } : undefined));
      this.camX = q.x; this.camY = q.y; this.zoom = q.z; this.camInit = true; return;
    }
    const k = this.camInit ? Math.min(1, dt * 2.6) : 1, kz = this.camInit ? Math.min(1, dt * 1.5) : 1;
    this.zoom += (c.z - this.zoom) * kz; this.camX += (c.x - this.camX) * k; this.camY += (c.y - this.camY) * k;
    this.camInit = true;
  }
  // ---------- Befehle ins Gefecht zeichnen (Deutung in duelOrders.ts) ----------

  /** offen: full = über Karte oder Taste, sonst durch einen Strich im freien Feld; Striche in Bildschirm- und Weltpunkten */
  private cmd: { t: number; full: boolean; strokes: Line[]; wait: number } | null = null;
  /** Finger liegt im freien Feld, noch kein Strich */ private pend: Line | null = null;
  /** Vorrat der Zeitlupe (echte Sekunden) */ private cmdSlow = CMD_SLOW;
  /** Karte der Prise (Bildschirm) */ private card: { x: number; y: number; w: number; h: number } | null = null;
  /** schon einmal gezeichnet: der Hinweis entfällt */ private drew = ((): boolean => { try { return globalThis.localStorage?.getItem(DREW) === '1'; } catch { return false; } })();
  private toField(x: number, y: number): Pt { return [(x - this.w / 2) / this.zoom + this.camX, (y - this.h / 2) / this.zoom + this.camY]; }
  private get canDraw(): boolean { const s = this.sim; return !s.over && !s.board && !s.ask && !this.film && s.mode !== 'ergeben'; }
  /** Feld, das keinem Stick gehört: hochkant die obere Hälfte, quer die Mitte; dazu immer das eigene Schiff, damit ein Kurs dort ansetzen kann */
  private freeAt(x: number, y: number): boolean { return y > this.topBar && (this.quer ? y < this.h * 0.3 || (x > this.w * 0.35 && x < this.w * 0.65) : y < this.h * 0.5) || ([this.sim.p, this.sim.flag].some((q) => hullGap(q, ...this.toField(x, y)) < 14 / this.zoom) && (['l', 'r'] as const).every((k) => { const [hx, hy] = this.home(k); return Math.hypot(x - hx, y - hy) > this.stickR * 1.35; })); }
  private openCmd(full: boolean): void { if (this.cmd || !this.canDraw) return; this.cmd = { t: 0, full, strokes: [], wait: 0 }; if (full) { sfx.open(); this.mouseDown = false; } buzz(18); }
  private closeCmd(): void { this.cmd = null; this.pend = null; }
  /** Takt in echter Zeit; liefert den Zeitfaktor des Gefechts */
  private tickCmd(dt: number): number {
    const c = this.cmd;
    if (!c) { this.cmdSlow = Math.min(CMD_SLOW, this.cmdSlow + dt * SLOW_REGEN); return 1; }
    c.t += dt;
    if (!this.canDraw) { this.closeCmd(); return 1; }
    if (c.strokes.length && c.strokes.every((q) => q.up) && (c.wait -= dt) <= 0) this.runCmd(); else if (!c.strokes.length && c.t > 9) this.closeCmd();
    if (this.cmdSlow <= 0) return 1;
    this.cmdSlow -= dt; return CMD_DT;
  }
  private addStroke(id: number, x: number, y: number): void { const c = this.cmd!; if (c.strokes.length >= 2) return; c.strokes.push({ id, s: [[x, y]], w: [this.toField(x, y)], up: false }); sfx.tick(); }
  private drawMove(id: number, x: number, y: number): boolean {
    const p = this.pend;
    if (p?.id === id) {
      const [lx, ly] = p.s[p.s.length - 1]; if (Math.hypot(x - lx, y - ly) >= 3) { p.s.push([x, y]); p.w.push(this.toField(x, y)); }
      if (Math.hypot(x - p.s[0][0], y - p.s[0][1]) > 14) { this.openCmd(false); if (this.cmd && this.cmd.strokes.length < 2) this.cmd.strokes.push(p); this.pend = null; }
      return true;
    }
    const q = this.cmd?.strokes.find((o) => o.id === id && !o.up); if (!q) return false;
    const [lx, ly] = q.s[q.s.length - 1]; if (Math.hypot(x - lx, y - ly) >= 3) { q.s.push([x, y]); q.w.push(this.toField(x, y)); }
    return true;
  }
  private drawUp(id: number): boolean {
    const p = this.pend;
    // kurz angetippt: System, Geleit oder Kiste
    if (p?.id === id) { this.pend = null; const d = this.canDraw ? readOrder([p], this.sim, 1 / this.zoom) : null; if (d && !d.bad) { this.closeCmd(); this.give(d); } return true; }
    const c = this.cmd, q = c?.strokes.find((o) => o.id === id && !o.up); if (!c || !q) return false;
    q.up = true; const k = this.sim.ally && c.strokes.length === 1 && recognize(q.s) === 'linie' ? readOrder(c.strokes, this.sim, 1 / this.zoom)?.kind : null;
    // eine einzelne Linie wartet kurz auf die zweite
    c.wait = k === 'bahn' || k === 'kurs' ? 0.55 : 0; return true;
  }
  private runCmd(): void { const d = readOrder(this.cmd!.strokes, this.sim, 1 / this.zoom); this.closeCmd(); if (d) this.give(d); }
  private give(d: Drawn): void {
    const s = this.sim, ok = s.command(d), at = d.kind === 'bruecke' ? s.flag : d.kind === 'kurs' || d.kind === 'bogen' || !s.ally ? s.p : s.ally.s, [fx, fy] = d.kind === 'system' ? s.focusAt() ?? [s.e.x, s.e.y] : [at.x, at.y];
    this.floats.push({ x: fx, y: fy, t: ok ? 0 : 0, text: ok ? (d.kind === 'system' ? d.note.toUpperCase() : ORDER_INFO[d.kind].name.toUpperCase()) : d.note, col: ok ? '#b8fff2' : AMBER });
    if (!ok) { sfx.deny(); return; }
    this.fx.add({ x: fx, y: fy, kind: 'ring', color: TEAL, size: 34, max: 0.5 }); this.lit = this.t; sfx.accept(); buzz(30);
    if (!this.drew) { this.drew = true; try { globalThis.localStorage?.setItem(DREW, '1'); } catch { /* Speicher nicht verfügbar */ } }
  }
  private lit = -9; private bridgeT = -9;
  /** große Einblendung in der Bildmitte */ private banner: { text: string; col: string; t: number; max: number } | null = null;

  /** Striche, Vorschau und laufende Manöver im Raum */
  private drawOrders(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, z = 1 / this.zoom, c = this.cmd, a = s.ally, d = c?.strokes.length ? readOrder(c.strokes, s, z) : null;
    const line = (p: Pt[], col: string, k: number, from = 0, dash = false) => {
      if (p.length - from < 2) return;
      ctx.beginPath(); ctx.moveTo(p[from][0], p[from][1]); for (let i = from + 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
      ctx.setLineDash([]); ctx.strokeStyle = rgba(col, 0.1 * k); ctx.lineWidth = 17 * z; ctx.stroke(); ctx.strokeStyle = rgba(col, 0.26 * k); ctx.lineWidth = 7 * z; ctx.stroke();
      if (dash) { ctx.setLineDash([15 * z, 9 * z]); ctx.lineDashOffset = -t * 46 * z; }
      ctx.strokeStyle = rgba('#f2fffc', 0.9 * k); ctx.lineWidth = 2 * z; ctx.stroke(); ctx.setLineDash([]);
      // Spitze
      const e = p[p.length - 1], b = p[Math.max(0, p.length - 4)], w = Math.atan2(e[1] - b[1], e[0] - b[0]), q = 11 * z;
      ctx.fillStyle = rgba(col, k); ctx.beginPath(); ctx.moveTo(e[0] + Math.cos(w) * q, e[1] + Math.sin(w) * q); ctx.lineTo(e[0] + Math.cos(w + 2.4) * q, e[1] + Math.sin(w + 2.4) * q); ctx.lineTo(e[0] + Math.cos(w - 2.4) * q, e[1] + Math.sin(w - 2.4) * q); ctx.closePath(); ctx.fill();
    };
    // Umriss des Schiffs dort, wo es ankommt
    const ghost = (who: 'p' | 'a', p: Pt[] | undefined) => { const q = who === 'p' ? s.p : a?.s, im = who === 'p' ? this.looks.p.img : this.allyLookImg; if (!p?.length || !q || !im) return; const [x, y] = p[p.length - 1], sc = scheme(im); if (!sc) return; ctx.save(); ctx.globalAlpha = 0.5 + 0.15 * Math.sin(t * 5); ctx.translate(x, y); ctx.rotate(Math.atan2(s.e.y - y, s.e.x - x) + Math.PI / 2); ctx.drawImage(sc, -q.size / 2, -q.size / 2, q.size, q.size); ctx.restore(); };
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter';
    const RED2 = '#ff8a5a';
    if (c) {
      const bad = d?.bad;
      if (d && (d.path || d.own)) { if (d.path) { line(d.path, bad ? AMBER : d.kind === 'ramme' ? RED2 : TEAL, 1); if (d.kind !== 'ramme') ghost('a', d.path); } if (d.own) { line(d.own, AMBER, 1); ghost('p', d.own); } }
      else for (const q of c.strokes) line(q.w, bad ? AMBER : TEAL, 0.9);
      if (d && !bad) for (const [q, on] of [[s.e, ['flanke', 'bogen', 'sturm', 'ramme'].includes(d.kind)], [s.p, d.kind === 'deckung' || d.kind === 'seite']] as const) if (on) { ctx.strokeStyle = rgba(q === s.e ? RED2 : TEAL, 0.5 + 0.3 * Math.sin(t * 9)); ctx.lineWidth = 2.5 * z; ctx.beginPath(); ctx.arc(q.x, q.y, q.hl + 20, 0, 7); ctx.stroke(); }
      if (d?.wings) for (const w of d.wings) { ctx.strokeStyle = rgba(RED2, 0.8); ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.arc(w.x, w.y, w.size * 0.6 + 8, 0, 7); ctx.stroke(); }
    }
    // laufende Manöver: der Rest der Bahn
    const m = a?.man; if (m?.kind === 'bahn') line([[a!.s.x, a!.s.y], ...m.path.slice(m.i)], TEAL, 0.6, 0, true);
    if (m?.kind === 'ramme') line([[a!.s.x, a!.s.y], [s.e.x, s.e.y]], RED2, 0.55, 0, true);
    if (m?.kind === 'halten') { ctx.strokeStyle = rgba(TEAL, 0.35); ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.arc(a!.s.x, a!.s.y, a!.s.hl + 22, -1.571, -1.571 + 6.283 * clamp(1 - m.t / HOLD_T, 0, 1)); ctx.stroke(); }
    const h = s.helm; if (h?.kind === 'kurs') line([[s.p.x, s.p.y], ...h.path.slice(h.i)], AMBER, 0.55, 0, true);
    if (h?.kind === 'bogen') { ctx.strokeStyle = rgba(AMBER, 0.3); ctx.setLineDash([14 * z, 12 * z]); ctx.lineDashOffset = -h.dir * t * 40 * z; ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.arc(s.e.x, s.e.y, h.R, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    // Schwerpunkt auf dem angetippten System
    const f = s.focusAt(); if (f && !s.over) { const r = 15 * z * (1 + 0.5 * Math.max(0, 1 - (this.t - this.lit) * 2.5)); ctx.translate(f[0], f[1]); ctx.rotate(t * 0.7); ctx.strokeStyle = rgba(AMBER, 0.9); ctx.lineWidth = 2 * z; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, r, i * 1.571 - 0.45, i * 1.571 + 0.45); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 0, 2.5 * z, 0, 7); ctx.fillStyle = AMBER; ctx.fill(); }
    ctx.restore();
  }
  private get allyLookImg() { return this.sim.ally ? this.looks.a?.img ?? null : null; }

  /** Zeichenmodus: Rahmen, erkannter Befehl, Merkzettel */
  private drawCmdHud(ctx: CanvasRenderingContext2D, t: number): void {
    const c = this.cmd; if (!c) return;
    const s = this.sim, d = c.strokes.length ? readOrder(c.strokes, s, 1 / this.zoom) : null, W = this.w, H = this.h, q = this.quer, k = clamp(this.cmdSlow / CMD_SLOW, 0, 1);
    ctx.save(); ctx.globalAlpha = Math.min(1, c.t * 7); ctx.strokeStyle = rgba(TEAL, 0.4 + 0.15 * Math.sin(t * 5)); ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(5, this.topBar + 2, W - 10, H - this.topBar - 7, 14); ctx.stroke();
    ctx.textAlign = 'center';
    if (c.strokes.length) {
      const w = 262, y = q ? 34 : this.topBar + 92, col = d?.bad ? AMBER : TEAL, own = d && (d.kind === 'kurs' || d.kind === 'bogen');
      ctx.fillStyle = 'rgba(5,14,22,0.86)'; ctx.strokeStyle = rgba(own ? AMBER : col, 0.7); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.roundRect((W - w) / 2, y - 25, w, 54, 11); ctx.fill(); ctx.stroke();
      if (d) { ctx.strokeStyle = own ? AMBER : col; ctx.lineWidth = 1.9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; orderIcon(ctx, d.kind, (W - w) / 2 + 27, y + 1, 12); }
      const wait = c.wait > 0 && c.strokes.length === 1 && c.strokes[0].up && s.ally, note = d ? (wait ? 'zweite Linie: beide Schiffe' : d.note) : 'zeichne weiter';
      ctx.font = `700 17px ${FONT}`; ctx.fillStyle = d?.bad ? AMBER : '#eafffa'; ctx.fillText(d ? ORDER_INFO[d.kind].name : '…', W / 2 + 18, y - 2, w - 60); ctx.font = `500 12.5px ${TEXT}`; ctx.fillStyle = 'rgba(190,220,222,0.95)'; ctx.fillText(note, W / 2 + 18, y + 16, w - 58);
      ctx.fillStyle = rgba(TEAL, 0.25); ctx.fillRect((W - w) / 2 + 12, y + 24, w - 24, 2); ctx.fillStyle = TEAL; ctx.fillRect((W - w) / 2 + 12, y + 24, (w - 24) * k, 2);
    } else {
      const L = s.wreck ? HELP_OVER.slice(2, 4) : s.bridge === 'a' ? HELP_OVER : s.ally ? HELP_ALLY : HELP_SOLO, cols = q ? L.length : 3, rows = Math.ceil(L.length / cols), cw = Math.min(122, (W - 24) / cols), ch = L.length > 9 && !q ? 56 : 60, x0 = (W - cw * cols) / 2, y0 = H - rows * ch - (q ? 20 : 34);
      ctx.fillStyle = 'rgba(5,14,22,0.88)'; ctx.strokeStyle = rgba(TEAL, 0.4); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(x0 - 6, y0 - 34, cw * cols + 12, rows * ch + 40, 13); ctx.fill(); ctx.stroke();
      ctx.font = `600 13px ${TEXT}`; ctx.fillStyle = '#d9fff7'; ctx.fillText(s.wreck ? 'Zeichne ins Gefecht' : s.bridge === 'a' ? `Du führst die ${s.ally?.name ?? 'andere Brücke'}. Striche lenken die ${s.me.name}` : s.ally ? 'Zeichne ins Gefecht. Ab deinem Schiff: dein Kurs' : 'Zeichne ins Gefecht', W / 2, y0 - 14, cw * cols - 6);
      ctx.fillStyle = rgba(TEAL, 0.25); ctx.fillRect(x0 + 6, y0 - 6, cw * cols - 12, 2); ctx.fillStyle = TEAL; ctx.fillRect(x0 + 6, y0 - 6, (cw * cols - 12) * k, 2);
      L.forEach((o, i) => {
        const x = x0 + cw * ((i % cols) + 0.5), y = y0 + ch * Math.floor(i / cols), cd = (o === 'sturm' || o === 'ramme') && s.ally!.stunt > 0, me = o === 'kurs' || o === 'bogen' || o === 'bruecke';
        ctx.strokeStyle = cd ? 'rgba(169,195,198,0.45)' : me ? AMBER : TEAL; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; orderIcon(ctx, o, x, y + ch * 0.25, 11);
        ctx.font = `700 12.5px ${TEXT}`; ctx.fillStyle = cd ? 'rgba(190,210,212,0.6)' : '#eafffa'; ctx.fillText(ORDER_INFO[o].name, x, y + ch * 0.68, cw - 6); ctx.font = `500 11.5px ${TEXT}`; ctx.fillStyle = 'rgba(180,208,210,0.92)'; ctx.fillText(cd ? `lädt ${Math.ceil(s.ally!.stunt)} s` : ORDER_INFO[o].how, x, y + ch * 0.92, cw - 4);
      });
    }
    ctx.restore();
  }
  private wantCam(): Cam {
    const p = this.sim.wreck && !this.sim.ally ? this.allyS ?? this.sim.p : this.sim.flag, E0 = this.sim.e;
    // ein Riese passt nicht ins Bild: Die Kamera hält sich an die nächste Stelle seines Rumpfs, der Rest ragt hinaus
    const e = E0.hl > 300 && !this.sim.over && !this.sim.board ? { ...E0, ...this.sim.hullAt(p.x, p.y), hl: p.hl > 300 ? E0.hl * 0.5 : E0.hw + 70 } : E0;
    const q = this.quer, gone = this.looks.e.hidden && !this.halves.length;
    const x0 = (q ? 190 : 8) + (this.sim.board && !this.sim.over && q ? 110 : 0), x1 = this.w - (q ? 190 : 8), y0 = (q ? 58 : TOP + 56) + (this.sim.board && !this.sim.over && !q ? this.camSize()[1] + 6 : 0), y1 = this.h - (q && this.cmd?.full ? 118 : q || (this.sim.over && this.sim.outcome !== 'entkommen') ? 8 : this.cmd?.full ? 286 : this.stickR * 2 + 66);
    const A = this.sim.wreck ? undefined : this.sim.bridge === 'a' ? this.sim.p : this.sim.ally?.s, wide = (u: 'x' | 'y') => { const lo = Math.min(p[u], e[u]), hi = Math.max(p[u], e[u]); return hi - lo + (A ? Math.min(this.cmd?.full ? 420 : 130, Math.max(0, lo - A[u], A[u] - hi)) : 0); };
    const dx = wide('x'), dy = wide('y'), d = Math.hypot(p.x - e.x, p.y - e.y);
    // Rand nach der Länge beider Schiffe; die Drehung zählt nur halb, damit der Zoom nicht mitpendelt
    const ex = (c: (a: number) => number) => [p, e].reduce((a, k) => a + k.hl * (0.55 + 0.45 * Math.abs(c(k.ang))), 0);
    let z = Math.min((x1 - x0) / (dx + ex(Math.cos) + 92), (y1 - y0) / (dy + ex(Math.sin) + (q ? 60 : 92))), f = 0.5;
    // weit weg: lieber dem eigenen Schiff folgen, als beide winzig zu zeigen
    if (gone) { z = 0.85; f = 0; }
    // ein Riese darf über den Rand hinausreichen: lieber das eigene Schiff erkennbar halten
    const lo = (q ? 0.4 : 0.46) * clamp(172 / (p.hl + E0.hl), E0.hl > 300 ? (p.hl > 300 ? 0.5 : p.hl < 40 ? 1 : 0.8) : 0.62, 1.35) * (this.cmd?.full ? 0.62 : 1);
    if (z < lo) { f = clamp(0.5 * (z / lo) ** 2, 0.12, 0.5); z = lo; }
    z = Math.min(z, p.hl < 40 ? 1.55 : 1.2) * (1 + 0.05 * this.sim.charge) * (d < 200 ? 0.95 : 1);
    if (this.sim.over && this.sim.outcome !== 'entkommen') { const who = this.sim.outcome === 'verloren' ? 0 : 1; f += (who - f) * Math.min(1, this.sim.endT / 1.6); const v = who ? e : p, near = clamp((this.h * 0.46) / (v.hl * 2), 0.8, 2.3), wrecked = !!this.broke[v.who], g = clamp(this.sim.endT / 0.9, 0, 1); z += (Math.max(z, near * (this.sim.outcome === 'aufgebracht' ? 0.8 : 1)) * (wrecked ? 0.62 : 1) - z) * g; }
    // Entern: nah an den Steg, die Schiffe füllen das Bild
    if (this.sim.board && !this.sim.over) z = Math.min(1.9, z * 1.35);
    // ungleich lange Schiffe: Mitte des Ausschnitts, nicht Mitte der Strecke
    const off = gone || this.sim.over ? 0 : ((p.hl - e.hl) / 2) * (f / 0.5), ga = Math.atan2(p.y - e.y, p.x - e.x), mx = p.x + (e.x - p.x) * f + Math.cos(ga) * off, my = p.y + (e.y - p.y) * f + Math.sin(ga) * off;
    const cx = mx + (this.w / 2 - (x0 + x1) / 2) / z, cy = my + (this.h / 2 - (y0 + y1) / 2) / z; return { x: cx, y: cy, z };
  }
  private toScreen(x: number, y: number): [number, number] { return [(x - this.camX) * this.zoom + this.w / 2, (y - this.camY) * this.zoom + this.h / 2]; }

  private audio(dt: number): void {
    const s = this.sim, p = s.p;
    if (typeof window === 'undefined') return;
    this.engV += ((s.outcome === 'verloren' ? 0 : 0.14 + 0.4 * p.push) - this.engV) * Math.min(1, dt * 3);
    if (this.engV > 0.02) sustain('duell-antrieb', 'engine', this.engV);
    if (s.charge > 0.04) sustain('duell-laden', 'beam', 0.08 + 0.34 * s.charge);
    // angeschlagen: der eigene Puls
    this.beatT -= dt;
    if (!s.over && p.hull < p.hullMax * 0.3 && this.beatT <= 0) { this.beatT = 1.15; sfx.heartbeat(0.45); }
    // vor dem ersten Schuss bleibt es still
    if (s.open && !this.track && !s.over) this.track = this.foe.side === 'heg' ? playGameTrack(armadaUrl, 0.5, { loopStart: 19.911, loopEnd: 171.491, fade: 3.623 }) : playGameTrack(invasionUrl, 0.5, { loopStart: 76.684, loopEnd: 177.505, fade: 3.81 });
    if (s.over && this.track) { this.track.stop(4); this.track = null; }
  }

  // ---------- Ereignisse: Licht, Trümmer, Klang ----------

  private cutT = -9;
  private turSound(id: Exclude<TurId, 'schlaechter'>): 'flak' | 'hetzer' | 'puls' | 'neutron' | 'tau' | 'plasma' | 'boson' { return id === 'strahl' ? 'puls' : id; }
  /** Rückstoß und Mündungsblitz der Türme */ private tRec: number[] = Array(16).fill(0) as number[];
  private pan(x: number): number { return clamp((this.toScreen(x, 0)[0] / this.w) * 2 - 1, -1, 1); }
  private at(s: DuelShip, u: number, v: number): [number, number] { return toWorld(s, -v * s.size, u * s.size); }
  private flare(x: number, y: number, r: number, color: string, max: number, k = 1): void { this.flares.push({ x, y, r, color, t: 0, max, k }); }
  private kick(ang: number, k: number): void { this.kickX += Math.cos(ang) * k; this.kickY += Math.sin(ang) * k; }

  private onEvent(e: DEvent): void {
    const s = this.sim, R = this.rnd;
    switch (e.t) {
      case 'shot': {
        const c = Math.cos(e.ang), n = Math.sin(e.ang), col = e.col ? e.col : e.kind === 'salve' ? '#ff9a4a' : e.kind === 'plasma' ? this.foe.plasma : this.foe.shot;
        if (e.kind === 'jaeger') { this.fx.add({ x: e.x, y: e.y, vx: c * 60, vy: n * 60, kind: 'flash', color: col, size: 7, max: 0.07 }); this.flare(e.x, e.y, 60, col, 0.1, 0.3); sfx.enemyShot(this.pan(e.x)); return; }
        if (e.arm && e.who === 'e') { this.armShot(e.arm, e.x, e.y, e.ang, e.big ?? 1); return; }
        if (e.kind === 'batterie') { const vx = s.e.vx, vy = s.e.vy; this.fx.add({ x: e.x, y: e.y, vx: vx + c * 40, vy: vy + n * 40, kind: 'flash', color: col, size: 13, max: 0.09 }); this.fx.add({ x: e.x + c * 8, y: e.y + n * 8, vx: vx * 0.6 + c * 24, vy: vy * 0.6 + n * 24, kind: 'smoke', color: '#4a4c54', size: 8, max: 0.6, alpha: 0.3, solid: true }); this.flare(e.x + c * 8, e.y + n * 8, 130, col, 0.13, 0.5); sfx.turretShot('hetzer', this.pan(e.x)); return; }
        if (e.who === 'a') { const big = e.kind === 'speer'; this.fx.add({ x: e.x, y: e.y, vx: c * 50, vy: n * 50, kind: 'flash', color: col, size: big ? 20 : 11, max: big ? 0.13 : 0.08 }); this.flare(e.x + c * 10, e.y + n * 10, big ? 220 : 100, col, 0.16, big ? 0.6 : 0.35); if (big) { this.fx.add({ x: e.x + c * 12, y: e.y + n * 12, vx: c * 24, vy: n * 24, kind: 'smoke', color: '#4a4c54', size: 13, max: 0.9, alpha: 0.3, solid: true }); sfx.heavyShot('massdriver', this.pan(e.x)); } else sfx.turretShot('puls', this.pan(e.x)); return; }
        const z = this.bs(e.who);
        if (e.gun) muzzleFx(this.fx, e.gun, col, e.x, e.y, e.ang, 1.8 * z);
        const W = e.gun ? GUNS[e.gun] : null, few = W ? Math.min(1.5, 3 / W.n + 0.5) : 1, big = (e.full ? 1.35 : 1) * few * z;
        this.fx.add({ x: e.x + c * 10, y: e.y + n * 10, vx: c * 60, vy: n * 60, kind: 'flash', color: col, size: 20 * big, max: 0.13 });
        for (let i = 0; i < 5; i++) this.fx.add({ x: e.x, y: e.y, vx: c * (160 + R() * 240) + (R() - 0.5) * 110, vy: n * (160 + R() * 240) + (R() - 0.5) * 110, kind: 'spark', color: col, size: 1.6, max: 0.28, drag: 3 });
        this.fx.add({ x: e.x + c * 16, y: e.y + n * 16, vx: c * 30, vy: n * 30, kind: 'smoke', color: '#4a4c54', size: 16 * z, max: 1.1, alpha: 0.35, solid: true });
        this.flare(e.x + c * 20, e.y + n * 20, 260 * big, col, 0.22, 0.75);
        if (e.who === 'p') { sfx.heavyShot(e.gun === 'puls' ? 'puls' : e.gun ?? 'plasmasalve', this.pan(e.x)); this.kick(e.ang + Math.PI, 2.6 * big); buzz(e.full ? 24 : 12); }
        else if (e.kind === 'speer') { sfx.heavyShot('boson', this.pan(e.x)); } else sfx.heavyShot('schnellplasma', this.pan(e.x));
        return;
      }
      case 'tur': {
        // Mündungsfeuer in der Farbe des Turms, Pulverwölkchen bei der Flak, Rohre federn zurück
        const K = TURS[e.id], c = Math.cos(e.ang), n = Math.sin(e.ang), heavy = K.n === 1, vx = s.p.vx, vy = s.p.vy;
        this.tRec[e.i] = 1;
        // Schneidstrahl: ein Zischen beim Zünden, dann nur noch Glut am Strahlkopf
        if (e.id === 'schlaechter') { if (this.t - this.cutT > 0.4) sfx.heavyShot('schlaechter', this.pan(e.x)); this.cutT = this.t; this.fx.add({ x: e.x, y: e.y, vx: s.p.vx, vy: s.p.vy, kind: 'flash', color: K.color, size: 15, max: 0.1 }); this.flare(e.x, e.y, 150, K.color, 0.12, 0.5); return; }
        this.fx.add({ x: e.x + c * 6, y: e.y + n * 6, vx, vy, kind: 'flash', color: K.color, size: heavy ? 22 : 13, max: 0.09 });
        this.fx.add({ x: e.x + c * 4, y: e.y + n * 4, vx, vy, kind: 'flash', color: '#fff6e0', size: heavy ? 11 : 6, max: 0.05 });
        for (let i = 0; i < (heavy ? 6 : 2); i++) this.fx.add({ x: e.x, y: e.y, vx: vx + c * (180 + R() * 260) + (R() - 0.5) * 90, vy: vy + n * (180 + R() * 260) + (R() - 0.5) * 90, kind: 'spark', color: K.color, size: 1.5, max: 0.2, drag: 3 });
        if (K.fuse) this.fx.add({ x: e.x + c * 9, y: e.y + n * 9, vx: vx * 0.6 + c * 26, vy: vy * 0.6 + n * 26, kind: 'smoke', color: '#6a5a4c', size: 9, max: 0.7, alpha: 0.4, solid: true });
        this.flare(e.x + c * 8, e.y + n * 8, heavy ? 190 : 110, K.color, 0.14, heavy ? 0.7 : 0.45);
        sfx.turretShot(this.turSound(e.id), this.pan(e.x)); return;
      }
      case 'flak':
        // dieselbe Sprengwolke wie im Welleneinsatz
        flakCloud(this.fx, e.x, e.y, e.r * (e.hull ? 0.7 : 1), 0.26); this.flare(e.x, e.y, e.hull ? 150 : 210, '#ffa04a', 0.3, 0.8); sfx.explosion(e.hull ? 0.5 : 0.8, this.pan(e.x)); return;
      case 'torpHit':
        this.fx.burst(e.x, e.y, e.col, 7, 210, 1.5, 'spark', 0.3); this.fx.add({ x: e.x, y: e.y, kind: 'flash', color: e.col, size: 13, max: 0.1 }); this.flare(e.x, e.y, 110, e.col, 0.15, 0.5); return;
      case 'pdef': {
        // Leuchtspur ihrer Nahabwehr, am Ende ein kleiner Zerleger
        const a = Math.atan2(e.y2 - e.y, e.x2 - e.x), d = Math.hypot(e.x2 - e.x, e.y2 - e.y), v = 900;
        this.fx.add({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: 'spark', color: this.foe.shot, size: 2.6, max: d / v, drag: 0 });
        this.fx.add({ x: e.x, y: e.y, kind: 'flash', color: this.foe.shot, size: 9, max: 0.07 }); this.fx.add({ x: e.x2, y: e.y2, kind: 'flash', color: '#ffd9b0', size: 8, max: 0.12 });
        this.flare(e.x, e.y, 80, this.foe.shot, 0.1, 0.3); sfx.enemyShot(this.pan(e.x)); return;
      }
      case 'impact': this.impact(e); return;
      case 'cover': {
        for (let i = 0; i < 9; i++) { const a = R() * 6.28, v = 40 + R() * 150; this.fx.add({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: R() < 0.5 ? 'spark' : 'chunk', color: R() < 0.5 ? '#ffb070' : '#6a5a50', size: 2 + R() * 2, max: 0.5 + R() * 0.7, solid: true }); }
        this.fx.add({ x: e.x, y: e.y, kind: 'fire', color: '#ff9a4a', size: e.kind === 'torpedo' ? 46 : 20, max: 0.4 }); this.flare(e.x, e.y, 170, '#ff9a4a', 0.25, 0.6);
        if (e.kind === 'torpedo') sfx.explosion(1.6, this.pan(e.x)); else sfx.hit(this.pan(e.x));
        return;
      }
      case 'sideDown': {
        // Schildseite bricht: Entladung entlang der ganzen Seite
        const q = this.ship(e.who), l = this.looks[e.who], pts = l.img ? hullContour(l.img) : [];
        for (const [u, v] of pts) {
          if (sideAt(q, -v * q.size, u * q.size) !== e.side) continue;
          const [x, y] = this.at(q, u, v), a = Math.atan2(y - q.y, x - q.x);
          for (let i = 0; i < 2; i++) this.fx.add({ x, y, vx: q.vx + Math.cos(a) * (30 + R() * 130), vy: q.vy + Math.sin(a) * (30 + R() * 130), kind: 'spark', color: this.tint(e.who), size: 1.6, max: 0.35 + R() * 0.5, drag: 2 });
        }
        sfx.zap(0.2, this.pan(q.x)); sfx.explosion(1, this.pan(q.x));
        if (e.who === 'p') { this.shake = Math.max(this.shake, 0.6); buzz(60); }
        return;
      }
      case 'sysDown': {
        const q = e.who === 'p' ? s.p : s.e, d = sysOf(q, e.id).parts.reduce((a, b) => (b.hit > a.hit ? b : a)), [x, y] = this.at(q, d.u - 0.5, d.v - 0.5);
        this.boomFx(e.who, x, y, 34 * this.ks(e.who), q.vx, q.vy); this.looks[e.who].burns.push({ u: d.u - 0.5, v: d.v - 0.5, s: 1.3, t: 0, p: d });
        this.looks[e.who].sheet?.stamp(d.u, d.v, 0.03, R() * 6);
        if (e.who === 'e' && e.id === 'antrieb') this.engineGone(x, y);
        sfx.explosion(2.2, this.pan(x)); if (e.who === 'p') { sfx.warn(); buzz(90); }
        return;
      }
      case 'partDown': {
        // Turm oder Modul für sich: Explosion am Sockel, Rohre und Platten fliegen, danach brennt die Stelle
        const q = this.ship(e.who), P = e.p, [x, y] = this.at(q, P.u - 0.5, P.v - 0.5), K = this.ks(e.who), big = P.tur < 0 ? 1.35 : P.max > 900 ? 1.5 : 1, c = Math.cos(q.ang), n = Math.sin(q.ang);
        this.boomFx(e.who, x, y, 24 * K * big, q.vx, q.vy); this.looks[e.who].burns.push({ u: P.u - 0.5, v: P.v - 0.5, s: 0.9 * big, t: 0, p: P }); this.looks[e.who].sheet?.stamp(P.u, P.v, 0.018 * big, R() * 6);
        for (let i = 0; i < 12; i++) { const a = R() * 6.28, v = 40 + R() * 170; this.fx.add({ x, y, vx: q.vx + Math.cos(a) * v, vy: q.vy + Math.sin(a) * v, kind: i % 3 ? 'spark' : 'chunk', color: i % 3 ? '#ffb870' : e.who === 'p' ? '#7a4438' : this.foe.scrap, size: i % 3 ? 1.8 : 3 + R() * 4 * K, max: 0.6 + R() * 1.1, vr: (R() - 0.5) * 9, drag: 0.8 }); }
        this.fx.add({ x, y, vx: q.vx, vy: q.vy, kind: 'ring', color: '#ffd9a0', size: 26 * K * big, max: 0.45 });
        if (e.who === 'e') this.floats.push({ x: x + n * q.hw * 0.4, y: y - c * q.hw * 0.4, t: 0, text: P.name.toUpperCase(), col: '#ffd9a0' }); else { sfx.warn(); this.shake = Math.max(this.shake, 0.3); }
        sfx.explosion(1.7 * big, this.pan(x)); buzz(e.who === 'p' ? 70 : 40); return;
      }
      case 'partUp': {
        const q = this.ship(e.who), P = e.p, [x, y] = this.at(q, P.u - 0.5, P.v - 0.5), col = e.who === 'p' ? TEAL : AMBER;
        this.fx.add({ x, y, vx: q.vx, vy: q.vy, kind: 'ring', color: col, size: 20 * this.ks(e.who), max: 0.6 }); this.fx.burst(x, y, '#bfe4ff', 12, 90, 1.5, 'spark', 0.5); this.flare(x, y, 120, col, 0.35, 0.6); sfx.valve(); return;
      }
      case 'sysUp': {
        if (e.who !== 'e' || e.id !== 'antrieb' || this.deadT < 0) return;
        // Notantrieb: die Düsen zünden, der Rauch reißt ab
        this.deadT = -9; this.looks.e.burns = this.looks.e.burns.filter((b) => b.s < 2);
        const d = sysOf(s.e, 'antrieb'), [x, y] = this.at(s.e, d.u - 0.5, d.v - 0.5), col = this.looks.e.engines.color;
        for (let i = 0; i < 30; i++) this.fx.add({ x, y, vx: s.e.vx - Math.cos(s.e.ang) * (80 + R() * 260) + (R() - 0.5) * 70, vy: s.e.vy - Math.sin(s.e.ang) * (80 + R() * 260) + (R() - 0.5) * 70, kind: i % 3 ? 'spark' : 'fire', color: col, size: i % 3 ? 1.8 : 11 * this.ks('e'), max: 0.3 + R() * 0.5, drag: 1.8 });
        this.flare(x, y, 360 * this.ks('e'), col, 0.6, 0.9); this.floats.push({ x: s.e.x, y: s.e.y - s.e.hw, t: 0, text: 'NOTANTRIEB', col: AMBER }); sfx.boost(); sfx.warn(); buzz(60); return;
      }
      case 'windup':
        if (e.act === 'torpedo' || e.act === 'start') sfx.alarm(); else if (e.act === 'haupt') { sfx.boss(); sfx.phase(this.pan(s.e.x)); buzz(40); }
        else if (e.act === 'rammen') sfx.boss(); else sfx.phase(this.pan(s.e.x));
        return;
      case 'scramble': {
        // Katapult: Dampfstoß aus der Bucht, blaue Düsen
        const c = Math.cos(e.ang), n = Math.sin(e.ang);
        for (let i = 0; i < 14; i++) this.fx.add({ x: e.x + (R() - 0.5) * 26, y: e.y + (R() - 0.5) * 26, vx: s.e.vx + c * (30 + R() * 150) + (R() - 0.5) * 60, vy: s.e.vy + n * (30 + R() * 150) + (R() - 0.5) * 60, kind: i % 3 ? 'smoke' : 'spark', color: i % 3 ? '#8b95a2' : '#7fe8ff', size: i % 3 ? 10 + R() * 8 : 1.8, max: 0.5 + R() * 0.7, drag: 1.4, alpha: i % 3 ? 0.35 : 1, solid: i % 3 > 0 });
        this.flare(e.x, e.y, 220, '#7fe8ff', 0.35, 0.8); sfx.boost(); return;
      }
      case 'lock': sfx.missileWarn(); buzz(15); return;
      case 'gun': sfx.valve(); buzz(10); this.gunT = this.t; return;
      case 'special': {
        const c = SPECIAL[e.id].color, [bx, by] = toWorld(s.p, -s.p.hl * 0.8, 0);
        this.fx.add({ x: s.p.x, y: s.p.y, vx: s.p.vx, vy: s.p.vy, kind: 'ring', color: c, size: s.p.hl * 0.7, max: 0.5 }); this.flare(s.p.x, s.p.y, 320, c, 0.45, 0.7);
        if (e.id === 'nachbrenner') { for (let i = 0; i < 26; i++) this.fx.add({ x: bx, y: by, vx: -Math.cos(s.p.ang) * (120 + R() * 320) + (R() - 0.5) * 80, vy: -Math.sin(s.p.ang) * (120 + R() * 320) + (R() - 0.5) * 80, kind: i % 3 ? 'spark' : 'fire', color: i % 2 ? '#ffb070' : c, size: i % 3 ? 1.8 : 9, max: 0.3 + R() * 0.4, drag: 2 }); sfx.boost(); }
        else if (e.id === 'stoss') { const a = s.p.ang; for (let i = 0; i < 34; i++) this.fx.add({ x: bx, y: by, vx: -Math.cos(a) * (160 + R() * 420) + (R() - 0.5) * 60, vy: -Math.sin(a) * (160 + R() * 420) + (R() - 0.5) * 60, kind: i % 3 ? 'spark' : 'fire', color: i % 2 ? '#ffd9a0' : c, size: i % 3 ? 1.7 : 8, max: 0.25 + R() * 0.4, drag: 2.2 }); this.shake = Math.max(this.shake, 0.3); sfx.boost(); buzz(40); }
        else if (e.id === 'vollsalve') { sfx.heavyShot('reisszahn', this.pan(s.p.x)); sfx.toggle(true); }
        else if (trickFx(e.id, { fx: this.fx, sim: s, flare: (...a) => this.flare(...a), shake: (v) => { this.shake = Math.max(this.shake, v); }, pan: (x) => this.pan(x) })) { /* eigene Wirkung */ }
        else if (e.id === 'durchbrand') { sfx.heavyShot('reisszahn', this.pan(s.p.x)); sfx.tick(); } else { sfx.accept(); sfx.toggle(true); }
        buzz(45); return;
      }
      case 'guard': {
        const a = Math.atan2(e.y2 - e.y, e.x2 - e.x), d = Math.hypot(e.x2 - e.x, e.y2 - e.y), v = 1100;
        this.fx.add({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: 'spark', color: '#c9ffd8', size: 2.4, max: d / v, drag: 0 }); this.fx.add({ x: e.x2, y: e.y2, kind: 'flash', color: '#c9ffd8', size: 11, max: 0.16 });
        for (let i = 0; i < 4; i++) { const b = R() * 6.28, q = 40 + R() * 90; this.fx.add({ x: e.x2, y: e.y2, vx: Math.cos(b) * q, vy: Math.sin(b) * q, kind: 'spark', color: '#ffe0b0', size: 1.4, max: 0.25 }); }
        sfx.enemyShot(this.pan(e.x)); return;
      }
      case 'bounce': {
        this.flare(e.x, e.y, 110, '#bfe8ff', 0.16, 0.7);
        for (let i = 0; i < 6; i++) { const b = s.p.ang + (R() - 0.5) * 2, q = 80 + R() * 200; this.fx.add({ x: e.x, y: e.y, vx: Math.cos(b) * q, vy: Math.sin(b) * q, kind: 'spark', color: '#dff4ff', size: 1.6, max: 0.3 }); }
        sfx.hit(this.pan(e.x)); return;
      }
      case 'gore': {
        for (let i = 0; i < 46; i++) { const b = s.p.ang + Math.PI + (R() - 0.5) * 2.6, q = 90 + R() * 380; this.fx.add({ x: e.x, y: e.y, vx: Math.cos(b) * q, vy: Math.sin(b) * q, kind: i % 5 ? 'spark' : 'chunk', color: i % 5 ? '#ffb070' : '#5d626c', size: i % 5 ? 2 : 3 + R() * 4, max: 0.4 + R() * 0.8, drag: 1.4 }); }
        this.boomFx('e', e.x, e.y, 40, s.e.vx, s.e.vy); this.shake = Math.max(this.shake, 1); buzz(120); return;
      }
      case 'scatter': this.fx.add({ x: e.x, y: e.y, kind: 'ring', color: '#ffd27a', size: 34, max: 0.35 }); this.flare(e.x, e.y, 200, '#ffd27a', 0.25, 0.8); sfx.explosion(1.2, this.pan(e.x)); return;
      case 'order': sfx.toggle(true); this.orderT = this.t; return;
      case 'beam': {
        const a = Math.atan2(e.y2 - e.y, e.x2 - e.x), lance = e.gun === 'boson', cut = e.small && e.col === TURS.schlaechter.color, w = cut ? 4.2 : e.small ? (e.col === TURS.boson.color ? 2.4 : 1.5) : lance ? 3.2 : 1.6;
        this.rails.push({ x: e.x, y: e.y, x2: e.x2, y2: e.y2, col: e.gun === 'blitz' || e.gun === 'stoerblitz' ? ZAP_COLOR[e.gun] : e.col, t: 0, max: e.small ? (e.col === TURS.boson.color ? 0.34 : 0.13) : lance ? 1.3 : e.gun === 'blitz' || e.gun === 'stoerblitz' ? 0.26 : 0.1, w: w * (e.full ? 1.25 : 1), zack: e.gun === 'blitz' || e.gun === 'stoerblitz', glow: lance, seed: R() * 9 });
        this.flare(e.x, e.y, e.small ? 90 : 240, e.col, 0.16, e.small ? 0.4 : 0.7); this.flare(e.x2, e.y2, e.small ? 100 : 260, e.col, 0.2, 0.6);
        if (e.hit) for (let i = 0; i < (e.small ? 3 : 8); i++) { const b = a + Math.PI + (R() - 0.5) * 1.8, v = 60 + R() * 180; this.fx.add({ x: e.x2, y: e.y2, vx: Math.cos(b) * v, vy: Math.sin(b) * v, kind: 'spark', color: e.col, size: 1.5, max: 0.2 + R() * 0.3 }); }
        if (!e.small) { sfx.heavyShot(e.gun === 'strahl' ? 'puls' : e.gun === 'blitz' || e.gun === 'stoerblitz' ? e.gun : 'boson', this.pan(e.x)); this.kick(a + Math.PI, lance ? 6 : 1); if (lance) buzz(26); }
        return;
      }
      case 'sysOff': {
        const d = sysOf(s.e, e.id), [x, y] = this.at(s.e, d.u - 0.5, d.v - 0.5);
        for (let i = 0; i < 26; i++) { const a = R() * 6.28, v = 30 + R() * 160; this.fx.add({ x, y, vx: s.e.vx + Math.cos(a) * v, vy: s.e.vy + Math.sin(a) * v, kind: 'spark', color: i % 3 ? ION : '#efe4ff', size: 1.6, max: 0.3 + R() * 0.6, drag: 2 }); }
        this.flare(x, y, 260, ION, 0.4, 0.8); sfx.zap(1, this.pan(x)); return;
      }
      case 'jam': {
        // Entladung läuft über den ganzen Rumpf: Blitze zwischen Punkten der Kontur, dazu ein breiter, kalter Schein
        const q = s.e, l = this.looks.e, pts = l.img ? hullContour(l.img) : [], C = FISH.stoer.color, pt = (k: number): [number, number] => (pts.length ? this.at(q, pts[k % pts.length][0] * 0.85, pts[k % pts.length][1] * 0.85) : [q.x, q.y]);
        for (let i = 0; i < 16; i++) {
          const a = Math.floor(R() * 999), [x1, y1] = i < 4 ? [e.x, e.y] : pt(a), [x2, y2] = pt(a + 20 + Math.floor(R() * 60));
          this.rails.push({ x: x1, y: y1, x2, y2, col: i % 3 ? C : '#ffffff', t: -i * 0.035, max: 0.22 + R() * 0.2, w: 1.5, zack: true, seed: R() * 9 });
        }
        for (let i = 0; i < 60; i++) { const [x, y] = pt(Math.floor(R() * 999)), a = Math.atan2(y - q.y, x - q.x), v = 20 + R() * 120; this.fx.add({ x, y, vx: q.vx + Math.cos(a) * v, vy: q.vy + Math.sin(a) * v, kind: 'spark', color: i % 3 ? C : '#f0fbff', size: 1.6, max: 0.4 + R() * 0.9, drag: 1.8 }); }
        this.fx.add({ x: q.x, y: q.y, vx: q.vx, vy: q.vy, kind: 'ring', color: C, size: 70, max: 0.6 });
        this.flare(q.x, q.y, 520, C, 0.6, 0.9); sfx.zap(1, this.pan(q.x)); sfx.phase(this.pan(q.x)); if (e.caught) { sfx.accept(); buzz(90); }
        return;
      }
      case 'mineArm': sfx.tick(); if (Math.hypot(e.x - s.p.x, e.y - s.p.y) < 170) { sfx.missileWarn(); buzz(25); } return;
      case 'mineBoom': this.blast(e.x, e.y, 1.7, 0, 0); this.fx.add({ x: e.x, y: e.y, kind: 'ring', color: '#ffb080', size: 60, max: 0.5 }); sfx.explosion(2.4, this.pan(e.x)); { const k = clamp(1 - Math.hypot(e.x - s.p.x, e.y - s.p.y) / 500, 0, 1); this.shake = Math.max(this.shake, 0.7 * k); if (k > 0.4) buzz(70); } return;
      case 'fortAim': sfx.phase(this.pan(e.x)); return;
      case 'fortHit': for (let i = 0; i < 10; i++) { const a = R() * 6.28, v = 40 + R() * 160; this.fx.add({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: 'spark', color: '#ffc890', size: 1.8, max: 0.3 + R() * 0.4 }); } sfx.hull(); return;
      case 'fortDead': this.boomFx('e', e.x, e.y, 60, 0, 0); sfx.explosion(3, this.pan(e.x)); this.shake = Math.max(this.shake, 0.4); buzz(60); return;
      case 'helm': return;
      case 'fallen': sfx.hull(); buzz(20 + 15 * e.n); return;
      case 'repelled': sfx.warn(); this.shake = Math.max(this.shake, 0.35); buzz(120); return;
      case 'bridge': {
        const f = s.flag, name = e.to === 'a' ? s.ally!.name : s.me.name; this.bridgeT = this.t;
        for (const k of [0.7, 1.15]) this.fx.add({ x: f.x, y: f.y, vx: f.vx, vy: f.vy, kind: 'ring', color: TEAL, size: f.hl * k, max: 0.5 + 0.3 * k }); this.flare(f.x, f.y, 380, TEAL, 0.5, 0.6); this.banner = { text: `Brücke: ${name}`, col: '#dffff8', t: this.t, max: 2 }; sfx.radioStatic(); sfx.dock(); return;
      }
      case 'trick': { const f = s.ally?.s ?? s.p, T = BRIDGE[e.id].trick; this.fx.add({ x: f.x, y: f.y, vx: f.vx, vy: f.vy, kind: 'ring', color: T.color, size: f.hl * 0.7, max: 0.5 }); this.flare(f.x, f.y, 320, T.color, 0.4, 0.7); if (e.id === 'senkblei') { this.shake = Math.max(this.shake, 0.5); buzz(70); } else { sfx.accept(); sfx.toggle(true); } return; }
      case 'abandon': {
        // das eigene Schiff fällt aus: Explosionen im Rumpf, es bricht nicht, es treibt und brennt
        const q = s.p; this.bridgeT = this.t; this.slo = Math.max(this.slo, 1.5); this.shake = 1; this.red = 1; buzz(320); sfx.explosion(4, this.pan(q.x)); sfx.thunder(1, this.pan(q.x)); sfx.alarm();
        for (let i = 0; i < 7; i++) { const u = (R() - 0.5) * 0.24, v = (R() - 0.5) * 0.8, [x, y] = this.at(q, u, v); this.boomFx('p', x, y, (22 + R() * 26) * this.ks('p'), q.vx, q.vy); this.looks.p.burns.push({ u, v, s: 1.4 + R() * 0.8, t: -40 }); this.looks.p.sheet?.stamp(u + 0.5, v + 0.5, 0.03 + R() * 0.03, R() * 6); } this.looks.p.sheet?.char(1);
        // Rettungskapseln hinüber zur Prise
        const f = s.flag; for (let i = 0; i < 4; i++) { const a = Math.atan2(f.y - q.y, f.x - q.x) + (R() - 0.5) * 0.7, v = 150 + R() * 90; this.fx.add({ x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: 'ember', color: '#dffff8', size: 3.2, max: 1.6 + R() * 0.5, drag: 0.4, trail: true }); }
        this.banner = { text: `${s.me.name} aufgegeben`, col: '#ffb09a', t: this.t, max: 3.6 }; return;
      }
      case 'stopped': { const [x, y] = toWorld(s.e, -s.e.hl * 0.9, 0); this.boomFx('e', x, y, 52, s.e.vx, s.e.vy); sfx.explosion(3, this.pan(x)); sfx.success(); buzz(120); return; }
      case 'dock': sfx.dock(); sfx.hull(); this.shake = Math.max(this.shake, 0.4); buzz(60); return;
      case 'undock': sfx.thrust(this.pan(s.e.x)); return;
      case 'data': sfx.chime(); return;
      case 'wound': sfx.warn(); buzz(e.dead ? 160 : 70); return;
      case 'blinkSoon': sfx.phase(this.pan(e.x)); buzz(40); return;
      case 'blink': {
        for (const [x, y] of [[e.x, e.y], [e.x2, e.y2]]) {
          this.fx.add({ x, y, kind: 'flash', color: '#e8c8ff', size: 90, max: 0.22 }); this.fx.add({ x, y, kind: 'ring', color: this.foe.shield, size: 46, max: 0.5 }); this.flare(x, y, 420, this.foe.shield, 0.45, 0.9);
          for (let i = 0; i < 26; i++) { const a = R() * 6.28, v = 40 + R() * 240; this.fx.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: 'spark', color: i % 3 ? this.foe.shield : '#ffffff', size: 1.7, max: 0.3 + R() * 0.5, drag: 2 }); }
        }
        this.rails.push({ x: e.x, y: e.y, x2: e.x2, y2: e.y2, col: this.foe.shield, t: 0, max: 0.35, w: 2, zack: true, seed: R() * 9 });
        sfx.zap(1, this.pan(e.x2)); this.shake = Math.max(this.shake, 0.35); buzz(60); return;
      }
      case 'feint': sfx.thrust(this.pan(s.e.x)); return;
      case 'shell': {
        this.boomFx('e', e.x, e.y, e.r * 0.62, 0, 0); this.fx.add({ x: e.x, y: e.y, kind: 'ring', color: this.foe.shot, size: e.r * 0.5, max: 0.32 });
        const k = clamp(1 - Math.hypot(e.x - s.p.x, e.y - s.p.y) / 480, 0, 1); this.shake = Math.max(this.shake, 0.55 * k); if (R() < 0.6) sfx.explosion(1.5 + k, this.pan(e.x)); if (k > 0.5) buzz(30); return;
      }
      case 'combo': this.floats.push({ x: e.x, y: e.y, t: 0, text: 'DOPPELTREFFER', col: '#ffe0a0' }); this.fx.add({ x: e.x, y: e.y, kind: 'ring', color: '#ffe0a0', size: 34, max: 0.45 }); this.flare(e.x, e.y, 420, '#ffd08a', 0.4, 1); this.shake = Math.max(this.shake, 0.4); sfx.explosion(2, this.pan(e.x)); buzz(45); return;
      case 'allyDead': {
        const S0 = this.allyS, own = S0 && Math.hypot(S0.x - e.x, S0.y - e.y) < 6;
        this.boomFx('p', e.x, e.y, own ? S0.hl * 0.8 : 90, 0, 0); this.flare(e.x, e.y, 800, '#ffc890', 1); this.shake = Math.max(this.shake, 1); this.slo = Math.max(this.slo, 0.9); sfx.explosion(4, this.pan(e.x)); sfx.thunder(0.8, this.pan(e.x)); buzz(240);
        if (own) { this.looks.a.hidden = true; this.breakHull(this.looks.a, S0); } return;
      }
      case 'allyJump': case 'allyIn': case 'friendIn':
        this.fx.add({ x: e.x, y: e.y, kind: 'flash', color: '#bfe0ff', size: 150, max: 0.45 }); this.fx.add({ x: e.x, y: e.y, kind: 'ring', color: '#9fc8ff', size: 60, max: 0.8 }); this.flare(e.x, e.y, 700, '#bfe0ff', 0.7); sfx.phase(this.pan(e.x)); sfx.thunder(0.6, this.pan(e.x)); if (e.t !== 'allyJump') { sfx.boss(); buzz(160); } return;
      case 'friendHit': this.fx.burst(e.x, e.y, '#ffb070', 6, 190, 1.6, 'spark', 0.35); this.flare(e.x, e.y, 130, '#ff9a4a', 0.2, 0.5); sfx.hit(this.pan(e.x)); return;
      case 'pod': sfx.alarm(); buzz(90); return;
      case 'podGot': this.fx.add({ x: e.x, y: e.y, kind: 'ring', color: TEAL, size: 30, max: 0.5 }); this.floats.push({ x: e.x, y: e.y, t: 0, text: e.crate ? 'KISTE' : 'GEBORGEN', col: TEAL }); sfx.success(); buzz(80); return;
      case 'podLost': sfx.deny(); return;
      case 'crisis': this.crisisAt = [e.u, e.v]; for (let i = 0; i < 3; i++) this.looks.p.burns.push({ u: e.u + (R() - 0.5) * 0.06, v: e.v + (R() - 0.5) * 0.12, s: 1.5, t: 0 }); sfx.alarm(); buzz(150); this.shake = Math.max(this.shake, 0.5); return;
      case 'crisisEnd': if (e.ok) sfx.buildDone(); else { const [x, y] = this.at(s.p, ...this.crisisAt); this.boomFx('p', x, y, 40 * this.ks('p'), s.p.vx, s.p.vy); sfx.explosion(2.6, this.pan(x)); this.shake = Math.max(this.shake, 0.8); buzz(160); } return;
      case 'wingHit': for (let i = 0; i < 6; i++) { const a = R() * 6.28, v = 50 + R() * 160; this.fx.add({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: 'spark', color: i % 2 ? e.col : '#ffd0a0', size: 1.4, max: 0.2 + R() * 0.3 }); } this.flare(e.x, e.y, 80, e.col, 0.14, 0.4); return;
      case 'wingDead':
        this.boomFx('e', e.x, e.y, 26 * Math.max(1, e.m / 45), e.vx, e.vy); sfx.explosion(e.m > 80 ? 3.4 : 1.6, this.pan(e.x));
        if (e.m > 80) { this.slo = Math.max(this.slo, 0.6); this.shake = Math.max(this.shake, 0.6); buzz(110); for (const k of [-1, 1]) this.boomFx('e', e.x + k * e.m * 0.3, e.y - k * e.m * 0.2, e.m * 0.3, e.vx, e.vy); }
        for (let i = 0; i < Math.min(40, 9 * (e.m / 30)); i++) { const a = R() * 6.28, v = 30 + R() * 120; this.fx.add({ x: e.x, y: e.y, vx: e.vx * 0.7 + Math.cos(a) * v, vy: e.vy * 0.7 + Math.sin(a) * v, kind: 'chunk', color: this.foe.scrap, size: 2 + R() * 3, max: 1 + R() * 1.6, vr: (R() - 0.5) * 9, solid: true, trail: R() < 0.5, tone: this.foeTone }); }
        return;
      case 'interrupt': {
        const [x, y] = toWorld(s.e, e.act === 'speer' ? s.e.hl * 0.8 : 0, 0);
        this.blast(x, y, 1.2, s.e.vx, s.e.vy); sfx.zap(0.8, this.pan(x)); sfx.accept();
        if (s.stats.breaks >= 3) setGoal(this.goals, 'unterbrechen', true);
        return;
      }
      case 'launch': {
        // eigene: warmer Abgasstoß, Torpedo mit schwerem Nachdruck; ihre: grauer Rauch
        const K = e.kind ? FISH[e.kind] : null, big = !K || e.kind === 'torpedo';
        sfx.missile(); if (e.kind === 'torpedo') { sfx.heavyShot('reisszahn', this.pan(e.x)); this.kick(e.ang + Math.PI, 6); }
        for (let i = 0; i < (big ? 12 : 5); i++) this.fx.add({ x: e.x, y: e.y, vx: -Math.cos(e.ang) * 60 * R() + (R() - 0.5) * 50, vy: -Math.sin(e.ang) * 60 * R() + (R() - 0.5) * 50, kind: 'smoke', color: K ? '#5a5250' : '#6a6e78', size: (big ? 12 : 7) + R() * (big ? 14 : 7), max: 0.8 + R(), alpha: 0.5, solid: true });
        if (K) { this.fx.add({ x: e.x, y: e.y, kind: 'flash', color: K.color, size: big ? 24 : 13, max: 0.14 }); this.flare(e.x, e.y, big ? 240 : 130, K.color, 0.25, 0.7); }
        return;
      }
      case 'torpDead': this.boomFx(e.own ? 'p' : 'e', e.x, e.y, 24, 0, 0); sfx.explosion(1.4, this.pan(e.x)); return;
      case 'crash':
        this.shake = Math.max(this.shake, Math.min(1.3, e.v / 220)); buzz(140); sfx.hull(); sfx.explosion(2.4, this.pan(e.x));
        for (let i = 0; i < 40; i++) { const a = R() * 6.28, v = 60 + R() * 260; this.fx.add({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: R() < 0.7 ? 'spark' : 'ember', color: '#ffb070', size: 2 + R() * 2, max: 0.4 + R() * 0.8 }); }
        this.flare(e.x, e.y, 380, '#ffb070', 0.4);
        return;
      case 'dodge': {
        const q = e.who === 'p' ? s.p : s.e, col = e.who === 'p' ? '#ffb070' : '#9fe0ff';
        for (const k of [-0.3, 0.3]) {
          const [x, y] = toWorld(q, q.hl * k, 0);
          for (let i = 0; i < 9; i++) this.fx.add({ x: x - e.dx * q.hw, y: y - e.dy * q.hw, vx: -e.dx * (120 + R() * 260) + (R() - 0.5) * 60, vy: -e.dy * (120 + R() * 260) + (R() - 0.5) * 60, kind: i < 3 ? 'flash' : 'spark', color: col, size: (i < 3 ? 12 : 1.8) * this.ks(e.who), max: 0.3 + R() * 0.25, drag: 2.4 });
        }
        if (e.who === 'p') sfx.boost(); else sfx.thrust(this.pan(q.x));
        return;
      }
      case 'charged': sfx.tick(); buzz(12); return;
      case 'dud': sfx.tick(); return;
      case 'repair': if (e.ok) sfx.buildDone(); else sfx.deny(); return;
      case 'say':
        // Funk des Gegners hat Vorrang vor Meldungen der Besatzung
        if (this.radio && this.radio.from === 'e' && e.from === 'crew' && this.radio.t < 2) return;
        { const M = e.from === 'crew' ? this.mateFace(e.job ?? 'funk') : null, who = M?.name ?? e.as?.name ?? (this.foe.crew ? this.foe.name : this.foe.plate);
          this.funkLog.push({ who, text: M && e.text.startsWith(`${M.name}: `) ? e.text.slice(M.name.length + 2) : e.text, color: M?.face.color ?? (e.as ? '#ffc890' : this.foe.shield) }); if (this.funkLog.length > 12) this.funkLog.shift(); }
        // „Nur Wichtiges“: der Gegner und Warnungen, alles andere steht im Pausenmenü
        if (this.small && funkMode() === 'wichtig' && e.from === 'crew' && !WARN.test(e.text)) return;
        this.radio = { from: e.from, text: e.text, t: 0, hot: !!e.hot || WARN.test(e.text), job: e.job, as: e.as };
        if (e.from === 'e') sfx.radioStatic();
        return;
      case 'jump': {
        this.fx.add({ x: s.e.x, y: s.e.y, kind: 'flash', color: '#bfe0ff', size: 190, max: 0.5 }); this.fx.add({ x: s.e.x, y: s.e.y, kind: 'ring', color: '#9fc8ff', size: 60, max: 0.8 });
        this.flare(s.e.x, s.e.y, 700, '#bfe0ff', 0.7); sfx.phase(this.pan(s.e.x)); sfx.thunder(0.7, this.pan(s.e.x)); this.goneAt = this.t + 0.42;
        return;
      }
      case 'dead': { const q = e.who === 'p' ? s.p : s.e; this.boom = 0; this.shake = 0.8; this.slo = 1.7; this.boomFx(e.who, q.x, q.y, 46 * this.ks(e.who), q.vx, q.vy); sfx.explosion(3, this.pan(q.x)); buzz(200); return; }
      default: return;
    }
  }

  /** Mündungsfeuer und Klang einer Waffe des Gegners, genau an ihrer Mündung */
  private armShot(id: ArmId, x: number, y: number, ang: number, big: number): void {
    const A = ARMS[id], c = Math.cos(ang), n = Math.sin(ang), R = this.rnd, vx = this.sim.e.vx, vy = this.sim.e.vy, z = A.flash * (0.7 + 0.3 * big), heavy = A.flash > 18 && id !== 'gatling';
    this.fx.add({ x: x + c * z * 0.35, y: y + n * z * 0.35, vx: vx + c * 50, vy: vy + n * 50, kind: 'flash', color: '#fff2d8', size: z * 0.75, max: 0.07 });
    this.fx.add({ x: x + c * z * 0.6, y: y + n * z * 0.6, vx: vx + c * 60, vy: vy + n * 60, kind: id === 'repeater' || id === 'spitze' || id === 'kristall' ? 'flash' : 'fire', color: A.color, size: z, max: 0.13 });
    for (let i = 0; i < (heavy ? 6 : 2); i++) this.fx.add({ x, y, vx: vx + c * (150 + R() * 230) + (R() - 0.5) * 100, vy: vy + n * (150 + R() * 230) + (R() - 0.5) * 100, kind: 'spark', color: A.color, size: 1.5, max: 0.24, drag: 3 });
    if (id !== 'repeater' && id !== 'spitze' && id !== 'kristall' && (heavy || R() < 0.4)) this.fx.add({ x: x + c * z * 0.7, y: y + n * z * 0.7, vx: vx * 0.6 + c * 28, vy: vy * 0.6 + n * 28, kind: 'smoke', color: '#45474e', size: z * 0.7, max: 0.9, alpha: 0.32, solid: true });
    this.flare(x + c * 8, y + n * 8, 90 + z * 7, A.color, 0.15, heavy ? 0.7 : 0.42);
    if (id === 'zwilling') sfx.splitterShot(this.pan(x)); else if (heavy) sfx.heavyShot(A.sound, this.pan(x)); else sfx.turretShot(A.sound, this.pan(x));
  }

  private impact(e: Extract<DEvent, { t: 'impact' }>): void {
    const s = this.ship(e.who), l = this.looks[e.who], R = this.rnd, me = e.who === 'p', out = Math.atan2(e.y - s.y, e.x - s.x), ks = this.ks(e.who), big = clamp(e.dmg / 40, 0.5, 2.6);
    if (e.kind === 'turm' || (e.kind === 'speer' && e.dmg < 24 && e.col)) { this.turImpact(e, s, l, out); return; }
    // Eigenart der Waffe beim Einschlag: derselbe Effekt wie im Welleneinsatz, nur größer
    if (e.gun && !me) { hitFx(this.fx, GUNS[e.gun].heavy ? 'plasma' : e.gun, GUNS[e.gun].color, e.x, e.y, 1.7 * this.bs('p') * (GUNS[e.gun].heavy ? 1.25 : 1)); this.flare(e.x, e.y, 200, e.gun === 'blitz' || e.gun === 'stoerblitz' ? ZAP_COLOR[e.gun] : GUNS[e.gun].color, 0.22, 0.6); if (e.gun === 'stoerblitz' && !e.shield && this.ions.length < 6) this.ions.push({ dx: e.u - 0.5, dy: e.v - 0.5, t: 0 }); }
    if (e.shield) {
      l.hits.push({ side: e.side, u: e.u - 0.5, v: e.v - 0.5, t: 0 });
      for (let i = 0; i < 8; i++) { const a = out + (R() - 0.5) * 2, v = 60 + R() * 170; this.fx.add({ x: e.x, y: e.y, vx: s.vx + Math.cos(a) * v, vy: s.vy + Math.sin(a) * v, kind: 'spark', color: this.tint(e.who), size: 1.5, max: 0.25 + R() * 0.3 }); }
      this.fx.add({ x: e.x, y: e.y, vx: s.vx, vy: s.vy, kind: 'flash', color: this.tint(e.who), size: (15 + 7 * big) * ks, max: 0.16 });
      this.flare(e.x, e.y, (150 + 50 * big) * ks, this.tint(e.who), 0.2, 0.5);
      sfx.shield();
      if (me) { this.shake = Math.max(this.shake, 0.22 * big); this.kick(out + Math.PI, 3 * big); buzz(20); }
      return;
    }
    // Rumpf: Platten fliegen, die Stelle glüht und brennt, der Schaden bleibt im Bild
    for (let i = 0; i < 16; i++) { const a = out + (R() - 0.5) * 1.7, v = 80 + R() * 300; this.fx.add({ x: e.x, y: e.y, vx: s.vx + Math.cos(a) * v, vy: s.vy + Math.sin(a) * v, kind: i < 11 ? 'spark' : 'ember', color: i % 3 ? '#ffb070' : '#ffe0b0', size: 1.6 + R() * 1.6, max: 0.35 + R() * 0.7, drag: 1.6 }); }
    for (let i = 0; i < 4 + 2 * big; i++) { const a = out + (R() - 0.5) * 1.5, v = 40 + R() * 130; this.fx.add({ x: e.x, y: e.y, vx: s.vx + Math.cos(a) * v, vy: s.vy + Math.sin(a) * v, kind: 'chunk', color: me ? '#7a4438' : this.foe.scrap, size: (2.5 + R() * 4) * ks, max: 1.4 + R() * 2, vr: (R() - 0.5) * 8, rot: R() * 6, drag: 0.4, solid: true, trail: R() < 0.4, tone: me ? 0 : this.foeTone }); }
    this.fx.add({ x: e.x, y: e.y, vx: s.vx, vy: s.vy, kind: 'flash', color: '#ffd0a0', size: 26 * big * ks, max: 0.14 });
    this.fx.add({ x: e.x, y: e.y, vx: s.vx * 0.8, vy: s.vy * 0.8, kind: 'fire', color: '#ff8a3a', size: 22 * big * ks, max: 0.45 });
    for (let i = 0; i < 3; i++) this.fx.add({ x: e.x, y: e.y, vx: s.vx * 0.5 + Math.cos(out) * 30 * R(), vy: s.vy * 0.5 + Math.sin(out) * 30 * R(), kind: 'smoke', color: '#2c2c30', size: (18 + R() * 20 * big) * ks, max: 1.6 + R() * 1.6, alpha: 0.6, solid: true });
    this.flare(e.x, e.y, (240 + 60 * big) * ks, '#ff9a4a', 0.35, 0.8);
    l.sheet?.stamp(e.u, e.v, clamp(0.014 + 0.005 * big, 0.014, 0.03), R() * 6); l.sheet?.char(1 - s.hull / s.hullMax);
    if (l.burns.length < 14 && R() < 0.35 * big) l.burns.push({ u: e.u - 0.5, v: e.v - 0.5, s: 0.5 + R() * 0.5, t: 0 });
    if (e.dmg > 20 && R() < 0.45) this.tear(l, s, e.u, e.v, out);
    sfx.hull(); if (big > 1) sfx.explosion(0.6 + big * 0.4, this.pan(e.x));
    if (me) { this.shake = Math.max(this.shake, 0.4 * big); this.red = Math.min(1, this.red + 0.35 * big); this.kick(out + Math.PI, 7 * big); buzz(70); } else this.kick(out + Math.PI, 2 * big);
  }

  /** Turmtreffer: Funken und Blitz in der Farbe des Turms, am Schild leuchtet die Kontur auf, im offenen Rumpf glüht es nach */
  private turImpact(e: Extract<DEvent, { t: 'impact' }>, s: DuelShip, l: Look, out: number): void {
    const R = this.rnd, col = e.col ?? '#ffffff', k = clamp(0.7 + e.dmg / 12, 0.7, 1.8);
    if (e.shield) l.hits.push({ side: e.side, u: e.u - 0.5, v: e.v - 0.5, t: 0.18 });
    this.fx.add({ x: e.x, y: e.y, vx: s.vx, vy: s.vy, kind: 'flash', color: col, size: 15 * k, max: 0.12 });
    for (let i = 0; i < 5 * k; i++) { const a = out + (R() - 0.5) * 1.8, v = 90 + R() * 230; this.fx.add({ x: e.x, y: e.y, vx: s.vx + Math.cos(a) * v, vy: s.vy + Math.sin(a) * v, kind: 'spark', color: i % 3 ? col : '#fff2d8', size: 1.5, max: 0.2 + R() * 0.3, drag: 1.5 }); }
    this.flare(e.x, e.y, 110 + 50 * k, col, 0.18, 0.55);
    if (e.shield) { if (R() < 0.35) sfx.shield(); return; }
    this.fx.add({ x: e.x, y: e.y, vx: s.vx * 0.8, vy: s.vy * 0.8, kind: 'fire', color: '#ff8a3a', size: 10 * k, max: 0.35 });
    if (R() < 0.5) this.fx.add({ x: e.x, y: e.y, vx: s.vx + Math.cos(out) * (50 + R() * 90), vy: s.vy + Math.sin(out) * (50 + R() * 90), kind: 'chunk', color: this.foe.scrap, size: 2 + R() * 2, max: 1 + R(), vr: (R() - 0.5) * 8, solid: true });
    if (R() < 0.3 * k) l.sheet?.stamp(e.u, e.v, 0.009 + 0.004 * k, R() * 6);
    sfx.hit(this.pan(e.x));
  }

  /** Stück der Rumpfplatten ausreißen: aus dem Schiffsbild geschnitten, treibt davon */
  private tear(l: Look, s: DuelShip, u: number, v: number, out: number): void {
    const src = l.sheet?.full, R = this.rnd;
    if (!src || this.plates.length > 24) return;
    const r = (0.018 + R() * 0.022) * src.width, cv = document.createElement('canvas');
    cv.width = cv.height = Math.ceil(r * 2);
    const g = cv.getContext('2d')!, n = 6 + Math.floor(R() * 3);
    g.translate(r, r); g.beginPath();
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, q = r * (0.55 + R() * 0.42); if (i) g.lineTo(Math.cos(a) * q, Math.sin(a) * q); else g.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
    g.closePath(); g.save(); g.clip();
    // etwas weiter innen schneiden, damit auch am Rand Rumpf im Bild ist
    const cu = 0.5 + (u - 0.5) * 0.75, cv0 = 0.5 + (v - 0.5) * 0.9;
    // nur den Ausschnitt lesen, nicht das ganze Schadensbild
    g.drawImage(src, cu * src.width - r, cv0 * src.height - r, 2 * r, 2 * r, -r, -r, 2 * r, 2 * r); g.restore();
    g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(10,8,7,0.75)'; g.lineWidth = r * 0.16; g.stroke();
    const [x, y] = this.at(s, u - 0.5, v - 0.5), a = out + (R() - 0.5) * 1.1, sp = 30 + R() * 80, k = s.size / src.width;
    this.plates.push({ cv, x, y, vx: s.vx * 0.7 + Math.cos(a) * sp, vy: s.vy * 0.7 + Math.sin(a) * sp, rot: s.ang + Math.PI / 2, vr: (R() - 0.5) * 3, w: cv.width * k, h: cv.height * k, t: 0 });
  }

  private blast(x: number, y: number, k: number, vx: number, vy: number): void {
    const R = this.rnd;
    this.fx.add({ x, y, vx, vy, kind: 'flash', color: '#ffe0b8', size: 44 * k, max: 0.2 });
    for (let i = 0; i < 5; i++) { const a = R() * 6.28; this.fx.add({ x: x + Math.cos(a) * 10 * k, y: y + Math.sin(a) * 10 * k, vx: vx + Math.cos(a) * 26 * k, vy: vy + Math.sin(a) * 26 * k, kind: 'fire', color: R() < 0.7 ? '#ff8a3a' : '#ffc070', size: (20 + R() * 20) * k, max: 0.5 + R() * 0.4 }); }
    for (let i = 0; i < 7; i++) { const a = R() * 6.28, v = 10 + R() * 40 * k; this.fx.add({ x, y, vx: vx * 0.6 + Math.cos(a) * v, vy: vy * 0.6 + Math.sin(a) * v, kind: 'smoke', color: '#2e2f34', size: (24 + R() * 26) * k, max: 1.6 + R() * 1.8, alpha: 0.6, solid: true }); }
    for (let i = 0; i < 22 * k; i++) { const a = R() * 6.28, v = 60 + R() * 280 * Math.sqrt(k); this.fx.add({ x, y, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, kind: i % 3 ? 'spark' : 'ember', color: i % 2 ? '#ffb070' : '#ffe0b0', size: 1.6 + R() * 2, max: 0.5 + R() * 1.1, drag: 1.2 }); }
    this.flare(x, y, 340 * k, '#ff9a4a', 0.5);
  }

  /** Untergang: Explosionen laufen über den Rumpf, dann bricht er in Stücke */
  private dying(s: DuelShip, dt: number): void {
    const l = this.looks[s.who], R = this.rnd;
    this.boom += dt;
    if (this.broke[s.who]) return;
    if (R() < dt * (3 + 5 * this.boom)) {
      const v = (R() - 0.5) * 0.8, u = (R() - 0.5) * 0.2, [x, y] = this.at(s, u, v);
      this.boomFx(s.who, x, y, (16 + R() * 18 + 9 * this.boom) * this.ks(s.who), s.vx, s.vy); l.sheet?.stamp(u + 0.5, v + 0.5, 0.02 + R() * 0.02, R() * 6); l.burns.push({ u, v, s: 1, t: 0 });
      this.shake = Math.max(this.shake, 0.25); sfx.explosion(1 + R(), this.pan(x));
    }
    if (this.boom < 2.1) return;
    this.broke[s.who] = true; l.hidden = true; this.boom = 0; this.slo = 1.1;
    // der Schlussknall in der Machart ihrer Fraktion, so groß wie das Schiff
    const H = Math.min(s.hl, 280);
    this.boomFx(s.who, s.x, s.y, H * 1.15, s.vx, s.vy);
    for (const v of s.hl > 300 ? [-0.4, -0.26, -0.13, 0.13, 0.26, 0.4] : [-0.3, 0.3]) { const [x, y] = this.at(s, 0, v); this.boomFx(s.who, x, y, H * 0.6, s.vx, s.vy); }
    for (let i = 0; i < 46; i++) { const a = R() * 6.28, v = 40 + R() * 220; this.fx.add({ x: s.x, y: s.y, vx: s.vx + Math.cos(a) * v, vy: s.vy + Math.sin(a) * v, kind: 'chunk', color: s.who === 'p' ? '#7a4438' : this.foe.scrap, size: 3 + R() * 6, max: 2 + R() * 3, vr: (R() - 0.5) * 7, drag: 0.3, solid: true, trail: R() < 0.5, tone: s.who === 'p' ? 0 : this.foeTone }); }
    this.flare(s.x, s.y, 900, s.who === 'p' ? '#ffc890' : this.foeStyle === 'heg' ? '#a8ccff' : this.foeStyle === 'xenon' ? '#ff7a60' : '#ffc890', 1.1); this.shake = 1.4; buzz(320);
    sfx.explosion(4, this.pan(s.x)); sfx.thunder(1, this.pan(s.x));
    this.breakHull(l, s);
  }

  /** Rumpf entlang gezackter Linien in drei Stücke schneiden, mit glühenden Bruchkanten */
  private breakHull(l: Look, s: DuelShip): void {
    const src = l.sheet?.full;
    if (!src) return;
    const r = rng(this.seed ^ 77), N = src.width, zig = (v: number): [number, number][] => Array.from({ length: 11 }, (_, i): [number, number] => [i / 10, v + (r() - 0.5) * 0.07 + (i / 10 - 0.5) * 0.12]);
    const cuts = [zig(0.34), zig(0.64)], lim = [0, 0.34, 0.64, 1];
    for (let k = 0; k < 3; k++) {
      const v0 = Math.max(0, lim[k] - 0.11), v1 = Math.min(1, lim[k + 1] + 0.11), top: [number, number][] = k ? cuts[k - 1] : [[0, 0], [1, 0]], bot: [number, number][] = k < 2 ? cuts[k] : [[0, 1], [1, 1]];
      const u0 = 0.5 - (s.hw / s.size) * 1.35, u1 = 1 - u0, W = Math.ceil((u1 - u0) * N), H = Math.ceil((v1 - v0) * N);
      const mk = (f: number) => { const c = document.createElement('canvas'); c.width = Math.ceil(W * f); c.height = Math.ceil(H * f); const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.scale(f, f); g.translate(-u0 * N, -v0 * N); return [c, g] as const; };
      const path = (g: CanvasRenderingContext2D) => { g.beginPath(); top.forEach(([u, v], i) => (i ? g.lineTo(u * N, v * N) : g.moveTo(u * N, v * N))); [...bot].reverse().forEach(([u, v]) => g.lineTo(u * N, v * N)); g.closePath(); };
      const edge = (g: CanvasRenderingContext2D, wd: number, col: string) => { g.strokeStyle = col; g.lineWidth = wd * N; g.lineJoin = 'round'; for (const c of [k ? top : null, k < 2 ? bot : null]) if (c) { g.beginPath(); c.forEach(([u, v], i) => (i ? g.lineTo(u * N, v * N) : g.moveTo(u * N, v * N))); g.stroke(); } };
      const [cv, g] = mk(1);
      g.save(); path(g); g.clip(); g.drawImage(src, 0, 0); g.restore();
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(18,11,8,0.22)'; g.fillRect(0, 0, N, N);
      for (const [wd, a] of [[0.06, 0.25], [0.035, 0.4], [0.014, 0.7]] as const) edge(g, wd, `rgba(9,7,6,${a})`);
      const [gc, gg] = mk(0.5);
      for (const [wd, col, a] of [[0.03, '#ff6a2a', 0.35], [0.014, '#ff9a4a', 0.7], [0.005, '#ffe0a0', 0.9]] as const) edge(gg, wd, rgba(col, a));
      gg.setTransform(1, 0, 0, 1, 0, 0); gg.globalCompositeOperation = 'destination-in'; gg.drawImage(cv, 0, 0, gc.width, gc.height);
      const mv = (v0 + v1) / 2 - 0.5, [x, y] = this.at(s, 0, mv), d = mv < -0.05 ? -1 : mv > 0.05 ? 1 : 0, c = -Math.cos(s.ang) * d, n = -Math.sin(s.ang) * d;
      const w = makePiece(x, y, s.ang + Math.PI / 2, (r() - 0.5) * 0.45, { cv, glow: gc, w: (u1 - u0) * s.size, h: (v1 - v0) * s.size, vx: s.vx * 0.7 + c * 26 + (r() - 0.5) * 24, vy: s.vy * 0.7 + n * 26 + (r() - 0.5) * 24, t: 0, drawn: 0, fires: [] });
      warmWreck(w); this.halves.push(w);
    }
  }

  // ---------- Zeichnen ----------

  private layers(ctx: CanvasRenderingContext2D): { fx: FxGL; hud: CanvasRenderingContext2D } | null {
    const fx = typeof document === 'undefined' ? null : fxGL(), c2 = ctx.canvas, parent = c2.parentElement;
    if (!fx || !parent) { if (this.hudCv) this.hudCv.style.visibility = 'hidden'; return null; }
    const hud = (this.hudCv ??= document.createElement('canvas'));
    for (const [el, after] of [[fx.canvas, c2], [hud, fx.canvas]] as const) {
      if (after.nextSibling !== el) { el.className = 'mg-canvas'; el.style.pointerEvents = 'none'; el.dataset.gl = 'oben'; parent.insertBefore(el, after.nextSibling); }
      el.style.visibility = '';
    }
    if (hud.width !== c2.width || hud.height !== c2.height) { hud.width = c2.width; hud.height = c2.height; }
    const g = hud.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, hud.width, hud.height);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    return { fx, hud: g };
  }

  draw(ctx: CanvasRenderingContext2D, now: number): void {
    const t = now / 1000, s = this.sim, screen = ctx.getTransform();
    this.sprites();
    if (!this.camInit) this.updateCam(0);
    // Lichtbilder der Wracks vor dem Gefecht berechnen (Startkarte, Anflug), sonst stockt es mittendrin
    if (!s.open || s.t < 6) warmLights(s.cover);
    const mist = [0, 1].map((i) => fogVeil('heg', i, VEIL_RGB));
    this.backdrop ??= new BattleBackdrop(this.foe.side === 'pirat' ? 'pirate' : this.foe.side, this.seed);
    const wrecks = s.cover.filter((w) => this.sees(w.x, w.y, w.size * 2.6));
    // Wracks stehen still: Schatten und Körper liegen fertig belichtet auf der WebGL-Ebene unter der Spielwelt. Feste
    // Auflösung (WZ), damit die ruhig zoomende Kamera sie nicht laufend neu belichten lässt
    const bg = (c: CanvasRenderingContext2D) => {
      this.backdrop!.draw(c, this.w, this.h, this.camX, this.camY, this.zoom, t);
      c.save(); c.translate(this.w / 2 + this.kickX, this.h / 2 + this.kickY); c.scale(this.zoom, this.zoom); c.translate(-this.camX, -this.camY);
      for (const w of wrecks) drawWreck(c, w, LIGHT, WZ, ['shade', 'body']);
      // Ionenschleier: zwei gegeneinander wandernde Schwaden je Feld, addiert
      c.globalCompositeOperation = 'lighter';
      for (const q of s.veils) {
        if (!this.sees(q.x, q.y, q.r * 1.6)) continue;
        mist.forEach((im, i) => {
          if (!im) return;
          const D = q.r * (2.9 + 0.12 * Math.sin(this.t * 0.4 + q.seed + i * 2)), h = (D * im.height) / im.width;
          c.save(); c.translate(q.x, q.y); c.rotate(q.seed + (i ? -1 : 1) * this.t * 0.03 + i * 1.9); c.globalAlpha = i ? 0.34 : 0.42; c.drawImage(im, -D / 2, -h / 2, D, h); c.restore();
        });
      }
      c.globalCompositeOperation = 'source-over';
      c.restore();
    };
    if (!drawBelow(ctx, bg)) bg(ctx);
    ctx.save();
    const calm = document.documentElement.classList.contains('calm'), sh = calm ? 0 : this.shake;
    ctx.translate(this.w / 2 + (calm ? 0 : this.kickX) + (Math.random() - 0.5) * 13 * sh, this.h / 2 + (calm ? 0 : this.kickY) + (Math.random() - 0.5) * 13 * sh);
    ctx.scale(this.zoom, this.zoom); ctx.translate(-this.camX, -this.camY);
    const world = ctx.getTransform(), hullEnd = this.beginHull(ctx);
    if (hullEnd && this.hullCv) { const m = this.hullCv.getContext('2d')!, f = this.hullCv.width / ctx.canvas.width; m.setTransform(world.a * f, world.b * f, world.c * f, world.d * f, world.e * f, world.f * f); for (const w of wrecks) drawWreck(m, w, LIGHT, WZ, ['body']); }
    for (const w of wrecks) drawWreck(ctx, w, LIGHT, WZ, ['fx']);
    for (const w of this.halves) drawWreck(ctx, w, LIGHT, this.zoom);
    for (const q of this.plates) { ctx.save(); ctx.globalAlpha = Math.min(1, (26 - q.t) / 4); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.drawImage(q.cv, -q.w / 2, -q.h / 2, q.w, q.h); ctx.restore(); }
    this.drawField(ctx, t);
    this.drawTorps(ctx, t); this.drawLanes(ctx, t); this.drawTube(ctx, t);
    this.drawShip(ctx, 'e', t); this.drawWings(ctx, t); if (s.ally) this.drawShip(ctx, 'a', t); this.drawPods(ctx, t); this.drawShip(ctx, 'p', t);
    hullEnd?.();
    // Bögen und Blitze gehören auf den Rumpf, nicht darunter
    this.drawArcs(ctx, t); this.drawParts(ctx, t); drawTricks(ctx, s, t, this.looks.p, (q) => partAt(s, q));
    if (s.on('feuerleitung') && !s.over) { ctx.save(); ctx.translate(s.e.x, s.e.y); ctx.rotate(t * 0.8); ctx.strokeStyle = rgba(SPECIAL.feuerleitung.color, 0.85); ctx.lineWidth = 2.5; const q = s.e.hl * 1.12; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, q, i * 1.571 - 0.28, i * 1.571 + 0.28); ctx.stroke(); } ctx.restore(); }
    if (!s.over) { this.drawShields(ctx, 'e', t); if (s.ally) this.drawShields(ctx, 'a', t); if (!s.wreck) this.drawShields(ctx, 'p', t); this.drawWarning(ctx, t); this.drawAim(ctx); this.drawOrders(ctx, t); }
    const lay = this.layers(ctx);
    if (!lay) { this.fx.draw(ctx); this.drawBolts2D(ctx); }
    ctx.restore();
    if (lay) {
      lay.fx.render(this.fx.list, world, ctx.canvas.width, ctx.canvas.height, { lights: { emit: this.emitBuf, n: this.lights(ctx.canvas.width) }, hull: hullEnd ? this.hullCv : null, bolts: this.bolts(), time: this.t, glow: camSettings().glow });
      ctx = lay.hud;
      ctx.setTransform(screen);
    }
    this.drawHud(ctx, t);
  }

  private sees(x: number, y: number, m: number): boolean { const [a, b] = this.toScreen(x, y), r = m * this.zoom; return a > -r && b > -r && a < this.w + r && b < this.h + r; }

  /** alle Bilder ab hier zusätzlich in eine kleine Rumpfmaske zeichnen (für das Licht auf den Schiffen) */
  private beginHull(ctx: CanvasRenderingContext2D): (() => void) | null {
    if (typeof document === 'undefined' || !fxGL()) return null;
    const cv = (this.hullCv ??= document.createElement('canvas')), f = Math.min(1, this.w / ctx.canvas.width), W = Math.ceil(ctx.canvas.width * f), H = Math.ceil(ctx.canvas.height * f);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const m = cv.getContext('2d')!;
    m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.clearRect(0, 0, W, H);
    const orig = ctx.drawImage, self = ctx as unknown as { drawImage: (...a: unknown[]) => void };
    self.drawImage = (...a: unknown[]) => {
      (orig as (...a: unknown[]) => void).apply(ctx, a);
      if (ctx.globalCompositeOperation !== 'source-over' || ctx.globalAlpha < 0.25) return;
      const q = ctx.getTransform();
      m.setTransform(q.a * f, q.b * f, q.c * f, q.d * f, q.e * f, q.f * f); m.globalAlpha = ctx.globalAlpha;
      (m.drawImage as (...a: unknown[]) => void).apply(m, a);
    };
    return () => { delete (self as { drawImage?: unknown }).drawImage; };
  }

  private drawShip(ctx: CanvasRenderingContext2D, who: Who, t: number): void {
    const s = this.ship(who), l = this.looks[who], S = s.size, img = l.img;
    if (l.hidden || !this.sees(s.x, s.y, S)) return;
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.ang + Math.PI / 2);
    // stiller Antrieb: das Schiff ist nur noch ein dunkler Umriss
    if (who === 'p' && this.sim.on('stille')) ctx.globalAlpha *= 0.42 + 0.06 * Math.sin(t * 9);
    const dead = (who !== 'a' && this.sim.outcome === (who === 'p' ? 'verloren' : 'zerstoert')) || (who === 'e' && this.sim.mode === 'ergeben'), eng = alive(s, 'antrieb');
    // Düsen des Gegners nach dem Ausfall: stottern, verlöschen; kurz vor dem Notantrieb zünden sie einzeln
    const since = this.t - this.deadT, cough = who === 'e' && !eng && this.deadT >= 0 ? (since < 1 ? (1 - since) * Math.abs(Math.sin(t * 41)) : this.sim.spare > 0 && this.sim.spare < 9 && Math.sin(t * 3.1) * Math.sin(t * 17) > 0.45 ? 0.55 : 0) : null;
    const pw = dead ? 0 : cough !== null ? cough : (who === 'p' && this.sim.on('nachbrenner') ? 1.7 : 1) * s.push * (eng ? 1 : 0.35 + 0.35 * Math.max(0, Math.sin(t * 23) * Math.sin(t * 7.3)));
    if (pw > 0.03) for (const [i, x] of l.engines.xs.entries()) if (!(sysOf(s, 'antrieb')?.parts.length === l.engines.xs.length && l.engines.xs.length > 1 && sysOf(s, 'antrieb').parts[i].hp <= 0)) drawJet(ctx, x * S, l.engines.y * S, S * (who === 'p' ? 0.042 : 0.024), S * 0.42, l.engines.color, pw, t, x * 40 + (who === 'p' ? 0 : 5));
    let im: CanvasImageSource | null = null;
    if (img && img.complete && img.naturalWidth) {
      im = l.sheet ? l.sheet.pick(S * Math.hypot(ctx.getTransform().a, ctx.getTransform().b)) : img;
      ctx.drawImage(im, -S / 2, -S / 2, S, S);
    } else { ctx.strokeStyle = who === 'p' ? TEAL : STEEL; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, s.hw, s.hl, 0, 0, Math.PI * 2); ctx.stroke(); }
    this.drawTurrets(ctx, who, s, im);
    ctx.restore();
    // sie hat aufgegeben: Positionslichter blinken im Wechsel
    if (who === 'e' && this.sim.mode === 'ergeben') for (const k of [-1, 1]) { const [x, y] = toWorld(s, s.hl * 0.1, k * s.hw), a = Math.max(0, Math.sin(t * 5 + (k > 0 ? Math.PI : 0))); ctx.fillStyle = `rgba(255,245,225,${0.9 * a})`; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill(); }
  }

  /** Geleitjäger, im selben Maßstab wie alle anderen Schiffe */
  private drawWings(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim;
    for (const w of s.wings) {
      const W = w.W, spr = enemySprite(W.art, W.side ?? this.foe.side), big = W.m > 80;
      if (!this.sees(w.x, w.y, w.size)) continue;
      ctx.save(); ctx.translate(w.x, w.y);
      // in der Kurve legt er sich auf die Seite
      const bank = 1 - (big ? 0 : 0.28) * Math.abs(Math.sin(wrap(Math.atan2(w.vy, w.vx) - w.ang)));
      ctx.rotate(w.ang + Math.PI / 2); ctx.scale(bank, 1);
      const S = w.size;
      if (spr) for (const x of spr.engines.xs) drawJet(ctx, x * S, spr.engines.y * S, S * (big ? 0.024 : 0.05), S * (big ? 0.4 : 0.7), spr.engines.color, 0.9, t, w.seed * 40 + x * 9);
      if (spr?.img.complete && spr.img.naturalWidth) ctx.drawImage(spr.img, -S / 2, -S / 2, S, S); else { ctx.fillStyle = STEEL; ctx.beginPath(); ctx.moveTo(0, -S / 2); ctx.lineTo(S / 3, S / 2); ctx.lineTo(-S / 3, S / 2); ctx.closePath(); ctx.fill(); }
      if (W.tur) for (const m of w.mounts ?? newMounts(W.tur)) this.drawMount(ctx, W.side ?? this.foe.side, S, m);
      ctx.restore();
      if (w.wind >= 0 && !s.over) { const k = clamp(1 - w.wind / 1.25, 0, 1); const T = (w.mounts ?? []).filter((m) => m.def.fix || bears(w, m.def, w.aim)); T.forEach((m, i) => { const [x, y] = muzzle(w, m.def, mountAng(w, m), 0.5), b = (m.def.fix ? mountAng(w, m) : w.aim) + (i - (T.length - 1) / 2) * (m.def.fix ? 0.09 : 0.13); ctx.strokeStyle = rgba(w.wind < 0.35 ? RED : AMBER, 0.15 + 0.4 * k); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * 560, y + Math.sin(b) * 560); ctx.stroke(); }); }
      if (w.hp < w.max) { const b = big ? 70 : 26; ctx.fillStyle = 'rgba(6,14,22,0.7)'; ctx.fillRect(w.x - b / 2, w.y - S * 0.75, b, 3); ctx.fillStyle = this.foe.shield; ctx.fillRect(w.x - b / 2, w.y - S * 0.75, (b * Math.max(0, w.hp)) / w.max, 3); }
    }
  }

  private drawTurrets(ctx: CanvasRenderingContext2D, who: Who, s: DuelShip, hull: CanvasImageSource | null): void {
    const S = s.size;
    if (who === 'p') {
      this.drawWingBarrels(ctx, s, hull);
      this.sim.me.tur.forEach(({ u, v, g, big, wing, belly }, i) => {
        if (wing || belly) return; // Bauchtürme liegen unter dem Rumpf
        const ts = turretSprite(this.gear.tur[g], this.sim.me.art);
        if (!ts || !ts.img.complete || !ts.img.naturalWidth) return;
        const w = (S * this.sim.me.turD * (big ? 1.75 : 1)) / ts.d, dead = !this.sim.mine(i);
        ctx.save(); ctx.translate(u * S, v * S); ctx.rotate(dead ? 0.6 + i : this.sim.tur[i].ang - s.ang);
        ctx.drawImage(ts.img, -ts.px * w, -ts.py * w + this.tRec[i] * S * 0.007, w, w);
        if (dead) this.sootDisc(ctx, S * 0.05);
        ctx.restore();
      });
      return;
    }
    const G = who === 'a' && this.allyF ? this.allyF : this.foe;
    this.sim.mounts[who].forEach((m) => this.drawMount(ctx, G.side, S, m, who === 'e' ? !this.sim.up(m.def) : !alive(s, m.def.sys)));
  }
  /** Türme in der Bordwand wie im Welleneinsatz: erst die Rohre, darüber noch einmal der Rumpf bis zur Bordkante aus dem Schiffsbild */
  private drawWingBarrels(ctx: CanvasRenderingContext2D, s: DuelShip, hull: CanvasImageSource | null): void {
    const S = s.size, L = S * ROHR.len, T = this.sim.me.tur.flatMap((q, i) => (q.wing ? [{ q, i, wing: q.wing }] : []));
    if (!T.length || !hull) return;
    const cover = (pts: [number, number][], d = 0) => { ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(x * S + d * 0.7, y * S + d) : ctx.moveTo(x * S + d * 0.7, y * S + d))); ctx.closePath(); };
    for (const { q, i, wing } of T) {
      const im = projectileSprite(LTURRETS[this.gear.tur[q.g] as keyof typeof LTURRETS]?.barrel ?? LTURRETS.boson.barrel), dead = !this.sim.mine(i), rel = dead ? Math.sign(q.u) * 0.9 : wrap(this.sim.tur[i].ang - s.ang), back = dead ? 0 : this.tRec[i] * L * 0.14;
      if (!im?.complete || !im.naturalWidth) continue;
      const w = ((L * im.naturalWidth) / im.naturalHeight) * ROHR.wide, y0 = -L * (1 - ROHR.root);
      ctx.save(); ctx.translate(q.u * S, q.v * S); ctx.rotate(rel); ctx.translate(0, back);
      // Schatten aufs tiefere Deck, dann der Schatten der Plattenkante nur auf dem Rohr
      ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 4; ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 3; ctx.drawImage(im, -w / 2, y0, w, L); ctx.shadowColor = 'transparent';
      ctx.beginPath(); ctx.rect(-w / 2, y0, w, L); ctx.clip(); ctx.translate(0, -back); ctx.rotate(-rel); ctx.translate(-q.u * S, -q.v * S);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; for (const d of [S * 0.009, S * 0.018]) { cover(wing.cover, d); ctx.fill(); }
      if (dead) { ctx.fillStyle = 'rgba(8,6,5,0.6)'; ctx.fillRect(-S, -S, S * 2, S * 2); }
      ctx.restore();
    }
    for (const { wing } of T) { ctx.save(); cover(wing.cover); ctx.clip(); ctx.drawImage(hull, -S / 2, -S / 2, S, S); ctx.restore(); }
  }
  /** Turm auf seinem Sockel, gedreht wie im Gefecht, mit Rückstoß entlang des Rohrs */
  private drawMount(ctx: CanvasRenderingContext2D, side: 'pirat' | 'xenon' | 'heg' | 'khaak', S: number, m: Mount, dead = false): void {
    const d = m.def, A = ARMS[d.arm], spr = A.sprite ? enemySprite(A.sprite, side) : null; if (!spr || !spr.img.complete || !spr.img.naturalWidth) return;
    const w = d.r * S * A.scale;
    ctx.save(); ctx.translate(d.u * S, d.v * S); ctx.rotate(dead ? m.rel + 0.45 : m.rel); if (dead) { this.sootDisc(ctx, d.r * S * 1.5); ctx.globalAlpha = 0.6; } ctx.drawImage(spr.img, -w / 2, -w / 2 - spr.oy * w + (dead ? 0 : m.rec * w * 0.045), w, w); if (d.arm === 'xl' && !dead) this.xlGlow(ctx, w, spr.oy, m.rec); if (dead) { ctx.globalAlpha = 1; this.sootDisc(ctx, d.r * S * 0.85); } ctx.restore();
  }
  /** Drillingstürme: das Licht wächst beim Laden in den Rohren und flackert kurz vor dem Schuss */
  private xlGlow(ctx: CanvasRenderingContext2D, w: number, oy: number, rec: number): void {
    const a = this.sim.act, k = a?.kind === 'haupt' ? (a.run ? Math.max(0, 1 - a.run) : clamp(a.t / a.dur, 0, 1)) : 0, im = projectileSprite('heg-turm-xl-glow');
    if ((k <= 0.02 && rec <= 0.02) || !im?.complete || !im.naturalWidth) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(k * k * (k > 0.8 ? 0.8 + 0.2 * Math.sin(this.t * 60) : 1) + rec * 0.6, 0, 1);
    for (let i = 0; i < (k > 0.6 ? 2 : 1); i++) ctx.drawImage(im, -w / 2, -w / 2 - oy * w, w, w);
    ctx.restore();
  }
  private sootDisc(ctx: CanvasRenderingContext2D, r: number): void {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(6,4,4,0.85)'); g.addColorStop(0.6, 'rgba(8,6,5,0.6)'); g.addColorStop(1, 'rgba(8,6,5,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  }

  /** Sprungtor, Tanker, Minen und Geschützturm der besonderen Ausgangslagen */
  private drawField(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, pic = (name: string, x: number, y: number, size: number, rot: number) => { const im = projectileSprite(name); if (!im || !im.complete || !im.naturalWidth) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(im, -size / 2, -size / 2, size, size); ctx.restore(); };
    const G = s.gate ?? (s.through ? this.gateAt : null);
    if (s.gate) this.gateAt = s.gate;
    if (G && this.sees(G.x, G.y, 420)) pic('sprungtor-ki', G.x, G.y, 620, t * 0.04);
    const T = s.tanker;
    if (T && this.sees(T.x, T.y, 260)) {
      if (T.v < 6) {
        // zwei Tankschläuche; sie reißen mit dem Alarm ab
        for (const k of [-40, 34]) { const [x, y] = toWorld(s.e, k, -s.e.hw * 0.7); for (const [w, c] of [[7, '#1b2025'], [4, '#5a6068']] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 14, y - 26, T.x + k - 16, T.y + 46, T.x + k, T.y + 18); ctx.stroke(); } }
      }
      pic('frachter-m-ki', T.x, T.y, 250, T.ang + Math.PI / 2);
    }
    for (const m of s.mines) if (this.sees(m.x, m.y, 60)) {
      if (m.fuse > 0) { ctx.fillStyle = `rgba(255,70,50,${0.1 + 0.1 * Math.sin(t * 40)})`; ctx.beginPath(); ctx.arc(m.x, m.y, 135, 0, 7); ctx.fill(); }
      pic('mine-ki', m.x, m.y, 54, m.seed * 6 + t * 0.3 * (m.seed > 0.5 ? 1 : -1));
    }
    const spr = enemySprite('turret-splitter', 'heg');
    for (const f of s.forts) {
      if (!this.sees(f.x, f.y, 90)) continue;
      // Sockel: aus dem Rumpf geschnittene Platte mit drei Ankern
      ctx.save(); ctx.translate(f.x, f.y);
      for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i * 2.094 + 0.4); ctx.fillStyle = '#262c33'; ctx.fillRect(8, -5, 42, 10); ctx.fillStyle = '#4b545e'; ctx.fillRect(10, -3, 38, 3); ctx.fillStyle = '#7f8b97'; ctx.fillRect(44, -7, 8, 14); ctx.restore(); }
      const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, 34); g.addColorStop(0, '#7b8692'); g.addColorStop(0.7, '#444d57'); g.addColorStop(1, '#20262c'); ctx.fillStyle = g; ctx.beginPath(); for (let i = 0; i < 8; i++) ctx.lineTo(Math.cos(i * 0.785 + 0.39) * 32, Math.sin(i * 0.785 + 0.39) * 32); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(10,14,18,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      if (spr && spr.img.complete && spr.img.naturalWidth) { const w = 22 * spr.scale; ctx.save(); ctx.rotate(f.hp > 0 ? f.ang + Math.PI / 2 : f.ang + 2.2); ctx.drawImage(spr.img, -w / 2, -w / 2 - spr.oy * w, w, w); ctx.restore(); }
      if (f.hp <= 0) this.sootDisc(ctx, 40);
      ctx.restore();
      if (f.hp > 0 && f.wind > 0 && !s.over) { const k = 1 - f.wind / 0.95; for (const d of [-0.15, -0.05, 0.05, 0.15]) { ctx.strokeStyle = `rgba(255,${Math.round(190 - 120 * k)},120,${0.15 + 0.45 * k})`; ctx.lineWidth = 1.6; ctx.beginPath(); { const [mx, my] = muzzle({ x: f.x, y: f.y, ang: 0, size: 1 }, { u: 0, v: 0, r: 22, arm: 'zwilling' }, f.ang, d < -0.1 || (d > 0 && d < 0.1) ? 0 : 1); ctx.moveTo(mx, my); } ctx.lineTo(f.x + Math.cos(f.ang + d) * 560, f.y + Math.sin(f.ang + d) * 560); ctx.stroke(); } }
      if (f.hp > 0 && f.hp < f.max) { ctx.fillStyle = 'rgba(6,14,22,0.7)'; ctx.fillRect(f.x - 26, f.y - 52, 52, 5); ctx.fillStyle = this.foe.shield; ctx.fillRect(f.x - 26, f.y - 52, (52 * f.hp) / f.max, 5); }
    }
  }
  /** Rettungskapseln und Kisten: Ring mit Restzeit, am Bildrand ein Pfeil; dazu der Frachter, der sich dazwischenschiebt */
  private drawPods(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, f = s.friend;
    if (f) {
      const im = projectileSprite('frachter-m-ki');
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang + Math.PI / 2); drawJet(ctx, 0, 112, 7, 70, '#ffb070', 0.9, t, 3); if (im?.complete && im.naturalWidth) ctx.drawImage(im, -125, -125, 250, 250); else { ctx.fillStyle = '#5a6068'; ctx.fillRect(-36, -110, 72, 220); } ctx.restore();
      ctx.fillStyle = 'rgba(6,14,22,0.7)'; ctx.fillRect(f.x - 45, f.y - 74, 90, 4); ctx.fillStyle = '#9fd8a0'; ctx.fillRect(f.x - 45, f.y - 74, (90 * Math.max(0, f.hp)) / f.max, 4);
    }
    for (const q of s.pods) {
      const im = q.crate ? projectileSprite('split-lager-container-ki') : null, r = 24;
      ctx.save(); ctx.translate(q.x, q.y);
      ctx.strokeStyle = 'rgba(120,150,160,0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.strokeStyle = q.crate ? AMBER : q.t < 8 ? RED : TEAL; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, 0, r, -1.571, -1.571 + (6.283 * Math.max(0, q.t)) / q.max); ctx.stroke();
      ctx.rotate(t * 0.5 + q.max); 
      if (im?.complete && im.naturalWidth) ctx.drawImage(im, -14, -14, 28, 28);
      else { const g = ctx.createLinearGradient(-7, 0, 7, 0); g.addColorStop(0, '#5a6570'); g.addColorStop(0.4, '#dfe8ee'); g.addColorStop(1, '#4a545e'); ctx.fillStyle = q.crate ? '#7a5a34' : g; ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(8, -8, 7, 4); ctx.lineTo(9, 11); ctx.lineTo(-9, 11); ctx.lineTo(-7, 4); ctx.quadraticCurveTo(-8, -8, 0, -13); ctx.fill(); ctx.fillStyle = '#ff7a4a'; ctx.fillRect(-7, 2, 14, 3); ctx.fillStyle = '#7fe0ff'; ctx.beginPath(); ctx.arc(0, -4, 2.6, 0, 7); ctx.fill(); }
      ctx.restore();
    }
  }
  private crisisAt: [number, number] = [0, 0];
  private way: number | undefined;
  private gateAt: { x: number; y: number } | null = null;

  /**
   * Türme und Module am Rumpf: Zustand nur, solange dort gerade eingeschlagen wird oder das Teil das Ziel ist; wird eins geflickt,
   * schließt sich ein Bogen um die Stelle. Sonst bleibt der Blick auf das Schiff frei
   */
  private drawParts(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, z = 1 / this.zoom;
    if (s.over || s.mode === 'tot' || s.mode === 'ergeben') return;
    ctx.save(); ctx.lineCap = 'round';
    for (const who of ['e', 'p'] as const) {
      if ((who === 'p' && s.wreck) || this.looks[who].hidden) continue;
      const q = this.ship(who), r0 = clamp(q.hw * 0.2, 7 * z, 26);
      for (const p of q.sys.flatMap((k) => k.parts)) {
        const [x, y] = this.at(q, p.u - 0.5, p.v - 0.5), fresh = clamp(1.4 - (s.t - p.hit) * 0.7, 0, 1), r = Math.max(9 * z, r0 * (p.tur < 0 ? 1.2 : p.max > 900 ? 1.5 : 0.9));
        if (!this.sees(x, y, 40)) continue;
        if (p.hp > 0) {
          const f = p.hp / p.max; if (who === 'p' || f > 0.995 || fresh <= 0) continue;
          ctx.lineWidth = 2.4 * z; ctx.strokeStyle = `rgba(5,14,22,${0.55 * fresh})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke();
          ctx.strokeStyle = rgba(f < 0.35 ? RED : '#ffd9a0', 0.95 * fresh); ctx.beginPath(); ctx.arc(x, y, r, -1.571, -1.571 + 6.283 * f); ctx.stroke();
        } else if (p.work && p.repMax > 0) {
          const k = 1 - p.rep / p.repMax; ctx.lineWidth = 1.6 * z; ctx.setLineDash([3 * z, 4 * z]); ctx.strokeStyle = rgba(who === 'p' ? TEAL : AMBER, 0.3); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
          ctx.strokeStyle = rgba(who === 'p' ? TEAL : AMBER, 0.75 + 0.2 * Math.sin(t * 6)); ctx.lineWidth = 2.2 * z; ctx.beginPath(); ctx.arc(x, y, r, -1.571, -1.571 + 6.283 * k); ctx.stroke();
          // Schweißlicht
          if (this.rnd() < 0.16) { this.fx.add({ x: x + (this.rnd() - 0.5) * r, y: y + (this.rnd() - 0.5) * r, vx: q.vx, vy: q.vy, kind: 'flash', color: '#cfe8ff', size: 5 + this.rnd() * 5, max: 0.08 }); this.fx.add({ x, y, vx: q.vx + (this.rnd() - 0.5) * 90, vy: q.vy + (this.rnd() - 0.5) * 90, kind: 'spark', color: '#dff0ff', size: 1.3, max: 0.35 }); }
        }
      }
    }
    ctx.restore();
  }
  /** Treibt sie, sind neben ihrem Rumpf die beiden Enterbereiche markiert: hell, wo die Seite offen ist; bernstein bei zu viel Fahrt */
  private drawLanes(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, { p, e } = s;
    if (!s.open || !s.mayBoard || !s.adrift) return;
    const near = clamp(2 - Math.hypot(p.x - e.x, p.y - e.y) / (330 + e.hl), 0, 1) * clamp((this.t - this.deadT - 0.9) * 1.5, 0, 1);
    if (near <= 0) return;
    const L = s.lane, z = 1 / this.zoom, at = s.inLane, end = s.spare > 0 && s.spare < 10 ? 0.45 + 0.55 * Math.abs(Math.sin(t * (9 - s.spare * 0.5))) : 1;
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.ang); ctx.lineCap = 'round';
    for (const side of [1, 3] as const) {
      const sd = side === 1 ? 1 : -1, open = e.shield[side] <= 0, inside = at === side, ok = inside && open && !s.tooFast, r0 = (e.hw + 10) * sd, r1 = (L.r1 + p.hw * 0.4) * sd, y = Math.min(r0, r1), h = Math.abs(r1 - r0);
      const col = !open ? RED : inside && s.tooFast ? AMBER : TEAL, a = near * end * (open ? (ok ? 0.95 : 0.7) : 0.3);
      if (open) { ctx.fillStyle = rgba(col, near * end * (ok ? 0.2 + 0.06 * Math.sin(t * 7) : 0.07)); ctx.beginPath(); ctx.roundRect(-L.f, y, L.f * 2, h, 12); ctx.fill(); }
      // nur die vier Ecken: der Blick auf Schiff und Schüsse bleibt frei
      ctx.strokeStyle = rgba(col, a); ctx.lineWidth = (ok ? 3 : 2) * z;
      const k = Math.min(22, h * 0.4);
      for (const fx of [-1, 1]) for (const fy of [0, 1]) { const cx = fx * L.f, cy = y + fy * h, dy = fy ? -k : k; ctx.beginPath(); ctx.moveTo(cx - fx * k, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy); ctx.stroke(); }
    }
    ctx.restore();
  }
  /** zerstörter Antrieb: Lichtbögen über dem Heck, bis der Notantrieb zündet */
  private drawArcs(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, e = s.e, l = this.looks.e, q = e.sys.find((o) => o.id === 'antrieb');
    if (!q || q.hp > 0 || l.hidden || s.mode === 'tot' || !this.sees(e.x, e.y, e.size)) return;
    const since = this.t - this.deadT, n = since < 1.5 ? 6 : 2, seed = Math.floor(t * 16), h = (k: number) => { const v = Math.sin(seed * 12.99 + k * 78.23) * 43758.55; return v - Math.floor(v); };
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      if (since > 1.5 && h(i * 7) < 0.45) continue;
      let [x, y] = this.at(e, q.u - 0.5 + (h(i + 1) - 0.5) * 0.2, q.v - 0.5 - h(i + 2) * 0.1); const [x2, y2] = this.at(e, q.u - 0.5 + (h(i + 3) - 0.5) * 0.34, q.v - 0.5 + (h(i + 4) - 0.6) * 0.3);
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 1; k <= 5; k++) { const w = k < 5 ? e.size * 0.035 : 0; x += (x2 - x) / (6 - k); y += (y2 - y) / (6 - k); ctx.lineTo(x + (h(i * 9 + k) - 0.5) * w, y + (h(i * 5 + k + 40) - 0.5) * w); }
      ctx.strokeStyle = 'rgba(120,180,255,0.3)'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = 'rgba(232,244,255,0.95)'; ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.restore();
  }
  private deadT = -9;
  /** Ihr Antrieb fliegt auseinander: drei Schläge entlang des Hecks, Düsenteile, Druckwelle; danach qualmt und blitzt es, solange sie treibt */
  private engineGone(x: number, y: number): void {
    const s = this.sim, e = s.e, K = this.ks('e'), R = this.rnd, bx = -Math.cos(e.ang), by = -Math.sin(e.ang);
    this.deadT = this.t; for (const q of sysOf(e, 'antrieb').parts) this.looks.e.burns.push({ u: q.u - 0.5, v: q.v - 0.5, s: 2.6, t: 0, p: q });
    for (const [o, r] of [[-0.09, 40], [0.09, 46], [0, 64]] as const) this.boomFx('e', x - by * e.size * o, y + bx * e.size * o, r * K, e.vx + bx * 40, e.vy + by * 40);
    for (const [size, max, col] of [[60, 0.55, '#fff0d0'], [72, 0.8, '#ff9a4a']] as const) this.fx.add({ x, y, vx: e.vx, vy: e.vy, kind: 'ring', color: col, size: size * K, max });
    for (let i = 0; i < 34; i++) { const a = e.ang + Math.PI + (R() - 0.5) * 2.4, v = 50 + R() * 260; this.fx.add({ x, y, vx: e.vx + Math.cos(a) * v, vy: e.vy + Math.sin(a) * v, kind: i % 4 === 0 ? 'chunk' : i % 4 === 1 ? 'ember' : 'spark', color: i % 4 === 0 ? '#5d626c' : '#ffb870', size: (i % 4 === 0 ? 4 + R() * 6 : 2) * K, max: 0.8 + R() * 1.6, drag: 0.7 }); }
    this.flare(x, y, 620 * K, '#ffb060', 0.7, 1.2); this.floats.push({ x: e.x, y: e.y - e.hw, t: -0.5, text: 'ANTRIEB ZERSTÖRT', col: '#ffd9a0' });
    this.shake = Math.max(this.shake, 0.75); sfx.explosion(3.4, this.pan(x)); sfx.zap(1, this.pan(x)); buzz(140);
  }

  /** Entersteg zwischen den Schiffen */
  private drawTube(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, b = s.board;
    if (!b) return;
    const sd = Math.sign(b.r), [x1, y1] = toWorld(s.e, b.f, sd * s.e.hw * 0.7), out = Math.hypot(s.p.x - x1, s.p.y - y1) || 1, x2 = x1 + ((s.p.x - x1) / out) * (out - s.p.hw * 0.6), y2 = y1 + ((s.p.y - y1) / out) * (out - s.p.hw * 0.6);
    ctx.save(); ctx.lineCap = 'butt';
    for (const [w, col] of [[15, '#20262c'], [11, '#4c5661'], [5, '#77838f']] as const) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    ctx.setLineDash([3, 6]); ctx.lineDashOffset = -t * 14; ctx.strokeStyle = 'rgba(255,214,140,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
    if (this.rnd() < 0.3) this.fx.add({ x: x1, y: y1, vx: (this.rnd() - 0.5) * 120, vy: (this.rnd() - 0.5) * 120, kind: 'spark', color: '#ffd9a0', size: 1.4, max: 0.3 });
  }

  private drawTorps(ctx: CanvasRenderingContext2D, t: number): void {
    const img = projectileSprite('heg-torpedo-ki');
    const rocket = projectileSprite('split-rakete-ki');
    for (const q of this.sim.fish) {
      if (q.t < 0) continue;
      const K = FISH[q.kind], S = K.size * this.fishK;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.ang + Math.PI / 2);
      drawJet(ctx, 0, S * 0.42, S * 0.085, S * 0.95, K.color, 1, t, q.x);
      if (rocket?.complete && rocket.naturalWidth) ctx.drawImage(rocket, -S / 2, -S / 2, S, S); else { ctx.fillStyle = '#7a2a20'; ctx.fillRect(-S * 0.08, -S * 0.45, S * 0.16, S * 0.9); }
      ctx.restore();
    }
    for (const q of this.sim.torps) {
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.ang + Math.PI / 2);
      const S = this.foe.pow > 1 ? 40 : 32;
      drawJet(ctx, 0, S * 0.46, S * 0.08, S * 0.8, '#7fe8ff', 1, t, q.x);
      if (img?.complete && img.naturalWidth) ctx.drawImage(img, -S / 2, -S / 2, S, S); else { ctx.fillStyle = STEEL; ctx.fillRect(-3, -20, 6, 40); }
      ctx.restore();
    }
  }

  /** Schildseiten: dünner Bogen je Seite, so kräftig wie der Schild noch ist; eine offene Seite glimmt rot gestrichelt */
  private drawShields(ctx: CanvasRenderingContext2D, who: Who, t: number): void {
    const s = this.ship(who), l = this.looks[who], S = s.size;
    if (!l.img?.complete || !l.img.naturalWidth || l.hidden || this.sim.mode === 'ergeben') return;
    const pts = hullContour(l.img), near = this.sim.open ? 1 : clamp(1.6 - Math.hypot(this.sim.p.x - this.sim.e.x, this.sim.p.y - this.sim.e.y) / 700, 0, 1);
    if (near <= 0) return;
    const kw = clamp(this.ks(who), 0.6, 1.4);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang + Math.PI / 2); ctx.lineCap = 'round';
    for (const side of [0, 1, 2, 3] as Side[]) {
      const f = s.shield[side] / s.shMax, open = f <= 0;
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= pts.length; i++) {
        const [u, v] = pts[i % pts.length], here = sideAt(s, -v * S, u * S) === side;
        if (here) { if (pen) ctx.lineTo(u * S * 1.05, v * S * 1.05); else ctx.moveTo(u * S * 1.05, v * S * 1.05); }
        pen = here;
      }
      if (open) { ctx.setLineDash([5, 8]); ctx.strokeStyle = rgba(RED, near * (s.down[side] < 2.5 ? 0.45 + 0.4 * Math.sin(t * 16) : 0.42)); ctx.lineWidth = 1.6; }
      else { ctx.setLineDash([]); ctx.strokeStyle = rgba(f < 0.35 ? AMBER : this.tint(who), near * (f < 0.35 ? 0.5 : 0.14 + 0.24 * f)); ctx.lineWidth = (0.9 + 1.3 * f) * kw; }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Ankündigung eines Angriffs: wohin er geht und wann er kommt (bernstein: noch in Bewegung, rot: steht fest) */
  private drawWarning(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, a = s.act, e = s.e;
    // Einschläge der Feuerwalze, die noch kommen: der Kreis schließt sich bis zum Aufschlag
    for (const q of s.shells) { const k = clamp(1 - q.t / (q.max + 0.9), 0, 1); ctx.save(); ctx.strokeStyle = rgba(RED, 0.35 + 0.5 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.stroke(); ctx.fillStyle = rgba(RED, 0.05 + 0.12 * k); ctx.beginPath(); ctx.arc(q.x, q.y, q.r * k, 0, 7); ctx.fill(); ctx.restore(); }
    // steht sie im Ionenschleier, stört er die eigene Peilung: keine Linien
    if (!a || a.run || s.veilAt(e.x, e.y)) return;
    const k = clamp(a.t / a.dur, 0, 1), col = a.locked ? RED : AMBER, al = (0.16 + 0.4 * k) * (a.locked ? 0.8 + 0.2 * Math.sin(t * 40) : 1);
    ctx.save(); ctx.lineCap = 'round';
    // Finte: die Zielhilfe flackert unruhig
    if (a.feint && s.intel) ctx.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(t * 27) * Math.sin(t * 11));
    if (a.kind === 'speer') {
      // je eine Linie von den äußeren Mündungen
      const gs = this.foe.guns, mz = (d: number) => { const g = gs.reduce((q, w) => (w[0] * d > q[0] * d ? w : q)); return toWorld(e, e.size * g[1], e.size * g[0]); }, [x, y] = toWorld(e, e.size * gs[0][1], 0), sp = 0.2 * (1 - k) + 0.012;
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = a.locked ? 2.4 : 1.4;
      for (const d of [-1, 1]) { const [mx, my] = mz(d); ctx.beginPath(); ctx.moveTo(mx, my); const b = a.aim + d * sp; ctx.lineTo(mx + Math.cos(b) * 760, my + Math.sin(b) * 760); ctx.stroke(); }
      // sie hält vor: dorthin gehen die letzten zwei Rohre
      if (a.guess && s.intel) for (const w of [0, 1]) { const b = s.guessAng(a, w, x, y); ctx.setLineDash([9, 8]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * 760, y + Math.sin(b) * 760); ctx.stroke(); }
    } else if (a.kind === 'breitseite') {
      // jeder Turm zeigt den Abschnitt, den er gleich abstreicht, ab seiner eigenen Mündung
      const R = 190 + 330 * k;
      for (const [i, q] of s.planFan(a, 0)) {
        if (!q.length) continue;
        const m = s.mounts.e[i], [x, y] = muzzle(e, m.def, mountAng(e, m), 0.5), lo = q[0] - 0.06, hi = q[q.length - 1] + 0.18, g = ctx.createRadialGradient(x, y, 10, x, y, R);
        g.addColorStop(0, rgba(col, al * 0.42)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, lo, hi); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = rgba(col, al); ctx.lineWidth = a.locked ? 2 : 1.2; ctx.setLineDash([10, 10]); for (const b of [lo, hi]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R); ctx.stroke(); }
      }
    } else if (a.kind === 'strahl' || a.kind === 'schere') {
      const [x, y] = toWorld(e, e.hl * 0.7, 0), L = 660;
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = a.locked ? 2.4 : 1.4;
      if (a.kind === 'strahl') { for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, y); const b = a.aim + d * (0.14 * (1 - k) + 0.02); ctx.lineTo(x + Math.cos(b) * L, y + Math.sin(b) * L); ctx.stroke(); } }
      else {
        // zwei Strahlen, die sich schließen: der Fächer dazwischen wird gleich überstrichen
        ctx.fillStyle = rgba(col, al * 0.16); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, L * 0.8, a.aim - 0.86, a.aim + 0.86); ctx.closePath(); ctx.fill();
        for (const d of [-0.86, 0.86]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a.aim + d) * L, y + Math.sin(a.aim + d) * L); ctx.stroke(); }
      }
    } else if (a.kind === 'haupt') {
      // je Turm eine Bahn bis zu ihrem Punkt; die Punkte liegen auf dem Kurs und wandern mit, bis sie feststehen
      for (const q of s.mainAim(a)) {
        const c = Math.cos(q.ang), n = Math.sin(q.ang), W = 20 + 26 * (1 - k), L = Math.hypot(q.tx - q.x, q.ty - q.y) + 260, g = ctx.createLinearGradient(q.x, q.y, q.x + c * L, q.y + n * L);
        g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.25, rgba(col, al * 0.3)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(q.x - n * W, q.y + c * W); ctx.lineTo(q.x + n * W, q.y - c * W); ctx.lineTo(q.x + c * L + n * W, q.y + n * L - c * W); ctx.lineTo(q.x + c * L - n * W, q.y + n * L + c * W); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = rgba(col, al * 1.3); ctx.lineWidth = a.locked ? 2.6 : 1.5; const r = 44 - 14 * k;
        for (let i = 0; i < 4; i++) { const w = i * 1.571 + (a.locked ? 0.785 : t * 0.9); ctx.beginPath(); ctx.arc(q.tx, q.ty, r, w - 0.42, w + 0.42); ctx.stroke(); }
      }
    } else if (a.kind === 'start') {
      // Decklichter laufen zu den Buchten, aus denen gleich gestartet wird
      const sd = Math.sin(Math.atan2(s.prey.y - e.y, s.prey.x - e.x) - e.ang) >= 0 ? 1 : -1;
      for (const [u, v] of this.foe.deck?.bays ?? []) if (u * sd > 0) for (let i = 0; i < 5; i++) { const o = u * (0.35 + 0.16 * i), [x, y] = toWorld(e, -v * e.size, o * e.size), on = Math.max(0, Math.sin(t * 9 - i * 1.1)); ctx.fillStyle = rgba(AMBER, 0.25 + 0.7 * on * k); ctx.beginPath(); ctx.arc(x, y, 3.2 + 1.6 * on, 0, 7); ctx.fill(); }
    } else if (a.kind === 'walze') {
      // Ziffernblatt aus Kreisen auf dem Kurs: wandert mit, bis es steht
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = a.locked ? 2.2 : 1.3; ctx.setLineDash(a.locked ? [] : [7, 9]);
      for (const [x, y] of walzeAt(a.at ? a : { aim: a.aim }, [s.prey.x, s.prey.y])) { ctx.beginPath(); ctx.arc(x, y, WALZE_R * (0.55 + 0.45 * k), 0, 7); ctx.stroke(); }
    } else if (a.kind === 'rammen') {
      const [x, y] = toWorld(e, e.hl, 0), c = Math.cos(a.aim), n = Math.sin(a.aim), L = 620, W = e.hw * 1.3;
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = a.locked ? 2.4 : 1.4;
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x - n * W * d, y + c * W * d); ctx.lineTo(x - n * W * d + c * L, y + c * W * d + n * L); ctx.stroke(); }
      // Pfeile laufen den Rammkurs entlang
      for (let i = 0; i < 5; i++) { const q = ((i / 5 + t * 0.6) % 1) * L, f = Math.sin((q / L) * Math.PI); ctx.strokeStyle = rgba(col, al * f); ctx.beginPath(); ctx.moveTo(x + c * q - n * W * 0.6, y + n * q + c * W * 0.6); ctx.lineTo(x + c * (q + 16), y + n * (q + 16)); ctx.lineTo(x + c * q + n * W * 0.6, y + n * q - c * W * 0.6); ctx.stroke(); }
    }
    ctx.restore();
  }

  /** eigene Ziellinie: nur solange man dreht oder lädt */
  private drawAim(ctx: CanvasRenderingContext2D): void {
    const s = this.sim, p = s.flag, on = !!this.R || (this.pc && this.mouseDown) || s.charge > 0;
    if (!on || s.mode === 'ergeben') return;
    const [x, y] = toWorld(p, p.hl + 10, 0), c = Math.cos(p.ang), n = Math.sin(p.ang), L = 560, full = s.charge >= 1, col = full ? '#ffe0a0' : s.reload > 0 ? '#9ab0b8' : AMBER;
    // Vorhaltepunkt des Ziels, das der Schusslinie am nächsten liegt: nur ein Zeichen, gezogen wird kaum noch
    { const q = s.aims().reduce((a, b) => (Math.abs(wrap(b.a - p.ang)) < Math.abs(wrap(a.a - p.ang)) ? b : a), s.aims()[0]), z = 1 / this.zoom, o = q ? Math.abs(wrap(q.a - p.ang)) : 9; if (q && o < 0.4) { const hot = o < 0.04, r = (q.small ? 7 : 9) * z; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(0.785); ctx.strokeStyle = rgba(hot ? '#eafff8' : AMBER, hot ? 0.95 : 0.55 * (1 - o / 0.45) + 0.1); ctx.lineWidth = 1.7 * z; ctx.strokeRect(-r / 2, -r / 2, r, r); ctx.restore(); } }
    const g = ctx.createLinearGradient(x, y, x + c * L, y + n * L);
    g.addColorStop(0, rgba(col, full ? 0.6 : 0.34)); g.addColorStop(1, rgba(col, 0));
    ctx.save(); ctx.strokeStyle = g; ctx.lineWidth = full ? 2 : 1.3; ctx.setLineDash(full ? [] : [12, 9]);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + c * L, y + n * L); ctx.stroke(); ctx.restore();
  }

  // ---------- Effekt-Ebene ----------

  private bolts(): { data: Float32Array; n: number } {
    const s = this.sim, t = this.t;
    let n = 0;
    const put = (x: number, y: number, ang: number, L: number, core: number, halo: number, kind: number, seed: number, color: string, a: number) => {
      if (a <= 0.01) return;
      if (this.boltBuf.length < (n + 1) * BOLT_STRIDE) { const b = new Float32Array(this.boltBuf.length * 2); b.set(this.boltBuf); this.boltBuf = b; }
      const [r, g, b] = rgbOf(color), i = n++ * BOLT_STRIDE;
      this.boltBuf.set([x, y, ang, L, core, halo, kind, seed, r, g, b, a], i);
    };
    const ez = this.bs('e');
    for (const b of s.bolts) {
      const a = Math.atan2(b.vy, b.vx);
      if (b.arm) { const A = ARMS[b.arm], z = clamp(0.85 / this.zoom, 1, 1.6) * (b.big ?? 1) * (b.ally ? (b.kind === 'speer' ? 0.95 : 0.85) : b.kind === 'speer' && this.foe.pow > 1 && b.arm !== 'gatling' ? 1.3 : 1); put(b.x, b.y, a, A.L * z, A.core * z, A.halo * z, A.form, b.seed, A.color, 1); }
      else if (b.kind === 'plasma') put(b.x, b.y, a, 40 * ez, 11 * ez, 10 * ez, 5, b.seed, this.foe.plasma, 1);
      else if (b.kind === 'speer') put(b.x, b.y, a, 74 * (b.ally ? 0.8 : ez), 5 * (b.ally ? 0.8 : ez), 9 * (b.ally ? 0.8 : ez), 0, b.seed, b.ally ? b.col! : this.foe.shot, 1);
      else if (b.kind === 'batterie') { const z = clamp(0.8 / this.zoom, 1, 1.6); put(b.x, b.y, a, 34 * z, 2.6 * z, 6 * z, 0, b.seed, this.foe.shot, 1); }
      else if (b.kind === 'jaeger') { const z = clamp(0.85 / this.zoom, 1, 1.7); put(b.x, b.y, a, 20 * z, 1.5 * z, 3.4 * z, 0, b.seed, this.foe.shot, 1); }
      else if (b.kind === 'turm') {
        // Formen wie im Welleneinsatz; weit herausgezoomt etwas kräftiger, damit sie auf dem Handy zu sehen bleiben
        const K = b.tid ? TURS[b.tid] : null, z = clamp(0.85 / this.zoom, 1, 1.7) * clamp(s.me.fx, 0.9, 1.25), col = b.col ?? '#ffffff';
        if (K?.look === 'ball') put(b.x, b.y, a, 30 * z, 7.5 * z, 7 * z, 5, b.seed, col, 1);
        else if (K?.look === 'granate') { put(b.x, b.y, a, 46 * z, 2.6 * z, 8 * z, 0, b.seed, col, 1); put(b.x, b.y, a, 0, 2.6 * z, 9 * z, 2, b.seed, '#fff0c8', 0.9); }
        else put(b.x, b.y, a, (K && K.n > 8 ? 30 : 42) * z, (K && K.n > 8 ? 2 : 2.7) * z, 5.4 * z, 0, b.seed, col, 1);
      }
      else {
        const W = GUNS[b.gun ?? 'puls'], F = this.bs('p') * (b.full ? 1.3 : 1) * (W.n <= 2 ? 1.7 : W.n > 8 ? 0.7 : 1);
        if (W.look === 'ball') put(b.x, b.y, a, 26 * F, 7.5 * F, 8 * F, 5, b.seed, W.color, 1);
        else if (W.look === 'flamme') put(b.x, b.y, a, 64 * F, 4.6 * F, 6 * F, 1, b.seed, W.color, 1);
        else if (W.look === 'splitter') put(b.x, b.y, a, 26, 2.6, 4, 0, b.seed, W.color, Math.min(1, 0.35 + (b.life / (b.l0 ?? 1)) * 0.9));
        else put(b.x, b.y, a, Math.min(170, 40 + W.v * 0.07) * F, 3.6 * F, 5.4 * F, 0, b.seed, W.color, 1);
      }
    }
    for (const q of s.pods) { const k = Math.max(0, Math.sin(t * (q.t < 8 ? 9 : 4))) ** 3; put(q.x, q.y, 0, 0, 3 + 3 * k, 14 + 16 * k, 2, 0.3, q.crate ? AMBER : '#ff5a48', 0.35 + 0.65 * k); }
    // Dauerstrahlen der Kha’ak: weißer Kern, violetter Mantel, flackert leicht
    for (const [i, q] of s.rays.entries()) { const L = Math.hypot(q.x2 - q.x, q.y2 - q.y), an = Math.atan2(q.y2 - q.y, q.x2 - q.x), fl = 0.85 + 0.15 * Math.sin(t * 61 + i * 2); put(q.x2, q.y2, an, L, 2.6 * fl, 10 * fl, 3, i * 0.3, this.foe.shield, 1); put(q.x2, q.y2, 0, 0, 6 * fl, 24 * fl, 2, 0.4, this.foe.shot, 0.9); put(q.x, q.y, 0, 0, 5, 18, 2, 0.4, this.foe.shield, 0.9); }
    // Zielort ihres Sprungs: dichter werdendes Flimmern
    if (s.blink) { const k = 1 - clamp(s.blink.t, 0, 1); put(s.blink.x, s.blink.y, 0, 0, 8, 40 + 50 * k, 4, (t * 0.7) % 1, this.foe.shield, 0.3 + 0.7 * k); put(s.blink.x, s.blink.y, 0, 0, 3 + 8 * k, 14 + 30 * k, 2, 0.3, '#f0dcff', 0.25 + 0.6 * k * Math.abs(Math.sin(t * 31))); }
    // Granaten der Feuerwalze im Anflug
    for (const q of s.shells) { if (q.i !== -1) continue; const k = 1 - q.t / q.max, x = q.x0 + (q.x - q.x0) * k, y = q.y0 + (q.y - q.y0) * k, z = 1 + 0.9 * Math.sin(k * Math.PI); put(x, y, Math.atan2(q.y - q.y0, q.x - q.x0), 46 * z, 4 * z, 11 * z, 0, 0.4, '#ffb050', 1); }
    // Lanzen und Strahlen: gleißend, dann schmaler werdend; Kettenblitz gezackt
    for (const r of this.rails) {
      if (r.t < 0) continue;
      if (r.glow) {
        // schwere Lanze wie im Welleneinsatz: gleißender Schuss, dann flackerndes, schmaler werdendes Nachglühen
        const q = r.t / r.max, env = (1 - q) ** 1.6, hot = Math.max(0, 1 - q / 0.18) ** 2, fl = 0.82 + 0.18 * Math.sin(r.seed + q * 38) * Math.sin(r.seed * 1.7 + q * 21);
        put(r.x2, r.y2, Math.atan2(r.y2 - r.y, r.x2 - r.x), Math.hypot(r.x2 - r.x, r.y2 - r.y), 1.2 + 3.5 * hot + 1.6 * env, 4 + 9 * hot + 4 * env, 3, r.seed, r.col, Math.min(1.4, (0.9 * env + 0.9 * hot) * fl));
        if (hot > 0.02) put(r.x2, r.y2, 0, 0, 5 + 10 * hot, 18 + 26 * hot, 2, 0.4, r.col, hot);
        continue;
      }
      const k = 1 - r.t / r.max, core = r.w * (0.35 + 0.65 * k), halo = r.w * 3.2 * (0.4 + 0.6 * k), al = Math.min(1, k * 1.3), L = Math.hypot(r.x2 - r.x, r.y2 - r.y), a = Math.atan2(r.y2 - r.y, r.x2 - r.x);
      if (!r.zack) { put(r.x2, r.y2, a, L, core, halo, 3, r.seed, r.col, al); continue; }
      const N = 9; let px = r.x, py = r.y;
      for (let i = 1; i <= N; i++) {
        const u = i / N, o = i < N ? Math.sin(r.seed * 13 + i * 7.3 + Math.floor(r.t * 40) * 3.1) * L * 0.045 : 0, qx = r.x + (r.x2 - r.x) * u - Math.sin(a) * o, qy = r.y + (r.y2 - r.y) * u + Math.cos(a) * o;
        put(qx, qy, Math.atan2(qy - py, qx - px), Math.hypot(qx - px, qy - py), core, halo, 3, i, r.col, al); px = qx; py = qy;
      }
    }
    for (const q of s.fish) if (q.t > 0) { const K = FISH[q.kind], z = K.size * this.fishK; put(q.x - Math.cos(q.ang) * z * 0.45, q.y - Math.sin(q.ang) * z * 0.45, q.ang, z * 1.1, z * 0.06, z * 0.16, 0, 0.4, K.color, 0.9); }
    // laden: Glut in den Rohren – eigene und gegnerische
    const p = s.p, e = s.e;
    if (s.charge > 0.05 && s.bridge === 'a' && s.ally) for (const [u, v] of s.ally.F.guns) { const q = s.ally.s, A = ARMS[s.ally.F.bow.arm], [x, y] = toWorld(q, v * q.size, u * q.size), k = s.charge; put(x, y, 0, 0, 1.5 + 4 * k, 5 + 11 * k, 2, u, A.color, 0.35 + 0.5 * k + (k >= 1 ? 0.15 * Math.sin(t * 30) : 0)); }
    else if (s.charge > 0.05) for (const u of s.me.slots[s.pair].us) { const [x, y] = toWorld(p, p.size * (0.51 - s.me.slots[s.pair].v), u * p.size), k = s.charge, z = s.me.fx; put(x, y, 0, 0, (1.5 + 3.5 * k) * z, (5 + 9 * k) * z, 2, u, GUNS[s.gun].color, 0.35 + 0.5 * k + (k >= 1 ? 0.15 * Math.sin(t * 30) : 0)); }
    const a = s.act;
    if (a && !a.run && !s.over) {
      const k = clamp(a.t / a.dur, 0, 1) * (a.feint && s.intel ? 0.3 + 0.7 * Math.max(0, Math.sin(t * 27) * Math.sin(t * 11)) : 1), col = a.locked ? '#ffb0a0' : this.foe.shot;
      if (a.kind === 'speer' || a.kind === 'strahl' || a.kind === 'schere') for (const [u, v] of this.foe.guns) { const [x, y] = toWorld(e, e.size * v, e.size * u); put(x, y, 0, 0, 1 + 4 * k, 4 + 12 * k, 2, u, col, 0.3 + 0.7 * k); }
      else if (a.kind === 'breitseite' || a.kind === 'walze') { const plan = a.kind === 'breitseite' ? s.planFan(a, 0) : null; s.mounts.e.forEach((m, i) => { if (!s.up(m.def) || (plan && !plan.get(i)?.length)) return; for (let q = 0; q < ARMS[m.def.arm].lat.length; q++) { const [x, y] = muzzle(e, m.def, mountAng(e, m), q); put(x, y, 0, 0, 1 + 2.6 * k, 4 + 8 * k, 2, i * 0.13 + q * 0.4, col, 0.3 + 0.7 * k); } }); }
      else if (a.kind === 'torpedo') for (const [d, v] of this.foe.tubes) { const [x, y] = toWorld(e, v * e.size, d * e.size); put(x, y, 0, 0, 2.4, 9, 2, d, '#ff7a5a', 0.4 + 0.5 * Math.max(0, Math.sin(t * 14))); }
      else for (const x0 of this.looks.e.engines.xs) { const [x, y] = toWorld(e, -this.looks.e.engines.y * e.size, x0 * e.size); put(x, y, 0, 0, 3 + 7 * k, 10 + 26 * k, 2, x0, '#9fe8ff', 0.4 + 0.6 * k); }
    }
    // Ionenschleier: wandernde, schwache Entladungen im Inneren
    for (const q of s.veils) for (let i = 0; i < 4; i++) {
      const p0 = t * 0.35 + q.seed + i * 1.7, k = Math.max(0, Math.sin(t * (1.3 + i * 0.4) + q.seed * 3 + i * 2)) ** 3, a0 = p0 * 1.3 + i * 1.57;
      if (k > 0.02) put(q.x + Math.cos(a0) * q.r * 0.5, q.y + Math.sin(a0 * 1.1) * q.r * 0.5, 0, 0, 10, q.r * 0.42, 4, (q.seed + i) % 1, '#a79cff', 0.5 * k);
    }
    // Minen blinken, ausgelöste flackern; der Geschützturm lädt sichtbar; Licht im Sprungtor
    for (const m of s.mines) { const k = m.fuse > 0 ? 0.6 + 0.4 * Math.sin(t * 60) : Math.max(0, Math.sin(t * 2.6 + m.seed * 20)) ** 6; if (k > 0.03) put(m.x, m.y, 0, 0, m.fuse > 0 ? 6 : 2.4, m.fuse > 0 ? 26 : 12, 2, m.seed, '#ff4a38', 0.9 * k); }
    for (const f of s.forts) if (f.hp > 0 && f.wind > 0) { const k = 1 - f.wind / 0.95; put(f.x + Math.cos(f.ang) * 40, f.y + Math.sin(f.ang) * 40, 0, 0, 2 + 5 * k, 6 + 14 * k, 2, 0.4, this.foe.plasma, 0.4 + 0.6 * k); }
    { const G = s.gate ?? (s.through ? this.gateAt : null); if (G) for (let i = 0; i < 3; i++) put(G.x, G.y, 0, 0, 40, 190 - i * 40, 4, (t * 0.1 + i * 0.3) % 1, i ? '#7fd8ff' : '#d8f6ff', 0.4 + 0.15 * Math.sin(t * 2 + i)); }
    for (const q of this.ions) { const [x, y] = this.at(e, q.dx, q.dy), k = Math.min(1, q.t / 0.3) * Math.min(1, (2.5 - q.t) / 0.8); put(x, y, 0, 0, 0, 46, 4, (q.dx * 7 + 9) % 1, ION, 0.7 * k); }
    // ausgesetzte Systeme knistern
    if (s.mode !== 'kalt') for (const q of e.sys) if (q.off > 0 && q.hp > 0) { const [x, y] = this.at(e, q.u - 0.5, q.v - 0.5); put(x, y, 0, 0, 6, 26, 4, q.v, ION, 0.55 + 0.35 * Math.sin(t * 21 + q.u * 40)); }
    // Sprungantrieb lädt: Schein um das Schiff, Funken schlagen über
    if (s.jump > 0 && !s.over) { const k = s.jump; put(e.x, e.y, 0, 0, 5 + 16 * k, 30 + 50 * k, 2, 0.3, '#9fc8ff', 0.15 + 0.5 * k); }
    // Schild leuchtet nur dort auf, wo er getroffen wird
    for (const who of ['p', 'e', 'a'] as const) {
      const l = this.looks[who], q = this.ship(who);
      if (!l.hits.length || !l.img || l.hidden || (who === 'a' && !s.ally)) continue;
      const pts = hullContour(l.img);
      for (let i = 0; i < pts.length; i++) {
        const [u, v] = pts[i], [u2, v2] = pts[(i + 1) % pts.length];
        let k = 0;
        for (const h of l.hits) k = Math.max(k, (1 - h.t / 0.6) ** 1.6 * Math.max(0, 1 - Math.hypot(u - h.u, v - h.v) / 0.2));
        if (k < 0.03) continue;
        const [x1, y1] = this.at(q, u * 1.05, v * 1.05), [x2, y2] = this.at(q, u2 * 1.05, v2 * 1.05);
        put(x2, y2, Math.atan2(y2 - y1, x2 - x1), Math.hypot(x2 - x1, y2 - y1), 0.5 + 1.1 * k, 2 + 5 * k, 3, i * 0.1, this.tint(who), k * 0.85);
      }
    }
    return { data: this.boltBuf, n };
  }

  /** Lichter, die Rümpfe anstrahlen (Gerätepixel) */
  private lights(cw: number): number {
    const k = cw / this.w, z = this.zoom * k;
    let n = 0;
    const emit = (x: number, y: number, r: number, color: string, I: number) => {
      if (I <= 0.01) return;
      if (this.emitBuf.length < (n + 1) * 7) { const b = new Float32Array(this.emitBuf.length * 2); b.set(this.emitBuf); this.emitBuf = b; }
      const [sx, sy] = this.toScreen(x, y), [cr, cg, cb] = rgbOf(color);
      this.emitBuf.set([sx * k, sy * k, r * z * 1.6, cr, cg, cb, I], n++ * 7);
    };
    for (const b of this.sim.bolts) emit(b.x, b.y, b.kind === 'jaeger' ? 70 : b.kind === 'batterie' ? 110 : 170, b.col ?? '#8fb4ff', b.kind === 'turm' ? 0.3 : 0.36);
    for (const q of this.sim.torps) emit(q.x, q.y, 170, '#7fe8ff', 0.3);
    for (const q of this.sim.fish) emit(q.x, q.y, q.kind === 'torpedo' ? 190 : 110, FISH[q.kind].color, 0.3);
    for (const f of this.flares) emit(f.x, f.y, f.r, f.color, 0.8 * f.k * (1 - f.t / f.max) ** 1.4);
    for (const who of ['p', 'e', 'a'] as const) { const l = this.looks[who], s = this.ship(who); if (!l.hidden && (who !== 'a' || this.sim.ally)) for (const b of l.burns) { const [x, y] = this.at(s, b.u, b.v); emit(x, y, 80, '#ff8a3a', 0.16 * b.s * (0.7 + 0.3 * Math.sin(this.t * 17 + b.u * 90))); } }
    return n;
  }

  private drawBolts2D(ctx: CanvasRenderingContext2D): void {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const b of this.sim.bolts) {
      const v = Math.hypot(b.vx, b.vy), L = b.kind === 'plasma' ? 8 : 44, col = b.from === 'p' ? '#ff9040' : '#9fc0ff';
      for (const [w, a] of [[b.kind === 'plasma' ? 22 : 11, 0.3], [b.kind === 'plasma' ? 12 : 4, 0.95]] as const) { ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - (b.vx / v) * L, b.y - (b.vy / v) * L); ctx.stroke(); }
    }
    ctx.restore();
  }

  // ---------- Anzeige ----------

  private drawHud(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim;
    this.btns = [];
    if (this.film) { this.drawFilm(ctx, t); return; }
    if (s.over) this.drawBars(ctx, clamp(s.endT * 1.6, 0, 1));
    if (this.red > 0.01) {
      const g = ctx.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.42, this.w / 2, this.h / 2, Math.hypot(this.w, this.h) * 0.56);
      g.addColorStop(0, 'rgba(160,20,10,0)'); g.addColorStop(1, `rgba(170,24,12,${0.5 * this.red})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, this.w, this.h);
    }
    if (!s.over) {
      this.drawPlate(ctx); this.drawPointer(ctx); this.drawAllyCard(ctx, t); this.drawFloats(ctx); this.drawOwn(ctx, t); this.drawCrisis(ctx, t); this.drawEnergy(ctx); this.drawSticks(ctx, t);
    }
    if (!this.cmd?.strokes.length) { if (!s.over) this.drawHelmet(ctx, t); this.drawRadio(ctx, t); }
    this.drawCmdHud(ctx, t);
  }

  /** Gegner: Name, Hülle und was er gerade tut */
  private drawPlate(ctx: CanvasRenderingContext2D): void {
    const s = this.sim, e = s.e;
    if (s.mode === 'anflug' && !s.open) return;
    const W = Math.min(190, this.w * 0.5), x = this.w / 2 - W / 2, y = this.topBar + (this.quer ? -30 : 12), f = clamp(e.hull / e.hullMax, 0, 1), a = s.act;
    ctx.save(); ctx.textAlign = 'center';
    // vor dem hellen Sprungtor braucht die Anzeige einen dunklen Grund
    if (s.gate || s.through) { ctx.fillStyle = 'rgba(4,10,16,0.62)'; ctx.beginPath(); ctx.roundRect(x - 16, y - 8, W + 32, 76, 10); ctx.fill(); }
    ctx.font = `700 13px ${FONT}`; ctx.fillStyle = 'rgba(214,226,246,0.92)'; ctx.fillText(this.past.lost ? `${this.foe.plate} · RUMPF ${this.past.lost + 1}` : this.foe.plate, this.w / 2, y + 10);
    // Geleit: ein Winkel je Jäger neben dem Namen
    { let px = x + W + 4; for (const w of s.wings) { const k = w.W.kind === 'jaeger' ? 1 : w.W.kind === 'bomber' ? 1.3 : 1.75, py = y + 6; px += 5.6 * k; ctx.fillStyle = w.W.kind === 'boot' && w.wind >= 0 ? AMBER : this.foe.shield; ctx.beginPath(); ctx.moveTo(px, py - 5 * k); ctx.lineTo(px + 4.5 * k, py + 5 * k); ctx.lineTo(px, py + 2.4 * k); ctx.lineTo(px - 4.5 * k, py + 5 * k); ctx.closePath(); ctx.fill(); px += 5.6 * k; } }
    ctx.fillStyle = 'rgba(6,14,22,0.6)'; ctx.fillRect(x, y + 17, W, 6);
    ctx.fillStyle = f < 0.3 ? RED : STEEL; ctx.fillRect(x, y + 17, W * f, 6);
    ctx.strokeStyle = 'rgba(169,200,255,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, y + 16.5, W + 1, 7);
    const P = e.sys.flatMap((q) => q.parts), gunsAll = P.filter((q) => q.tur >= 0), gunsOut = gunsAll.filter((q) => q.hp <= 0), mods = new Map<string, number>(); for (const q of P) if (q.tur < 0 && q.hp <= 0) mods.set(q.name, (mods.get(q.name) ?? 0) + 1);
    const plural = (n: string, k: number) => (k < 2 ? n : `${k} ${n === 'Triebwerk' ? 'Triebwerke' : n === 'Startbucht' ? 'Startbuchten' : n === 'Schildgenerator' ? 'Generatoren' : n}`);
    const out = [...[...mods].map(([n, k]) => plural(n, k)), ...(gunsOut.length ? [`${gunsOut.length} von ${gunsAll.length} Türmen`] : [])], off = e.sys.filter((q) => q.hp > 0 && q.off > 0).map((q) => `${s.part(q.id)} ${Math.ceil(q.off)} s`), bd = s.board;
    let line = '', col = 'rgba(200,214,232,0.75)';
    if (bd) { line = `${bd.who.name}: ${bd.goal === 'daten' ? this.foe.loot.name : GOALS.find((q) => q.id === bd.goal)!.name} ${Math.round((bd.t / bd.dur) * 100)} % · ${bd.men} von ${bd.start}`; col = bd.men < 6 ? AMBER : TEAL; }
    else if (s.gate) {
      const km = Math.hypot(s.gate.x - e.x, s.gate.y - e.y) / 1000, dr = sysOf(e, 'antrieb');
      line = `Tor in ${km.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km · Antrieb ${Math.max(0, Math.round((100 * dr.hp) / dr.max))} %${dr.off > 0 ? ' · steht' : ''}`; col = km < 2.2 ? RED : AMBER;
    } else if (s.mode === 'kalt') { line = s.open ? `Alarm! Systeme laufen in ${Math.ceil(s.cold)} s` : 'hat dich nicht bemerkt'; col = s.open ? AMBER : TEAL; }
    else if (s.mode === 'warte') line = s.forts.some((f) => f.hp > 0) ? 'wartet hinter Minen und Geschützturm' : 'wartet hinter den Minen';
    else if (s.jump > 0) { line = `Sprungantrieb ${Math.round(s.jump * 100)} %`; col = AMBER; }
    else if (a && !a.run) { line = s.mark === 'a' && s.ally ? `${a.locked ? 'feuert auf' : 'zielt auf'} die ${s.ally.name}` : a.locked ? 'AUSWEICHEN!' : s.intel ? ACT_NAME[a.kind] : 'bereitet einen Angriff vor'; col = a.locked ? RED : AMBER; }
    else if (off.length > 2) { line = `alles lahmgelegt, Antrieb noch ${Math.ceil(Math.max(...e.sys.map((q) => q.off)))} s`; col = FISH.stoer.color; } else if (off.length) { line = `lahmgelegt: ${off.join(', ')}`; col = ION; }
    else if (s.mode === 'taumeln') { line = 'aus dem Tritt'; col = TEAL; } else if (s.mode === 'loesen') line = 'löst sich, lädt Schilde'; else if (s.mode === 'ergeben') { line = 'hat das Feuer eingestellt'; col = TEAL; } else if (s.pincer) { line = 'in der Zange, Schilde laden kaum'; col = TEAL; } else if (s.adrift && out.length && s.mayBoard) { line = s.spare > 0 ? `treibt · Notantrieb in ${Math.ceil(s.spare)} s` : 'treibt ohne Antrieb'; col = s.spare > 0 && s.spare < 10 ? RED : AMBER; } else if (out.length) line = `ausgefallen: ${out.join(', ')}${P.some((q) => q.work) ? ' · wird geflickt' : ''}`;
    ctx.font = `600 13px ${TEXT}`; ctx.fillStyle = col;
    if (line) { const w = ctx.measureText(line).width; if (w > this.w - 24) ctx.font = `600 ${Math.floor((13 * (this.w - 24)) / w)}px ${TEXT}`; ctx.fillText(line, this.w / 2, y + 40); }
    // Weg zum Tor: ihr Schiff rückt auf der Leiste vor, der Balken darunter ist ihr Antrieb
    if (s.gate) { const dr = sysOf(e, 'antrieb'), k = clamp(1 - Math.hypot(s.gate.x - e.x, s.gate.y - e.y) / Math.max(1, (this.way ??= Math.hypot(s.gate.x - e.x, s.gate.y - e.y))), 0, 1); ctx.fillStyle = 'rgba(6,14,22,0.6)'; ctx.fillRect(x, y + 48, W, 3); ctx.fillRect(x, y + 58, W, 4); ctx.fillStyle = '#7fd8ff'; ctx.fillRect(x, y + 48, W * k, 3); ctx.beginPath(); ctx.arc(x + W * k, y + 49.5, 4, 0, 7); ctx.fill(); ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + W, y + 49.5, 6, 0, 7); ctx.stroke(); ctx.fillStyle = AMBER; ctx.fillRect(x, y + 58, (W * Math.max(0, dr.hp)) / dr.max, 4); }
    // Restzeit bis zum Auslösen
    if (bd) { ctx.fillStyle = 'rgba(6,14,22,0.6)'; ctx.fillRect(this.w / 2 - 50, y + 46, 100, 3); ctx.fillStyle = TEAL; ctx.fillRect(this.w / 2 - 50, y + 46, (100 * bd.t) / bd.dur, 3); }
    if (a && !a.run) { const k = a.t / a.dur; ctx.fillStyle = 'rgba(6,14,22,0.6)'; ctx.fillRect(this.w / 2 - 50, y + 46, 100, 3); ctx.fillStyle = col; ctx.fillRect(this.w / 2 - 50, y + 46, 100 * (1 - k), 3); }
    ctx.restore();
  }

  /** Pfeil am Rand, wenn die Richtmaß außerhalb des Bilds steht */
  private drawPointer(ctx: CanvasRenderingContext2D): void {
    const s = this.sim, [x, y] = this.toScreen(s.e.x, s.e.y), y0 = this.topBar + (this.radio ? (this.small && !s.ask ? 116 : 172) : 66), y1 = this.h - this.stickR * 2 - 70;
    if (s.ask || (x > 10 && x < this.w - 10 && y > this.topBar && y < this.h)) return;
    const cx = this.w / 2, cy = (y0 + y1) / 2, a = Math.atan2(y - cy, x - cx), k = Math.min((this.w / 2 - 26) / Math.max(0.01, Math.abs(Math.cos(a))), (y1 - y0) / 2 / Math.max(0.01, Math.abs(Math.sin(a))));
    ctx.save(); ctx.translate(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
    ctx.font = `600 12px ${TEXT}`; ctx.textAlign = 'center'; ctx.fillStyle = STEEL;
    ctx.fillText(`${Math.round(Math.hypot(s.e.x - s.flag.x, s.e.y - s.flag.y))} m`, 0, 24);
    ctx.rotate(a); ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, 8); ctx.lineTo(-3, 0); ctx.lineTo(-7, -8); ctx.closePath(); ctx.fill(); ctx.restore();
  }

  /** Karte des Bundesgenossen am linken Rand: Gesicht, Hülle, Schild, Befehl; Antippen öffnet die Zeichenfläche */
  private drawAllyCard(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, a = s.ally; this.card = null;
    if (!a || s.ask) return;
    const q = this.quer, [lx, ly] = this.home('l'), W = 146, H = 50, x = this.safeL + 8, y = q ? this.topBar + 10 : ly - this.stickR - 50 - 34 - 24 - H, over = s.bridge === 'a', o = over ? s.p : a.s, P = H - 10, h = clamp(o.hull / o.hullMax, 0, 1), sh = o.shield.reduce((k, v) => k + Math.max(0, v), 0) / (4 * o.shMax), hot = s.lee || s.pincer, st = this.mateFace('steuer'), f: Face = over ? st.face : a.who ? this.mateFace(a.who.job).face : a.F.face, label = over ? s.me.name : a.name;
    void lx;
    ctx.save(); ctx.fillStyle = 'rgba(5,16,22,0.72)'; ctx.strokeStyle = rgba(h < 0.3 ? RED : TEAL, hot ? 0.95 : 0.45); ctx.lineWidth = hot ? 1.8 : 1.1; ctx.beginPath(); ctx.roundRect(x, y, W, H, 10); ctx.fill(); ctx.stroke();
    drawFace(ctx, f, x + 5, y + 5, P, { t, state: over ? st.state : a.who?.state });
    const tx = x + P + 12, bw = W - P - 20; ctx.textAlign = 'left'; ctx.font = `700 12px ${FONT}`; ctx.fillStyle = 'rgba(232,244,242,0.95)'; const nw = ctx.measureText(label).width; if (nw > bw) ctx.font = `700 ${(12 * bw) / nw}px ${FONT}`; ctx.fillText(label, tx, y + 15);
    for (const [k, v, col] of [[0, sh, TEAL], [1, h, h < 0.3 ? RED : '#cfe0ea']] as const) { ctx.fillStyle = 'rgba(120,150,160,0.25)'; ctx.fillRect(tx, y + 20 + k * 5, bw, 3); ctx.fillStyle = col; ctx.fillRect(tx, y + 20 + k * 5, bw * v, 3); }
    ctx.font = `600 12px ${TEXT}`; ctx.fillStyle = hot ? '#eafff8' : AMBER; ctx.fillText(over ? (s.wreck ? 'treibt' : s.pincer ? 'Zange!' : s.helm ? (s.helm.kind === 'kurs' ? 'fliegt Kurs' : 'umkreist ihn') : 'neben dir') : a.leave !== null ? 'setzt sich ab' : s.pincer ? 'Zange!' : s.lee ? 'Windschatten' : a.man ? MAN_LABEL[a.man.kind] : ALLY_ORDER[a.order].name, tx, y + 42); ctx.restore();
    this.card = { x, y, w: W, h: H };
    // Taste daneben: hinüber auf die andere Brücke
    if (!a.loan && !s.wreck && a.leave === null) {
      const bx = x + W + 6, bw2 = 42, ok = s.canSwitch, k = clamp(1 - s.bridgeCd / BRIDGE_CD, 0, 1);
      ctx.save(); ctx.fillStyle = 'rgba(5,16,22,0.78)'; ctx.strokeStyle = rgba(ok ? TEAL : '#7a868c', ok ? 0.85 : 0.45); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(bx, y, bw2, H, 10); ctx.fill(); ctx.stroke();
      if (k < 1) { ctx.fillStyle = rgba(TEAL, 0.16); ctx.beginPath(); ctx.roundRect(bx, y + H * (1 - k), bw2, H * k, 10); ctx.fill(); }
      ctx.strokeStyle = ok ? TEAL : 'rgba(160,178,186,0.7)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; orderIcon(ctx, 'bruecke', bx + bw2 / 2, y + 19, 11);
      ctx.textAlign = 'center'; ctx.font = `600 11.5px ${TEXT}`; ctx.fillStyle = ok ? '#dffff8' : 'rgba(180,198,204,0.8)'; ctx.fillText(s.bridgeCd > 0 ? `${Math.ceil(s.bridgeCd)} s` : 'Brücke', bx + bw2 / 2, y + 43); ctx.restore();
      this.btns.push({ x: bx, y, w: bw2, h: H, go: () => this.bridge() });
    }
    if (this.t - this.allyT < 2.8 && !this.radio) this.hint(ctx, ALLY_ORDER[a.order].text);
  }
  private allyT = -9;
  private drawFloats(ctx: CanvasRenderingContext2D): void {
    const B = this.banner; if (B) {
      const k = (this.t - B.t) / B.max, a = Math.min(1, k * 7, (1 - k) * 4), y = this.quer ? this.h * 0.4 : this.topBar + 178;
      if (k >= 1) this.banner = null; else if (a > 0) {
        ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.font = `700 25px ${FONT}`; const w = Math.min(this.w - 30, ctx.measureText(B.text).width + 50), g = ctx.createLinearGradient(this.w / 2 - w / 2, 0, this.w / 2 + w / 2, 0); g.addColorStop(0, 'rgba(4,10,16,0)'); g.addColorStop(0.5, 'rgba(4,10,16,0.8)'); g.addColorStop(1, 'rgba(4,10,16,0)');
        ctx.fillStyle = g; ctx.fillRect(this.w / 2 - w / 2, y - 27, w, 40); ctx.fillStyle = B.col; ctx.fillText(B.text, this.w / 2, y, this.w - 40); ctx.fillRect(this.w / 2 - 40 * Math.min(1, k * 5), y + 11, 80 * Math.min(1, k * 5), 2); ctx.restore();
      }
    }
    for (const q of this.floats) { const [x0, y] = this.toScreen(q.x, q.y), rim = q.text.length * 6 + 8, x = x0 > -40 && x0 < this.w + 40 ? clamp(x0, rim, this.w - rim) : x0, k = q.t / 1.3; ctx.save(); ctx.globalAlpha = Math.min(1, (1 - k) * 2.2); ctx.textAlign = 'center'; ctx.font = `700 ${15 + 5 * clamp(1 - q.t * 6, 0, 1)}px ${FONT}`; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(4,8,12,0.75)'; const X = clamp(x, 70, this.w - 70), Y = clamp(y - 24 - 26 * k, this.topBar + 90, this.h - 60); ctx.strokeText(q.text, X, Y); ctx.fillStyle = q.col; ctx.fillText(q.text, X, Y); ctx.restore(); }
    // Kapsel: im Bild Name und Restzeit daneben, außerhalb ein Pfeil am Rand
    for (const q of this.sim.pods) { const [x, y] = this.toScreen(q.x, q.y); if (x > 16 && x < this.w - 16 && y > this.topBar && y < this.h - 30) { ctx.save(); ctx.textAlign = 'center'; ctx.font = `700 13px ${TEXT}`; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,8,12,0.8)'; const n = `${q.crate ? 'Vorräte' : q.mate ? q.mate.name.split(' ')[0] : 'Kapsel'} ${Math.max(0, Math.ceil(q.t))} s`; ctx.strokeText(n, clamp(x, 50, this.w - 50), y + 34); ctx.fillStyle = q.crate ? AMBER : q.t < 8 ? RED : '#dffff8'; ctx.fillText(n, clamp(x, 50, this.w - 50), y + 34); ctx.restore(); continue; } const cx = this.w / 2, cy = this.h * 0.45, a = Math.atan2(y - cy, x - cx), k = Math.min((this.w / 2 - 34) / Math.max(0.01, Math.abs(Math.cos(a))), (this.h * 0.28) / Math.max(0.01, Math.abs(Math.sin(a)))), X = cx + Math.cos(a) * k, Y = cy + Math.sin(a) * k, col = q.crate ? AMBER : RED; ctx.save(); ctx.translate(X, Y); ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.font = `700 12px ${TEXT}`; ctx.fillText(`${q.crate ? 'Kiste' : 'Kapsel'} ${Math.ceil(q.t)} s`, 0, 24); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-7, 8); ctx.lineTo(-7, -8); ctx.closePath(); ctx.fill(); ctx.restore(); }
  }

  /** eigenes Schiff: Riss mit vier Schildseiten, Hülle in Prozent, nur ausgefallene Systeme werden bezeichnet */
  private drawOwn(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, p = s.flag, over = s.bridge === 'a' && !!s.ally, q = this.quer, R = q ? 30 : 36, x = q ? this.home('l')[0] + this.stickR + 50 : this.w / 2, y = q ? this.h - 62 : this.h - 142, img = over ? this.allyLookImg : this.looks.p.img, sc = img ? scheme(img) : null;
    ctx.save();
    ctx.fillStyle = 'rgba(4,12,18,0.4)'; ctx.beginPath(); ctx.arc(x, y, R + 5, 0, 7); ctx.fill();
    // frisch gewechselt: der Riss leuchtet auf
    { const k = 1 - (this.t - this.bridgeT) / 1.4; if (k > 0) { ctx.strokeStyle = rgba(TEAL, k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R + 9 + 16 * (1 - k), 0, 7); ctx.stroke(); } }
    if (sc) ctx.drawImage(sc, x - R * 0.92, y - R * 0.92, R * 1.84, R * 1.84);
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 2, f = p.shield[i] / p.shMax, blink = f <= 0 && Math.sin(t * 9) > 0;
      ctx.lineCap = 'butt'; ctx.lineWidth = 4.5; ctx.strokeStyle = f <= 0 ? rgba(RED, blink ? 0.75 : 0.35) : 'rgba(120,150,160,0.22)';
      ctx.beginPath(); ctx.arc(x, y, R + 2, a - 0.68, a + 0.68); ctx.stroke();
      if (f > 0) { ctx.strokeStyle = f < 0.35 ? AMBER : TEAL; ctx.beginPath(); ctx.arc(x, y, R + 2, a - 0.68 * f, a + 0.68 * f); ctx.stroke(); }
    }
    if (!over) for (const d of p.sys) if (d.hp <= 0) { ctx.strokeStyle = rgba(RED, 0.7 + 0.3 * Math.sin(t * 8)); ctx.lineWidth = 1.6; sysIcon(ctx, SYS_ICON[d.id], x + (d.u - 0.5) * R * 1.84, y + (d.v - 0.5) * R * 1.84, 6); }
    const h = Math.max(0, Math.ceil((p.hull / p.hullMax) * 100));
    ctx.textAlign = 'center'; ctx.font = `700 13px ${FONT}`; ctx.fillStyle = h < 30 ? RED : 'rgba(228,243,240,0.9)';
    ctx.fillText(`${h} %`, x, y + R + 21);
    // Besatzung: vier Punkte (Geschütze, Maschine, Steuer, Funk) – hohl: gerade nicht am Platz
    JOBS.forEach((j, i) => {
      const m = s.mate(j), px = x + [-44, -31, 31, 44][i], py = y + R + 16.5, col = m.state === 'tot' ? RED : m.state === 'verletzt' ? AMBER : TEAL;
      ctx.beginPath(); ctx.arc(px, py, 4, 0, 7); ctx.lineWidth = 1.4; ctx.strokeStyle = col; ctx.stroke();
      if (!m.away) { ctx.fillStyle = rgba(col, m.state === 'ok' ? 0.75 : 1); ctx.fill(); }
      if (m.state === 'tot') { ctx.strokeStyle = '#0a0f14'; ctx.beginPath(); ctx.moveTo(px - 2.5, py - 2.5); ctx.lineTo(px + 2.5, py + 2.5); ctx.stroke(); }
    });
    ctx.restore();
  }

  /** laufende Notlage: Name, Restzeit und Balken über dem Riss des eigenen Schiffs */
  private drawCrisis(ctx: CanvasRenderingContext2D, t: number): void {
    const c = this.sim.crisis;
    if (!c || this.sim.ask) return;
    const q = this.quer, x = q ? this.home('l')[0] + this.stickR + 50 : this.w / 2, y = q ? this.h - 112 : this.h - 196, left = Math.max(0, c.max - c.t), hot = c.how === 'frei' || c.how === 'ablass';
    const text = `${{ frei: c.id === 'feuer' ? 'Feuer an Bord' : 'Reaktor bläst', trupp: 'Löschtrupp', drossel: 'Reaktor gedrosselt', ablass: 'Druck: jetzt feuern!' }[c.how]} ${Math.ceil(left)} s`, col = hot ? RED : AMBER;
    ctx.save(); ctx.textAlign = 'center'; ctx.font = `700 13px ${TEXT}`;
    const W = ctx.measureText(text).width + 24;
    ctx.fillStyle = 'rgba(24,8,6,0.78)'; ctx.strokeStyle = rgba(col, hot ? 0.6 + 0.4 * Math.sin(t * 9) : 0.7); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x - W / 2, y - 14, W, 24, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9de'; ctx.fillText(text, x, y + 2);
    ctx.fillStyle = rgba(col, 0.9); ctx.fillRect(x - W / 2 + 8, y + 6, (W - 16) * (left / c.max), 2); ctx.restore();
  }

  private drawEnergy(ctx: CanvasRenderingContext2D): void {
    if (this.sim.wreck) return;
    const s = this.sim, q = this.quer, list: Energy[] = ['schild', 'waffen', 'antrieb'], g = q ? 42 : 36, r = q ? 17 : 15;
    list.forEach((e, i) => {
      // quer als Säule neben dem rechten Stick, damit die Mitte frei bleibt
      const x = q ? this.home('r')[0] - this.stickR - 40 : this.w / 2 + (i - 1) * g, y = q ? this.h - 44 - (2 - i) * g : this.h - 60, on = s.energy === e, col = e === 'schild' ? TEAL : e === 'waffen' ? AMBER : '#ff9a6a';
      ctx.save();
      ctx.fillStyle = on ? rgba(col, 0.26) : 'rgba(4,12,18,0.55)'; ctx.strokeStyle = rgba(col, on ? 0.95 : 0.4); ctx.lineWidth = on ? 2 : 1.2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = rgba(col, on ? 1 : 0.7); ctx.lineWidth = 1.6; sysIcon(ctx, e === 'schild' ? 'schild' : e === 'waffen' ? 'kern' : 'antrieb', x, y, r * 0.5);
      ctx.restore();
      this.btns.push({ x: x - g / 2, y: y - (q ? g / 2 : 22), w: g, h: q ? g : 44, go: () => this.setEnergy(e) });
    });
    ctx.save(); ctx.textAlign = 'center'; ctx.font = `600 11px ${TEXT}`; ctx.fillStyle = s.energy ? 'rgba(228,243,240,0.85)' : 'rgba(169,195,198,0.6)';
    ctx.fillText(s.energy ? `Energie: ${ENERGY_NAME[s.energy]}` : 'Energie', q ? this.home('r')[0] - this.stickR - 40 : this.w / 2, q ? this.h - 10 : this.h - 60 + r + 14); ctx.restore();
  }

  private drawSticks(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, R = this.stickR, [lx, ly] = this.home('l'), [rx, ry] = this.home('r'), up = R + (this.quer ? 38 : 50);
    if (!this.pc) {
      const al = stickSettings().alpha;
      ctx.save(); ctx.globalAlpha = al * (this.L ? 1 : 0.6); drawStick(ctx, this.L ?? { ox: lx, oy: ly, kx: 0, ky: 0 }, R, { color: '#3fe0c5', t, rings: [{ r: 0.12, dashed: true }] }); ctx.restore();
      ctx.save(); ctx.globalAlpha = al * (this.R ? 1 : 0.6);
      const j = this.R ?? { ox: rx, oy: ry, kx: 0, ky: 0 };
      drawStick(ctx, j, R, { color: '#3fe0c5', t, band: { from: this.ring, to: 1, color: '#ffb547', on: s.charge > 0 } });
      ctx.restore();
      // Ladung und Nachladen rund um den Stick; Strich bei der kleinsten Ladung, die feuert
      ctx.save(); ctx.lineCap = 'butt'; ctx.lineWidth = 5; const a0 = -Math.PI / 2;
      ctx.strokeStyle = 'rgba(120,150,160,0.2)'; ctx.beginPath(); ctx.arc(j.ox, j.oy, R + 7, 0, 7); ctx.stroke();
      if (s.reload > 0) { ctx.strokeStyle = 'rgba(150,176,186,0.55)'; ctx.beginPath(); ctx.arc(j.ox, j.oy, R + 7, a0, a0 + Math.PI * 2 * (1 - clamp(s.reload / s.reloadT(), 0, 1))); ctx.stroke(); }
      else if (s.charge > 0) { ctx.strokeStyle = s.charge >= 1 ? '#fff0c8' : s.charge < MIN_CHARGE ? 'rgba(255,181,71,0.5)' : '#ffb547'; ctx.beginPath(); ctx.arc(j.ox, j.oy, R + 7, a0, a0 + Math.PI * 2 * s.charge); ctx.stroke(); const m = a0 + Math.PI * 2 * MIN_CHARGE; ctx.strokeStyle = 'rgba(255,240,200,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(j.ox + Math.cos(m) * (R + 3), j.oy + Math.sin(m) * (R + 3)); ctx.lineTo(j.ox + Math.cos(m) * (R + 12), j.oy + Math.sin(m) * (R + 12)); ctx.stroke(); }
      ctx.restore();
    }
    // Ausweichstoß
    const bx = lx - (this.quer ? 0 : 14), by = ly - up, ready = 1 - clamp(s.flag.burstCd / s.dodgeCd, 0, 1), over = s.bridge === 'a' ? s.ally : null, hot = !!s.act?.locked;
    drawButton(ctx, bx, by, 25, ready, hot && ready >= 1 ? RED : TEAL, (x, y, q, col) => { ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; for (const d of [-0.55, 0.35]) { ctx.beginPath(); ctx.moveTo(x + (d - 0.35) * q, y - q * 0.75); ctx.lineTo(x + (d + 0.45) * q, y); ctx.lineTo(x + (d - 0.35) * q, y + q * 0.75); ctx.stroke(); } }, t);
    this.btns.push({ x: bx - 30, y: by - 30, w: 60, h: 60, go: () => this.dodge() });
    let told = false;
    // auf der Prise: ihre Bugwaffe und ihr Griff, mehr hat sie nicht
    if (over) told = this.drawPrizeBtns(ctx, over.id, rx, ry - up, t);
    // Waffe: Name des gewählten Bugpaars, Punkte für die drei Paare und den Torpedo
    else { const x = rx + (this.quer ? 0 : 14), y = ry - up, W = GUNS[s.gun];
      drawButton(ctx, x, y, 25, 1, W.color, (cx, cy, q, col) => gunIcon(ctx, W.icon, cx, cy, q, col), t);
      ctx.save(); ctx.textAlign = 'right'; ctx.font = `600 12px ${TEXT}`; ctx.fillStyle = rgba(W.color, 0.95); if (this.quer) ctx.fillText(W.short, x - 32, y + 4); else if (!this.hinting) ctx.fillText(W.short, x + 25, y - 34); ctx.restore();
      const n = s.gear.guns.length; for (let i = 0; i < n; i++) { ctx.fillStyle = i === s.pair ? W.color : 'rgba(150,170,180,0.4)'; ctx.beginPath(); ctx.arc(x + (i - (n - 1) / 2) * 9, y + 32, 2.4, 0, 7); ctx.fill(); }
      // nach dem Wechsel kurz: wofür sie taugt; ebenso, wenn sie gerade fehl am Platz ist
      const f = s.e.shield[facing(s.e, s.p.x, s.p.y)], shut = f > 60 && W.sh < 0.6, wide = f <= 0 && W.hu <= 0.8 && W.icon === 'schild', bad = s.open && (shut || wide);
      if (!s.ask && (this.t - this.gunT < 2.6 || (bad && s.charge > 0))) { told = true; this.hint(ctx, bad ? (shut ? `${W.short}: ihr Schild steht noch, erst die Seite öffnen` : `${W.short}: die Seite ist offen, eine andere Waffe richtet mehr an`) : `${W.name}: ${W.text}`); }
      this.btns.push({ x: x - 30, y: y - 30, w: 60, h: 60, go: () => this.swap() }); }
    // Raketen und Torpedos: am rechten Rand übereinander, mit Nachladering und Vorrat
    if (!over) { const x = rx + (this.quer ? 0 : 20), y0 = ry - up - (this.quer ? 60 : 70), step = this.quer ? 50 : 54;
      const X = SPECIAL[s.spc], torp = isTorp(s.spc);
      const list = [...(s.me.missiles ? [{ what: 'missile' as const, left: s.mis.left, cd: s.mis.cd, max: s.cdOf('missile'), K: FISH[this.gear.missile] }] : []), torp ? { what: 'torpedo' as const, left: s.torp.left, cd: s.torp.cd, max: s.cdOf('torpedo'), K: { ...FISH.torpedo, color: X.color } } : { what: 'torpedo' as const, left: -1, cd: s.spec.cd, max: s.specCd, K: { ...FISH.torpedo, color: X.color } }];
      list.forEach(({ what, K, ...q }, i) => {
        const y = y0 - i * step, own = what === 'torpedo' && !torp, ok = own || q.left > 0, r = what === 'torpedo' ? 22 : 20;
        // wer sich absetzt oder springen will: die Störrakete meldet sich
        const catchIt = !!K.jam && ok && q.cd <= 0 && (s.mode === 'loesen' || s.mode === 'flucht');
        if (catchIt) { const k = (t * 1.4) % 1; ctx.save(); ctx.strokeStyle = rgba(K.color, 1 - k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r + 2 + 14 * k, 0, 7); ctx.stroke(); ctx.restore(); if (!s.ask && !told) { told = true; this.hint(ctx, s.mode === 'flucht' ? 'Störrakete: bricht den Sprung ab' : 'Störrakete: hält fest, bevor die Schilde wieder stehen'); } }
        drawButton(ctx, x, y, r, ok ? 1 - clamp(q.cd / q.max, 0, 1) : 0, ok ? K.color : '#7a868c', (cx, cy, z, col) => (own ? specialIcon(ctx, s.spc, cx, cy, z, col) : rocketIcon(ctx, cx, cy, z, col, what === 'torpedo')), t);
        if (own && s.spec.t > 0) { ctx.save(); ctx.strokeStyle = K.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (s.spec.t / X.dur)); ctx.stroke(); ctx.restore(); }
        ctx.save(); ctx.textAlign = 'right'; ctx.font = `700 12px ${FONT}`; ctx.fillStyle = rgba(ok ? K.color : '#7a868c', 0.95);
        ctx.fillText(q.cd > 0 && ok ? `${Math.ceil(q.cd)} s` : own ? X.short : `${q.left}×`, x - r - 6, y + 4); ctx.restore();
        this.btns.push({ x: x - 26, y: y - step / 2, w: 52, h: step, go: () => this.launch(what) });
      }); }
    // Türme: Auftrag; gedämpft, wenn beide ausgefallen sind
    if (s.me.tur.length && !s.wreck) { const x = bx + 68, y = by - (this.quer ? 14 : 0), L = alive(s.p, 'turmL'), Q = alive(s.p, 'turmR'), col = L || Q ? '#ffd9a0' : '#7a868c';
      drawButton(ctx, x, y, 21, L || Q ? 1 : 0, col, (cx, cy, q, c) => {
        ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 2; ctx.lineCap = 'round';
        // Drehkranz mit Rohren, links und rechts nur, wenn der Turm noch läuft; darunter das Zeichen des Auftrags
        ctx.beginPath(); ctx.arc(cx, cy + q * 0.35, q * 0.5, 0, 7); ctx.stroke();
        for (const [ok, d] of [[L, -1], [Q, 1]] as const) if (ok) { ctx.beginPath(); ctx.moveTo(cx + d * q * 0.22, cy + q * 0.1); ctx.lineTo(cx + d * q * 0.22, cy - q * 0.95); ctx.stroke(); }
        if (s.order === 'abwehr') { ctx.beginPath(); ctx.arc(cx, cy + q * 0.35, 2.2, 0, 7); ctx.fill(); } else if (s.order === 'nieder') { ctx.beginPath(); ctx.moveTo(cx - q * 0.25, cy + q * 0.35); ctx.lineTo(cx + q * 0.25, cy + q * 0.35); ctx.stroke(); } else { ctx.beginPath(); ctx.moveTo(cx - q * 0.2, cy + q * 0.15); ctx.lineTo(cx + q * 0.2, cy + q * 0.55); ctx.moveTo(cx + q * 0.2, cy + q * 0.15); ctx.lineTo(cx - q * 0.2, cy + q * 0.55); ctx.stroke(); }
      }, t);
      ctx.save(); ctx.textAlign = 'left'; ctx.font = `600 12px ${TEXT}`; ctx.fillStyle = rgba(col, 0.9); if (this.quer || !this.hinting) ctx.fillText(`Türme: ${ORDER_NAME[s.order]}`, bx - 25, by - 34 - (this.quer ? 14 : 0)); ctx.restore();
      if (!s.ask && !told && this.t - this.orderT < 2.6) { told = true; this.hint(ctx, ORDER_TEXT[s.order]); }
      this.btns.push({ x: x - 26, y: y - 26, w: 52, h: 52, go: () => this.command() }); }
    // Entern: nur, wenn es gerade geht; in der Tastenreihe, damit das Schlachtfeld frei bleibt
    if (s.canBoard) {
      const W = this.quer ? 128 : 88, x = this.w / 2 - W / 2 + (this.quer ? 0 : 10), y = this.quer ? this.h - 58 : this.h - this.stickR * 2 - 104, a = 0.75 + 0.25 * Math.sin(t * 6);
      ctx.save(); ctx.fillStyle = 'rgba(8,30,32,0.88)'; ctx.strokeStyle = rgba(TEAL, a); ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x, y, W, 40, 10); ctx.fill(); ctx.stroke();
      ctx.textAlign = 'center'; ctx.font = `700 16px ${FONT}`; ctx.fillStyle = '#e6fff9'; ctx.fillText('ENTERN', x + W / 2, y + 26); ctx.restore();
      this.btns.push({ x, y: y - 4, w: W, h: 48, go: () => this.board() });
    }
    // Notreparatur: nur wenn etwas ausgefallen ist
    const br = s.broken;
    if (!over && (br || s.repairT >= 0)) {
      const x = rx + (this.quer ? 0 : 14) - 68, y = ry - up - (this.quer ? 14 : 0), k = s.repairT >= 0 ? s.repairT / s.repairDur : s.kits > 0 ? 1 : 0;
      drawButton(ctx, x, y, 25, k, s.repairT >= 0 ? TEAL : AMBER, (cx, cy, q, col) => { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - q * 0.7, cy + q * 0.7); ctx.lineTo(cx + q * 0.25, cy - q * 0.25); ctx.stroke(); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx + q * 0.45, cy - q * 0.45, q * 0.42, 0, Math.PI * 1.5); ctx.stroke(); }, t, s.kits);
      ctx.save(); ctx.textAlign = 'right'; ctx.font = `600 12px ${TEXT}`; ctx.fillStyle = 'rgba(228,243,240,0.85)';
      ctx.textAlign = 'center'; ctx.fillText(s.repairT >= 0 ? '…' : s.kits > 0 ? 'Flicken' : 'leer', x, y - 34); ctx.restore();
      this.btns.push({ x: x - 30, y: y - 30, w: 60, h: 60, go: () => this.fix() });
    }
    // Hinweis, bis die erste Salve draußen ist
    if (told) return;
    if (s.scene !== 'offen' && !s.over && s.t < 9 && !s.ask) { this.hint(ctx, { ruhe: s.open ? 'Alarm läuft: so viel anrichten, wie geht' : 'Erste Salve ganz voll laden, dann loslassen', falle: 'Türme auf Abwehr räumen Minen, du schießt den Geschützturm ab', tor: 'Aufs Heck zielen: Der Antrieb bremst sie, die Hülle ist egal', offen: '' }[s.scene]); return; }
    if (!s.ask && !s.stats.salvos && s.mode !== 'anflug' && !this.radio) this.hint(ctx, this.pc ? 'Linke Maustaste halten lädt die Salve, loslassen feuert' : 'Rechten Stick bis in den Ring: lädt. Loslassen: feuert');
    else if (!s.ask && s.act && !s.act.run && s.stats.salvos < 6 && !this.radio) this.hint(ctx, s.act.kind === 'strahl' ? 'Dauerstrahl: hinter ein Wrack, seitlich weg oder hart treffen, dann reißt er ab' : s.act.kind === 'schere' ? 'Schere: seitlich hinaus, bevor sich die Strahlen schließen' : s.act.kind === 'walze' ? 'Feuerwalze: quer aus den Kreisen herausfahren' : s.act.kind === 'torpedo' ? 'Torpedos: hinter ein Wrack, spät ausweichen oder abschießen' : 'Ausweichen, wenn die Linie rot wird – oder mit voller Salve unterbrechen');
    else if (!this.drew && !this.pc && !s.ask && !s.act && s.stats.salvos > 1 && !this.radio && this.canDraw && !this.cmd) this.hint(ctx, s.ally ? 'Zeichne ins Feld: Kreis um den Gegner, Linie für das Beuteschiff' : 'Streich vom eigenen Schiff ins Feld: Die Brücke fliegt den Kurs');
  }
  /** Tasten auf der Prise: Bugwaffe (nur Anzeige) und Griff */
  private drawPrizeBtns(ctx: CanvasRenderingContext2D, id: PrizeId, rx: number, y: number, t: number): boolean {
    const s = this.sim, a = s.ally!, D = BRIDGE[id], T = D.trick, A = ARMS[a.F.bow.arm], q = this.quer, x = rx + (q ? 0 : 14), y2 = y - (q ? 60 : 70), x2 = rx + (q ? 0 : 20);
    drawButton(ctx, x, y, 25, 1, A.color, (cx, cy, z, col) => gunIcon(ctx, a.F.bow.n > 8 ? 'schild' : 'huelle', cx, cy, z, col), t);
    drawButton(ctx, x2, y2, 22, 1 - clamp(a.trick / T.cd, 0, 1), T.color, (cx, cy, z, col) => { if (id === 'rate') rocketIcon(ctx, cx, cy, z, col, false); else if (id === 'richtmass') specialIcon(ctx, 'feuerleitung', cx, cy, z, col); else { ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; for (const d of [-0.6, 0, 0.6]) { ctx.beginPath(); ctx.moveTo(cx - z * 0.7, cy + d * z); ctx.lineTo(cx + z * 0.7, cy + d * z * 1.5); ctx.stroke(); } } }, t);
    if (id === 'richtmass' && s.survey > 0) { ctx.save(); ctx.strokeStyle = T.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x2, y2, 27, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (s.survey / T.dur)); ctx.stroke(); ctx.restore(); }
    ctx.save(); ctx.textAlign = 'right'; ctx.font = `600 12px ${TEXT}`; ctx.fillStyle = A.color; if (q) ctx.fillText(D.gun, x - 32, y + 4); else if (!this.hinting) ctx.fillText(D.gun, x + 25, y - 34);
    ctx.font = `700 12px ${FONT}`; ctx.fillStyle = T.color; ctx.fillText(a.trick > 0 ? `${Math.ceil(a.trick)} s` : T.short, x2 - 28, y2 + 4); ctx.restore();
    this.btns.push({ x: x - 30, y: y - 30, w: 60, h: 60, go: () => { this.gunT = this.t; } }, { x: x2 - 26, y: y2 - 27, w: 52, h: 54, go: () => this.launch('torpedo') });
    const k = this.t - this.bridgeT;
    if (!s.ask && !this.radio && k < 6) { this.hint(ctx, `${T.name}: ${T.text}`); return true; } if (!s.ask && this.t - this.gunT < 2.6) { this.hint(ctx, `${D.gun}: ${D.text}`); return true; }
    return false;
  }
  /** im Hochformat steht der Hinweis auf der Zeile der Tastennamen, sie weichen ihm solange */
  private hintAt = -1; private get hinting(): boolean { return this.t - this.hintAt < 0.06; }
  private hint(ctx: CanvasRenderingContext2D, text: string): void {
    if (this.cmd) return; this.hintAt = this.t;
    const y = this.quer ? this.h - 104 : this.h - this.stickR * 2 - 128;
    ctx.save(); ctx.textAlign = 'center'; ctx.font = `600 12px ${TEXT}`;
    const w = ctx.measureText(text).width; if (w > this.w - 40) ctx.font = `600 ${Math.max(10.5, (12 * (this.w - 40)) / w)}px ${TEXT}`;
    const W = Math.min(this.w - 16, ctx.measureText(text).width + 22);
    ctx.fillStyle = 'rgba(4,12,18,0.42)'; ctx.beginPath(); ctx.roundRect(this.w / 2 - W / 2, y - 14, W, 21, 7); ctx.fill();
    ctx.fillStyle = 'rgba(228,243,240,0.92)'; ctx.fillText(text, this.w / 2, y + 1); ctx.restore();
  }

  /** Gesicht zu einem Platz der Besatzung */
  private mateFace(job: Job): { face: Face; name: string; state: 'ok' | 'verletzt' | 'tot' } { const m = this.sim.mate(job); return { face: { id: slug(m.name), kind: 'split', color: JOB_COLOR[job] }, name: m.name, state: m.state }; }
  private drawBars(ctx: CanvasRenderingContext2D, k: number): void {
    if (k <= 0) return;
    const b = this.h * (this.quer ? 0.125 : 0.075) * k; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, this.w, b); ctx.fillRect(0, this.h - b, this.w, b);
  }
  /** Tafeln des Vorspanns: Name, Klasse und Gesicht des Gegners, dann das eigene Schiff mit der Besatzung */
  private drawFilm(ctx: CanvasRenderingContext2D, t: number): void {
    const F = this.film!, s = this.sim, q = this.quer, b = this.h * (q ? 0.125 : 0.075), L = this.safeL + 22, W = Math.min(this.w - 44, 520);
    ctx.save();
    // dunkler Verlauf, damit die Schrift vor jedem Rumpf steht
    const sh = Math.max(F.foeK, F.ownK);
    if (sh > 0) { const y0 = this.h * (q ? 0.35 : 0.52), g = ctx.createLinearGradient(0, y0, 0, this.h); g.addColorStop(0, 'rgba(2,5,9,0)'); g.addColorStop(1, `rgba(2,5,9,${0.9 * sh})`); ctx.fillStyle = g; ctx.fillRect(0, y0, this.w, this.h - y0); }
    this.drawBars(ctx, F.bars);
    const title = (name: string, col: string, k: number, y: number, lines: string[], room: number) => {
      ctx.globalAlpha = k; ctx.textAlign = 'left';
      let fs = q ? 34 : 38; ctx.font = `700 ${fs}px ${FONT}`; const w = ctx.measureText(name).width; if (w > room) { fs *= room / w; ctx.font = `700 ${fs}px ${FONT}`; }
      ctx.fillStyle = '#f2f8fb'; ctx.fillText(name, L + (1 - k) * -18, y);
      ctx.fillStyle = col; ctx.fillRect(L, y + 10, Math.min(room, 190) * k, 2.5);
      lines.forEach((l, i) => { ctx.font = `${i ? 500 : 600} 15px ${TEXT}`; ctx.fillStyle = i ? 'rgba(200,216,226,0.85)' : col; const lw = ctx.measureText(l).width; if (lw > W) ctx.font = `${i ? 500 : 600} ${(15 * W) / lw}px ${TEXT}`; ctx.fillText(l, L, y + 32 + i * 20); });
      ctx.globalAlpha = 1;
    };
    if (F.foeK > 0) {
      const f = this.foe, P = q ? 76 : 92, y = this.h - b - (q ? 74 : 104), kinds = new Map<string, number>(); for (const w of s.wings) kinds.set(w.W.plural, (kinds.get(w.W.plural) ?? 0) + 1);
      const one = (pl: string) => s.wings.find((w) => w.W.plural === pl)!.W, pack = [...kinds].map(([pl, n]) => (n > 1 || one(pl).kind === 'jaeger' ? `${n} ${pl}` : one(pl).name)).join(', ');
      ctx.globalAlpha = F.foeK; drawFace(ctx, f.face, this.w - 22 - P, y - 34, P, { t, talk: 0.2 }); ctx.globalAlpha = 1;
      title(this.past.lost ? `${f.plate} ${'I'.repeat(Math.min(3, this.past.lost + 1))}` : f.plate, f.shield, F.foeK, y, [`${f.cls} · ${Math.round(f.m)} m`, `${f.souls}${pack ? ` · dazu ${pack}` : ''}`], this.w - 44 - P - 16);
    }
    if (F.ownK > 0) {
      const me = s.me, n = JOBS.length, gap = 8, P = Math.min(q ? 74 : 96, (W - gap * (n - 1)) / n), yF = this.h - b - P - (q ? 34 : 56);
      title(me.name.toUpperCase(), TEAL, F.ownK, yF - (q ? 44 : 62), [`${me.role} · ${Math.round(X4_LENGTH[me.id])} m${s.ally ? ` · mit der ${s.ally.name}` : ''}`], W);
      JOBS.forEach((j, i) => {
        const k = clamp((F.ownT - 0.25 - i * 0.16) / 0.35, 0, 1) * F.ownK, x = L + i * (P + gap), m = this.mateFace(j);
        if (k <= 0) return;
        ctx.globalAlpha = k; const y = yF + (1 - k) * 22;
        drawFace(ctx, m.face, x, y, P, { t, state: m.state });
        ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(240,247,250,0.95)'; ctx.font = `600 13px ${TEXT}`; ctx.fillText(m.name.split(' ')[0], x + 1, y + P + 16);
        ctx.fillStyle = rgba(JOB_COLOR[j], 0.95); ctx.font = `500 12px ${TEXT}`; ctx.fillText(s.mate(j).away && s.ally ? `auf „${s.ally.name}“` : JOB_NAME[j], x + 1, y + P + 31, P + 6); ctx.globalAlpha = 1;
      });
    }
    if (F.t > 0.8 && F.t < F.cut[2] - 0.2) { ctx.textAlign = 'right'; ctx.font = `500 12px ${TEXT}`; ctx.fillStyle = 'rgba(200,214,224,0.6)'; ctx.fillText(this.pc ? 'Klicken überspringt' : 'Antippen überspringt', this.w - 16, this.h - b * 0.38); }
    ctx.restore();
  }

  /** Funk: Stimme der Richtmaß mit laufender Tonspur, bei Fragen zwei Antworten; Meldungen der Besatzung einzeilig darunter */
  /** letzte Funksprüche fürs Pausenmenü */ private funkLog: FunkLine[] = [];
  funk(): FunkLine[] { return this.funkLog; }
  /** im laufenden Gefecht nur eine schmale Zeile; davor, danach und bei Fragen das große Funkbild */
  private get small(): boolean { return this.sim.open && !this.sim.over && funkMode() !== 'gross'; }
  /** Deckkraft der Zeile: sinkt, sobald etwas darunter fliegt */ private funkA = 1;
  /**
   * Funk im Gefecht: kleines Gesicht, Vorname und höchstens zwei Zeilen am linken Rand, ohne Kasten. Lange Sprüche blättern
   * weiter. Fliegt ein Schiff, Torpedo oder Jäger darunter, wird die Zeile durchscheinend
   */
  private drawTicker(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, r = this.radio!, M = r.from === 'crew' ? this.mateFace(r.job ?? 'funk') : null, col = M?.face.color ?? (r.as ? '#ffc890' : this.foe.shield);
    const [gx, gy] = this.camGap, x = this.safeL + 8 + gx, y = (this.quer ? this.topBar + (s.ally ? 62 : 4) : this.topBar + (s.gate ? 84 : 74)) + gy, P = 24, W = this.quer ? 262 : Math.min(262, this.w * 0.66), tx = x + P + 8;
    const who = M ? M.name.split(' ')[0] : r.as ? r.as.name : this.foe.crew ? this.foe.name : this.foe.plate, said = M && r.text.startsWith(`${M.name}: `) ? r.text.slice(M.name.length + 2).replace(/^„(.*)“$/, '$1') : r.text;
    ctx.save(); ctx.font = `500 12px ${TEXT}`; ctx.textAlign = 'left';
    const lines = wrapText(ctx, `${who}  ${said}`, W - P - 12), pages = Math.ceil(lines.length / 2), total = 2.4 + r.text.length * 0.045, page = Math.min(pages - 1, Math.floor((r.t / total) * pages)), show = lines.slice(page * 2, page * 2 + 2), H = Math.max(P, show.length * 15) + 8;
    const under = (q: { x: number; y: number }, rad: number): boolean => { const [a, b] = this.toScreen(q.x, q.y), R = rad * this.zoom + 8; return a > x - R && a < x + W + R && b > y - R && b < y + H + R; };
    const busy = under(s.e, s.e.hl * 0.75) || under(s.p, s.p.hl * 0.75) || (!!s.ally && under(s.ally.s, s.ally.s.hl * 0.75)) || s.torps.some((q) => under(q, 16)) || s.wings.some((q) => under(q, 20));
    this.funkA += ((busy ? 0.5 : 1) - this.funkA) * 0.12;
    ctx.globalAlpha = Math.min(1, r.t * 6, Math.max(0, (total - r.t) * 2.5)) * this.funkA;
    // kein Kasten: ein Schatten, der nach rechts ausläuft
    const g = ctx.createLinearGradient(x, 0, x + W, 0); g.addColorStop(0, 'rgba(4,10,17,0.5)'); g.addColorStop(0.6, 'rgba(4,10,17,0.3)'); g.addColorStop(1, 'rgba(4,10,17,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x - 3, y, W + 3, H, 7); ctx.fill();
    if (r.hot) { ctx.fillStyle = rgba(r.from === 'e' ? col : AMBER, 0.9); ctx.fillRect(x - 3, y + 4, 2, H - 8); }
    drawFace(ctx, M ? M.face : r.as ? { id: r.as.id, kind: 'mensch', color: r.as.id === 'bo-kantor' ? '#ffa04a' : r.as.id === 'frachter' ? '#9fd8a0' : STEEL } : this.foe.face, x + 2, y + 4, P, { t, talk: r.t < total - 1.2 ? 1 : 0.15, state: M?.state });
    ctx.font = `500 12px ${TEXT}`; ctx.lineJoin = 'round'; ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(3,8,14,0.6)';
    show.forEach((q, i) => {
      const ly = y + (show.length === 1 ? H / 2 + 4 : 15 + i * 15); ctx.strokeText(q, tx, ly); ctx.fillStyle = 'rgba(232,240,248,0.95)'; ctx.fillText(q, tx, ly);
      if (!page && !i) { ctx.fillStyle = col; ctx.fillText(who, tx, ly); }
    });
    ctx.restore();
  }

  /** Helmkamera beim Entern: Bilder aus dem Gang, je Abschnitt und Entscheidung ein anderes */
  private cams = new Map<string, HTMLImageElement>();
  private cam = { k: 0, n: 0, at: 0, old: 0 };
  private camPic(n: number): HTMLImageElement | null {
    const u = storyPic(n > 1 ? `entern-${n}` : 'entern');
    if (!u || typeof Image === 'undefined') return null;
    let q = this.cams.get(u);
    if (!q) { q = new Image(); q.src = u; void q.decode?.().catch(() => undefined); this.cams.set(u, q); }
    return q.complete && q.naturalWidth ? q : null;
  }
  /** Größe des Kamerabilds: hochkant über die ganze Breite, quer links neben den Antworten */
  private camSize(): [number, number] { const W = this.quer ? clamp(this.w * 0.33, 200, 300) : Math.min(this.w - 20, 430); return [W, Math.round(W * (this.quer ? 0.62 : 0.5))]; }
  private drawHelmet(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, b = s.board, c = this.cam, on = !!b && !s.over;
    // schon auf dem Weg längsseits laden, damit beim Anlegen nichts nachkommt
    if (s.canBoard || s.ask?.id === 'entern' || s.ask?.id === 'wer' || on) for (let i = 1; i <= 5; i++) this.camPic(i);
    c.k = clamp(c.k + (on ? 0.05 : -0.07), 0, 1);
    if (b) {
      // hinein; Halt am Schott; weiter; eingekeilt; Durchbruch
      const n = b.step === 0 ? 1 : b.step === 1 ? (s.ask ? 5 : 3) : s.ask ? 4 : 2;
      if (n !== c.n) { c.old = c.n; c.n = n; c.at = t; }
    }
    if (c.k <= 0) { c.n = 0; return; }
    const [W, H0] = this.camSize(), e = 1 - (1 - c.k) ** 3, H = Math.max(2, H0 * e), x = this.quer ? this.safeL + 10 : this.w / 2 - W / 2, y = (this.quer ? this.topBar + 30 : this.radioY()) + (H0 - H) / 2;
    ctx.save(); ctx.globalAlpha = e; ctx.beginPath(); ctx.roundRect(x, y, W, H, 10); ctx.fillStyle = '#05080c'; ctx.fill(); ctx.clip();
    const age = t - c.at, heat = b?.heat ?? 0.3, jolt = Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 5.1)) * (1.5 + 4 * heat);
    const put = (n: number, a: number): void => {
      const q = this.camPic(n); if (!q || a <= 0) return;
      // langsam näher heran, dazu das Wackeln des Helms
      const z = Math.max(W / q.naturalWidth, H0 / q.naturalHeight) * (1.07 + 0.012 * Math.min(8, age)), w = q.naturalWidth * z, h = q.naturalHeight * z;
      ctx.globalAlpha = e * a; ctx.drawImage(q, x + (W - w) / 2 + Math.sin(t * 7.3) * jolt, y + (H - h) * 0.42 + Math.cos(t * 9.1) * jolt, w, h);
    };
    const cut = clamp(age / 0.35, 0, 1); if (c.old && cut < 1) put(c.old, 1); put(c.n, c.old ? cut : 1);
    ctx.globalAlpha = e;
    // Bildstörung beim Umschalten, Alarmlicht, dunkler Rand
    if (age < 0.3) for (let i = 0; i < 7; i++) { ctx.fillStyle = `rgba(190,225,255,${0.22 * (1 - age / 0.3)})`; ctx.fillRect(x, y + this.rnd() * H, W, 1 + this.rnd() * 5); }
    ctx.fillStyle = `rgba(200,20,10,${0.07 * (1 + Math.sin(t * 4.4))})`; ctx.fillRect(x, y, W, H);
    const g = ctx.createLinearGradient(0, y, 0, y + H); g.addColorStop(0, 'rgba(3,7,12,0.55)'); g.addColorStop(0.24, 'rgba(3,7,12,0)'); g.addColorStop(0.74, 'rgba(3,7,12,0)'); g.addColorStop(1, 'rgba(3,7,12,0.72)'); ctx.fillStyle = g; ctx.fillRect(x, y, W, H);
    if (b && e > 0.9) {
      ctx.fillStyle = rgba(RED, Math.sin(t * 5) > 0 ? 0.95 : 0.25); ctx.beginPath(); ctx.arc(x + 14, y + 14, 3.6, 0, 7); ctx.fill();
      ctx.font = `700 11px ${FONT}`; ctx.fillStyle = 'rgba(232,240,248,0.92)'; ctx.textAlign = 'left'; ctx.fillText(`Helmkamera ${b.who.name}`, x + 23, y + 18, W - 34);
      // wie weit sie sind und wie viele noch stehen
      const f = clamp(b.t / b.dur, 0, 1), mw = ctx.measureText(`${b.men} von ${b.start} Leuten`).width;
      ctx.fillText(`${b.men} von ${b.start} Leuten`, x + 12, y + H - 12); ctx.fillStyle = 'rgba(232,240,248,0.25)'; ctx.fillRect(x + 22 + mw, y + H - 17, W - mw - 34, 4); ctx.fillStyle = TEAL; ctx.fillRect(x + 22 + mw, y + H - 17, (W - mw - 34) * f, 4);
    }
    ctx.restore(); ctx.save(); ctx.globalAlpha = e; ctx.strokeStyle = rgba(s.ask && b ? AMBER : TEAL, 0.55); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(x, y, W, H, 10); ctx.stroke(); ctx.restore();
  }
  /** Oberkante der Funkkarte hochkant (ohne Kamerabild) */
  private radioY(): number { const s = this.sim; return this.topBar + (s.open || s.scene !== 'offen' ? (s.gate ? 84 : 74) : 16); }
  /** wie weit Funk und Fragen dem Kamerabild ausweichen: hochkant nach unten, quer nach rechts */
  private get camGap(): [number, number] { if (this.cam.k <= 0 || this.sim.over) return [0, 0]; const [W, H] = this.camSize(), e = 1 - (1 - this.cam.k) ** 3; return this.quer ? [(W + 10) * e, 0] : [0, (H + 6) * e]; }

  private drawRadio(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, ask = s.ask, r = this.radio;
    if (!r && !ask) return;
    if (!ask && this.small) { this.drawTicker(ctx, t); return; }
    const from = ask ? ask.from : r!.from, text = ask ? ask.text : r!.text, side = this.quer && !ask, by = side && s.ally && !s.over ? 200 : 0, W = Math.min(this.w - 20, side ? (by ? 232 : 300) : 430), [gx, gy] = this.camGap, x = side ? this.safeL + 10 + by + gx : Math.max(this.w / 2 - W / 2, gx ? this.safeL + 10 + gx : 0), rows = ask ? Math.ceil(ask.opts.length / 2) : 0, y = this.quer ? this.topBar + (side ? 4 : 30) : this.radioY() + gy, col = from === 'e' ? STEEL : TEAL;
    const a = ask ? 1 : Math.min(1, r!.t * 5);
    ctx.save(); ctx.globalAlpha = a; ctx.font = `500 14px ${TEXT}`;
// wer spricht: Gesicht links, Name darüber; steht der Name schon im Text, fällt er dort weg
    const as = ask ? ask.as : r!.as, M = from === 'crew' ? this.mateFace((ask ? ask.job : r!.job) ?? 'funk') : null, P = this.quer || (ask && s.open) ? 44 : from === 'e' ? 66 : 56, tx = x + 12 + P + 10;
    const said = M && text.startsWith(`${M.name}: `) ? text.slice(M.name.length + 2).replace(/^„(.*)“$/, '$1') : text;
    const lines = wrapText(ctx, said, W - (tx - x) - 12), hh = 24, H = Math.max(P + 18, hh + lines.length * 18 + 10) + (rows ? rows * 43 + 5 : 0), talk = ask ? (ask.max - ask.left < 5 ? 1 : 0.15) : r!.t < 1 + r!.text.length * 0.04 ? 1 : 0.15;
    ctx.fillStyle = `rgba(5,12,20,${s.open && !s.over ? 0.6 : 0.74})`; ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, W, H, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = rgba(col, 0.9); ctx.fillRect(x, y + 10, 2.5, H - 20);
    drawFace(ctx, M ? M.face : as ? { id: as.id, kind: 'mensch', color: as.id === 'bo-kantor' ? '#ffa04a' : as.id === 'frachter' ? '#9fd8a0' : STEEL } : this.foe.face, x + 10, y + 9, P, { t, talk, state: M?.state });
    { const c2 = M ? M.face.color : col, who = M ? `${M.name} · ${JOB_NAME[(ask ? ask.job : r!.job) ?? 'funk']}` : as ? `${as.name} · ${as.ship}` : this.foe.who === this.foe.plate || !this.foe.crew ? this.foe.plate : `${this.foe.who} · ${this.foe.name}`;
      ctx.font = `700 12px ${FONT}`; ctx.fillStyle = rgba(c2, 0.95); ctx.textAlign = 'left'; ctx.fillText(who, tx, y + 19); }
    if (from === 'e') {
      // Tonspur: solange gesprochen wird
      ctx.strokeStyle = rgba(col, 0.75); ctx.lineWidth = 1.4; ctx.beginPath();
      for (let i = 0; i < 22; i++) { const px = x + W - 14 - i * 3.4, v = 1 + 6 * talk * Math.abs(Math.sin(t * 11 + i * 1.7) * Math.sin(t * 5.3 + i * 0.6)); ctx.moveTo(px, y + 14 - v); ctx.lineTo(px, y + 14 + v); }
      ctx.stroke();
    }
    ctx.font = `500 14px ${TEXT}`; ctx.fillStyle = 'rgba(232,240,248,0.96)'; ctx.textAlign = 'left';
    lines.forEach((q, i) => ctx.fillText(q, tx, y + hh + 14 + i * 18));
    if (ask) {
      const bw0 = (W - 36) / 2, by0 = y + H - 3 - rows * 43;
      ask.opts.forEach((o, i) => {
        // zwei je Reihe; eine einzelne letzte Antwort nimmt die ganze Breite
        const wide = i === ask.opts.length - 1 && i % 2 === 0, bw = wide ? W - 24 : bw0, bx = x + 12 + (i % 2) * (bw0 + 12), by = by0 + Math.floor(i / 2) * 43;
        ctx.fillStyle = 'rgba(20,40,54,0.9)'; ctx.strokeStyle = rgba(ask.from === 'e' && i ? AMBER : TEAL, 0.7); ctx.beginPath(); ctx.roundRect(bx, by, bw, 36, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(236,246,250,0.96)'; ctx.textAlign = 'center'; ctx.font = `600 13px ${TEXT}`;
        const w = ctx.measureText(o).width; if (w > bw - 12) ctx.font = `600 ${(13 * (bw - 12)) / w}px ${TEXT}`;
        ctx.fillText(o, bx + bw / 2, by + 23);
        this.btns.push({ x: bx, y: by - 4, w: bw, h: 44, go: () => { sfx.accept(); s.answer(i); } });
      });
      ctx.fillStyle = rgba(col, 0.6); ctx.fillRect(x + 12, y + H - 6, (W - 24) * clamp(ask.left / ask.max, 0, 1), 2);
    }
    ctx.restore();
  }
}

/** Zeichen der Waffenrollen: Schildbrecher, Rumpf, Systeme, Lanze, Streuung */
function gunIcon(ctx: CanvasRenderingContext2D, kind: Gun['icon'], cx: number, cy: number, q: number, col: string): void {
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
  if (kind === 'schild') { ctx.arc(cx, cy, q * 0.5, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(cx, cy, q * 0.85, 0.4, 2.2); ctx.moveTo(cx + Math.cos(3.5) * q * 0.85, cy + Math.sin(3.5) * q * 0.85); ctx.arc(cx, cy, q * 0.85, 3.5, 5.3); ctx.stroke(); }
  else if (kind === 'huelle') { ctx.moveTo(cx, cy - q); ctx.lineTo(cx + q * 0.4, cy - q * 0.2); ctx.lineTo(cx + q * 0.4, cy + q * 0.9); ctx.lineTo(cx - q * 0.4, cy + q * 0.9); ctx.lineTo(cx - q * 0.4, cy - q * 0.2); ctx.closePath(); ctx.fill(); }
  else if (kind === 'system') { ctx.moveTo(cx + q * 0.25, cy - q); ctx.lineTo(cx - q * 0.5, cy + q * 0.15); ctx.lineTo(cx + q * 0.05, cy + q * 0.15); ctx.lineTo(cx - q * 0.25, cy + q); ctx.lineTo(cx + q * 0.5, cy - q * 0.15); ctx.lineTo(cx - q * 0.05, cy - q * 0.15); ctx.closePath(); ctx.fill(); }
  else if (kind === 'lanze') { ctx.moveTo(cx, cy + q); ctx.lineTo(cx, cy - q); ctx.moveTo(cx - q * 0.45, cy + q * 0.5); ctx.lineTo(cx - q * 0.45, cy - q * 0.2); ctx.moveTo(cx + q * 0.45, cy + q * 0.5); ctx.lineTo(cx + q * 0.45, cy - q * 0.2); ctx.stroke(); }
  else { for (const [dx, dy] of [[0, 0.8], [-0.35, 0.1], [0.35, 0.1], [-0.75, -0.65], [0, -0.75], [0.75, -0.65]]) { ctx.moveTo(cx + dx * q + 2.4, cy + dy * q); ctx.arc(cx + dx * q, cy + dy * q, 2.4, 0, 7); } ctx.fill(); }
}
/** Rakete bzw. Torpedo als Tastenzeichen */
/** Zeichen der Schiffsfähigkeit: Doppelflamme, Fadenkreuz, durchschlagener Schild */
function specialIcon(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, r: number, col: string): void {
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (id in TRICK_ICON) { ctx.save(); ctx.translate(x, y); ctx.scale(r / 12, r / 12); for (const d of TRICK_ICON[id]) ctx.stroke(new Path2D(d)); ctx.restore(); }
  else if (id === 'nachbrenner') for (const d of [-0.38, 0.38]) { ctx.beginPath(); ctx.moveTo(x + (d - 0.28) * r, y - r * 0.65); ctx.lineTo(x + (d + 0.28) * r, y - r * 0.65); ctx.quadraticCurveTo(x + (d + 0.3) * r, y + r * 0.1, x + d * r, y + r * 0.85); ctx.quadraticCurveTo(x + (d - 0.3) * r, y + r * 0.1, x + (d - 0.28) * r, y - r * 0.65); ctx.stroke(); }
  else if (id === 'stoss') for (const d of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(x - r * 0.55, y + (d + 0.35) * r); ctx.lineTo(x, y + (d - 0.2) * r); ctx.lineTo(x + r * 0.55, y + (d + 0.35) * r); ctx.stroke(); }
  else if (id === 'vollsalve') for (const [d, h] of [[-0.75, 0.25], [-0.38, 0.55], [0, 0.95], [0.38, 0.55], [0.75, 0.25]]) { ctx.beginPath(); ctx.moveTo(x + d * r, y + r * 0.8); ctx.lineTo(x + d * r, y + r * 0.1 - h * r); ctx.stroke(); }
  else if (id === 'ueberladung') { ctx.beginPath(); ctx.moveTo(x + r * 0.2, y - r * 0.9); ctx.lineTo(x - r * 0.45, y + r * 0.12); ctx.lineTo(x + r * 0.05, y + r * 0.12); ctx.lineTo(x - r * 0.2, y + r * 0.9); ctx.lineTo(x + r * 0.45, y - r * 0.12); ctx.lineTo(x - r * 0.05, y - r * 0.12); ctx.closePath(); ctx.stroke(); }
  else if (id === 'feuerleitung') { ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 7); ctx.stroke(); for (let i = 0; i < 4; i++) { const a = i * 1.571; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35); ctx.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); ctx.stroke(); } ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(x, y + r * 0.35, r * 0.75, -2.7, -1.95); ctx.moveTo(x + r * 0.28, y - r * 0.35); ctx.arc(x, y + r * 0.35, r * 0.75, -1.2, -0.45); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y + r * 0.85); ctx.lineTo(x, y - r * 0.7); ctx.moveTo(x - r * 0.26, y - r * 0.4); ctx.lineTo(x, y - r * 0.8); ctx.lineTo(x + r * 0.26, y - r * 0.4); ctx.stroke(); }
}

function rocketIcon(ctx: CanvasRenderingContext2D, x: number, y: number, q: number, col: string, big: boolean): void {
  const w = q * (big ? 0.42 : 0.28), h = q * 1.05;
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.quadraticCurveTo(x + w, y - h * 0.6, x + w, y - h * 0.1); ctx.lineTo(x + w, y + h * 0.55); ctx.lineTo(x + w * 2, y + h * 0.95); ctx.lineTo(x - w * 2, y + h * 0.95); ctx.lineTo(x - w, y + h * 0.55); ctx.lineTo(x - w, y - h * 0.1); ctx.quadraticCurveTo(x - w, y - h * 0.6, x, y - h); ctx.closePath(); ctx.fill();
}
const newLook = (n: number): Look => ({ img: null, engines: { xs: [0], y: 0.42, color: '#ff9a4a' }, sheet: null, burns: [], hits: [], tur: Array(n).fill(0) as number[], hidden: false });
function wrapText(ctx: CanvasRenderingContext2D, text: string, w: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const q of text.split(' ')) { const n = line ? `${line} ${q}` : q; if (line && ctx.measureText(n).width > w) { out.push(line); line = q; } else line = n; }
  if (line) out.push(line);
  return out;
}
