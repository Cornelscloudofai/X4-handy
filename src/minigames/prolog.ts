// Spielbarer Anfang „Der Angriff auf Zhin“: Tag 214, 03:12 Bordzeit. Eine Nachtschicht in sechs Akten, rund zehn Minuten.
// Dieses Modul führt nur Regie (Drehbuch, Kamera, Kulisse); geflogen und geschossen wird im normalen Kampf (shooter.ts), der
// sich mit passenden Gettern und Befehlen hereinreicht. Das Drehbuch ist ein Generator: jedes yield wartet eine Zeit
// (Sekunden) oder bis eine Bedingung gilt. Jeder Akt kann für sich beginnen (Lesezeichen, siehe prologMark.ts).
//
// Vier Dinge ziehen sich durch: die Lampe (am Anfang grüßt die Werft zurück, am Ende findet sie dich), die elf Schläge am Tor
// (nach zehn Schiffen glauben alle, es sei vorbei), der Name von Rumpf 31 und „einer muss wach bleiben“.
import { projectileSprite } from '../render/shipArt';
import { sfx } from '../ui/sound';
import { muffle } from '../audio/engine';
import { breath, cheer, knock, lampClick, siren } from '../audio/prologSounds';
import { PrologHud } from './prologHud';
import { AKTE, RUMPF_NAMEN, setPrologMark, type PrologFacts, type PrologMark } from './prologMark';
import { wreckHalves } from './prologWreck';
import { ARM, clamp01, coneArt, CORE, ease, GATE, GateArt, glow, mix, partPos, PARTS, SCRAP, SHADE_K, withShade, WRECK, wrap, type PrologFoe, type PrologHost, type PrologWard, type PrologWing } from './prologStage';

export { preloadProlog, prologWards, warmArt, type PrologFoe, type PrologHost, type PrologWard, type PrologWing } from './prologStage';

/** Zivilschiff oder Kulisse: liegt, fliegt auf Befehl los */
interface Prop { spr: string; x: number; y: number; ang: number; size: number; v: number; vMax: number; go: boolean; gone: boolean; turn?: number }
interface Drone { a: [number, number]; b: [number, number]; q: number; sec: number; wait: number }
interface Pod { x: number; y: number; vx: number; vy: number; a: number; t: number }
/** Stelle am Wrack, die man anleuchten soll */
interface Spot { ox: number; oy: number; q: number; done: boolean; text: string }

type Wait = number | (() => boolean);
type Play<T = void> = Generator<Wait, T>;
interface Tween { t: number; sec: number; f: (q: number) => void }

/** Bordzeit (Minuten nach drei) zu Beginn jedes Akts, wenn man dort einsteigt */
const CLOCK = [12, 15, 18, 20, 22, 24];
const DREN = 'split-asp-ki', DREN_SIZE = 44;

/** wie schnell das getroffene Schiff zur Ruhe kommt (Anteil je Sekunde) */
const BREMSE = 0.75;

export class Prolog {
  /** eigene Abschüsse; angekommene Schiffe */
  kills = 0;
  contacts = 0;
  done = false;
  /** Eingaben gesperrt */
  locked = true;
  /** Regie fliegt das eigene Schiff (Anfang und Ende) */
  steers = true;
  /** nach der Druckwelle: Antrieb aus, niemand schießt mehr */
  still = false;
  /** Zeitlupe */
  slow = 1;
  /** Deckkraft der Kampfanzeigen, 0 … 1 */
  hudA = 0;
  /** Kamera der Regie: Mitte (Welt), Zoom, Anteil k (0 = normale Kampfkamera) */
  readonly cam = { x: 0, y: 0, z: 1, k: 0 };
  /** laufende Zeit (s, echte Zeit) */
  t = 0;
  /** laufender Akt, 1 … 6 */
  akt = 1;
  readonly facts: PrologFacts;
  readonly hud: PrologHud;
  /** Gegner, die nur nach Drehbuch fallen */
  readonly keeps = new Set<object>();
  /** Friede: statt Raketen gibt es die Lampe */
  get peace(): boolean { return this.hud.lamp; }
  /** wohin die Aufgabe führt (auch für den Autopiloten der Prüfungen) */
  get goal(): { x: number; y: number } | null {
    if (this.hud.goal) return this.hud.goal;
    const s = this.spots.find((q) => !q.done);
    if (s) { const [x, y] = this.spotPos(s); return { x, y }; }
    return this.akt === 2 && !this.ilva.gone ? { x: this.ilva.x, y: this.ilva.y + 80 } : null;
  }
  /** Nur für Prüfungen: antwortet mit der ersten Antwort (oder prefer) und blinkt, wenn danach gefragt wird */
  prefer = 0;
  auto(): void {
    if (this.hud.ask && this.hud.ask.t > 2) this.hud.answer(this.prefer);
    if ((this.hud.lampHint || this.sos) && this.lampT > 1.5) this.lamp();
  }

  private hudGoal = 0;
  private barsGoal = 0;
  private tweens: Tween[] = [];
  private readonly co: Play;
  private wait: Wait = 0;
  private waited = 0;
  private aktT = 0;
  private clock0 = CLOCK[0];
  // Tor: offen 0 … 1, Aufflammen beim Durchflug, Schlag von der anderen Seite
  private gateArt = GateArt.shared;
  private open = 0;
  private pulse = 0;
  private beat = 0;
  /** Schiffe, die gerade aus dem Tor kommen: Zeit seit dem Auftauchen, Dauer */
  private emerging = new Map<object, { t: number; sec: number }>();
  private props: Prop[] = [];
  private hull31: Prop;
  private karrak: Prop;
  private alli: Prop;
  private tua: Prop;
  private ilva: Prop;
  private drones: Drone[] = [];
  private pods: Pod[] = [];
  private spots: Spot[] = [];
  /** Jäger der Karrak: mit vollem Schub hinterher, ab 460 Abstand kämpfen sie */
  private chase: PrologFoe[] = [];
  /** Karrak auf der Flucht: Schutzziel, das sich bewegt */
  private kw: PrologWard | null = null;
  private kv = 0;
  // Dren: Kulisse am Tor oder im Sturz, sonst Flügelmann im Kampf
  private dren: Prop;
  private wing: PrologWing | null = null;
  private dive: PrologFoe | null = null;
  /** Dren fliegt neben der Korvette her, solange er sich verabschiedet */
  private beside: { e: PrologFoe; dir: number } | null = null;
  /** brennende Korvette auf ihrem letzten Kurs */
  private push: { e: PrologFoe; dir: number; v: number } | null = null;
  /** Späher und Xenon K tragen einen Lichtkegel: Richtung, Reichweite, halber Winkel */
  private scout: { e: PrologFoe; path: [number, number][]; i: number; hold: number; a: number } | null = null;
  // Dunkelheit: fest, Anteil in der Nähe des Tors, wirkliche Deckkraft
  private darkFix = 0;
  private gateDark = 0;
  private dark = 0;
  /** Strom der Werft 0 … 1, rotes Alarmlicht, Lichtgruß (Zeit seit dem Start, Ausgangspunkt), Freudenblinken */
  private power = 1;
  private red = false;
  private wink = -1;
  private winkAt: [number, number] = [0, 0];
  private party = 0;
  // Lampe
  private lampT = 9;
  lampN = 0;
  /** Name am Rumpf 31: gemalte Buchstaben */
  private painted = 0;
  /** Rumpf 31 lädt sein Rohr */
  private charge31 = 0;
  /** Brand je Schutzziel (0 … 1) */
  private fire = [0, 0, 0, 0];
  private fireAcc = 0;
  private k: PrologFoe | null = null;
  private kPath: { t: number; sec: number; x0: number; y0: number; x1: number; y1: number } | null = null;
  private kLight = 0;
  private charge = 0;
  private wave = -1;
  private spin = 0;
  private heart = 0;
  // Stille: Atem, Suche des Xenon K, Zucken, Namensschild, Schiff, das dich findet
  private air = { t: 0, inn: true };
  private hunt = false;
  private seen = 0;
  private wrack: { x: number; y: number; a: number; vx: number; vy: number; va: number; t: number } | null = null;
  /** Splitter, die ums liegengebliebene Schiff hängen */
  private bits: { x: number; y: number; vx: number; vy: number; a: number; va: number; i: number; s: number }[] = [];
  /** Sekunden, seit die Druckwelle das eigene Schiff getroffen hat */
  private stillT = 0;
  /** der Xenon K ist vorbei und hat das Schiff angestoßen */
  private wake = false;
  /** Triebwerk des eigenen Schiffs, 0 … 1: hustet nach dem Treffer noch ein paarmal und geht dann aus */
  get flame(): number {
    if (!this.still) return 1;
    const t = this.stillT;
    return t > 2.6 ? 0 : (1 - t / 2.6) * (Math.sin(t * 19) + Math.sin(t * 31 + 1) > 0 ? 1 : 0.08);
  }
  private far: { x: number; y: number; ship: number } | null = null;
  /** Nims Fenster im Wohnring: Zeit seit dem letzten Zeichen (zweimal kurz); erleuchtete Fenster am Ende */
  private nimT = 9;
  private windows = 0;
  private camSpan = 250;
  private camOff: [number, number] = [0, 0];
  private burnt = false;

  constructor(private h: PrologHost, mark: PrologMark | null = null) {
    this.hud = new PrologHud(h);
    this.facts = { ...(mark?.facts ?? { kills: 0 }) };
    this.kills = this.facts.kills;
    const at = (p: number, lx: number, ly: number): [number, number, number] => {
      const w = h.wards[p], c = Math.cos(w.rot), s = Math.sin(w.rot);
      return [h.cx + w.ox + lx * c - ly * s, h.cy + w.oy + lx * s + ly * c, w.rot - Math.PI / 2];
    };
    const prop = (spr: string, [x, y, ang]: [number, number, number], size: number, vMax = 90): Prop => ({ spr, x, y, ang, size, v: 0, vMax, go: false, gone: false });
    // Rumpf 31 liegt im Dock 2, Frachter in Dock 1 und 3 und auf den Landeflächen
    this.hull31 = prop('split-klapperschlange-ki', at(2, 0, -82), 214);
    this.karrak = prop('split-boa-ki', at(3, 0, -64), 150, 120);
    this.alli = prop('split-alligator-min-ki', at(1, 0, -56), 118, 105); this.alli.turn = 0.1;
    this.tua = prop('split-tuatara-ki', [h.cx - 34, h.cy - ARM - 150, -Math.PI * 0.72], 46, 170); this.tua.turn = -0.5;
    this.dren = prop(DREN, [h.cx + GATE.x - 300, h.cy + GATE.y + 560, 0.5], DREN_SIZE, 60);
    this.dren.go = true; this.dren.v = 40; this.dren.turn = -0.22;
    this.ilva = prop(WRECK, [h.cx + GATE.x - 250, h.cy + GATE.y + 640, 0.9], 330); this.ilva.gone = true;
    this.props = [this.ilva, this.hull31, this.karrak, this.alli, this.tua, this.dren];
    const spot = (n: number): [number, number] => { const [x, y] = this.wpos(h.wards[n]), a = Math.random() * 6.283; return [x + Math.cos(a) * h.wards[n].size * 0.3, y + Math.sin(a) * h.wards[n].size * 0.3]; };
    for (let i = 0; i < 7; i++) { const a = i % 4, b = (a + 1 + (i % 3)) % 4; this.drones.push({ a: spot(a), b: spot(b), q: Math.random(), sec: 7 + Math.random() * 7, wait: 0 }); }
    this.co = this.play(mark?.akt ?? 1);
  }

  /** Vorspann oder Kamerafahrt: die Kopfzeile des Rahmens blendet aus */
  get cine(): boolean { return this.hudGoal < 0.5; }
  private get gx(): number { return this.h.cx + GATE.x; }
  private get gy(): number { return this.h.cy + GATE.y; }
  private get name(): string { return this.facts.name ?? RUMPF_NAMEN[0]; }
  /** Rumpf 31 mit Artikel, wie man über ihn spricht */
  private get der(): string { return { Morgenschicht: 'die Morgenschicht', Dickkopf: 'der Dickkopf', 'Zhins Antwort': 'Zhins Antwort' }[this.name] ?? 'Rumpf 31'; }
  private dock(n: 1 | 2 | 3): PrologWard { return this.h.wards[n]; }
  private wpos(w: PrologWard): [number, number] { return [this.h.cx + w.ox, this.h.cy + w.oy]; }
  private dist(x: number, y: number): number { return Math.hypot(this.h.px - x, this.h.py - y); }
  /** Zoom, bei dem span Spielpunkte in der Breite und tall in der Höhe (zwischen den Kinobalken) ins Bild passen */
  private fit(span: number, tall = span * 0.72): number { return Math.min(this.h.w / span, (this.h.h * 0.8) / tall); }

  // ---------- Drehbuch ----------

  private *play(from: number): Play {
    if (from > 1) this.enter(from);
    const akte = [() => this.nachtwache(), () => this.klopfen(), () => this.tor(), () => this.zehn(), () => this.elf(), () => this.stille()];
    for (let n = from; n <= akte.length; n++) {
      this.akt = n; this.aktT = this.t;
      // die Bordzeit läuft in echten Minuten weiter; sie springt nur, wenn man später einsteigt
      if (n === from) this.clock0 = CLOCK[n - 1];
      this.facts.kills = this.kills;
      if (n > 1) setPrologMark({ akt: n, facts: { ...this.facts } });
      yield* akte[n - 1]();
    }
    setPrologMark(null);
    this.done = true;
  }

  /** Einstieg mitten in der Nacht: Welt so herrichten, wie sie zu Beginn des Akts n aussieht */
  private enter(n: number): void {
    const h = this.h, near: Record<number, [number, number, number]> = { 2: [430, -640, -1.4], 3: [120, -1250, -1.5], 4: [-250, -900, -1.3], 5: [300, -500, -1.5], 6: [700, -100, 1] };
    [h.px, h.py, h.aimA] = [h.cx + near[n][0], h.cy + near[n][1], near[n][2]];
    h.pvx = h.pvy = 0;
    this.painted = this.name.length;
    if (n >= 3) { this.ilva.gone = false; this.wingOn(true); }
    if (n >= 3 && this.facts.alarm) { this.red = true; h.towers(1.1); }
    if (n >= 4) { this.contacts = 7; this.open = 1; this.karrak.gone = this.alli.gone = this.tua.gone = true; this.tower(0, true); this.fire[2] = 0.12; h.music('kampf'); }
    if (n >= 5) { this.contacts = 10; this.open = 0; this.wingOn(false); this.dren.gone = true; this.dock(3).dead = true; this.tower(1, true); this.tower(4, true); this.fire[0] = 0.3; this.fire[1] = 0.12; h.music(null, 0.2); }
    if (n >= 3) this.drones = [];
    this.hudGoal = 1; this.locked = false; this.steers = false;
    this.hud.show({ small: `Tag 214 · ${AKTE[n - 1]}` }, 3.4);
    this.tween(1.8, (q) => { this.hud.black = 1 - q; });
  }

  /** Akt 1: eine Runde um die Werft, wie jede Nacht */
  private *nachtwache(): Play {
    const h = this.h, hud = this.hud, [bx, by] = this.wpos(this.dock(2)), [ax, ay] = this.wpos(this.dock(1)), [dx3, dy3] = this.wpos(this.dock(3));
    // Dock 2 mit Rumpf 31, dahinter kommt dein Jäger vorbei
    this.cam.x = bx + 10; this.cam.y = by - 10; this.cam.z = this.fit(330); this.cam.k = 1;
    const x0 = h.cx + 1010, y0 = h.cy + 330, x1 = h.cx + 760, y1 = h.cy - 760, sec = 11.5;
    const path = (q: number) => {
      const u = 1 - q, mx = h.cx + 1080, my = h.cy - 330;
      h.px = u * u * x0 + 2 * u * q * mx + q * q * x1; h.py = u * u * y0 + 2 * u * q * my + q * q * y1;
      const dx = 2 * u * (mx - x0) + 2 * q * (x1 - mx), dy = 2 * u * (my - y0) + 2 * q * (y1 - my);
      h.aimA = Math.atan2(dy, dx); h.pvx = dx / sec; h.pvy = dy / sec; h.thrust = 0.45;
    };
    path(0);
    this.tween(sec, path);
    hud.show({ big: 'Tag 214', small: '03:12 Bordzeit · Zhin-Werft, Nachtschicht' }, 5);
    yield 1.2;
    this.tween(2.6, (q) => { hud.black = 1 - q; });
    this.tween(6.5, (q) => { const e = ease(q); this.cam.x = bx + 10 + 70 * e; this.cam.y = by - 10 - 20 * e; this.cam.z = this.fit(mix(330, 620, e)); });
    yield 3.2;
    hud.speak('sae', 'Zwei, das ist jetzt das dritte Mal, dass du so dicht an meinem Dock vorbeifliegst. Soll ich dich gleich mit anschweißen?');
    yield 2.6;
    this.tween(4.2, (q) => { this.cam.k = 1 - ease(q); });
    yield 3.4;
    this.locked = false; this.steers = false; this.hudGoal = 1;
    hud.ghost = 9;
    hud.talk(
      ['dren', 'Ach komm, Sae, lass Zwei doch fliegen. Dir ist nachts genauso langweilig wie uns.'],
      ['sae', 'Mir ist überhaupt nicht langweilig, Dren. Morgen ist Taufe, und der Rumpf hat noch nicht mal einen Boden im Maschinenraum.'],
      ['dren', 'Na, dann stören wir mal nicht weiter. Dreh ruhig deine Runde, Zwei, ich passe so lange aufs Tor auf.'],
      ['dren', 'Ach, und flieg zuerst beim Wohnring vorbei, ja? Da wartet bestimmt schon jemand auf dich.'],
    );
    yield 7;

    // Wohnring: Nim ist noch wach; zweimal kurz heißt gute Nacht
    const [nx, ny] = this.nim(), win = () => this.nim();
    hud.goal = { x: nx, y: ny, label: 'Wohnring' }; hud.task = 'Zum Wohnring';
    yield this.until(() => hud.idle && this.dist(nx, ny) < 430, 36);
    hud.goal = null; hud.task = '';
    hud.talk(['Nim · Wohnring', 'Nachtlicht, bist du das? Ich bin’s, Nim. Ich kann schon wieder nicht schlafen.', win]);
    hud.lamp = true; hud.lampHint = true;
    { const n = this.lampN; yield 2; hud.task = 'Mit der Lampe blinken'; yield this.until(() => this.lampN > n, 15); hud.lampHint = false; hud.task = ''; }
    yield 0.9;
    this.nimT = 0;
    yield 1.3;
    hud.talk(
      ['Nim · Wohnring', 'Hast du’s gesehen? Zweimal kurz heißt gute Nacht. So machen wir das jetzt immer, ja?', win],
      ['dren', 'War das etwa Nim? Das Kind sollte seit vier Stunden im Bett sein. … Sag bloß nichts zu Kerra. Flieg mal weiter zu Dock 1, da ist auch noch einer wach.'],
    );
    yield 5;

    // Dock 1: das Werftlicht
    const c1 = () => [ax, ay - 40] as [number, number];
    hud.goal = { x: ax, y: ay, label: 'Dock 1' }; hud.task = 'Dock 1 anfliegen';
    yield this.until(() => hud.idle && this.dist(ax, ay) < 470, 26);
    hud.goal = null; hud.task = '';
    hud.talk(['Kranführer Ollo', 'Ach, und der Wohnring kriegt Licht und wir nicht? Blink doch mal rüber, der Neue glaubt mir nicht, dass hier nachts wirklich jemand fliegt.', c1]);
    hud.lampHint = true;
    { const n = this.lampN; yield 2; hud.task = 'Mit der Lampe blinken'; yield this.until(() => this.lampN > n, 15); hud.lampHint = false; hud.task = '';
      if (this.lampN > n) {
        yield 0.7;
        this.wink = 0; this.winkAt = [ax, ay];
        hud.talk(['Kranführer Ollo', 'Da, siehst du? Ich hab’s dir doch gesagt!', c1], ['Dock 3', 'He, Ollo, hier drüben sind auch noch Leute!', () => [dx3, dy3 - 40]], ['sae', 'Ollo? Spielst du da gerade mit dem Werftlicht?'], ['Kranführer Ollo', 'Ich? Nein. Wie kommst du denn darauf?', c1]);
        yield () => hud.idle;
        hud.speak('sae', 'Weißt du eigentlich, was das an Strom kostet? … Na gut. Einmal noch, aber dann ist Schluss.');
        yield 4.2; this.wink = 0; this.winkAt = [bx, by];
        yield 3.2;
      } else { hud.talk(['Kranführer Ollo', 'Ist deine Lampe kaputt? Komm morgen mal bei mir vorbei, dann schaue ich mir das an.', c1]); yield () => hud.idle; }
    }

    // Dock 3: lose Streben, die Karrak
    hud.talk(['dren', 'Zwei, vor Dock 3 treiben noch ein paar Streben vom Umbau herum. Kannst du die wegschießen, bevor die Karrak da durchmuss? Aber triff bitte nur die Streben.']);
    const [ox, oy] = [dx3 - 330, dy3 - 210];
    for (const [i, [sx, sy]] of ([[0, 0], [-110, 70], [60, -120], [-150, -90], [40, 120]] as const).entries()) h.scrap(ox + sx, oy + sy, 24 + (i % 3) * 5, SCRAP);
    const n0 = h.rocks.length;
    hud.goal = { x: ox, y: oy, label: 'Streben' };
    hud.task = 'Lose Streben wegschießen';
    yield this.until(() => hud.idle && this.dist(ox, oy) < 520, 18);
    const ck = () => [this.karrak.x, this.karrak.y - 30] as [number, number];
    hud.talk(['Karrak · Vesh', 'Guten Morgen, Zwei. Lass dir ruhig Zeit, wir laden bestimmt noch eine Stunde.', ck]);
    yield this.until(() => hud.idle && h.rocks.length <= n0 - 3, 14);
    if (h.rocks.length < n0) { hud.talk(['Karrak · Vesh', 'Das machst du aber ordentlich. Sag mal, hast du heute überhaupt schon etwas gegessen?', ck]); yield this.until(() => hud.idle && !h.rocks.length, 12); }
    hud.goal = null; hud.task = '';
    hud.talk(
      ['vesh', 'Wir frühstücken um vier, bevor wir ablegen. Mein Koch hat irgendwo richtiges Mehl aufgetrieben, frag mich bitte nicht, wo.'],
      ['vesh', 'Ich habe dir einen Teller mit hingestellt. Und das ist keine Frage, Zwei, du kommst.'],
    );
    yield () => hud.idle;

    // erste Vorahnung: das Licht der Werft flackert
    this.pulse = 0.35; sfx.thunder(0.3);
    this.tween(1.5, (q) => { const f = Math.random() < 0.45 ? 0.35 : 1; this.power = q < 0.75 ? f : 1; this.darkFix = q < 0.75 ? 0.4 * (1 - f) : 0; });
    yield 1.9;
    this.power = 1; this.darkFix = 0;
    hud.talk(
      ['Leitstand', 'Hat bei euch auch gerade das Licht geflackert?', () => [h.cx, h.cy]],
      ['sae', 'Ja, das macht es schon die ganze Woche. Ich schaue mir das nach der Taufe mal an.'],
    );
    yield () => hud.idle;
    yield 0.8;

    // Dock 2: der Name
    hud.talk(['sae', 'Zwei, kannst du mal kurz bei mir vorbeikommen? Ich muss dich etwas fragen, und die Leute hier unten sind alle schon zu müde zum Denken.']);
    hud.goal = { x: bx, y: by, label: 'Dock 2' }; hud.task = 'Zu Sae an Dock 2';
    yield 3;
    yield this.until(() => hud.idle && this.dist(bx, by) < 480, 18);
    hud.goal = null; hud.task = '';
    hud.talk(['sae', 'Also, morgen wird Rumpf 31 getauft, und wir haben immer noch keinen Namen. Kerra will ihn einfach „Einunddreißig“ nennen. Das geht doch nicht!']);
    yield () => hud.idle;
    const n = yield* this.ask('sae', 'Du siehst ihn jede Nacht. Wie würdest du ihn denn nennen?', ['„Morgenschicht“, nach deinen Leuten.', '„Dickkopf“ würde passen.', 'Wie wäre es mit „Zhins Antwort“?'], 24);
    this.facts.name = RUMPF_NAMEN[Math.max(0, n)];
    hud.speak('sae:zufrieden', ['Morgenschicht … Das gefällt mir. Die beschweren sich dann bestimmt, dass er pünktlicher ist als sie, aber gut.', 'Dickkopf? Du meinst jetzt aber das Schiff und nicht mich, oder? … Weißt du was, den nehme ich.', 'Das klingt so feierlich, da glaubt Kerra am Ende noch, es wäre ihre eigene Idee gewesen. Den nehmen wir.'][n] ?? 'Na gut, dann entscheide ich das. Morgenschicht. Die Leute da unten haben schließlich die meiste Arbeit mit ihm.');
    yield () => hud.idle;
    const [lx, ly] = [this.hull31.x, this.hull31.y];
    this.look(lx, ly, 330, 250, 1.4);
    yield 1.3;
    this.tween(3.4, (q) => { this.painted = Math.ceil(q * this.name.length); });
    yield 4;
    hud.speak('sae:zufrieden', 'So, jetzt steht es drauf. Dann kann Kerra morgen früh auch nichts mehr daran ändern.');
    yield 2.4;
    this.back();
    yield 3.4;
  }

  /** Akt 2: ein Schiff, das vor zehn Sekunden noch nicht da war, und Schläge von der anderen Seite */
  private *klopfen(): Play {
    const h = this.h, hud = this.hud, wx = this.ilva.x, wy = this.ilva.y;
    hud.lamp = true;
    // das Tor zuckt und spuckt etwas aus; in der Werft geht kurz das Licht aus
    this.pulse = 1; sfx.thunder(1); sfx.radioStatic(); h.shake(0.18); h.buzz(60);
    this.tween(1.6, (q) => { this.open = 0.75 * Math.sin(q * Math.PI); });
    this.tween(2.2, (q) => { const f = Math.random() < 0.5 ? 1 : 0.25; this.power = q < 0.8 ? f * q : 1; this.darkFix = 0.72 * (1 - q) * (Math.random() < 0.3 ? 0.4 : 1); });
    this.ilva.gone = false; this.ilva.go = true; this.ilva.v = 9; this.ilva.vMax = 5; this.ilva.ang = 0.9;
    yield 2.3;
    this.power = 1; this.darkFix = 0;
    const post = () => [h.cx, h.cy] as [number, number];
    hud.talk(['Leitstand', 'Äh, Leute, jetzt ist bei mir wirklich alles ausgegangen. War das jemand von euch?', post], ['sae:besorgt', 'Nein, von uns kam das nicht. Das muss draußen gewesen sein, irgendwo beim Tor.'], ['dren', 'Zwei, kommst du bitte mal her? Hier ist ein Schiff. Ich weiß auch nicht, wo das herkommt, eben war da noch nichts.']);
    yield 4;
    h.music('unruhe'); h.tension(0.15);
    yield () => hud.idle;
    hud.goal = { x: wx, y: wy + 60, label: 'Wrack' }; hud.task = 'Zu Dren ans Tor';
    this.gateDark = 0.9;
    yield 1.6;
    const why = yield* this.ask('dren', 'Erzähl mir irgendwas, solange du unterwegs bist, sonst werde ich hier noch nervös. Wieso machst du eigentlich freiwillig Nachtwache?', ['Nachts habe ich meine Ruhe.', 'Irgendwer muss ja wach bleiben.', 'Freiwillig? Es war nichts anderes frei.'], 24);
    hud.speak('dren', ['Ruhe hast du hier wirklich. Mein Vater ist deswegen auf jeder Wache eingeschlafen. … Obwohl, ein bisschen langweiliger wäre es mir gerade ganz recht.', 'Das hat mein Vater auch immer gesagt. Und dann ist er auf jeder Wache eingeschlafen.', 'So bin ich auch dazu gekommen. Eigentlich war das die Wache von meinem Vater, aber der ist hier jedes Mal eingeschlafen.'][why] ?? 'Musst du ja nicht sagen. Mein Vater hat auch nie viel geredet, der ist auf der Wache immer eingeschlafen.');
    this.drones = [];
    yield this.until(() => hud.idle && this.dist(wx, wy) < 430, 18);
    hud.goal = null; h.tension(0.35);
    // Dren kommt dazu, ab hier fliegt er an deiner Seite
    this.wingOn(true);
    hud.speak('dren', 'Das ist doch ein Versorger. Leuchte ihn mal ab, ich bleibe hinter dir. Vielleicht steht irgendwo noch ein Name dran.');
    hud.task = 'Das Wrack anleuchten';
    this.spots = [
      { ox: 0.02, oy: -0.36, q: 0, done: false, text: 'Ilva … Die kenne ich, die hat uns immer den Tee gebracht! Aber die müsste doch seit vier Monaten wieder zu Hause in Tharka sein.' },
      { ox: 0.06, oy: 0.34, q: 0, done: false, text: 'Warte, leuchte da noch mal hin. Da fehlt ja das ganze Heck. Und das ist nicht abgerissen, das hat jemand abgeschnitten, ganz gerade.' },
      { ox: -0.2, oy: 0.02, q: 0, done: false, text: 'Die Rettungskapseln hängen alle noch dran. Das verstehe ich nicht. Wenn mein Schiff auseinanderfällt, steige ich doch in die Kapsel.' },
    ];
    yield this.until(() => hud.idle && this.spots.every((s) => s.done), 38);
    hud.task = '';
    this.spots = [];
    hud.speak('dren', 'Der Bordschreiber läuft noch, den kann ich abhören. Moment … So, hör mal mit.');
    yield () => hud.idle;
    sfx.radioStatic();
    hud.speak('ilva', 'Eintrag einundneunzig. Wir bekommen Tharka immer noch nicht auf den Funk. Der Käpt’n sagt, das liegt an unserer Antenne.');
    yield () => hud.idle;
    hud.speak('ilva', 'Vierundneunzig. An der Antenne liegt es nicht. Wir haben jetzt die Maschinen abgestellt, weil Joss meint, da draußen wäre etwas zu hören.');
    h.tension(0.45);
    yield () => hud.idle;
    sfx.radioStatic();
    hud.speak('ilva', 'Sechsundneunzig. Ich höre es jetzt auch. Es klingt, als … als würde jemand anklopfen.');
    yield () => hud.idle;
    yield 0.8;
    hud.speak('dren', 'Das war der letzte Eintrag. … Blink sie doch mal an, Zwei. Vielleicht sitzt da drin ja noch jemand.');
    hud.lampHint = true;
    { const n = this.lampN; yield 1.6; yield this.until(() => this.lampN > n, 12); hud.lampHint = false; }
    h.tension(0.55);
    // Stille. Dann antwortet etwas, aber nicht das Wrack
    yield 3.6;
    this.hit();
    yield 1.7;
    hud.speak('dren', 'Hast du das auch gehört?');
    yield 1.6;
    for (let i = 2; i <= 11; i++) {
      this.hit();
      if (i === 4) hud.speak('dren', 'Das kommt gar nicht aus dem Wrack. Das kommt vom Tor!');
      if (i === 8) hud.speak('dren', 'Zählst du mit? Ich glaube, das waren jetzt acht.');
      yield 1.34;
    }
    yield 2.8;
    hud.speak('dren', 'Elf. Und jetzt ist es wieder still. … Zwei, das gefällt mir überhaupt nicht.');
    h.tension(0.7);
    yield () => hud.idle;
    const a = yield* this.ask('dren', 'Was machen wir denn jetzt? Wenn ich Kerra wegen ein bisschen Klopfen aus dem Bett hole, reißt sie mir den Kopf ab.', ['Weck sie. Wir geben Alarm.', 'Lass uns erst nachsehen.'], 24);
    this.facts.alarm = a === 0;
    if (a === 0) {
      siren(); this.red = true; h.towers(1.1);
      yield 1.2;
      hud.talk(['kerra', 'Kerra hier. Dren, ich hoffe sehr für dich, dass es nicht wieder um ein Ventil geht.'], ['dren', 'Nein, Chefin. Da hat jemand ans Tor geklopft. Elfmal, von der anderen Seite.']);
      yield () => hud.idle;
      yield 0.9;
      const [x, y] = this.wpos(this.dock(3));
      hud.talk(['kerra', 'Holt die Leute aus den Hallen. Alle, und zwar sofort. Ich komme rüber.'], ['Halle 3', 'Wir sind einundvierzig Leute hier drin. Ist das eine Übung?', () => [x, y]], ['Leitstand', 'Nein, das ist keine Übung. Beeilt euch bitte.', post]);
      yield () => hud.idle;
      siren(0.5);
    } else {
      hud.talk(['dren', a < 0 ? 'Du weißt es auch nicht, was? Na gut, dann schauen wir erst mal nach. Ich habe den Mitschnitt die ganze Zeit laufen lassen.' : 'Ja, das ist mir auch lieber. Ich fliege mal näher ran, ich habe den Mitschnitt die ganze Zeit laufen lassen.'], ['dren', 'Hör dir das mal an. Die Schläge klingen alle verschieden, merkst du das? Als wären das elf Leute, und jeder klopft einmal.']);
      yield () => hud.idle;
    }
    h.tension(0.9);
    yield 0.6;
  }

  /** Akt 3: der Späher mit der Lampe, die Jäger, die Karrak will raus */
  private *tor(): Play {
    const h = this.h, hud = this.hud, [bx, by] = this.wpos(this.dock(2)), [dx3, dy3] = this.wpos(this.dock(3));
    hud.lamp = true;
    hud.speak('dren', 'Das Tor geht auf! Das kann überhaupt nicht sein, da ist seit Monaten kein Strom drauf. Zwei, weg da!');
    sfx.boss(); h.shake(0.25); h.buzz(120);
    this.pulse = 1;
    this.tween(3, (q) => { this.open = q * q; });
    yield 0.8;
    this.look(this.gx, this.gy + 260, 1150, 1500, 1.2);
    yield 1.9;
    // Kontakt 1: allein, schießt nicht, leuchtet
    this.pulse = 0.7;
    const e = h.spawn('n', this.gx, this.gy + 20, Math.PI / 2, 120, this.dock(2));
    e.regie = true; this.contacts++;
    this.emerging.set(e, { t: 0, sec: 1.1 });
    this.scout = { e, i: 0, hold: 0, a: Math.PI / 2, path: [[this.gx - 60, this.gy + 620], [h.cx - 120, h.cy - 900], [dx3 + 60, dy3 - 90], [h.cx + 40, h.cy - 300], [bx - 40, by - 60]] };
    this.gateDark = 0;
    this.tween(1.6, (q) => { this.darkFix = 0.62 * q; });
    h.tension(1);
    yield 2.4;
    hud.speak('dren', 'Da kommt nur einer. Wieso schießt der denn nicht? … Der leuchtet uns an, Zwei.');
    yield 2.4;
    this.back();
    const hurt = () => !h.foes.includes(e) || e.hp < e.max * 0.98 || e.sh < e.shMax * 0.6;
    const p0 = this.scout;
    yield this.until(() => hurt() || p0.i >= 3, 14);
    if (!hurt()) { hud.talk(['sae:besorgt', 'Wer ist das denn da über meinem Dock? Gehört der zu uns?'], ['dren', 'Das ist ein Xenon, Sae. Geh bitte vom Fenster weg.']); yield this.until(() => hurt() || p0.i >= 5, 12); }
    if (!hurt()) { yield this.until(hurt, 2.2); }
    if (!hurt()) hud.speak('kerra', this.facts.alarm ? 'Der sucht hier etwas, oder er zählt uns. Holt ihn runter, bevor er damit fertig ist.' : 'Hier ist Kerra. Wieso steht ein Xenon über meiner Werft, und mich weckt keiner? Holt den da runter!');
    // ab hier wehrt er sich
    this.scout = null; e.regie = false; e.cd = 1.2;
    hud.lamp = false;
    this.tween(1.8, (q) => { this.darkFix = 0.62 * (1 - q); });
    h.music('kampf'); h.wingFire(true);
    yield this.until(() => !h.foes.length, 14);
    if (!h.foes.length) { hud.speak('dren', 'Den hätten wir. Aber der hat die ganze Zeit etwas gesendet, Zwei. Ich glaube, die wissen jetzt ziemlich genau, was hier wo steht.'); yield () => hud.idle; }

    // drei Jäger
    this.flare();
    yield 0.4;
    this.swarm('n', 3, [this.dock(2), this.dock(1), h.wards[0]], 1.35);
    yield 1.6;
    hud.speak('kerra', 'An alle, das ist ein Angriff. Die Frachter verlassen sofort die Docks. Zwei, Dren, ihr haltet uns die Jäger vom Leib.');
    this.alli.go = this.tua.go = true;
    yield this.until(() => !h.foes.length, 30);
    yield 1;
    // Atempause: sie antworten nicht, und sie sehen nicht aus wie Sieger
    // wer Alarm gegeben hat, gibt der Karrak einen Vorsprung
    if (this.facts.alarm) this.fly3();
    hud.talk(['kerra', 'Ich rufe sie die ganze Zeit auf jedem Kanal, den wir haben. Da antwortet niemand. Die stellen nicht einmal eine Forderung.'], ['dren', 'Zwei, hast du dir die mal aus der Nähe angesehen? Die waren schon durchlöchert, bevor wir geschossen haben. Die kommen aus irgendeinem anderen Kampf.'], ['Leitstand', 'Achtung, am Tor tut sich wieder was!', () => [h.cx, h.cy]]);
    yield () => hud.idle;

    // die Karrak: langsam, voll beladen, sechs Leute
    hud.speak('vesh', this.facts.alarm ? 'Hier ist die Karrak. Wir sind schon draußen, zum Glück habt ihr uns rechtzeitig geweckt. Aber wir sind voll beladen, schneller geht es nicht.' : 'Hier ist die Karrak, wir legen jetzt ab. Aber wir sind voll beladen, Zwei. Das wird keine schnelle Flucht.');
    this.fly3();
    const w = this.kw!;
    yield 4.4;
    this.flare();
    yield 0.4;
    this.chase = this.swarm('m', 3, [w, w, w], 1.3);
    for (const e of this.chase) e.regie = true;
    hud.task = 'Die Karrak schützen';
    yield 1.8;
    hud.speak('dren', 'Das sind drei Schwere, und die wollen alle zur Karrak! Komm mit, da müssen wir dazwischen!');
    const out = () => w.dead || Math.hypot(w.ox, w.oy) > 1980;
    yield this.until(out, 13);
    this.tower(0); this.fire[2] = Math.max(this.fire[2], 0.12);
    if (!out()) { hud.call(() => this.wpos(w), 'Karrak · Vesh', 'Ich kann dich sehen, Zwei. Bitte bleib bei uns, ja?'); yield this.until(out, 34); }
    hud.task = ''; hud.goal = null;
    this.facts.karrak = !w.dead;
    if (w.dead) { yield 1.6; hud.talk(['sae:besorgt', 'Die Karrak antwortet nicht mehr. … Dren, da waren sechs Leute drauf.'], ['dren', 'Ich weiß, Sae.']); yield () => hud.idle; }
    else { hud.speak('vesh', 'Sie drehen ab, wir sind durch! Das vergesse ich dir nicht, Zwei. Und das Frühstück holen wir nach, hörst du?'); w.mortal = false; yield () => hud.idle; w.dead = true; this.kw = null; }
    yield this.until(() => !h.foes.length, 16);
    yield 0.8;
  }

  /** Akt 4: drei Korvetten, Dren, und Rumpf 31 schießt aus dem Dock */
  private *zehn(): Play {
    const h = this.h, hud = this.hud, [bx, by] = this.wpos(this.dock(2));
    this.red = true;
    if (!this.wing && !this.dren.gone) this.wingOn(true);
    h.wingFire(true);
    this.flare();
    yield 0.6;
    const [p0, pd, last] = this.swarm('p', 3, [this.dock(3), this.dock(2), this.dock(3)], 1.45);
    this.keeps.add(pd); this.keeps.add(last);
    yield 1.4;
    hud.speak('sae:besorgt', 'Da kommen noch mal drei, und die sind richtig groß. Das sind jetzt schon zehn! Wie viele kommen denn da noch?');
    yield 6;
    this.tower(1); yield 0.8; this.tower(4);
    this.fire[3] = 0.6;
    yield 4;
    yield* this.breakDock3();
    hud.speak('sae:wuetend', this.facts.alarm ? 'Dock 3 bricht auseinander! … Nein, da ist keiner mehr drin. Die sind alle draußen, Zwei, alle einundvierzig, weil ihr sie geweckt habt.' : 'Dock 3 bricht auseinander! Macht die Druckschotten zu! Wer noch in Halle 3 ist, raus da, sofort raus!');
    this.fire[0] = 0.3; this.fire[1] = 0.12;
    last.wd = this.dock(2);
    const low = (e: PrologFoe) => e.hp < e.max * 0.16;
    yield this.until(() => hud.idle && low(pd), 11);

    // Dren
    hud.talk(
      ['dren', 'Zwei, siehst du den Großen da vorne? Der brennt schon und fliegt trotzdem weiter auf Dock 2 zu. Der will gar nicht mehr schießen, der will da reinfliegen!'],
      ['sae:wuetend', 'In mein Dock? Dren, hier unten sind noch über dreißig Leute!'],
    );
    yield () => hud.idle;
    hud.speak('dren', 'Ich weiß, Sae. Schießen kann ich nicht mehr, meine Munition ist alle. … Aber wenn ich ihn vorher ramme, dann kommt er nicht bei euch an.');
    { const w = this.wing; this.dren.gone = false; this.dren.go = false;
      if (w) { this.dren.x = w.x; this.dren.y = w.y; this.dren.ang = w.a; } }
    this.wingOn(false, true);
    pd.regie = true;
    const dir = Math.atan2(by - pd.y, bx - pd.x), dd = Math.hypot(pd.x - bx, pd.y - by);
    // Dren setzt sich schräg vor die Korvette und fliegt neben ihr her, solange er spricht; sie bleibt auf Kurs
    if (Math.hypot(this.dren.x - pd.x, this.dren.y - pd.y) > 700) { this.dren.x = pd.x + Math.cos(dir + 0.7) * 640; this.dren.y = pd.y + Math.sin(dir + 0.7) * 640; }
    this.beside = { e: pd, dir };
    const pv = Math.min(52, Math.max(7, (dd - 420) / 17));
    this.look((pd.x + this.dren.x) / 2, (pd.y + this.dren.y) / 2, 760, 860, 1.1);
    this.slow = 0.75;
    this.push = { e: pd, dir, v: pv };
    const mid = (ok: () => boolean, max: number): Wait => { const t0 = this.t; return () => { this.cam.x = (pd.x + this.dren.x) / 2; this.cam.y = (pd.y + this.dren.y) / 2; return ok() || this.t - t0 > max; }; };
    yield mid(() => hud.idle, 14);
    hud.speak('dren', 'Du bleibst mir wach, Zwei, hörst du?');
    yield mid(() => false, 1.7);
    this.beside = null; this.dive = pd; this.dren.v = 60;
    yield mid(() => Math.hypot(this.dren.x - pd.x, this.dren.y - pd.y) < 34, 6);
    this.dren.gone = true; this.dive = null; this.push = null;
    this.keeps.delete(pd);
    h.boom(pd.x, pd.y, 3.4, 230); h.shake(0.5); h.buzz(220);
    for (const [size, max] of [[260, 0.6], [560, 1]]) h.fx.add({ x: pd.x, y: pd.y, kind: 'ring', color: '#cfeaff', size, max });
    h.kill(pd);
    hud.clear();
    h.music(null, 1.2);
    this.slow = 0.55;
    yield 2.8;
    this.slow = 1;
    this.back();
    yield 1.6;
    hud.speak('sae:besorgt', 'Dren? Dren, melde dich bitte. … Dren?');
    yield () => hud.idle;
    yield 1;
    hud.talk(
      ['kerra', 'Er kann dir nicht mehr antworten, Sae. Er ist in das Schiff hineingeflogen, bevor es euch treffen konnte. … Dren ist tot.'],
      ['sae:besorgt', 'Nein. … Nein, der hat doch eben noch mit mir geredet.'],
    );
    yield () => hud.idle;
    hud.speak('kerra', `Zwei, ich weiß, was ich da verlange. Aber ${h.foes.length > 1 ? 'da sind noch zwei von ihnen' : 'einer von ihnen ist noch da'}, und du bist der einzige Pilot, den wir noch haben. Schaffst du das?`);
    yield 2.4;
    h.music('kampf');
    yield () => hud.idle;

    // Rumpf 31 fährt hoch
    if (h.foes.includes(p0)) p0.wd = this.dock(2);
    hud.speak('sae', `Das klingt jetzt verrückt, aber ${this.der} hat schon Strom auf dem Geschütz. Halt mir die Kerle noch eine halbe Minute vom Dock weg, dann schieße ich da raus!`);
    hud.bar = { label: this.name, v: 0, hold: false }; hud.task = 'Dock 2 schützen';
    hud.goal = { x: bx, y: by, label: this.name };
    let said = false, dark = false;
    { let tp = this.t; yield () => {
      const dt = this.t - tp, b = hud.bar!; tp = this.t;
      b.hold = this.dock(2).flash > 0 || h.foes.some((e) => Math.hypot(e.x - bx, e.y - by) < 330);
      b.v = Math.min(1, b.v + (dt / 34) * (b.hold ? 0.45 : low(last) ? 1.7 : 1));
      this.charge31 = Math.max(0, (b.v - 0.55) / 0.45);
      if (!said && b.v > 0.55 && hud.idle) { said = true; hud.speak('sae', low(last) ? 'Der brennt ja schon! Lass ihn ruhig kommen, Zwei, ich habe ihn gleich vor dem Rohr.' : 'Ich nehme mir jetzt den Strom von der ganzen Werft. Also nicht erschrecken, wenn gleich überall das Licht ausgeht!'); this.tween(1.4, (q) => { this.power = 1 - 0.8 * q; }); }
      if (said && !dark && b.v > 0.72) { dark = true; hud.call(() => this.nim(), 'Nim · Wohnring', 'Nachtlicht? Hier ist alles dunkel. Bist du noch da?'); }
      return b.v >= 1;
    }; }
    hud.bar = null; hud.task = ''; hud.goal = null;
    hud.shout('sae:wuetend', 'Zwei, geh aus dem Weg, ich schieße jetzt!');
    if (h.foes.includes(p0)) { this.keeps.add(p0); p0.regie = true; }
    // der letzte steht, wo ihn das Rohr trifft
    last.regie = true;
    { const a = this.hull31.ang, d = Math.hypot(last.x - bx, last.y - by); if (d < 260 || d > 1150) h.put(last, bx + Math.cos(a - 0.25) * 720, by + Math.sin(a - 0.25) * 720, last.ang); }
    this.look((bx + last.x) / 2, (by + last.y) / 2, 1050, 1250, 0.9);
    yield 1.5;
    yield* this.shot31(last);
    if (h.foes.includes(p0)) { this.keeps.delete(p0); h.boom(p0.x, p0.y, 2, 130); h.kill(p0); }
    h.music(null, 2);
    this.power = 1; this.red = false;
    yield 1.4;
    // sie glauben, es ist vorbei
    cheer(); this.party = 7;
    this.tween(2.5, (q) => { this.open = 1 - q; });
    { const [x, y] = this.wpos(this.dock(1)); hud.talk(
      ['Kranführer Ollo', 'Hast du gerade aus dem Dock geschossen? Sae, du bist ja völlig irre!', () => [x, y]],
      ['sae:zufrieden', 'Er hat geschossen! Der hat noch nicht mal einen Boden im Maschinenraum, und er hat geschossen!'],
    ); }
    yield 1.8;
    this.back();
    yield () => hud.idle;
    hud.speak('kerra', 'Das waren zehn Schiffe, und mehr sehe ich auf dem Schirm nicht. Komm rein, Zwei. … Und dann holen wir Dren nach Hause.');
    hud.lamp = true;
    hud.goal = { x: h.cx, y: h.cy + 90, label: 'Landeplatz' }; hud.task = 'Landen';
    yield () => hud.idle;
    if (this.facts.karrak) hud.talk(['vesh', 'Zwei, hier ist noch mal die Karrak. Wir haben das alles mit angesehen und drehen jetzt um. Ich mache dir das Brot noch mal warm.']);
    else hud.talk(['Leitstand', 'Dein Tee steht hier noch, Zwei. Ich glaube, ich mache dir besser einen neuen.', () => [h.cx, h.cy]]);
    yield this.until(() => hud.idle && this.dist(h.cx, h.cy) < 330, 18);
    hud.goal = null; hud.task = '';
    yield 1.2;
  }

  /** Akt 5: der elfte Schlag */
  private *elf(): Play {
    const h = this.h, hud = this.hud;
    this.red = false;
    if (this.t - this.aktT > 0.1 || this.t < 1) yield 2.2;
    // jemand hat mitgezählt
    hud.lamp = false; hud.clear(); hud.near = []; this.party = 0;
    this.tween(0.9, (q) => { this.power = Math.random() < 0.5 ? 1 - q : 0.1; });
    hud.tally = 10; this.hit();
    yield 2.6;
    hud.talk(
      ['kerra', this.facts.alarm ? 'Was war das denn jetzt? … Moment mal. Dren hat doch elf Schläge am Tor gezählt.' : 'Was war das denn jetzt für ein Schlag?'],
      ['Leitstand', this.facts.alarm ? 'Ja, elf. Und gekommen sind bis jetzt zehn Schiffe, Chefin.' : 'So hat es vorhin am Tor auch geklopft, Chefin. Dren hat mitgezählt, das waren elf Schläge. Und gekommen sind bis jetzt zehn Schiffe.', () => [h.cx, h.cy]],
    );
    yield () => hud.idle;
    sfx.boss();
    this.flare();
    this.tween(1.2, (q) => { this.open = q; });
    this.look(this.gx, this.gy + 380, 1500, 2100, 1.6);
    yield 1.5;
    h.wide(0.74);
    const k = this.k = h.spawnK(this.gx, this.gy, Math.PI / 2);
    this.keeps.add(k);
    this.contacts++;
    this.emerging.set(k, { t: 0, sec: 4.4 });
    this.kPath = { t: 0, sec: 27, x0: this.gx, y0: this.gy + 30, x1: h.cx + 700, y1: h.cy - 1720 };
    sfx.rumpf('knarren', 0.9);
    this.tween(4.4, () => h.shake(0.1));
    h.music('kampf');
    yield 5;
    this.power = 0.7;
    this.back();
    hud.speak('sae:besorgt', 'Der kommt direkt auf uns zu. Er hat gesehen, dass der Schuss von hier kam, oder?');
    yield () => hud.idle;
    hud.speak('sae:besorgt', 'Ich habe hier unten noch zweiunddreißig Leute und acht Kapseln. Kannst du ihn irgendwie aufhalten, Zwei? Schieß auf seine Geschütze!');
    hud.pods = [0, 8]; hud.task = 'Geschütze zerstören, Zeit gewinnen';
    // jedes zerstörte Geschütz hält den Schuss auf; die Kapseln starten im festen Takt
    const n0 = h.guns(k), start = this.t, [dx, dy] = this.wpos(this.dock(2));
    let pods = 0, next = start + 2.2, praised = false, towers = 0;
    yield () => {
      const t = this.t - start, down = n0 - h.guns(k);
      if (!praised && down && hud.idle) { praised = true; hud.speak('sae:zufrieden', 'Ja, genau so! Das hält ihn auf, mach weiter!'); }
      if (this.t > next && pods < 7) { next = this.t + 3.7; pods++; hud.pods = [pods, 8]; this.launchPod(dx, dy); }
      if (t > 6 + towers * 5 && towers < 3) this.tower([2, 5, 3][towers++]);
      const need = 20 + Math.min(9, down * 2.2);
      this.charge = clamp01((t - need + 9) / 9) * 0.8;
      return t > need || pods >= 7;
    };
    pods++; hud.pods = [pods, 8]; this.launchPod(dx, dy);
    this.facts.saved = pods * 4;
    hud.task = '';
    hud.shout('sae:wuetend', pods >= 8 ? 'Alle raus, ich sitze in der letzten Kapsel! Jetzt hau ab da, Zwei, los!' : 'Es reicht nicht mehr für alle, ich muss jetzt in die Kapsel. … Hau ab da, Zwei!');
    this.tween(3.4, (q) => { this.charge = Math.max(this.charge, 0.8 + 0.2 * q); });
    yield 2.8;
    // der Schuss ist immer im Bild, egal wo du gerade fliegst
    { const [mx, my] = this.muzzle(); this.look((mx + dx) / 2, (my + dy) / 2 + 40, 1350, 1500, 1.4); }
    yield 1.8;
    yield* this.killDock2();
  }

  /** Akt 6: Antrieb aus, Funk aus, Luft für neun Stunden */
  private *stille(): Play {
    const h = this.h, hud = this.hud, [bx, by] = this.wpos(this.dock(2));
    if (!this.burnt) { this.burnt = true; this.hull31.gone = true; this.dock(2).dead = true; this.fire[2] = 1; this.open = 1; }
    if (!this.k) { this.k = h.spawnK(h.cx, h.cy - 1600, Math.PI / 2); this.contacts = 11; this.keeps.add(this.k); }
    hud.white = 1; hud.black = 0; hud.title = null;
    this.locked = true; this.steers = true; this.still = true;
    this.hudGoal = 0; this.hudA = 0; this.barsGoal = 1;
    hud.clear(); hud.ghost = 0; hud.pods = null; hud.goal = null; hud.near = []; hud.lamp = false; hud.task = '';
    h.release();
    h.hull = 4;
    h.music(null, 0.05);
    muffle(true);
    this.slow = 0.35;
    yield 0.15;
    // im Weißen: Die Druckwelle hat dich rechts unterhalb von Dock 2 geschleudert. Du rutschst noch ein Stück und bleibst liegen;
    // was von den Xenon übrig ist, sammelt sich nördlich und fliegt nach Süden ab
    h.px = bx + 270; h.py = by + 470; h.pvx = 62; h.pvy = 48; h.aimA = 1.1; this.spin = 1.1;
    h.thrust = 0; this.stillT = 0; this.wake = false;
    const lx = h.px + h.pvx / BREMSE, ly = h.py + h.pvy / BREMSE;
    this.bits = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4 + 0.5, d = 38 + 17 * i; return { x: lx + Math.cos(a) * d, y: ly + Math.sin(a) * d * 0.9, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, a: i, va: (i % 2 ? 1 : -1) * (0.05 + 0.03 * (i % 4)), i, s: 0.5 + 0.13 * (i % 4) }; });
    let i = 0;
    for (const e of h.foes) {
      if (e === this.k) continue;
      const side = i % 2 ? 1 : -1;
      h.put(e, h.px + side * (120 + 70 * i) - 60, h.py - 520 - 170 * i, Math.PI / 2 + 0.06);
      e.vx = 0; e.vy = 280;
      i++;
    }
    this.emerging.clear(); this.pods = []; this.charge = 0;
    const k = this.k!;
    // seitlich versetzt: Neben ihm bleibt ein Streifen stehender Raum zu sehen, daran erkennt man, wer fliegt und wer liegt
    h.put(k, lx - 300, h.py - 2900, Math.PI / 2 + 0.02); k.vx = -3; k.vy = 165;
    this.kPath = null;
    this.cam.x = lx; this.cam.y = ly; this.cam.z = this.fit(250); this.cam.k = 1;
    this.camSpan = 250;
    this.tween(3.2, (q) => { hud.white = Math.pow(1 - q, 1.6); hud.helm = q; });
    this.tween(3.5, (q) => { this.slow = mix(0.35, 1, q); });
    this.tween(4, (q) => { this.camSpan = mix(250, 290, q); });
    yield 3.4;
    hud.show({ small: 'Der Antrieb ist aus, das Schiff bleibt liegen. Der Funk ist auch weg. Die Luft reicht noch für neun Stunden.', low: true }, 6.4);
    // Kamera zurück: Er kommt von oben ins Bild, du liegst
    yield 1.2;
    { const s0 = this.camSpan; this.tween(6.5, (q) => { const e = ease(q); this.camSpan = mix(s0, 700, e); this.camOff = [80 * e, 0]; }); }
    yield 6.2;
    // er kommt, mit Licht
    this.hunt = true; this.kLight = 1;
    this.tween(2.5, (q) => { this.darkFix = 0.8 * q; });
    h.music('unruhe', 0.5); h.tension(0.8);
    sfx.rumpf('knarren', 1);
    hud.show({ small: 'Er sucht nach Überlebenden. Jetzt bloß nicht das Steuer anfassen.', low: true }, 4.4);
    yield () => k.y > h.py - 760;
    // sein Bug ist unter dir: näher heran, dann wieder zurück, wenn das Heck kommt
    sfx.rumpf('knarren', 1); h.buzz(160);
    { const s0 = this.camSpan; this.tween(4, (q) => { this.camSpan = mix(s0, 420, ease(q)); }); }
    yield () => k.y > h.py + 380;
    sfx.rumpf('knarren', 1);
    { const s0 = this.camSpan; this.tween(5, (q) => { this.camSpan = mix(s0, 740, ease(q)); }); }
    yield () => k.y > h.py + 640;
    this.hunt = false;
    yield 0.8;
    hud.show({ small: 'Er hält gar nicht an. Und sein Licht zeigt nicht auf die Werft, sondern zurück zum Tor.', low: true }, 8);
    this.tween(6, (q) => { this.darkFix = mix(0.8, 0.35, q); this.kLight = 1 - Math.max(0, q - 0.6) * 2.5; });
    yield 8.2;
    h.music(null, 3);
    // Stunde eins: das ganze Bild
    { const s0 = this.camSpan; this.tween(7, (q) => { const e = ease(q); this.camSpan = mix(s0, 1750, e); this.camOff = [mix(80, -300, e), -330 * e]; this.darkFix = 0.35 * (1 - q); }); }
    yield 1.6;
    hud.show({ small: 'Nach einer Stunde brennt Dock 2 immer noch.', low: true }, 5);
    yield 5.4;
    // Stunde vier: das Schild
    yield* this.blink(() => {
      this.fire = [0, 0, 0.03, 0]; this.open = 0; this.kLight = 0;
      this.camSpan = 400; this.camOff = [0, -46]; this.camSnap = true; this.darkFix = 0.55; this.spin = 0.04; h.pvx = h.pvy = 0;
      if (this.k) h.put(this.k, h.px, h.py + 9000, Math.PI / 2);
      // die beiden Hälften ziehen langsam hinter dem eigenen Schiff vorbei
      this.wrack = { x: h.px + 92, y: h.py - 150, a: -0.22, vx: -15, vy: 2.5, va: 0.012, t: 0 };
    });
    hud.show({ small: `In der vierten Stunde geht das Feuer aus. Dann treibt die „${this.name}“ vorbei, in zwei Teilen.`, low: true }, 7);
    yield 10.4;
    // Stunde acht: die Lampe
    yield* this.blink(() => { this.fire = [0, 0, 0, 0]; this.wrack = null; this.bits = []; this.camSpan = 430; this.camOff = [0, 0]; this.camSnap = true; this.darkFix = 0.93; this.spin = 0.03; const [x, y] = this.nim(); [h.px, h.py] = h.quer ? [x + 250, y + 70] : [x + 90, y + 290]; h.pvx = h.pvy = 0; });
    hud.show({ small: 'Nach acht Stunden schmeckt die Luft nach Metall. Aber die Lampe geht noch.', low: true }, 6);
    yield 5;
    const l0 = this.lampN;
    this.sos = true;
    yield this.until(() => this.lampN > l0, 9);
    if (this.lampN === l0) hud.show({ small: 'Auf den Bildschirm tippen, um zu blinken', low: true }, 5);
    yield this.until(() => this.lampN >= l0 + 3, 11);
    if (this.lampN > l0) hud.show({ small: 'Es antwortet niemand.', low: true }, 2.8);
    yield 3.4;
    // zweimal kurz: Nim lebt noch
    this.nimT = 0;
    yield 2.6;
    const l1 = this.lampN;
    yield this.until(() => this.lampN > l1, 6);
    yield 0.8; this.nimT = 0;
    yield 1.2;
    hud.show({ small: 'Zweimal kurz. Nim ist noch am Leben.', low: true }, 5);
    yield 3;
    // Fenster für Fenster geht das Licht an, dann kommt jemand
    this.tween(4.5, (q) => { this.windows = q * 10; });
    this.tween(6, (q) => { this.darkFix = mix(0.93, 0.62, q); });
    yield 2.6;
    const f = this.far = { x: h.px - (h.quer ? 420 : 300), y: h.py + (h.quer ? -60 : -120), ship: 0 };
    this.tween(8, (q) => { f.ship = q; });
    yield 2.2;
    hud.show({ small: this.facts.karrak ? 'Die Karrak ist zurückgekommen.' : 'Sae kommt mit dem Schlepper.', low: true }, 4.8);
    yield 4.6;
    this.sos = false;
    this.tween(2.4, (q) => { hud.black = q; });
    yield 2.9;
    hud.helm = 0;
    hud.show({ big: 'Elf Wochen später' }, 2.8);
    yield 2.6;
  }
  /** im Dunkeln treiben: jeder Tipp lässt die Lampe blinken */
  private sos = false;

  /** kurz schwarz, dahinter ist Zeit vergangen */
  private *blink(f: () => void): Play {
    this.tween(0.9, (q) => { this.hud.black = q; });
    yield 1.5;
    f();
    this.tween(1.4, (q) => { this.hud.black = 1 - q; });
    yield 0.7;
  }

  /** Dock 3: Brände laufen über den Rumpf, dann zerbricht es in Stücke */
  private *breakDock3(): Play {
    const h = this.h, d = this.dock(3), [x, y] = this.wpos(d);
    for (let i = 0; i < 5; i++) { const [ox, oy] = this.onDock(d); h.boom(x + ox, y + oy, 1.2 + i * 0.25, 60 + i * 14); yield 0.24; }
    d.dead = true;
    this.fire[3] = 0;
    const img = projectileSprite(d.spr);
    if (img) h.breakUp(img, d.size, x, y, d.rot - Math.PI / 2, -10, -4);
    h.shake(0.4);
    yield 1.6;
  }

  /** Rumpf 31 feuert aus dem Dock heraus */
  private *shot31(e: PrologFoe): Play {
    const h = this.h, p = this.hull31, mx = p.x + Math.cos(p.ang) * p.size * 0.47, my = p.y + Math.sin(p.ang) * p.size * 0.47;
    sfx.thunder(1); h.buzz(260);
    this.hud.white = 0.4; this.tween(0.45, (q) => { this.hud.white = 0.4 * (1 - q); });
    for (let i = 0; i < 9; i++) {
      for (let q = -2; q <= 2; q++) h.beam(mx + q * 3, my, e.x + q * 3, e.y + Math.abs(q) * 3, q ? '#ff9a4a' : '#fff0d8');
      h.boom(e.x + (Math.random() - 0.5) * e.r * 2, e.y + (Math.random() - 0.5) * e.r * 2, 1.6, 90, { quiet: i % 3 !== 0 });
      h.shake(0.4);
      h.fx.add({ x: mx, y: my, kind: 'flash', color: '#ffd8a0', size: 70 + Math.random() * 40, max: 0.14 });
      yield 0.09;
    }
    this.charge31 = 0;
    this.keeps.delete(e);
    h.boom(e.x, e.y, 3.6, 260);
    h.kill(e);
  }

  /** Der Strahl des Xenon K trifft Dock 2, der Tank von Rumpf 31 geht hoch; die Druckwelle erreicht dich überall */
  private *killDock2(): Play {
    const h = this.h, d = this.dock(2), [x, y] = this.wpos(d);
    sfx.thunder(1);
    for (let i = 0; i < 12; i++) {
      const [mx, my] = this.muzzle(), [ox, oy] = this.onDock(d), tx = x + ox * 0.35, ty = y + oy * 0.35;
      for (let q = -3; q <= 3; q++) h.beam(mx + q * 3.2, my, tx + q * 2.2, ty + Math.abs(q) * 4, Math.abs(q) < 2 ? '#ffd8c8' : '#ff3a2a');
      h.boom(x + ox, y + oy, 1.4, 70 + i * 6, { quiet: i % 3 !== 0 });
      h.shake(0.35);
      this.fire[2] = Math.min(1, 0.2 + i * 0.07);
      yield 0.11;
    }
    this.charge = 0;
    d.dead = true;
    this.hull31.gone = true;
    this.burnt = true;
    h.boom(x, y, 5, 640); h.buzz(400);
    for (const [size, max] of [[700, 0.9], [1300, 1.3], [2100, 1.8], [2900, 2.4]]) h.fx.add({ x, y, kind: 'ring', color: '#ffe2b8', size, max });
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, v = 300 + Math.random() * 900; h.fx.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: 'chunk', color: '#6a5a4e', size: 3 + Math.random() * 7, max: 2.5 + Math.random() * 2, drag: 0.4, trail: true, tone: 0, vr: (Math.random() - 0.5) * 8 }); }
    this.hud.white = 0.55;
    this.tween(0.5, (q) => { if (!this.still) this.hud.white = 0.55 * (1 - q); });
    this.wave = 0;
    yield 0.75;
    yield () => this.wave > Math.hypot(h.px - x, h.py - y) || this.wave > 1300;
  }

  // ---------- kleine Regiebefehle ----------

  private tween(sec: number, f: (q: number) => void): void { this.tweens.push({ t: 0, sec, f }); f(0); }
  private until(ok: () => boolean, max: number): Wait { const t0 = this.t; return () => ok() || this.t - t0 > max; }
  /** Frage mit Antworten; −1 = geschwiegen. Auch Schweigen ist eine Antwort */
  private *ask(who: string, text: string, opts: readonly string[], dur: number): Play<number> {
    this.hud.speak(who, text);
    yield () => this.hud.say?.text === text;
    // erst die Frage, dann die Antworten
    yield Math.min(3.8, text.length / 46 + 0.4);
    const a = this.hud.ask = { opts, t: 0, dur, done: null as number | null, rects: [] };
    yield () => a.done !== null || a.t > a.dur;
    if (a.done === null) { a.done = -1; a.t = 0; }
    yield 0.6;
    this.hud.ask = null;
    return a.done;
  }
  /** Kamera zu einer Stelle, mit Kinobalken und ohne Anzeigen */
  private look(x: number, y: number, span: number, tall: number, sec: number): void {
    this.cam.x = x; this.cam.y = y; this.cam.z = this.fit(span, tall);
    const k0 = this.cam.k;
    this.hudGoal = 0; this.barsGoal = 1;
    this.tween(sec, (q) => { this.cam.k = mix(k0, 1, ease(q)); });
  }
  private back(): void {
    this.barsGoal = 0;
    this.tween(1.2, (q) => { this.cam.k = 1 - ease(q); if (q > 0.6) this.hudGoal = 1; });
  }
  private flare(): void { this.pulse = 1; sfx.thunder(0.8); }
  /** Schlag gegen das Tor */
  private hit(): void {
    this.beat = 1; this.hud.tally++; this.hud.tallyT = 0;
    knock(0.95); this.h.shake(0.16); this.h.buzz(70);
    for (const [size, max] of [[620, 0.7], [900, 1.1]]) this.h.fx.add({ x: this.gx, y: this.gy, kind: 'ring', color: '#bcd2f0', size, max });
  }

  /** Gruppe kommt aus dem Tor und fächert auf; tough: Vielfaches der Hülle */
  private swarm(kind: 'n' | 'm' | 'p', n: number, targets: PrologWard[], tough = 1): PrologFoe[] {
    this.pulse = 1;
    const out: PrologFoe[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + ((i - (n - 1) / 2) / n) * 0.9, x = this.gx + (i - (n - 1) / 2) * 90, y = this.gy + 20;
      const t = targets[i % targets.length];
      const e = this.h.spawn(kind, x, y, a, kind === 'p' ? 90 : 220, t.dead ? this.h.wards[0] : t);
      e.hp *= tough; e.max *= tough;
      this.emerging.set(e, { t: -i * 0.12, sec: kind === 'p' ? 1.6 : 0.8 });
      this.contacts++;
      out.push(e);
    }
    sfx.alarm();
    return out;
  }

  private tower(i: number, quiet = false): void {
    const w = this.h.wards[0], t = w.tur[i];
    if (t.hp <= 0) return;
    t.hp = 0;
    if (!quiet) this.h.boom(this.h.cx + w.ox + t.ox, this.h.cy + w.oy + t.oy, 1.2, 40);
  }

  /** Dren an deine Seite (Flügelmann) oder weg; keep: seine Kulisse bleibt, wo sie ist */
  private wingOn(on: boolean, keep = false): void {
    if (on) { const d = this.dren; this.wing = this.h.wingman([d.x, d.y, d.ang]); this.h.wingFire(false); d.gone = true; d.go = false; }
    else { this.wing = null; this.h.wingman(null); if (!keep) this.dren.gone = true; }
  }

  /** Karrak legt ab: aus der Kulisse wird ein Schutzziel, das sich bewegt */
  private fly3(): void {
    if (this.kw || this.karrak.gone) return;
    const p = this.karrak, h = this.h;
    p.gone = true; this.kv = 0;
    this.kw = { kind: 'station', name: 'Karrak', ox: p.x - h.cx, oy: p.y - h.cy, hull: 1000, max: 1000, flash: 0, dead: false, ph: 0, tur: [], size: p.size, spr: p.spr, rot: p.ang + Math.PI / 2, mortal: true };
    h.addWard(this.kw);
  }
  /** aus shooter.ts: ein Schutzziel ist verloren */
  onWardLost(w: PrologWard): void {
    const h = this.h, [x, y] = this.wpos(w), img = projectileSprite(w.spr);
    h.boom(x, y, 1.8, 90);
    if (img) h.breakUp(img, w.size, x, y, w.rot - Math.PI / 2, Math.cos(w.rot - Math.PI / 2) * this.kv, Math.sin(w.rot - Math.PI / 2) * this.kv);
    h.shake(0.3);
  }

  private launchPod(x: number, y: number): void {
    const d = this.dock(2), i = this.pods.length, a = 0.55 + (i % 4) * 0.22 - 0.3, [ox, oy] = this.onDock(d);
    this.pods.push({ x: x + ox * 0.6, y: y + oy * 0.6, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, a, t: 0 });
    this.h.fx.burst(x + ox * 0.6, y + oy * 0.6, '#bfe8ff', 8, 80, 1.4, 'spark', 0.4);
    sfx.launch();
  }

  /** Zufällige Stelle auf dem Rumpf eines Docks (die beiden Arme und das Heck), gegenüber seiner Mitte */
  private onDock(d: PrologWard): [number, number] {
    const s = d.size, side = Math.random() < 0.5 ? -1 : 1, u = Math.random();
    const lx = u < 0.7 ? side * s * (0.17 + Math.random() * 0.06) : (Math.random() - 0.5) * s * 0.4, ly = u < 0.7 ? (Math.random() - 0.5) * s * 0.8 : s * (0.2 + Math.random() * 0.22);
    const c = Math.cos(d.rot), n = Math.sin(d.rot);
    return [lx * c - ly * n, lx * n + ly * c];
  }
  /** Bugspitze des Xenon K */
  private muzzle(): [number, number] {
    const k = this.k;
    if (!k) return [this.gx, this.gy];
    return [k.x + Math.cos(k.ang) * k.r * 2.2, k.y + Math.sin(k.ang) * k.r * 2.2];
  }

  // ---------- Eingaben ----------

  /** Finger auf dem Bild: Antwort, Lampe, oder ein Zucken im Wrack. true = erledigt, nicht weiterreichen */
  tap(x: number, y: number): boolean {
    if (this.still) { if (this.sos) this.lamp(); else if (this.hunt) this.twitch(); return true; }
    if (this.hud.tap(x, y)) return true;
    if (!this.hud.lamp || this.locked) return false;
    const [bx, by, br] = this.h.btnLamp;
    if (Math.hypot(x - bx, y - by) > br + 10) return false;
    this.lamp();
    return true;
  }
  /** Tastatur: Ziffern antworten, L (oder R) ist die Lampe */
  key(code: string): boolean {
    const n = /^(?:Digit|Numpad)([1-3])$/.exec(code);
    if (n && this.hud.ask) return this.hud.answer(Number(n[1]) - 1);
    if (this.still) { if (this.sos) this.lamp(); else if (this.hunt) this.twitch(); return true; }
    if ((code === 'KeyL' || code === 'KeyR') && this.hud.lamp && !this.locked) { this.lamp(); return true; }
    return false;
  }
  private lamp(): void {
    if (this.lampT < 0.45) return;
    this.lampT = 0; this.lampN++;
    lampClick(true);
  }
  /** Steuer berührt, während der Xenon K sucht: Dampf aus der Düse, das Licht bleibt an dir hängen */
  private twitch(): void {
    const h = this.h;
    if (this.seen > 2.2) return;
    this.seen = 3.4; this.spin += 0.5; h.pvx += (Math.random() - 0.5) * 14; h.pvy += (Math.random() - 0.5) * 14;
    for (let i = 0; i < 12; i++) h.fx.add({ x: h.px - Math.cos(h.aimA) * 16, y: h.py - Math.sin(h.aimA) * 16, vx: -Math.cos(h.aimA + (Math.random() - 0.5)) * 60, vy: -Math.sin(h.aimA + (Math.random() - 0.5)) * 60, kind: 'smoke', color: '#b8c4cc', size: 4 + Math.random() * 5, max: 1.2, drag: 1.2, alpha: 0.5 });
    sfx.rumpf('scan', 1); h.buzz(90);
    this.hud.show({ small: 'Nicht bewegen!', low: true }, 3);
  }

  // ---------- Ablauf ----------

  onKill(e: object): void { this.kills++; this.emerging.delete(e); }

  /** Überspringen oder Schließen: Ton wieder normal */
  end(): void { muffle(false); }

  update(dt: number): void {
    const hud = this.hud;
    this.t += dt;
    for (const w of [...this.tweens]) { w.t += dt; w.f(Math.min(1, w.t / w.sec)); }
    this.tweens = this.tweens.filter((w) => w.t < w.sec);
    hud.update(dt);
    const min = Math.floor(this.clock0 + this.t / 60);
    hud.clock = `03:${String(Math.min(59, min)).padStart(2, '0')}`;
    // Drehbuch
    this.waited += dt;
    while (!this.done && (typeof this.wait === 'number' ? this.waited >= this.wait : this.wait())) {
      const r = this.co.next();
      this.waited = 0;
      if (r.done) { this.done = true; break; }
      this.wait = r.value;
    }
    this.hudA += (this.hudGoal - this.hudA) * Math.min(1, dt * 5);
    hud.bars += (this.barsGoal - hud.bars) * Math.min(1, dt * 3.5);
    const sd = dt * this.slow;
    this.pulse = Math.max(0, this.pulse - dt * 0.7);
    this.beat = Math.max(0, this.beat - dt * 1.5);
    { const was = this.lampT; this.lampT += dt; if (was < 0.4 && this.lampT >= 0.4) lampClick(false); }
    if (this.wink >= 0) { this.wink += dt; if (this.wink > 4) this.wink = -1; }
    this.party = Math.max(0, this.party - dt);
    this.seen = Math.max(0, this.seen - dt);
    if (this.wave >= 0 && !this.still) this.wave += dt * 1050;
    for (const [e, m] of this.emerging) { m.t += dt; if (m.t > m.sec) this.emerging.delete(e); }
    if (this.wing) this.wing.hp = this.wing.max;
    this.moveProps(sd);
    this.moveKarrak(sd);
    if (this.chase.length) this.moveChase(sd);
    this.moveScout(sd);
    this.moveK(sd);
    this.burn(sd);
    if (this.spots.length) this.lightSpots(dt);
    if (this.still) this.drift(sd, dt);
    this.moveBeam(dt);
    // Dunkelheit: fest gesetzt oder vor dem Tor, wo kein Licht der Werft mehr hinkommt
    const want = Math.max(this.darkFix, this.gateDark * clamp01(1 - (this.dist(this.gx, this.gy) - 700) / 1000));
    this.dark += (want - this.dark) * Math.min(1, dt * 5);
    if (this.charge > 0) this.gather(this.muzzle(), this.charge, '#ff6a4a', '#ff4a3a', dt);
    if (this.charge31 > 0) { const p = this.hull31; this.gather([p.x + Math.cos(p.ang) * p.size * 0.47, p.y + Math.sin(p.ang) * p.size * 0.47], this.charge31, '#ffb870', '#ffc890', dt); }
  }

  /** Funken laufen vor einem Rohr zusammen */
  private gather([mx, my]: [number, number], k: number, spark: string, flash: string, dt: number): void {
    const h = this.h;
    for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, d = 90 + Math.random() * 150; h.fx.add({ x: mx + Math.cos(a) * d, y: my + Math.sin(a) * d, tx: mx, ty: my, kind: 'spark', color: spark, size: 1.2 + k, max: 0.7 }); }
    if (Math.random() < dt * 14) h.fx.add({ x: mx, y: my, kind: 'flash', color: flash, size: 20 + 60 * k, max: 0.16 });
  }

  private moveProps(dt: number): void {
    const h = this.h;
    if (this.push) { const { e, dir, v } = this.push; h.put(e, e.x + Math.cos(dir) * v * dt, e.y + Math.sin(dir) * v * dt, e.ang + wrap(dir - e.ang) * Math.min(1, dt * 3)); }
    if (this.beside) {
      const { e, dir } = this.beside, d = this.dren, x = e.x + Math.cos(dir + 0.75) * 430, y = e.y + Math.sin(dir + 0.75) * 430, k = Math.min(1, dt * 0.9);
      d.x += (x - d.x) * k; d.y += (y - d.y) * k; d.ang += wrap(dir - d.ang) * Math.min(1, dt * 1.6);
      if (Math.random() < dt * 20) h.fx.add({ x: d.x - Math.cos(d.ang) * 20, y: d.y - Math.sin(d.ang) * 20, vx: -Math.cos(d.ang) * 50, vy: -Math.sin(d.ang) * 50, kind: 'ember', color: '#ffb070', size: 1.8, max: 0.6 });
    }
    // Dren stürzt sich auf die Korvette
    if (this.dive && !this.dren.gone) {
      const d = this.dren, e = this.dive, a = Math.atan2(e.y - d.y, e.x - d.x);
      d.ang += wrap(a - d.ang) * Math.min(1, dt * 3.4); d.v = Math.min(430, d.v + dt * 170);
      d.x += Math.cos(d.ang) * d.v * dt; d.y += Math.sin(d.ang) * d.v * dt;
      for (let i = 0; i < 2; i++) h.fx.add({ x: d.x - Math.cos(d.ang) * 20, y: d.y - Math.sin(d.ang) * 20, vx: -Math.cos(d.ang) * 90 + (Math.random() - 0.5) * 30, vy: -Math.sin(d.ang) * 90 + (Math.random() - 0.5) * 30, kind: 'fire', color: Math.random() < 0.5 ? '#bfe8ff' : '#ffb870', size: 5 + Math.random() * 5, max: 0.4, drag: 0.8 });
    }
    for (const p of this.props) {
      if (!p.go || p.gone) continue;
      p.v += (p.vMax - p.v) * Math.min(1, dt * 0.35);
      if (p === this.ilva) { p.x += 4 * dt; p.y += 3 * dt; p.ang += 0.012 * dt; continue; }
      // Frachter setzen erst gerade zurück aus dem Dock und drehen dann ab
      p.ang += (p.turn ?? 0) * dt * Math.min(1, p.v / p.vMax);
      p.x += Math.cos(p.ang) * p.v * dt; p.y += Math.sin(p.ang) * p.v * dt;
      if (Math.random() < dt * 14) { const b = p.size * 0.44; h.fx.add({ x: p.x - Math.cos(p.ang) * b, y: p.y - Math.sin(p.ang) * b, vx: -Math.cos(p.ang) * 40, vy: -Math.sin(p.ang) * 40, kind: 'ember', color: '#ffb070', size: 1.6, max: 0.6 }); }
    }
    for (const d of this.drones) {
      if (d.wait > 0) { d.wait -= dt; continue; }
      d.q += dt / d.sec;
      if (d.q >= 1) { d.q = 0; [d.a, d.b] = [d.b, d.a]; d.wait = 1 + Math.random() * 3; h.fx.burst(d.a[0], d.a[1], '#cfeaff', 5, 50, 0.8, 'spark', 0.4); }
    }
    for (const p of this.pods) {
      p.t += dt; const v = Math.min(260, 40 + p.t * 90);
      p.x += Math.cos(p.a) * v * dt; p.y += Math.sin(p.a) * v * dt;
      if (p.t < 6) h.fx.add({ x: p.x - Math.cos(p.a) * 9, y: p.y - Math.sin(p.a) * 9, vx: -Math.cos(p.a) * 60, vy: -Math.sin(p.a) * 60, kind: 'ember', color: '#9fdcff', size: 1.8, max: 0.5 });
    }
    // Schweißfunken an Rumpf 31, solange Ruhe ist; beim Malen dort, wo gerade der Buchstabe entsteht
    const H = this.hull31, paint = this.painted > 0 && this.painted < this.name.length;
    if (!H.gone && ((!this.contacts && this.akt === 1 && Math.random() < dt * 9) || (paint && Math.random() < dt * 30))) {
      const a = H.ang, u = paint ? -62 + 124 * (this.painted / this.name.length) : (Math.random() - 0.5) * 150, v = paint ? 0 : (Math.random() < 0.5 ? -1 : 1) * 30, x = H.x + Math.cos(a) * u - Math.sin(a) * v, y = H.y + Math.sin(a) * u + Math.cos(a) * v;
      h.fx.burst(x, y, '#cfeaff', 7, 60, 0.9, 'spark', 0.5);
      h.fx.add({ x, y, kind: 'flash', color: '#bfe4ff', size: 9, max: 0.12 });
    }
  }

  /** Karrak: erst gerade aus dem Dock, dann in weitem Bogen nach Südwesten, weg vom Tor */
  private moveKarrak(dt: number): void {
    const w = this.kw, hud = this.hud;
    if (!w || w.dead) return;
    this.kv += (62 - this.kv) * Math.min(1, dt * 0.4);
    const out = Math.hypot(w.ox, w.oy), a = w.rot - Math.PI / 2;
    const na = out < 620 ? a : a + Math.max(-0.16, Math.min(0.16, wrap(Math.PI * 0.8 - a))) * dt * Math.min(1, this.kv / 60);
    w.rot = na + Math.PI / 2;
    w.ox += Math.cos(na) * this.kv * dt; w.oy += Math.sin(na) * this.kv * dt;
    const [x, y] = this.wpos(w);
    if (Math.random() < dt * 24) this.h.fx.add({ x: x - Math.cos(na) * 66 + (Math.random() - 0.5) * 24, y: y - Math.sin(na) * 66 + (Math.random() - 0.5) * 24, vx: -Math.cos(na) * 50, vy: -Math.sin(na) * 50, kind: 'ember', color: '#ffb070', size: 1.9, max: 0.7 });
    const f = w.hull / w.max;
    if (f < 0.6 && Math.random() < dt * 20 * (1 - f)) this.h.fx.add({ x: x + (Math.random() - 0.5) * 80, y: y + (Math.random() - 0.5) * 40, vy: -14, kind: 'fire', color: '#ff9a3a', size: 8 + Math.random() * 14, max: 0.7, drag: 0.6 });
    // Marke erst, wenn sie Schutz braucht
    if (hud.task.startsWith('Die Karrak')) hud.goal = { x, y, label: `Karrak ${Math.round(f * 100)} %` };
  }

  private moveChase(dt: number): void {
    const w = this.kw;
    this.chase = this.chase.filter((e, i) => {
      if (!this.h.foes.includes(e)) return false;
      const [x, y] = w && !w.dead ? this.wpos(w) : [e.x, e.y], a = Math.atan2(y - e.y, x - e.x), d = Math.hypot(x - e.x, y - e.y);
      if (d < 460) { e.regie = false; return false; }
      // im Keil nebeneinander, nicht auf einem Strich
      e.ang += wrap(a + (i - 1) * 0.12 - e.ang) * Math.min(1, dt * 2.2);
      e.vx = Math.cos(e.ang) * 265; e.vy = Math.sin(e.ang) * 265;
      this.h.put(e, e.x + e.vx * dt, e.y + e.vy * dt, e.ang);
      if (Math.random() < dt * 30) this.h.fx.add({ x: e.x - Math.cos(e.ang) * e.r, y: e.y - Math.sin(e.ang) * e.r, vx: -e.vx * 0.2, vy: -e.vy * 0.2, kind: 'ember', color: '#ff8a7a', size: 2, max: 0.6 });
      return true;
    });
  }

  /** Späher: fliegt die Docks ab und leuchtet sie an */
  private moveScout(dt: number): void {
    const s = this.scout;
    if (!s) return;
    const e = s.e;
    if (!this.h.foes.includes(e)) { this.scout = null; this.tween(1, () => { this.darkFix *= 0.9; }); return; }
    const [tx, ty] = s.path[Math.min(s.i, s.path.length - 1)], d = Math.hypot(tx - e.x, ty - e.y), a = Math.atan2(ty - e.y, tx - e.x), end = s.i >= s.path.length - 1;
    const v = end ? Math.min(150, d * 1.2) : 205;
    e.ang += wrap(a - e.ang) * Math.min(1, dt * (d < 30 ? 0 : 2.4));
    e.vx = Math.cos(e.ang) * v; e.vy = Math.sin(e.ang) * v;
    this.h.put(e, e.x + e.vx * dt, e.y + e.vy * dt, e.ang);
    if (d < (end ? 60 : 130) && s.i < s.path.length) s.i++;
    // der Kegel schwenkt langsam, nah an der Werft auf sie zu
    const near = Math.hypot(e.x - this.h.cx, e.y - this.h.cy) < 900, want = near ? Math.atan2(this.h.cy - e.y, this.h.cx - e.x) + Math.sin(this.t * 1.1) * 0.8 : e.ang + Math.sin(this.t * 0.9) * 0.6;
    s.a += wrap(want - s.a) * Math.min(1, dt * 2.2);
    if (Math.floor(this.t * 0.8) !== Math.floor((this.t - dt) * 0.8)) sfx.tick();
  }

  private moveK(dt: number): void {
    const p = this.kPath, k = this.k;
    if (!p || !k || this.still) return;
    p.t += dt;
    const q = Math.min(1, p.t / p.sec), e = 1 - (1 - q) * (1 - q);
    const x = mix(p.x0, p.x1, e), y = mix(p.y0, p.y1, e), [bx, by] = this.wpos(this.dock(2));
    const aim = Math.atan2(by - y, bx - x), a = Math.PI / 2 + wrap(aim - Math.PI / 2) * Math.min(1, Math.max(0, (p.t - 5) / 9));
    this.h.put(k, x, y, a);
    k.vx = k.vy = 0;
  }

  /** Stellen am Wrack: wer sie eine Weile anleuchtet, erfährt, was dort zu sehen ist */
  private spotPos(s: Spot): [number, number] { const p = this.ilva, c = Math.cos(p.ang), n = Math.sin(p.ang), x = s.ox * p.size, y = s.oy * p.size; return [p.x + x * c - y * n, p.y + x * n + y * c]; }
  private lightSpots(dt: number): void {
    const h = this.h;
    for (const s of this.spots) {
      if (s.done) continue;
      const [x, y] = this.spotPos(s), d = this.dist(x, y), on = d < 480 && Math.abs(wrap(Math.atan2(y - h.py, x - h.px) - h.aimA)) < (d < 110 ? 1.4 : 0.3);
      s.q = clamp01(s.q + (on ? dt / 0.8 : -dt * 0.5));
      if (s.q >= 1 && this.hud.idle) { s.done = true; this.hud.speak('dren', s.text); }
    }
  }

  /** Brände: Flammen, Glut und Rauch auf den getroffenen Teilen der Werft, bei „still“ auch am eigenen Wrack */
  private burn(dt: number): void {
    const h = this.h;
    this.fireAcc += dt;
    const step = 1 / 60;
    while (this.fireAcc >= step) {
      this.fireAcc -= step;
      for (let i = 0; i < 4; i++) {
        const w = h.wards[i], f = this.fire[i];
        if (!f || (w.dead && !(i === 2 && this.burnt))) continue;
        const [cx, cy] = this.wpos(w);
        if (Math.random() < f * 0.9) {
          const [ox, oy] = i ? this.onDock(w) : [(Math.random() - 0.5) * CORE * 0.5, (Math.random() - 0.5) * CORE * 0.5];
          h.fx.add({ x: cx + ox, y: cy + oy, vx: 12, vy: -16, kind: 'fire', color: Math.random() < 0.5 ? '#ffb24a' : '#ff6a2a', size: 8 + Math.random() * 20 * (0.5 + f), max: 0.6 + Math.random() * 0.7, drag: 0.6 });
        }
        if (Math.random() < f * 0.32) { const [ox, oy] = i ? this.onDock(w) : [0, 0]; h.fx.add({ x: cx + ox, y: cy + oy, vx: 26, vy: -30, kind: 'smoke', color: '#3a322c', size: 26 + Math.random() * 40, max: 2.6 + Math.random() * 2, drag: 0.2, alpha: 0.5 }); }
        if (Math.random() < f * 0.4) { const [ox, oy] = i ? this.onDock(w) : [0, 0]; h.fx.add({ x: cx + ox, y: cy + oy, vx: (Math.random() - 0.3) * 60, vy: (Math.random() - 0.7) * 60, kind: 'ember', color: '#ffa050', size: 1.6 + Math.random(), max: 2 + Math.random() * 2, drag: 0.2 }); }
      }
      // Korvetten, die eigentlich schon hin sind, brennen
      for (const e of h.foes) if (e !== this.k && this.keeps.has(e) && e.hp < e.max * 0.3 && Math.random() < 0.5) h.fx.add({ x: e.x + (Math.random() - 0.5) * e.r * 1.6, y: e.y + (Math.random() - 0.5) * e.r * 1.6, vx: e.vx * 0.3, vy: e.vy * 0.3 - 10, kind: Math.random() < 0.6 ? 'fire' : 'smoke', color: Math.random() < 0.6 ? '#ff8a3a' : '#3a322c', size: 7 + Math.random() * 12, max: 0.8, drag: 0.4 });
    }
  }

  /** Nach der Druckwelle: Das eigene Schiff rutscht aus und bleibt liegen, die Kamera auch. Die Xenon fliegen geradeaus weiter, ohne zu schießen */
  private camSnap = false;
  private drift(dt: number, real: number): void {
    const h = this.h, hud = this.hud, k = this.k, br = Math.exp(-BREMSE * dt), f0 = this.flame;
    this.stillT += dt;
    h.px += h.pvx * dt; h.py += h.pvy * dt;
    h.pvx *= br; h.pvy *= br;
    this.spin += (0.035 - this.spin) * Math.min(1, dt * 0.55);
    h.aimA = wrap(h.aimA + this.spin * dt);
    h.thrust = 0;
    // der Antrieb hustet: jedes Mal eine Rauchwolke aus der Düse
    if (f0 > 0.12 && this.flame <= 0.12) for (let i = 0; i < 5; i++) h.fx.add({ x: h.px - Math.cos(h.aimA) * 18, y: h.py - Math.sin(h.aimA) * 18, vx: -Math.cos(h.aimA) * (14 + 16 * Math.random()) + (Math.random() - 0.5) * 12, vy: -Math.sin(h.aimA) * (14 + 16 * Math.random()) + (Math.random() - 0.5) * 12, kind: 'smoke', color: '#5a524a', size: 7 + Math.random() * 7, max: 2.2, drag: 0.8, alpha: 0.7 });
    // sein Kielwasser schiebt alles beiseite, was hier liegt: dich ein Stück, die Splitter mehr
    if (k && !this.wake && k.y > h.py + 600) {
      this.wake = true; this.spin += 0.34; h.pvx -= 9; h.pvy += 15; h.shake(0.25); h.buzz(90);
      for (const q of this.bits) { q.vx += (q.x - k.x) * 0.05; q.vy += 14 + 10 * Math.random(); q.va *= 5; }
    }
    for (const q of this.bits) { q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; const b = Math.exp(-0.3 * dt); q.vx *= b; q.vy *= b; q.va *= b; }
    // die Kamera hängt nicht am Schiff, sondern kommt zur Ruhe: Vor stehenden Sternen sieht man, dass es liegt
    const e0 = this.camSnap ? 1 : Math.min(1, dt * 1.6);
    this.camSnap = false;
    this.cam.x += (h.px + this.camOff[0] - this.cam.x) * e0; this.cam.y += (h.py + this.camOff[1] - this.cam.y) * e0; this.cam.z = this.fit(this.camSpan);
    for (const e of h.foes) h.put(e, e.x + e.vx * dt, e.y + e.vy * dt, e.ang);
    const live = this.fire[2] > 0.1;
    if (live && Math.random() < dt * 5) h.fx.add({ x: h.px + (Math.random() - 0.5) * 16, y: h.py + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 7, kind: 'smoke', color: '#46403a', size: 5 + Math.random() * 7, max: 3, drag: 0.5, alpha: 0.6 });
    if (Math.random() < dt * (live ? 0.9 : 0.25)) h.fx.burst(h.px + (Math.random() - 0.5) * 14, h.py + (Math.random() - 0.5) * 14, '#9fe0ff', 8, 70, 0.8, 'spark', 0.4);
    if (this.wrack) { const p = this.wrack; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; p.t += dt; }
    // im Licht des Xenon K hält man die Luft an
    const lit = !!k && this.kLight > 0.1 && this.hunt && this.inCone(k.x, k.y, this.kBeam(), 1250, 0.34);
    this.heart -= real;
    if (this.heart <= 0) { const fast = lit || this.seen > 0 ? 1 : this.hunt ? 0.5 : 0; this.heart = 1.15 - 0.6 * fast; sfx.heartbeat(0.45 + 0.5 * fast); }
    const air = this.air;
    air.t -= real;
    if (air.t <= 0 && !(lit || this.seen > 0)) { air.inn = !air.inn; const s = air.inn ? 1.7 : 2.1; air.t = s + 0.35; breath(air.inn, s, this.sos ? 1.15 : 0.9); }
    hud.fog += ((!air.inn && air.t > 0.6 ? 1 : 0) - hud.fog) * Math.min(1, real * 1.5);
  }

  /** Licht des Xenon K: schwenkt voraus; wer zuckt, zieht es auf sich; ist er vorbei, dreht es sich zurück zum Tor */
  private beamA = Math.PI / 2;
  private kBeam(): number { return this.beamA; }
  private inCone(x: number, y: number, a: number, R: number, half: number): boolean { return this.dist(x, y) < R && Math.abs(wrap(Math.atan2(this.h.py - y, this.h.px - x) - a)) < half; }
  private moveBeam(dt: number): void {
    const k = this.k, h = this.h;
    if (k && this.still) {
      const want = this.seen > 0 ? Math.atan2(h.py - k.y, h.px - k.x) : k.y > h.py + 260 ? -Math.PI / 2 - 0.1 : Math.PI / 2 + Math.sin(this.t * 0.75) * 0.62;
      this.beamA += wrap(want - this.beamA) * Math.min(1, dt * (this.seen > 0 ? 4 : 1.5));
    }
    this.nimT += dt;
  }
  /** Fenster n im Wohnring (Welt), 0 = Nim */
  private nim(n = 0): [number, number] {
    const [x, y, r] = partPos(PARTS[3]), s = PARTS[3].size, a = n * 2.4 + 0.5, d = n ? s * (0.12 + 0.19 * ((n * 0.37) % 1)) : s * 0.3;
    return [this.h.cx + x + Math.cos(a + r) * d, this.h.cy + y + Math.sin(a + r) * d];
  }

  /** Dunkelheit für die Effekt-Ebene: Deckkraft, Lichtkegel (x, y, Richtung, Reichweite, halber Winkel), zwei Scheine (x, y, Radius, Stärke) */
  night(): { a: number; light: [number, number, number]; R: number; half: number; glow: [number, number, number, number][] } | null {
    if (this.dark < 0.02) return null;
    const h = this.h, flash = clamp01(1 - this.lampT / 0.55), s = this.scout, k = this.k, f = this.far, on = this.nimT < 0.24 || (this.nimT > 0.5 && this.nimT < 0.76), [bx, by] = this.wpos(this.dock(2));
    const own: [number, number, number] = [h.px, h.py, h.aimA], me = (r: number, a: number): [number, number, number, number] => [h.px, h.py, r + 520 * flash, Math.min(0.98, a + 0.4 * flash)];
    if (f && f.ship > 0.02) { const [x, y] = this.farPos(); return { a: this.dark, light: [x, y, Math.atan2(h.py - y, h.px - x)], R: 760, half: 0.42 * f.ship + 0.02, glow: [me(150, 0.5), [x, y, 190, 0.85 * f.ship]] }; }
    if (this.still && this.sos) return { a: this.dark, light: own, R: flash > 0 ? 620 : 1, half: 0.5, glow: [me(140, 0.42), [...this.nim(), 150, on ? 0.7 : 0.5 * clamp01(this.windows / 5)]] };
    if (this.still) return { a: this.dark, light: [k?.x ?? 0, k?.y ?? 0, this.beamA], R: this.kLight > 0.05 ? 1250 : 1, half: 0.34 * Math.max(0.05, this.kLight), glow: [me(this.wrack ? 330 : 190, this.wrack ? 0.8 : 0.96), [bx, by, 900, 0.75 * clamp01(this.fire[2] * 1.4)]] };
    if (s) return { a: this.dark, light: [s.e.x, s.e.y, s.a], R: 640, half: 0.4, glow: [me(330, 0.8), [h.cx, h.cy, 1000, 0.55 * this.power]] };
    return { a: this.dark, light: own, R: 720, half: 0.5, glow: [me(240, 0.6), [h.cx, h.cy, 1300, 0.95 * this.power]] };
  }
  private farPos(): [number, number] { const f = this.far!, h = this.h, e = ease(f.ship); return [mix(f.x, h.px - 45, e * 0.72), mix(f.y, h.py - 60, e * 0.72)]; }

  /** Größe eines Schiffs beim Durchflug durchs Tor (1 = fertig da), 0 = noch nicht zu sehen */
  scaleOf(e: object): number {
    const m = this.emerging.get(e);
    if (!m) return 1;
    const q = Math.max(0, Math.min(1, m.t / m.sec));
    return q <= 0 ? 0 : mix(0.1, 1, 1 - (1 - q) * (1 - q));
  }
  /** Mitte des Tors (Welt) */
  get gate(): [number, number] { return [this.gx, this.gy]; }

  // ---------- Kulisse ----------

  /** unter den Schiffen: Tor, Verbindungen, übrige Module, das ausgebrannte Dock 2 */
  drawWorld(ctx: CanvasRenderingContext2D, t: number): void {
    this.gateArt.draw(ctx, this.gx, this.gy, t, this.open, this.pulse, this.beat);
    const h = this.h;
    ctx.save();
    ctx.translate(h.cx, h.cy);
    for (const p of PARTS) {
      if (p.dock && !(p.dock === 2 && this.burnt)) continue;
      const img = projectileSprite(p.spr);
      if (!img) continue;
      const [x, y, r] = partPos(p);
      ctx.save(); ctx.translate(x, y); ctx.rotate(r);
      ctx.drawImage(img, -p.size / 2, -p.size / 2, p.size, p.size);
      if (p.dock === 2) { const c = h.charred(img); if (c) { ctx.globalAlpha = 0.95; ctx.drawImage(c, -p.size / 2, -p.size / 2, p.size, p.size); ctx.globalAlpha = 1; } }
      ctx.restore();
    }
    ctx.restore();
  }

  /** Lichtgruß: an, wenn die Welle eine Stelle erreicht (zweimal kurz) */
  private greet(x: number, y: number, salt: number): number {
    if (this.party > 0) return Math.sin(this.t * (7 + (salt % 3) * 2.3) + salt * 1.7) > 0.1 ? Math.min(1, this.party) : 0;
    if (this.wink < 0) return 0;
    const q = this.wink - Math.hypot(x - this.winkAt[0], y - this.winkAt[1]) / 620;
    return q > 0 && (q < 0.24 || (q > 0.42 && q < 0.7)) ? 1 : 0;
  }

  /** über den Docks: Zivilschiffe, Rumpf 31, Drohnen, Positionslichter */
  drawProps(ctx: CanvasRenderingContext2D, t: number): void {
    // die Werft macht das Licht an: ganze Teile leuchten auf
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    PARTS.forEach((p, i) => {
      const [x, y, r] = partPos(p), X = this.h.cx + x, Y = this.h.cy + y, g = (p.dock && this.dock(p.dock).dead) ? 0 : this.greet(X, Y, i), img = g ? projectileSprite(p.spr) : null;
      if (!img) return;
      ctx.save(); ctx.translate(X, Y); ctx.rotate(r); ctx.globalAlpha = 0.6 * g; ctx.drawImage(img, -p.size / 2, -p.size / 2, p.size, p.size); ctx.restore();
    });
    ctx.restore();
    for (const p of this.props) {
      if (p.gone) continue;
      const img = withShade(p.spr);
      if (!img) continue;
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.ang + Math.PI / 2);
      const s = p.size * SHADE_K;
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
      ctx.restore();
    }
    this.drawName(ctx);
    const dr = this.drones.length ? withShade('split-drohne-ki') : null;
    if (dr) for (const d of this.drones) {
      const e = ease(d.q), x = mix(d.a[0], d.b[0], e), y = mix(d.a[1], d.b[1], e), a = Math.atan2(d.b[1] - d.a[1], d.b[0] - d.a[0]);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.drawImage(dr, -11, -11, 22, 22); ctx.restore();
    }
    for (const p of this.pods) if (p.t < 16) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      ctx.fillStyle = '#d8c4a8'; ctx.strokeStyle = 'rgba(20,12,8,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(-8, -4.5, 16, 9, 4.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c0502e'; ctx.fillRect(-3, -4, 3, 8);
      ctx.restore();
    }
    // Positionslichter an den Enden der Docks, bei Alarm rot
    const g = glow(this.red ? '255,60,48' : '255,150,90'), r = glow(this.red ? '255,60,48' : '110,230,255'), wh = glow('255,240,214');
    if (!g || !r || !wh) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= 3; i++) {
      const w = this.h.wards[i];
      if (w.dead) continue;
      const c = Math.cos(w.rot), s = Math.sin(w.rot), [x, y] = this.wpos(w);
      for (const [lx, ly, ph] of [[-0.2, -0.46, 0], [0.2, -0.46, 0.5], [-0.22, 0.1, 0.25], [0.22, 0.1, 0.75]]) {
        const X = x + (lx * c - ly * s) * w.size, Y = y + (lx * s + ly * c) * w.size, hi = this.greet(X, Y, i * 4 + ph * 4);
        const b = this.red ? Math.pow(Math.max(0, Math.sin((t * 1.1 + ph * 0.3) * Math.PI * 2)), 3) : Math.pow(Math.max(0, Math.sin((t * 0.55 + ph + i * 0.21) * Math.PI * 2)), 6);
        ctx.globalAlpha = Math.max(hi, (0.25 + 0.75 * b) * this.power);
        const q = hi ? 110 : 26 + (this.red ? 46 : 30) * b;
        ctx.drawImage(hi ? wh : ly < 0 ? r : g, X - q / 2, Y - q / 2, q, q);
      }
    }
    ctx.restore();
  }

  /** Name auf Rumpf 31, Buchstabe für Buchstabe, längs auf dem Rücken */
  private drawName(ctx: CanvasRenderingContext2D): void {
    const p = this.hull31, n = Math.min(this.name.length, this.painted);
    if (p.gone || !n) return;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.ang);
    ctx.font = '700 15px "Chakra Petch", Barlow, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const s = this.name.toUpperCase(), W = ctx.measureText(s).width, k = Math.min(1, 124 / W);
    ctx.scale(k, 1);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = 'rgba(18,8,4,0.75)'; ctx.fillText(s.slice(0, n), -W / 2 + 0.8, 0.9);
    ctx.fillStyle = '#f3e6cc'; ctx.fillText(s.slice(0, n), -W / 2, 0);
    ctx.restore();
  }

  /** Was selbst leuchtet, über der Dunkelheit: Lampe, Stellen am Wrack, große Rohre, das fremde Licht */
  drawLights(ctx: CanvasRenderingContext2D): void {
    const h = this.h;
    const fl = this.lampT < 0.4 ? Math.min(1, this.lampT * 14) : clamp01(1 - (this.lampT - 0.4) * 9);
    if (fl > 0.01 && !(this.still && !this.sos)) {
      const nx = h.px + Math.cos(h.aimA) * 17, ny = h.py + Math.sin(h.aimA) * 17, w = glow('255,240,208');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fl;
      const cone = coneArt();
      if (cone) { ctx.save(); ctx.translate(nx, ny); ctx.rotate(h.aimA); ctx.drawImage(cone, 0, -230, 460, 460); ctx.restore(); }
      if (w) ctx.drawImage(w, nx - 48, ny - 48, 96, 96);
      ctx.restore();
    }
    for (const s of this.spots) if (!s.done) {
      const [x, y] = this.spotPos(s), r = 20;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,236,190,0.55)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      if (s.q > 0.01) { ctx.strokeStyle = '#ffecc0'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.q); ctx.stroke(); }
      ctx.restore();
    }
    if (this.scout) this.drawBulb(ctx, this.scout.e.x + Math.cos(this.scout.a) * 14, this.scout.e.y + Math.sin(this.scout.a) * 14, 60, 0.9);
    if (this.still && this.k && this.kLight > 0.05) { const k = this.k; this.drawBulb(ctx, k.x + Math.cos(this.beamA) * 60, k.y + Math.sin(this.beamA) * 60, 190, this.kLight); }
    // Fenster im Wohnring: Nims Zeichen, am Ende gehen sie nacheinander an
    const on = this.nimT < 0.24 || (this.nimT > 0.5 && this.nimT < 0.76);
    if (on || this.windows > 0) { const [x, y] = this.nim(); this.drawBulb(ctx, x, y, on ? 74 : 34, on ? 1 : clamp01(this.windows)); }
    for (let i = 1; i < this.windows; i++) { const [x, y] = this.nim(i); this.drawBulb(ctx, x, y, 26, clamp01(this.windows - i) * 0.85); }
    if (this.far) this.drawFar(ctx);
    if (this.charge31 > 0) { const p = this.hull31, x = p.x + Math.cos(p.ang) * p.size * 0.47, y = p.y + Math.sin(p.ang) * p.size * 0.47; this.drawCharge(ctx, x, y, this.charge31 * 0.6, '255,190,110', null); }
    if (this.charge > 0) { const [x, y] = this.muzzle(); this.drawCharge(ctx, x, y, this.charge, '255,80,60', this.wpos(this.dock(2))); }
  }
  private drawBulb(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, a: number): void {
    const g = glow('226,234,255');
    if (!g) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(g, x - s / 2, y - s / 2, s, s); ctx.drawImage(g, x - s / 6, y - s / 6, s / 3, s / 3);
    ctx.restore();
  }
  /** zwischen den Schiffen und der Dunkelheit: das zerbrochene Rumpf 31, Splitter und das Schiff, das dich findet */
  drawTop(ctx: CanvasRenderingContext2D): void {
    if (this.wrack) this.drawWrack(ctx, this.wrack);
    if (this.still) this.drawBits(ctx);
    const f = this.far;
    if (!f || f.ship <= 0.02) return;
    const spr = withShade(this.facts.karrak ? 'split-boa-ki' : 'split-tuatara-ki'), [x, y] = this.farPos();
    if (!spr) return;
    const s = (this.facts.karrak ? 150 : 84) * mix(0.3, 1, ease(f.ship));
    ctx.save(); ctx.globalAlpha = Math.min(1, f.ship * 2.4); ctx.translate(x, y); ctx.rotate(Math.atan2(this.h.py - y, this.h.px - x) + Math.PI / 2); ctx.drawImage(spr, -s / 2, -s / 2, s, s); ctx.restore();
  }
  /** Schatten des eigenen Schiffs auf dem, was darunter durchfliegt: Es liegt davor, nicht dahinter */
  drawUnder(ctx: CanvasRenderingContext2D): void {
    const g = glow('0,0,0'), h = this.h;
    if (!g) return;
    ctx.save();
    // der Rumpf darunter liegt im Dunkeln, solange der Xenon K unter dir durchzieht: So hebt sich das eigene Schiff ab
    const k = this.k, nah = k ? clamp01((900 - Math.abs(k.y - h.py)) / 300) : 0;
    if (nah > 0) { ctx.globalAlpha = 0.78 * nah; ctx.drawImage(g, h.px - 105, h.py - 105, 210, 210); }
    ctx.globalAlpha = 0.85; ctx.drawImage(g, h.px + 9 - 34, h.py + 13 - 34, 68, 68);
    ctx.restore();
  }
  private drawCharge(ctx: CanvasRenderingContext2D, x: number, y: number, q: number, rgb: string, to: [number, number] | null): void {
    const g = glow(rgb);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const s = 60 + 320 * q * (0.9 + 0.1 * Math.sin(this.t * 40));
    ctx.globalAlpha = Math.min(1, 0.3 + q);
    if (g) { ctx.drawImage(g, x - s / 2, y - s / 2, s, s); ctx.drawImage(g, x - s / 5, y - s / 5, s / 2.5, s / 2.5); }
    // Ziellinie: erst ein Hauch, kurz vor dem Schuss deutlich
    if (to) { ctx.strokeStyle = `rgba(${rgb},${(0.1 + 0.5 * q * q).toFixed(3)})`; ctx.lineWidth = 1 + 2 * q; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(...to); ctx.stroke(); }
    ctx.restore();
  }

  /** Rumpf 31 in zwei Teilen, mit dem durchgerissenen Namen auf dem Rücken */
  private drawWrack(ctx: CanvasRenderingContext2D, p: { x: number; y: number; a: number; t: number }): void {
    const img = projectileSprite(this.hull31.spr), b = img && wreckHalves(img, this.name, this.hull31.size), S = this.hull31.size * 1.12;
    if (!b) return;
    // die Hälften entfernen sich langsam voneinander und knicken gegeneinander ab; die Bruchkante glimmt noch
    const ab = 7 + p.t * 1.5, glut = 0.4 + 0.12 * Math.sin(p.t * 5.3) + 0.08 * Math.sin(p.t * 13.1);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + Math.PI / 2);
    for (const [k, body] of [b.front, b.aft].entries()) {
      const v = k ? 1 : -1;
      ctx.save(); ctx.translate(v * 3, v * ab); ctx.rotate(v * (0.05 + p.t * 0.012));
      ctx.drawImage(body, -S / 2, -S / 2, S, S);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, glut);
      ctx.drawImage(b.glut[k], -S / 2, -S / 2, S, S);
      ctx.restore();
    }
    // was dazwischen herausgefallen ist
    for (const [i, q] of b.bits.entries()) {
      const u = (i - 2.5) * 15, w = Math.sin(i * 2.4) * (9 + p.t * 1.3);
      ctx.save(); ctx.translate(u, w); ctx.rotate(i * 1.7 + p.t * 0.14 * (i % 2 ? 1 : -1)); ctx.drawImage(q.img, -q.w / 2, -q.h / 2, q.w, q.h); ctx.restore();
    }
    ctx.restore();
  }
  /** Splitter ums eigene Schiff: Sie hängen reglos im Raum. Daran sieht man, dass sich hier nichts mehr bewegt */
  private drawBits(ctx: CanvasRenderingContext2D): void {
    if (!this.bits.length) return;
    const img = projectileSprite(this.hull31.spr), b = img && wreckHalves(img);
    if (!b) return;
    for (const q of this.bits) { const s = b.bits[q.i % b.bits.length], w = s.w * q.s, h = s.h * q.s; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a); ctx.drawImage(s.img, -w / 2, -h / 2, w, h); ctx.restore(); }
  }

  private drawFar(ctx: CanvasRenderingContext2D): void {
    const f = this.far!, [x, y] = this.farPos(), a = Math.atan2(this.h.py - y, this.h.px - x);
    this.drawBulb(ctx, x + Math.cos(a) * 40, y + Math.sin(a) * 40, 40 + 80 * f.ship, clamp01(f.ship * 3));
  }

  drawShade(ctx: CanvasRenderingContext2D): void {
    const k = this.k;
    if (!this.still || !k) return;
    const g = glow('0,0,0');
    if (!g) return;
    ctx.save();
    ctx.translate(k.x + 14, k.y + 40); ctx.rotate(k.ang + Math.PI / 2);
    ctx.globalAlpha = 0.95;
    ctx.drawImage(g, -k.r * 3, -k.r * 3.9, k.r * 6, k.r * 7.8);
    ctx.restore();
  }

  /** Bildschirm (HUD-Pixel) */
  drawHud(ctx: CanvasRenderingContext2D): void { this.hud.draw(ctx, this.hudA, this.contacts, this.contacts - this.h.foes.length); }
}
