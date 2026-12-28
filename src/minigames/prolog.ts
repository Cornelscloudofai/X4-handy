// Spielbarer Anfang „Der Angriff auf Zhin“: Tag 214, 03:12 Bordzeit. Du fliegst Nachtwache über der Zhin-Werft, dann geht
// das Tor nach Tharka auf und elf Xenon kommen durch. Gewinnen kann man nicht – das elfte Schiff ist ein Xenon K.
// Dieses Modul führt nur Regie (Drehbuch, Kamera, Funk, Kulisse); geflogen und geschossen wird im normalen Kampf
// (shooter.ts), der sich mit passenden Gettern und Befehlen hereinreicht. Das Drehbuch ist ein Generator: jedes yield
// wartet eine Zeit (Sekunden) oder bis eine Bedingung gilt.
import { FIGURES, storyImg } from '../data/scenes';
import { projectileSprite } from '../render/shipArt';
import { sfx } from '../ui/sound';
import { muffle } from '../audio/engine';
import type { Particles } from './common';
import type { ControlMode } from './loadout';

// ---------- Anbindung an den Kampf ----------

export interface PrologTower { ox: number; oy: number; cd: number; a: number; hp: number; max: number }
/** Schutzziel (Kern der Werft und die drei Docks) */
export interface PrologWard {
  kind: 'station'; name: string; ox: number; oy: number; hull: number; max: number; flash: number; dead: boolean; ph: number;
  tur: PrologTower[]; size: number; spr: string; rot: number;
}
export interface PrologFoe { kind: string; x: number; y: number; vx: number; vy: number; ang: number; r: number; parent?: object }
export interface PrologHost {
  px: number; py: number; pvx: number; pvy: number; aimA: number; thrust: number; hull: number;
  /** Mitte der Werft */
  readonly cx: number; readonly cy: number;
  readonly w: number; readonly h: number; readonly top: number; readonly quer: boolean;
  readonly ctrl: ControlMode; readonly pc: boolean;
  readonly joy: boolean; readonly aim: boolean; readonly btnFire: [number, number, number];
  /** fliegende Gegner ohne Türme */
  readonly foes: PrologFoe[];
  readonly wards: PrologWard[];
  readonly fx: Particles;
  spawn(kind: 'n' | 'm' | 'p', x: number, y: number, ang: number, v: number, ward?: PrologWard): PrologFoe;
  /** das elfte Schiff: Xenon K mit allen Türmen */
  spawnK(x: number, y: number, ang: number): PrologFoe;
  /** Gegner samt Türmen an eine Stelle setzen */
  put(e: PrologFoe, x: number, y: number, ang: number): void;
  boom(x: number, y: number, size: number, rad: number, o?: { quiet?: boolean; xenon?: boolean }): void;
  /** Bild zerbricht (Dock, Frachter): brennt kurz, dann Bruchstücke */
  breakUp(img: HTMLImageElement, size: number, x: number, y: number, ang: number, vx: number, vy: number): void;
  beam(x1: number, y1: number, x2: number, y2: number, color: string): void;
  shake(k: number): void;
  /** Kampfkamera auf Dauer weiter weg (k < 1) */
  wide(k: number): void;
  music(on: boolean, fade?: number): void;
  /** Sticks, Feuer und Tasten loslassen, fliegende Schüsse entfernen */
  release(): void;
  charred(img: HTMLImageElement): HTMLCanvasElement | null;
}

// ---------- Schauplatz ----------

const CORE = 420, ARM = 200;
/** Teile der Werft an den sechs Armen des Kerns: Winkel des Arms, Bild, Größe; dock = Nummer (Schutzziel) */
const PARTS: { a: number; spr: string; size: number; dock?: 1 | 2 | 3 }[] = [
  { a: -30, spr: 'split-werft-m-ki', size: 600, dock: 2 },
  { a: 150, spr: 'split-werft-m-ki', size: 460, dock: 1 },
  { a: 210, spr: 'split-werft-m-ki', size: 500, dock: 3 },
  { a: 30, spr: 'split-habitat-ki', size: 330 },
  { a: 90, spr: 'split-lager-container-ki', size: 330 },
  { a: -90, spr: 'split-dock-ki', size: 280 },
];
const rad = (d: number) => (d * Math.PI) / 180;
const partPos = (p: (typeof PARTS)[number]): [number, number, number] => {
  const a = rad(p.a), d = ARM + p.size * 0.485;
  return [Math.cos(a) * d, Math.sin(a) * d, a + Math.PI / 2];
};
/** Lage des Tors nach Tharka gegenüber der Werft, Größe */
const GATE = { x: 260, y: -2150, size: 1180 };

/** Schutzziele des Einsatzes: der Kern mit sechs Türmen und die drei Docks (Nummer = Platz in der Liste) */
export function prologWards(hull: number, towerHp: number): PrologWard[] {
  const tur = Array.from({ length: 6 }, (_, k) => { const a = rad(-90 + k * 60); return { ox: Math.cos(a) * CORE * 0.3, oy: Math.sin(a) * CORE * 0.3, cd: k * 0.1, a, hp: towerHp, max: towerHp }; });
  const w = (name: string, ox: number, oy: number, size: number, spr: string, rot: number, t: PrologTower[]): PrologWard => ({ kind: 'station', name, ox, oy, hull, max: hull, flash: 0, dead: false, ph: 0, tur: t, size, spr, rot });
  const docks = [1, 2, 3].map((n) => { const p = PARTS.find((q) => q.dock === n)!, [x, y, r] = partPos(p); return w(`Dock ${n}`, x, y, p.size, p.spr, r, []); });
  return [w('Werft', 0, 0, CORE, 'split-station-kern-kasten-ki', 0, tur), ...docks];
}

/** Zivilschiff oder Kulisse: liegt, fliegt auf Befehl los */
interface Prop { spr: string; x: number; y: number; ang: number; size: number; v: number; vMax: number; go: boolean; gone: boolean; turn?: number }

type Wait = number | (() => boolean);
interface Say { who: string; text: string; t: number; dur: number; lines?: string[]; key?: string; typed: number }
interface Title { big?: string; small?: string; t: number; dur: number; low?: boolean }
interface Tween { t: number; sec: number; f: (q: number) => void }

/** Funkpartner ohne Bild */
const RADIO: Record<string, { name: string; color: string }> = { eins: { name: 'Wache Eins', color: '#8fd8ff' } };
const FACE: Record<string, string> = { sae: 'sae-ungeduldig', kerra: 'kerra-ernst' };

const ease = (q: number) => (q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const wrap = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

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

  private hudGoal = 0;
  private bars = 0;
  private barsGoal = 0;
  private black = 1;
  private white = 0;
  private say: Say | null = null;
  private title: Title | null = null;
  private tweens: Tween[] = [];
  private readonly co: Generator<Wait, void>;
  private wait: Wait = 0;
  private waited = 0;
  /** Tor: offen 0 … 1, Aufflammen beim Durchflug */
  private open = 0;
  private pulse = 0;
  /** Schiffe, die gerade aus dem Tor kommen: Zeit seit dem Auftauchen, Dauer */
  private emerging = new Map<object, { t: number; sec: number }>();
  private props: Prop[] = [];
  private wache: Prop;
  private hull31: Prop;
  private karrak: Prop;
  /** Brand je Schutzziel (0 … 1) */
  private fire = [0, 0, 0, 0];
  private fireAcc = 0;
  private k: PrologFoe | null = null;
  private kPath: { t: number; sec: number; x0: number; y0: number; x1: number; y1: number } | null = null;
  private charge = 0;
  private wave = -1;
  private spin = 0;
  /** Steuerungshilfe: Restzeit, je Daumen schon benutzt */
  private ghost = 0;
  private usedL = false;
  private usedR = false;
  private heart = 0;

  constructor(private h: PrologHost) {
    const at = (p: number, lx: number, ly: number): [number, number, number] => {
      const w = h.wards[p], c = Math.cos(w.rot), s = Math.sin(w.rot);
      return [h.cx + w.ox + lx * c - ly * s, h.cy + w.oy + lx * s + ly * c, w.rot - Math.PI / 2];
    };
    const prop = (spr: string, [x, y, ang]: [number, number, number], size: number, vMax = 90): Prop => ({ spr, x, y, ang, size, v: 0, vMax, go: false, gone: false });
    // Rumpf 31 liegt im Dock 2, Frachter in Dock 1 und 3 und auf den Landeflächen
    this.hull31 = prop('split-klapperschlange-ki', at(2, 0, -82), 214);
    this.karrak = prop('split-boa-ki', at(3, 0, -64), 150, 120);
    this.karrak.turn = -0.12;
    const alli = prop('split-alligator-min-ki', at(1, 0, -56), 118, 105); alli.turn = 0.1;
    const tua = prop('split-tuatara-ki', [h.cx - 34, h.cy - ARM - 150, -Math.PI * 0.72], 46, 170); tua.turn = -0.5;
    this.props = [this.hull31, this.karrak, alli, tua];
    this.wache = prop('split-jaeger-s-ki', [h.cx + GATE.x - 300, h.cy + GATE.y + 560, 0.5], 40, 60);
    this.wache.go = true; this.wache.v = 40; this.wache.turn = -0.22;
    this.props.push(this.wache);
    this.co = this.play();
  }

  /** Vorspann oder Kamerafahrt: die Kopfzeile des Rahmens blendet aus */
  get cine(): boolean { return this.hudGoal < 0.5; }
  private get gx(): number { return this.h.cx + GATE.x; }
  private get gy(): number { return this.h.cy + GATE.y; }
  private dock(n: 1 | 2 | 3): PrologWard { return this.h.wards[n]; }
  private wpos(w: PrologWard): [number, number] { return [this.h.cx + w.ox, this.h.cy + w.oy]; }
  /** Zoom, bei dem span Spielpunkte in der Breite und tall in der Höhe (zwischen den Kinobalken) ins Bild passen */
  private fit(span: number, tall = span * 0.72): number { return Math.min(this.h.w / span, (this.h.h * 0.8) / tall); }

  // ---------- Drehbuch ----------

  private *play(): Generator<Wait, void> {
    const h = this.h, [bx, by] = this.wpos(this.dock(2));
    // 1. Nachtwache: Dock 2 mit Rumpf 31, dahinter kommt dein Jäger vorbei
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
    this.show({ big: 'Tag 214', small: '03:12 Bordzeit · Zhin-Werft, Nachtschicht' }, 5);
    yield 1.2;
    this.tween(2.6, (q) => { this.black = 1 - q; });
    this.tween(6.5, (q) => { const e = ease(q); this.cam.x = bx + 10 + 70 * e; this.cam.y = by - 10 - 20 * e; this.cam.z = this.fit(mix(330, 620, e)); });
    yield 3.4;
    this.speak('sae', 'Wache Zwei, hier Sae. Flieg noch einmal so dicht an Dock 2 vorbei, und ich schweiß dich mit an.');
    yield 2.4;
    this.tween(4.2, (q) => { this.cam.k = 1 - ease(q); });
    yield 3.6;
    this.locked = false; this.steers = false; this.hudGoal = 1;
    this.ghost = 9;
    yield 3.2;
    this.speak('eins', 'Eins an Zwei. Das Tor ist dunkel wie jede Nacht. Noch vierzig Minuten bis zur Ablösung.');
    yield 7.2;
    this.speak('sae', 'Rumpf 31 ist morgen fertig. Dann hat die Familie endlich wieder einen Zerstörer.');
    yield 8;

    // 2. Das Tor geht auf
    this.speak('eins', 'Moment. Das Tor nach Tharka geht auf. Da steht nichts im Flugplan.');
    sfx.boss();
    this.tween(3, (q) => { this.open = q * q; });
    yield 1.6;
    this.look(this.gx, this.gy + 260, 1150, 1500, 1.3);
    yield 2;
    this.swarm('n', 4, [this.dock(2), this.dock(2), this.dock(1), h.wards[0]]);
    yield 0.75;
    this.wache.gone = true;
    h.boom(this.wache.x, this.wache.y, 1.6, 34);
    yield 1.7;
    h.music(true);
    this.back();
    yield 0.9;
    this.speak('sae', 'Eins? Eins, melde dich! … Zwei, da draußen bist nur noch du.');
    yield this.until(() => !h.foes.length, 13);
    this.speak('kerra', 'Hier Kerra Zhin. Alle Frachter raus aus den Docks. Zwei: Halt sie von der Werft weg, so lange du kannst.');
    for (const p of [this.karrak, this.props[2], this.props[3]]) p.go = true;
    yield this.until(() => !h.foes.length, 9);

    // 3. Die schweren Jäger; der erste Frachter schafft es nicht
    this.flare();
    yield 0.5;
    this.swarm('m', 3, [this.dock(3), h.wards[0], this.dock(1)]);
    yield 4;
    this.tower(0); this.fire[2] = Math.max(this.fire[2], 0.12);
    yield 3.5;
    { const p = this.karrak; h.boom(p.x, p.y, 1.4, 60); yield 0.35; const img = projectileSprite(p.spr); p.gone = true; if (img) h.breakUp(img, p.size, p.x, p.y, p.ang, Math.cos(p.ang) * p.v, Math.sin(p.ang) * p.v); }
    yield 1.6;
    this.speak('sae', 'Das war die Karrak. Sechs Leute.');
    yield this.until(() => !h.foes.length, 15);

    // 4. Drei Korvetten: Dock 3 bricht auseinander
    this.flare();
    yield 0.6;
    this.swarm('p', 3, [this.dock(3), this.dock(2), h.wards[0]]);
    yield 1.4;
    this.speak('sae', 'Drei Große hinterher. Das sind zehn. Zehn!');
    yield 6;
    this.tower(1); yield 0.8; this.tower(4);
    this.fire[3] = 0.6;
    yield 5.5;
    yield* this.breakDock3();
    this.speak('sae', 'Dock 3 bricht auseinander. Druckschotten zu! Wer noch in Halle 3 ist – raus!');
    this.fire[0] = 0.3; this.fire[1] = 0.12;
    yield this.until(() => !h.foes.length, 14);

    // 5. Das elfte Schiff
    h.music(false, 2.6);
    yield 1.8;
    sfx.boss();
    this.flare();
    this.look(this.gx, this.gy + 380, 1500, 2100, 1.6);
    yield 1.5;
    h.wide(0.74);
    this.k = h.spawnK(this.gx, this.gy, Math.PI / 2);
    this.contacts++;
    this.emerging.set(this.k, { t: 0, sec: 4.4 });
    this.kPath = { t: 0, sec: 19, x0: this.gx, y0: this.gy + 30, x1: h.cx + 700, y1: h.cy - 1780 };
    sfx.rumpf('knarren', 0.9);
    this.tween(4.4, () => h.shake(0.1));
    yield 2.6;
    this.speak('kerra', 'Elf.');
    yield 3;
    this.back();
    yield 2.4;
    this.tower(2); yield 0.7; this.tower(5); yield 0.7; this.tower(3);
    yield this.until(() => !!this.kPath && this.kPath.t > 13, 9);
    this.speak('sae', 'Der zielt auf Dock 2. Rumpf 31 ist vollgetankt. Zwei, weg da. Weg da!');
    this.tween(4, (q) => { this.charge = q; });
    yield 2.3;
    // der Schuss ist immer im Bild, egal wo du gerade fliegst
    { const [mx, my] = this.muzzle(), [dx, dy] = this.wpos(this.dock(2)); this.look((mx + dx) / 2, (my + dy) / 2 + 40, 1350, 1500, 1.4); }
    yield 1.8;
    yield* this.killDock2();

    // 6. Stille
    yield* this.silence();
    this.done = true;
  }

  /** Dock 3: Brände laufen über den Rumpf, dann zerbricht es in Stücke */
  private *breakDock3(): Generator<Wait, void> {
    const h = this.h, d = this.dock(3), [x, y] = this.wpos(d);
    for (let i = 0; i < 5; i++) { const [ox, oy] = this.onDock(d); h.boom(x + ox, y + oy, 1.2 + i * 0.25, 60 + i * 14); yield 0.24; }
    d.dead = true;
    this.fire[3] = 0;
    const img = projectileSprite(d.spr);
    if (img) h.breakUp(img, d.size, x, y, d.rot - Math.PI / 2, -10, -4);
    h.shake(0.4);
    yield 1.6;
  }

  /** Der Strahl des Xenon K trifft Dock 2, der Tank von Rumpf 31 geht hoch; die Druckwelle erreicht dich überall */
  private *killDock2(): Generator<Wait, void> {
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
    h.boom(x, y, 5, 640);
    for (const [size, max] of [[700, 0.9], [1300, 1.3], [2100, 1.8], [2900, 2.4]]) h.fx.add({ x, y, kind: 'ring', color: '#ffe2b8', size, max });
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, v = 300 + Math.random() * 900; h.fx.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: 'chunk', color: '#6a5a4e', size: 3 + Math.random() * 7, max: 2.5 + Math.random() * 2, drag: 0.4, trail: true, tone: 0, vr: (Math.random() - 0.5) * 8 }); }
    this.white = 0.55;
    this.tween(0.5, (q) => { if (!this.still) this.white = 0.55 * (1 - q); });
    this.wave = 0;
    yield 0.75;
    yield () => this.wave > Math.hypot(h.px - x, h.py - y) || this.wave > 1300;
  }

  private *silence(): Generator<Wait, void> {
    const h = this.h, [bx, by] = this.wpos(this.dock(2));
    this.white = 1;
    this.locked = true; this.steers = true; this.still = true;
    this.hudGoal = 0; this.hudA = 0; this.barsGoal = 1; this.say = null; this.ghost = 0;
    h.release();
    h.hull = 4;
    h.music(false, 0.05);
    muffle(true);
    this.slow = 0.35;
    yield 0.15;
    // im Weißen: du treibst rechts unterhalb von Dock 2, die Xenon sammeln sich nördlich und fliegen nach Süden ab
    h.px = bx + 330; h.py = by + 520; h.pvx = 34; h.pvy = 26; h.aimA = 1.1; this.spin = 0.85;
    h.thrust = 0;
    let i = 0;
    for (const e of h.foes) {
      if (e === this.k) continue;
      const side = i % 2 ? 1 : -1;
      h.put(e, h.px + side * (120 + 70 * i) - 60, h.py - 520 - 170 * i, Math.PI / 2 + 0.06);
      e.vx = 0; e.vy = 280;
      i++;
    }
    this.emerging.clear();
    if (this.k) { h.put(this.k, h.px + 70, h.py - 1750, Math.PI / 2 + 0.03); this.k.vx = -6; this.k.vy = 245; }
    this.kPath = null;
    this.cam.x = h.px; this.cam.y = h.py; this.cam.z = this.fit(250); this.cam.k = 1;
    this.tween(3.2, (q) => { this.white = Math.pow(1 - q, 1.6); });
    this.tween(3.5, (q) => { this.slow = mix(0.35, 0.8, q); });
    // die Kamera löst sich langsam: erst nur du, dann der Schatten über dir, zuletzt das ganze Bild
    this.tween(17, (q) => { const e = ease(q); this.camSpan = mix(250, 760, Math.min(1, e * 1.4)); });
    yield 3.4;
    this.show({ small: 'Antrieb aus. Funk aus. Luft für neun Stunden.', low: true }, 4.6);
    yield 6;
    sfx.rumpf('knarren', 1);
    yield 5;
    this.show({ small: h.foes.length > 1 ? 'Sie schießen nicht mehr. Sie halten nicht einmal an.' : 'Er schießt nicht mehr. Er hält nicht einmal an.', low: true }, 5);
    yield 6.2;
    const s0 = this.camSpan, off = { q: 0 };
    this.tween(8, (q) => { off.q = ease(q); this.camSpan = mix(s0, 1750, off.q); this.camOff = [-300 * off.q, -330 * off.q]; });
    yield 2.6;
    this.show({ small: 'Dock 2 brennt vier Stunden lang.', low: true }, 5);
    yield 4.6;
    this.tween(2.4, (q) => { this.black = q; });
    yield 2.9;
    this.show({ big: 'Elf Wochen später' }, 2.8);
    yield 2.6;
  }
  private camSpan = 250;
  private camOff: [number, number] = [0, 0];
  private burnt = false;

  // ---------- kleine Regiebefehle ----------

  private tween(sec: number, f: (q: number) => void): void { this.tweens.push({ t: 0, sec, f }); f(0); }
  private until(ok: () => boolean, max: number): Wait { const t0 = this.t; return () => ok() || this.t - t0 > max; }
  private speak(who: string, text: string): void {
    this.say = { who, text, t: 0, dur: Math.max(3.2, text.length / 34 + 2.3), typed: 0 };
    if (who === 'eins') sfx.ping(); else sfx.valve();
  }
  private show(t: Omit<Title, 't' | 'dur'>, dur: number): void { this.title = { ...t, t: 0, dur }; }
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

  /** Gruppe kommt aus dem Tor und fächert auf */
  private swarm(kind: 'n' | 'm' | 'p', n: number, targets: PrologWard[]): void {
    this.pulse = 1;
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + ((i - (n - 1) / 2) / n) * 0.9, x = this.gx + (i - (n - 1) / 2) * 90, y = this.gy + 20;
      const t = targets[i % targets.length];
      const e = this.h.spawn(kind, x, y, a, kind === 'p' ? 90 : 220, t.dead ? this.h.wards[0] : t);
      this.emerging.set(e, { t: -i * 0.12, sec: kind === 'p' ? 1.6 : 0.8 });
      this.contacts++;
    }
    sfx.alarm();
  }

  private tower(i: number): void {
    const w = this.h.wards[0], t = w.tur[i];
    if (t.hp <= 0) return;
    t.hp = 0;
    this.h.boom(this.h.cx + w.ox + t.ox, this.h.cy + w.oy + t.oy, 1.2, 40);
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

  // ---------- Ablauf ----------

  onKill(e: object): void { this.kills++; this.emerging.delete(e); }

  /** Überspringen oder Schließen: Ton wieder normal */
  end(): void { muffle(false); }

  update(dt: number): void {
    const h = this.h;
    this.t += dt;
    for (const w of [...this.tweens]) { w.t += dt; w.f(Math.min(1, w.t / w.sec)); }
    this.tweens = this.tweens.filter((w) => w.t < w.sec);
    // Drehbuch
    this.waited += dt;
    while (!this.done && (typeof this.wait === 'number' ? this.waited >= this.wait : this.wait())) {
      const r = this.co.next();
      this.waited = 0;
      if (r.done) { this.done = true; break; }
      this.wait = r.value;
    }
    this.hudA += (this.hudGoal - this.hudA) * Math.min(1, dt * 5);
    this.bars += (this.barsGoal - this.bars) * Math.min(1, dt * 3.5);
    if (this.say) {
      const s = this.say;
      s.t += dt;
      const n = Math.min(s.text.length, Math.floor(s.t * 40));
      if (n > s.typed) { if (Math.floor(n / 4) > Math.floor(s.typed / 4) && /\S/.test(s.text[n - 1])) sfx.voice(s.who === 'eins' ? 'sae' : s.who); s.typed = n; }
      if (s.t > s.dur) this.say = null;
    }
    if (this.title) { this.title.t += dt; if (this.title.t > this.title.dur) this.title = null; }
    if (this.ghost > 0) {
      this.usedL ||= h.joy; this.usedR ||= h.aim;
      this.ghost = Math.max(0, this.ghost - dt * (this.usedL && (this.usedR || h.ctrl === 'eins') ? 4 : 1));
    }
    const sd = dt * this.slow;
    this.pulse = Math.max(0, this.pulse - dt * 0.7);
    if (this.wave >= 0 && !this.still) this.wave += dt * 1050;
    for (const [e, m] of this.emerging) { m.t += dt; if (m.t > m.sec) this.emerging.delete(e); }
    this.moveProps(sd);
    this.moveK(sd);
    this.burn(sd);
    if (this.still) this.drift(sd);
    if (this.charge > 0) {
      const [mx, my] = this.muzzle();
      for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, d = 90 + Math.random() * 150; h.fx.add({ x: mx + Math.cos(a) * d, y: my + Math.sin(a) * d, tx: mx, ty: my, kind: 'spark', color: '#ff6a4a', size: 1.2 + this.charge, max: 0.7 }); }
      if (Math.random() < dt * 14) h.fx.add({ x: mx, y: my, kind: 'flash', color: '#ff4a3a', size: 20 + 60 * this.charge, max: 0.16 });
    }
  }

  private moveProps(dt: number): void {
    for (const p of this.props) {
      if (!p.go || p.gone) continue;
      p.v += (p.vMax - p.v) * Math.min(1, dt * 0.35);
      // Frachter setzen erst gerade zurück aus dem Dock und drehen dann ab
      p.ang += (p.turn ?? 0) * dt * Math.min(1, p.v / p.vMax);
      p.x += Math.cos(p.ang) * p.v * dt; p.y += Math.sin(p.ang) * p.v * dt;
      if (Math.random() < dt * 14) { const b = p.size * 0.44; this.h.fx.add({ x: p.x - Math.cos(p.ang) * b, y: p.y - Math.sin(p.ang) * b, vx: -Math.cos(p.ang) * 40, vy: -Math.sin(p.ang) * 40, kind: 'ember', color: '#ffb070', size: 1.6, max: 0.6 }); }
    }
    // Schweißfunken an Rumpf 31, solange Ruhe ist
    if (!this.contacts && Math.random() < dt * 9) {
      const a = this.hull31.ang, u = (Math.random() - 0.5) * 150, v = (Math.random() < 0.5 ? -1 : 1) * 30, x = this.hull31.x + Math.cos(a) * u - Math.sin(a) * v, y = this.hull31.y + Math.sin(a) * u + Math.cos(a) * v;
      this.h.fx.burst(x, y, '#cfeaff', 7, 60, 0.9, 'spark', 0.5);
      this.h.fx.add({ x, y, kind: 'flash', color: '#bfe4ff', size: 9, max: 0.12 });
    }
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

  /** Brände: Flammen, Glut und Rauch auf den getroffenen Teilen der Werft, bei „still“ auch am eigenen Wrack */
  private burn(dt: number): void {
    const h = this.h;
    this.fireAcc += dt;
    const step = 1 / 60;
    while (this.fireAcc >= step) {
      this.fireAcc -= step;
      h.wards.forEach((w, i) => {
        const f = this.fire[i];
        if (!f || (w.dead && !(i === 2 && this.burnt))) return;
        const [cx, cy] = this.wpos(w);
        if (Math.random() < f * 0.9) {
          const [ox, oy] = i ? this.onDock(w) : [(Math.random() - 0.5) * CORE * 0.5, (Math.random() - 0.5) * CORE * 0.5];
          h.fx.add({ x: cx + ox, y: cy + oy, vx: 12, vy: -16, kind: 'fire', color: Math.random() < 0.5 ? '#ffb24a' : '#ff6a2a', size: 8 + Math.random() * 20 * (0.5 + f), max: 0.6 + Math.random() * 0.7, drag: 0.6 });
        }
        if (Math.random() < f * 0.32) { const [ox, oy] = i ? this.onDock(w) : [0, 0]; h.fx.add({ x: cx + ox, y: cy + oy, vx: 26, vy: -30, kind: 'smoke', color: '#3a322c', size: 26 + Math.random() * 40, max: 2.6 + Math.random() * 2, drag: 0.2, alpha: 0.5 }); }
        if (Math.random() < f * 0.4) { const [ox, oy] = i ? this.onDock(w) : [0, 0]; h.fx.add({ x: cx + ox, y: cy + oy, vx: (Math.random() - 0.3) * 60, vy: (Math.random() - 0.7) * 60, kind: 'ember', color: '#ffa050', size: 1.6 + Math.random(), max: 2 + Math.random() * 2, drag: 0.2 }); }
      });
    }
  }

  /** Nach der Druckwelle: das eigene Schiff trudelt, die Xenon fliegen geradeaus weiter, ohne zu schießen */
  private drift(dt: number): void {
    const h = this.h;
    h.px += h.pvx * dt; h.py += h.pvy * dt;
    h.pvx *= 1 - 0.05 * dt; h.pvy *= 1 - 0.05 * dt;
    this.spin += (0.16 - this.spin) * Math.min(1, dt * 0.35);
    h.aimA = wrap(h.aimA + this.spin * dt);
    h.thrust = 0;
    this.cam.x = h.px + this.camOff[0]; this.cam.y = h.py + this.camOff[1]; this.cam.z = this.fit(this.camSpan);
    for (const e of h.foes) h.put(e, e.x + e.vx * dt, e.y + e.vy * dt, e.ang);
    if (Math.random() < dt * 5) h.fx.add({ x: h.px + (Math.random() - 0.5) * 16, y: h.py + (Math.random() - 0.5) * 16, vx: h.pvx * 0.6 + 6, vy: h.pvy * 0.6 - 9, kind: 'smoke', color: '#46403a', size: 5 + Math.random() * 6, max: 2.4, drag: 0.2, alpha: 0.6 });
    if (Math.random() < dt * 0.9) h.fx.burst(h.px + (Math.random() - 0.5) * 14, h.py + (Math.random() - 0.5) * 14, '#9fe0ff', 8, 70, 0.8, 'spark', 0.4);
    // Herzschlag, wird langsamer und leiser
    this.heart -= dt;
    if (this.heart <= 0) { const q = Math.min(1, this.cam.k * (this.camSpan - 250) / 900); this.heart = 0.62 + 0.4 * q; sfx.heartbeat(0.9 - 0.6 * q); }
  }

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
    this.drawGate(ctx, t);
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

  private ringCv: HTMLCanvasElement | null = null;
  private coreCv: HTMLCanvasElement | null = null;
  private glutCv: HTMLCanvasElement | null = null;
  /** Tor aus dem vorhandenen Bild: der Ring ohne den Wirbel und der Wirbel für sich, ins Rote umgefärbt */
  private bakeGate(): boolean {
    if (this.ringCv) return true;
    const img = projectileSprite('sprungtor-ki');
    if (!img || typeof document === 'undefined') return false;
    const n = img.naturalWidth, mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
    const cut = (g: CanvasRenderingContext2D, op: GlobalCompositeOperation, r0: number, r1: number) => {
      const q = g.createRadialGradient(n / 2, n / 2, r0 * n, n / 2, n / 2, r1 * n);
      q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalCompositeOperation = op; g.fillStyle = q; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over';
    };
    const ring = mk(), rg = ring.getContext('2d')!;
    rg.drawImage(img, 0, 0); cut(rg, 'destination-out', 0.292, 0.306);
    const core = mk(), cg = core.getContext('2d')!;
    cg.drawImage(img, 0, 0); cg.globalCompositeOperation = 'color'; cg.fillStyle = '#ff2a1c'; cg.fillRect(0, 0, n, n); cut(cg, 'destination-in', 0.27, 0.304);
    const glut = mk(), gg = glut.getContext('2d')!;
    gg.drawImage(core, 0, 0); gg.globalCompositeOperation = 'multiply'; gg.fillStyle = '#b8322a'; gg.fillRect(0, 0, n, n); cut(gg, 'destination-in', 0.27, 0.304);
    this.ringCv = ring; this.coreCv = core; this.glutCv = glut;
    return true;
  }
  private drawGate(ctx: CanvasRenderingContext2D, t: number): void {
    if (!this.bakeGate()) return;
    const S = GATE.size, o = this.open, p = this.pulse;
    ctx.save();
    ctx.translate(this.gx, this.gy);
    ctx.fillStyle = 'rgba(4,6,12,0.82)';
    ctx.beginPath(); ctx.arc(0, 0, S * 0.297, 0, Math.PI * 2); ctx.fill();
    if (o > 0.01) {
      ctx.save();
      ctx.rotate(-t * 0.35);
      // offen glimmt der Wirbel gedämpft (davor muss man Schiffe und Schüsse erkennen), beim Durchflug flammt er auf
      ctx.globalAlpha = Math.min(1, o);
      const s = S * (0.55 + 0.45 * o);
      ctx.drawImage(this.glutCv!, -s / 2, -s / 2, s, s);
      if (p > 0.01) { ctx.globalAlpha = o * p; ctx.drawImage(this.coreCv!, -s / 2, -s / 2, s, s); }
      ctx.rotate(t * 0.9);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o * (0.16 + 0.05 * Math.sin(t * 7) + 0.6 * p);
      ctx.drawImage(this.coreCv!, -s * 0.46, -s * 0.46, s * 0.92, s * 0.92);
      ctx.restore();
    }
    ctx.drawImage(this.ringCv!, -S / 2, -S / 2, S, S);
    if (o > 0.01) {
      // roter Schein auf dem Ring und im Raum davor
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, o * (0.26 + 0.74 * p));
      const g = glow('255,70,50'), G = S * (1.15 + 0.5 * p);
      if (g) ctx.drawImage(g, -G / 2, -G / 2, G, G);
    }
    ctx.restore();
  }

  /** über den Docks: Zivilschiffe, Rumpf 31, Positionslichter */
  drawProps(ctx: CanvasRenderingContext2D, t: number): void {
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
    // Positionslichter an den Enden der Docks
    const g = glow('255,150,90'), r = glow('110,230,255');
    if (!g || !r) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.h.wards.forEach((w, i) => {
      if (!i || w.dead) return;
      const c = Math.cos(w.rot), s = Math.sin(w.rot), [x, y] = this.wpos(w);
      for (const [lx, ly, ph] of [[-0.2, -0.46, 0], [0.2, -0.46, 0.5], [-0.22, 0.1, 0.25], [0.22, 0.1, 0.75]]) {
        const b = Math.pow(Math.max(0, Math.sin((t * 0.55 + ph + i * 0.21) * Math.PI * 2)), 6);
        ctx.globalAlpha = 0.25 + 0.75 * b;
        const X = x + (lx * c - ly * s) * w.size, Y = y + (lx * s + ly * c) * w.size, q = 26 + 30 * b;
        ctx.drawImage(ly < 0 ? r : g, X - q / 2, Y - q / 2, q, q);
      }
    });
    ctx.restore();
  }

  /** Aufladen am Bug des Xenon K; im Abflug sein Schatten über dem Wrack */
  drawTop(ctx: CanvasRenderingContext2D): void {
    if (this.charge <= 0) return;
    const [x, y] = this.muzzle(), g = glow('255,80,60'), [bx, by] = this.wpos(this.dock(2));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const q = this.charge, s = 60 + 320 * q * (0.9 + 0.1 * Math.sin(this.t * 40));
    ctx.globalAlpha = Math.min(1, 0.3 + q);
    if (g) { ctx.drawImage(g, x - s / 2, y - s / 2, s, s); ctx.drawImage(g, x - s / 5, y - s / 5, s / 2.5, s / 2.5); }
    // Ziellinie: erst ein Hauch, kurz vor dem Schuss deutlich
    ctx.strokeStyle = `rgba(255,80,60,${(0.1 + 0.5 * q * q).toFixed(3)})`;
    ctx.lineWidth = 1 + 2 * q;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx, by); ctx.stroke();
    ctx.restore();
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

  // ---------- Anzeigen ----------

  /** Bildschirm (HUD-Pixel): Blende, Kinobalken, Funk, Kontakte, Steuerungshilfe, Titel */
  drawHud(ctx: CanvasRenderingContext2D): void {
    const { w, h } = this.h;
    if (this.hudA > 0.02) this.drawContacts(ctx, this.hudA);
    if (this.ghost > 0) this.drawGhost(ctx, Math.min(1, this.ghost) * this.hudA);
    if (this.bars > 0.01) {
      const b = Math.round(h * (this.h.quer ? 0.1 : 0.115) * this.bars);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, b); ctx.fillRect(0, h - b, w, b);
    }
    if (this.white > 0.004) { ctx.fillStyle = `rgba(255,246,232,${this.white.toFixed(3)})`; ctx.fillRect(0, 0, w, h); }
    if (this.black > 0.004) { ctx.fillStyle = `rgba(0,0,0,${this.black.toFixed(3)})`; ctx.fillRect(0, 0, w, h); }
    if (this.title) this.drawTitle(ctx, this.title);
    if (this.say) this.drawSay(ctx, this.say);
  }

  /** Lage des Funkfelds: hochkant volle Breite unter der Kopfzeile, quer mittig oben */
  get sayRect(): [number, number, number] {
    const { w, top, quer } = this.h;
    return quer ? [w / 2 - 200, 64, 400] : [12, top - 32, Math.min(w - 24, 440)];
  }

  private drawSay(ctx: CanvasRenderingContext2D, s: Say): void {
    const [x, y, W] = this.sayRect, a = Math.min(1, s.t * 5) * Math.min(1, (s.dur - s.t) * 3);
    if (a <= 0) return;
    const fig = FIGURES[s.who], name = fig?.name ?? RADIO[s.who].name, col = fig?.color ?? RADIO[s.who].color;
    const img = FACE[s.who] ? face(FACE[s.who]) : null, P = 54, tx = x + P + 20, tw = W - P - 32;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '500 14px Barlow, sans-serif';
    const key = `${Math.round(tw)}`;
    if (s.key !== key) { s.key = key; s.lines = wrapText(ctx, s.text, tw); }
    const lines = s.lines!, H = Math.max(P + 14, 30 + lines.length * 18);
    ctx.fillStyle = 'rgba(6,14,20,0.82)';
    ctx.strokeStyle = 'rgba(130,190,190,0.28)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, W, H, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y + 10, 2.5, H - 20, 1.5); ctx.fill();
    // Bild (Ausschnitt um das Gesicht) oder Funkwelle
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x + 8, y + 7, P, P, 7); ctx.clip();
    if (img) {
      const q = Math.min(img.naturalWidth, img.naturalHeight) * 0.62, sx = img.naturalWidth * 0.5 - q / 2, sy = img.naturalHeight * 0.05;
      ctx.drawImage(img, sx, sy, q, q, x + 8, y + 7, P, P);
    } else {
      ctx.fillStyle = 'rgba(20,40,52,0.9)'; ctx.fillRect(x + 8, y + 7, P, P);
      ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath();
      const live = s.typed < s.text.length ? 1 : 0.12;
      for (let i = 0; i <= 26; i++) { const u = i / 26, v = Math.sin(u * 21 + this.t * 19) * Math.sin(u * Math.PI) * (6 + 9 * Math.abs(Math.sin(this.t * 11 + u * 4))) * live; const X = x + 14 + u * (P - 12), Y = y + 7 + P / 2 + v; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = col; ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif';
    ctx.fillText(name.toUpperCase(), tx, y + 19);
    ctx.fillStyle = 'rgba(236,244,242,0.96)'; ctx.font = '500 14px Barlow, sans-serif';
    let left = s.typed;
    lines.forEach((l, i) => { if (left > 0) ctx.fillText(l.slice(0, left), tx, y + 37 + i * 18); left -= l.length + 1; });
    ctx.restore();
  }

  /** Kontakte: je angekommenem Schiff eine Raute, abgeschossene nur noch als Umriss */
  private drawContacts(ctx: CanvasRenderingContext2D, a: number): void {
    if (!this.contacts) return;
    const { top, quer } = this.h, x = 14, y = quer ? 78 : top + 58, down = this.contacts - this.h.foes.length;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif'; ctx.fillStyle = 'rgba(200,214,214,0.85)';
    ctx.fillText(`KONTAKTE ${this.contacts}`, x, y);
    for (let i = 0; i < this.contacts; i++) {
      const big = i === 10, cx = x + 5 + i * 13 + (big ? 4 : 0), cy = y + 14, r = big ? 7 : 4.6, dead = i < down;
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath();
      if (dead) { ctx.strokeStyle = 'rgba(180,196,196,0.45)'; ctx.lineWidth = 1; ctx.stroke(); } else { ctx.fillStyle = '#ff5c6c'; ctx.fill(); }
    }
    ctx.restore();
  }

  /** Einzige Hilfe: wohin die Daumen gehören, verschwindet beim ersten Benutzen */
  private drawGhost(ctx: CanvasRenderingContext2D, a: number): void {
    const { w, h, ctrl, pc, quer } = this.h;
    if (a <= 0.01 || pc) return;
    const spots: [number, number, string][] = [];
    const y = quer ? h * 0.66 : h * 0.77;
    if (!this.usedL) spots.push([w * (quer ? 0.15 : 0.25), y, 'FLIEGEN']);
    if (!this.usedR && ctrl !== 'eins') spots.push([w * (quer ? 0.85 : 0.74), quer ? h * 0.5 : h * 0.62, ctrl === 'lenk' ? 'LENKEN' : 'ZIELEN UND FEUERN']);
    if (!this.usedR && ctrl === 'eins') { const [bx, by, br] = this.h.btnFire; ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(214,236,232,0.9)'; ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('FEUERN', bx, by - br - 14); ctx.restore(); }
    ctx.save();
    ctx.textAlign = 'center'; ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif';
    const p = 0.5 + 0.5 * Math.sin(this.t * 3);
    for (const [x, Y, label] of spots) {
      ctx.globalAlpha = a * (0.55 + 0.3 * p);
      ctx.strokeStyle = '#8ff0e0'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.arc(x, Y, 46, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(143,240,224,0.35)'; ctx.beginPath(); ctx.arc(x, Y - 10 * p, 17, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(224,240,236,0.95)';
      ctx.fillText(label, x, Y + 66);
    }
    ctx.restore();
  }

  private drawTitle(ctx: CanvasRenderingContext2D, q: Title): void {
    const { w, h, quer } = this.h, a = Math.min(1, q.t / 0.8) * Math.min(1, Math.max(0, (q.dur - q.t) / 0.9));
    ctx.save();
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 14;
    let y = q.low ? h * (quer ? 0.84 : 0.82) : h * 0.47;
    if (q.big) {
      ctx.fillStyle = '#f2ece0'; ctx.font = `600 ${quer ? 34 : 32}px "Chakra Petch", Barlow, sans-serif`;
      ctx.fillText(q.big, w / 2, y); y += 28;
    }
    if (q.small) {
      ctx.fillStyle = q.low ? 'rgba(240,238,230,0.96)' : 'rgba(208,216,214,0.92)'; ctx.font = `500 ${q.low ? 17 : 15}px Barlow, sans-serif`;
      for (const l of wrapText(ctx, q.small, Math.min(w - 48, 560))) { ctx.fillText(l, w / 2, y); y += 23; }
    }
    ctx.restore();
  }
}

// ---------- Helfer ----------

function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && ctx.measureText(next).width > width) { out.push(line); line = word; } else line = next; }
  if (line) out.push(line);
  return out;
}

/** weicher Lichtpunkt als fertiges Bild (je Farbe einmal) */
const GLOWS = new Map<string, HTMLCanvasElement>();
function glow(rgb: string): HTMLCanvasElement | null {
  let c = GLOWS.get(rgb);
  if (c || typeof document === 'undefined') return c ?? null;
  c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!, q = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(0.35, `rgba(${rgb},0.42)`); q.addColorStop(0.7, `rgba(${rgb},0.1)`); q.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = q; g.fillRect(0, 0, 256, 256);
  GLOWS.set(rgb, c);
  return c;
}

/** Schiffsbild mit weichem Schatten auf dem Deck darunter (einmal gerechnet: live wäre der Weichzeichner teuer) */
const SHADES = new Map<string, HTMLCanvasElement>();
const SHADE_K = 1.12;
function withShade(name: string): HTMLCanvasElement | null {
  let c = SHADES.get(name);
  if (c) return c;
  const img = projectileSprite(name);
  if (!img || typeof document === 'undefined') return null;
  const n = img.naturalWidth, o = n * (SHADE_K - 1) / 2;
  c = document.createElement('canvas'); c.width = c.height = Math.round(n * SHADE_K);
  const g = c.getContext('2d')!;
  g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = n * 0.045;
  g.drawImage(img, o, o, n, n);
  SHADES.set(name, c);
  return c;
}

const FACES = new Map<string, HTMLImageElement>();
function face(name: string): HTMLImageElement | null {
  let i = FACES.get(name);
  if (!i) { const u = storyImg(name); if (!u || typeof Image === 'undefined') return null; i = new Image(); i.src = u; FACES.set(name, i); }
  return i.complete && i.naturalWidth ? i : null;
}
/** Bilder vorab holen, damit beim ersten Funkspruch nichts fehlt */
export function preloadProlog(): void { for (const n of Object.values(FACE)) face(n); for (const p of PARTS) projectileSprite(p.spr); projectileSprite('sprungtor-ki'); }
