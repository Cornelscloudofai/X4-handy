import type { ControlMode, Loadout } from './loadout';
import type { ModStats } from './mods';
import type { Mission } from './missions';
// Gemeinsame Bausteine der Minispiele: Zufall mit Startwert, Partikel, Sternenhimmel, Neon-Striche.
// Ohne DOM-Zugriff beim Laden, damit die Spiellogik in Tests (Node) läuft.

export type Level = 1 | 2 | 3 | 4 | 5;

/** Oberer Rand: Titelleiste und Punktezeile des Rahmens */
export const TOP = 120;

/** Spielart: normal, Tagesaufgabe (fester Startwert), Kette (Rohr-Puzzle) bzw. endlos (Kampf) */
export type Mode = 'normal' | 'daily' | 'chain' | 'endless';

/** Ausrüstung im Kampf */
export interface Gear { weapon: 1 | 2 | 3; shield: 1 | 2 | 3; engine: 1 | 2 | 3 }

/** Besonderheit einer Runde: verändert die Regeln, dafür mehr Punkte */
export interface Mutator { id: string; name: string; desc: string; mult: number }

export interface GoalDef { id: string; text: string }
export interface Goal extends GoalDef { done: boolean }

export interface StilleCfg {
  mission: import('./stille/missions').MissionId; squad: import('./stille/ships').OwnId[];
  /** Feldzug: Schiffe mit Schäden und Ausbauten, Lage, wohin das Ergebnis geht */ feldzug?: import('./stille/feldzug').FzStart; /** gespeicherter Einsatz, der weitergeht */ weiter?: import('./stille/weiter').Weiter;
  /** aus dem großen Spiel: echte Schiffe mit Namen und Hülle, Gegner, wohin die Folgen gehen */
  lage?: { names: string[]; hulls: number[]; foe: { cls: 'korvette' | 'fregatte'; name: string; hull: number; scars: import('./duelSim').SysId[] }; guards: number; sky: import('./stille/missions').SkyId; place: string; after: (ships: { hull: number; lost: boolean }[]) => [string, string][] };
}

export interface GameCfg {
  level: Level;
  seed: number;
  ware?: string;
  gear?: Gear;
  /** Schweres Gefecht: Halt der laufenden Jagd (duelHunt.ts) */
  hunt?: boolean;
  /** Schweres Gefecht aus dem großen Spiel: Schiff, Gegner, Lage und wohin das Ergebnis geht (duelWorld.ts) */
  world?: import('./duelWorld').DuelWorld;
  /** Stille Fahrt: Einsatz und eigene Schiffe, das erste ist das Flaggschiff */
  stille?: StilleCfg;
  /** Kennung der Besonderheit (null = keine) */
  mutator?: string | null;
  mode?: Mode;
  /** Kampf: Schiff und Ausrüstung (sonst die gespeicherte Wahl) */
  loadout?: Loadout;
  /** Kampf: Steuerung (sonst die gespeicherte Wahl) */
  controls?: ControlMode;
  /** Kampf: Effekte der Schiffsmodifikationen (sonst die eingebauten; mit festem loadout keine) */
  mods?: ModStats;
  /** Kampf: Flugschule – Übungsflug für diese Steuerung, ohne Gegner und Wertung */
  school?: import('./flightSchool').SchoolCtrl;
  /** Kampf: spielbarer Anfang „Der Angriff auf Zhin“ (prolog.ts) – festes Schiff, keine Wertung */
  prolog?: boolean;
  /** Kampf: spielbarer Anfang ab diesem Akt (Lesezeichen) */
  prologMark?: import('./prologMark').PrologMark | null;
  /** Kampf: Lenkachse (sonst die gespeicherte Wahl) */
  lenk?: import('./loadout').LenkSetup;
  /** Kampf: Nebel für die ganze Runde erzwingen (true) oder ausschließen (false); sonst Zufall bzw. Test-Schalter */
  fog?: boolean;
  /** Kampf: Einsatz (sonst Geleitschutz) */
  mission?: Mission;
  /** Kampf aus der Spielwelt: wo er stattfindet (sonst Sternenfeld wie im Kampfmenü) */
  place?: Place;
  /** Kampf aus der Spielwelt mit eigenem Schiff: Hülle beim Start (Anteil 0–1); Steuerung und Mods wie gespeichert */
  startHull?: number;
}

/** Schauplatz eines Kampfs aus der Spielwelt */
export interface Place {
  /** Sektorname für Einleitung und erste Welle */
  name: string;
  /** Umstand vor Ort in einem Satz (z. B. Strahlungssturm), wenn es einen gibt */
  note?: string;
  /** Schildaufladung vor Ort (1 = normal) */
  shieldRegen?: number;
  /** Zeichnet die Szene des Sektors bildschirmfüllend; fx/fz −1…1 verschieben sie leicht. false = noch nicht geladen */
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number, fx: number, fz: number, t: number) => boolean;
}

export interface GameResult {
  /** Erfolgreich abgeschlossen (sonst gescheitert oder Zeit abgelaufen) */
  success: boolean;
  /** Flugschule: keine Wertung, keine Rekorde, keine Modteile */
  school?: boolean;
  /** Spielbarer Anfang: was geschehen ist, übersprungen */
  prolog?: import('./prologMark').PrologFacts & { skipped: boolean };
  /** 0–3 Sterne */
  stars: 0 | 1 | 2 | 3;
  /** Kennzahl des Spiels (z. B. Ausbeute in Prozent) */
  score: number;
  /** Endlos: erreichte Welle (für den Rekord) */
  wave?: number;
  /** Überschrift der Auswertung */
  headline: string;
  /** Zeilen der Auswertung: Bezeichnung und Wert */
  lines: [string, string][];
  /** Punkte (für Rekorde) */
  points: number;
  /** Nebenziele der Runde */
  goals: Goal[];
  /** Woraus sich die Punkte zusammensetzen (Bezeichnung, Punkte) – Summe = points */
  breakdown?: [string, number][];
  /** Bedingung je Stern (1., 2., 3.) mit erreichtem Wert */
  starRules?: StarRule[];
  /** Kampfprotokoll: Schaden, Treffer, Schüsse und Abschüsse je Waffe, Turmgruppe, Raketen, Staffel */
  report?: ReportRow[];
  /** Kampf: Hülle des eigenen Schiffs am Ende (Anteil 0–1) – fürs Schiff im Sektor */
  hullLeft?: number;
  /** Schweres Gefecht, fürs Flugbuch: Schiff, Gegner, Ausgang in einem Wort, Resthülle (Anteil 0–1) */
  duel?: { ship: string; foe: string; how: string; hull: number };
  /** Aufgabe geschafft: neue Fähigkeit */
  quests?: { title: string; ship: string; name: string; text: string; color: string }[];
  /** Kampf: gefallene Begleitschiffe je Schiffstyp – fehlen danach auch dem Träger im Sektor */
  wingLost?: Partial<Record<string, number>>;
}

/** Eine Zeile des Kampfprotokolls (shots/hits 0 = nicht gezählt, z. B. Dauerstrahl) */
export interface ReportRow { name: string; dmg: number; hits: number; shots: number; kills: number }

/** Bedingung für einen Stern: was zu tun ist, ob erreicht, und was du erreicht hast */
export interface StarRule { text: string; ok: boolean; got?: string }

/** Wertung eines Spiels zum Nachlesen vor dem Start und in der Pause */
export interface Rules {
  /** je Stern eine Bedingung (1., 2., 3. Stern) */
  stars: string[];
  /** woher die Punkte kommen */
  points: string[];
}

export interface HudItem { label: string; value: string; warn?: boolean }

/** Schnittstelle eines Minispiels; der Rahmen (host.ts) kümmert sich um Leinwand, Schleife, Pause und Auswertung */
export interface MiniGame {
  readonly eyebrow: string;
  readonly title: string;
  /** Kurze Erklärung vor dem Start */
  readonly intro: string;
  /** Steuerung in Stichworten */
  readonly controls: string[];
  /** Besonderheit dieser Runde */
  readonly mutator: Mutator | null;
  /** Wertung: Sterne und Punkte */
  readonly rules?: Rules;
  /** Nebenziele dieser Runde (laufend aktualisiert) */
  readonly goals: Goal[];
  /** ohne Punkte- und Kombozeile (Schweres Gefecht) */
  readonly quiet?: boolean;
  /** Aktuelle Punkte und Kombo-Faktor */
  points(): number;
  combo(): number;
  hud(): HudItem[];
  resize(w: number, h: number): void;
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D, now: number): void;
  pointerDown(id: number, x: number, y: number): void;
  pointerMove(id: number, x: number, y: number): void;
  pointerUp(id: number, x: number, y: number): void;
  /** PC: Maus (Taste 0 links, 1 Mitte, 2 rechts) – ersetzt bei Mausbedienung die Zeiger-Aufrufe */
  mouse?(kind: 'down' | 'move' | 'up', x: number, y: number, button: number): void;
  /** PC: Taste gedrückt/losgelassen (KeyboardEvent.code); true = gehört dem Spiel */
  key?(code: string, down: boolean, repeat: boolean): boolean;
  /** PC: Mausrad (positiv = vom Bildschirm weg gedreht) */
  wheel?(dy: number): void;
  /** Ergebnis, sobald das Spiel vorbei ist */
  result(): GameResult | null;
  /** Ergebnis bei vorzeitigem Abbruch */
  abort(): GameResult;
  /** Rahmen meldet Spielen, Pause und Ende (z. B. für die Musik) */
  phase?(p: 'play' | 'pause' | 'end'): void;
  /** angehalten (Pause-Taste): frei umsehen – Finger verschieben die Kamera, zwei Finger zoomen; lookStep führt die Kamera nach */
  look?(on: boolean): void;
  lookStep?(dt: number): void;
  /** Messanzeige (Entwicklerschalter): zusätzliche Angaben des Spiels, z. B. Teilchen und Ebenen */
  perfInfo?(): string;
  /** einmal nach dem Aufbau der Ebene: eigene Elemente einhängen; dispose beim Schließen */
  mount?(root: HTMLElement): void;
  /** gerade läuft eine Kamerafahrt: Kopfzeile ausblenden */
  readonly cine?: boolean;
  dispose?(): void;
  /** eigene Startkarte statt der üblichen (muss Knöpfe mit data-mg="start" und "quit" enthalten) */
  introHtml?(): string;
  /** eigene Einstellungen im Pausenmenü, eigene Knöpfe auf der Auswertung */
  pauseHtml?(): string;
  endHtml?(): string;
  /** Das laufende Spiel ist gespeichert und kann später weitergehen (Knopf im Pausenmenü) */
  readonly later?: boolean;
  /** Bildschirmfoto für „Feedback geben“, wenn das Spiel mehr als die übergebene Fläche zeichnet */
  shot?(canvas: HTMLCanvasElement): HTMLCanvasElement;
  /** letzte Funksprüche (Pausenmenü: nachlesen und Größe einstellen) */
  funk?(): import('./funk').FunkLine[];
  /** Alle Bilder da: einmalige Rechnungen hinter dem Ladebild erledigen, je Aufruf einen Teil; true, wenn nichts mehr offen ist */
  warm?(): boolean;
  /** Gespräche zum Nachlesen in der Pause: Name, Farbe, Text */
  talkLog?(): readonly (readonly [string, string, string])[];
  /** wo im Einsatz man gerade ist, in ein paar Worten (Ruckler-Bericht) */
  stelle?(): string;
  /** Kampf: gewählte Steuerung (Kamera-Bedienfeld im Pause-Menü) */
  camCtrl?(): 'eins' | 'zwei' | 'lenk';
}

/** Zufallszahlen mit Startwert (mulberry32) */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function starsFor(v: number, t1: number, t2: number, t3: number): 0 | 1 | 2 | 3 {
  return v >= t3 ? 3 : v >= t2 ? 2 : v >= t1 ? 1 : 0;
}

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Neon-Strich ohne Weichzeichner: breiter, blasser Strich unter einem schmalen, hellen */
export function neonStroke(ctx: CanvasRenderingContext2D, color: string, lw: number, glow = 0.18): void {
  ctx.strokeStyle = rgba(color, glow);
  ctx.lineWidth = lw * 3.2;
  ctx.stroke();
  ctx.strokeStyle = rgba(color, 0.95);
  ctx.lineWidth = lw;
  ctx.stroke();
}

// ---------- Partikel ----------

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; color: string;
  /**
   * fire: Feuerball (weißer Kern, farbiger Rand, wächst und verglimmt); smoke: dunkle, sich ausbreitende Rauchwolke;
   * flash: kurzer Lichtblitz beim Zünden; ember: treibende, flackernde Glut
   */
  kind: 'dot' | 'chunk' | 'spark' | 'ring' | 'fire' | 'smoke' | 'flash' | 'ember';
  rot: number; vr: number;
  /** Ziel, zu dem der Partikel gezogen wird (z. B. Sammler) */
  tx?: number; ty?: number;
  /** Wird beim Erreichen des Ziels aufgerufen */
  onArrive?: () => void;
  drag: number;
  /** Deckend statt leuchtend zeichnen (Gesteinsbrocken, Rauch) */
  solid?: boolean;
  /** Deckkraft-Faktor */
  alpha?: number;
  /** Zufallswert 0–1 je Teilchen (Form der Splitter, Muster von Feuer und Rauch) */
  seed?: number;
  /** zieht eine Rauchspur hinter sich her (große Trümmer) */
  trail?: boolean;
  /** Machart (Splitter und Rauch): 0 Metall, glühend orange; 1 Kristall (Kha'ak), violett; 2 Metall, rotglühend (Xenon); 3 Stahl, weißblau glühend (Hegemonie) */
  tone?: number;
}

export class Particles {
  list: Particle[] = [];
  max = 500;

  add(p: Partial<Particle> & { x: number; y: number }): Particle {
    const q: Particle = { vx: 0, vy: 0, life: 0, max: 0.6, size: 2, color: '#ffffff', kind: 'dot', rot: 0, vr: 0, drag: 1.5, seed: Math.random(), ...p };
    if (this.list.length >= this.max) this.list.shift();
    this.list.push(q);
    return q;
  }

  burst(x: number, y: number, color: string, n: number, speed: number, size = 2, kind: Particle['kind'] = 'dot', life = 0.6): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: size * (0.5 + Math.random() * 0.8), kind, max: life * (0.6 + Math.random() * 0.6), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 });
    }
  }

  update(dt: number): void {
    const out: Particle[] = [], trails: Particle[] = [];
    for (const p of this.list) {
      p.life += dt;
      if (p.tx != null && p.ty != null) {
        // zum Ziel ziehen, immer stärker
        const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
        if (d < 10 || p.life > p.max) { p.onArrive?.(); continue; }
        const pull = 900 * Math.min(1, p.life * 1.6);
        p.vx += (dx / d) * pull * dt;
        p.vy += (dy / d) * pull * dt;
        p.vx *= 1 - Math.min(1, 2.5 * dt);
        p.vy *= 1 - Math.min(1, 2.5 * dt);
      } else {
        if (p.life >= p.max) continue;
        p.vx *= 1 - Math.min(1, p.drag * dt);
        p.vy *= 1 - Math.min(1, p.drag * dt);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      out.push(p);
      // Rauchspur: kleine Rauchballen hinter dem Brocken, solange er noch heiß ist
      if (p.trail && p.life < p.max * 0.75 && Math.random() < dt * 40) {
        const k = 1 - p.life / p.max;
        trails.push({ x: p.x, y: p.y, vx: p.vx * 0.05, vy: p.vy * 0.05, life: 0, max: 0.7 + Math.random() * 0.6, size: p.size * (1.6 + Math.random()) * (0.6 + 0.4 * k), color: k > 0.6 ? '#5a4a3e' : '#3c3632', kind: 'smoke', rot: 0, vr: 0, drag: 1.2, solid: true, alpha: 0.75, seed: Math.random() });
      }
    }
    for (const q of trails) { if (out.length >= this.max) out.shift(); out.push(q); }
    this.list = out;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      const f = (p.tx != null ? 1 : 1 - p.life / p.max) * (p.alpha ?? 1);
      ctx.globalCompositeOperation = p.solid ? 'source-over' : 'lighter';
      if (p.kind === 'fire' || p.kind === 'smoke' || p.kind === 'flash') {
        // Feuerball bzw. Rauch: weicher Verlauf, wächst schnell und verglimmt sanft
        const q = p.life / p.max, R = p.size * (0.35 + 0.9 * Math.sqrt(q));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(0.1, R));
        if (p.kind !== 'smoke') {
          const e = f * f;
          g.addColorStop(0, rgba('#fff4d6', 0.95 * e));
          g.addColorStop(0.3, rgba(p.color, 0.75 * f));
          g.addColorStop(1, rgba(p.color, 0));
        } else {
          g.addColorStop(0, rgba(p.color, 0.38 * f));
          g.addColorStop(1, rgba(p.color, 0));
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      if (p.kind === 'ring') {
        ctx.strokeStyle = rgba(p.color, 0.6 * f);
        // große Druckwellen mit breiterer Linie
        ctx.lineWidth = Math.max(2, p.size * 0.12);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (p.life / p.max) * 3), 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }
      if (p.kind === 'spark') {
        ctx.strokeStyle = rgba(p.color, 0.9 * f);
        ctx.lineWidth = Math.max(0.8, p.size * 0.5);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
        continue;
      }
      if (p.kind === 'chunk') {
        // unförmiges Bröckchen
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = rgba(p.color, 0.85 * f);
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(s, 0); ctx.lineTo(s * 0.2, s * 0.8); ctx.lineTo(-s * 0.9, s * 0.3); ctx.lineTo(-s * 0.5, -s * 0.7); ctx.lineTo(s * 0.4, -s * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        continue;
      }
      ctx.fillStyle = rgba(p.color, 0.9 * f);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.6 + 0.4 * f), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ---------- Sternenhimmel ----------

export class Starfield {
  private stars: { x: number; y: number; z: number; b: number }[] = [];
  private w = 1;
  private h = 1;

  constructor(count = 140, seed = 7) {
    const r = rng(seed);
    for (let i = 0; i < count; i++) this.stars.push({ x: r(), y: r(), z: 0.2 + r() * 0.8, b: 0.3 + r() * 0.7 });
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
  }

  /** scroll: zurückgelegte Strecke in Pixeln (für Flug nach oben), scrollX: seitlich */
  draw(ctx: CanvasRenderingContext2D, scroll = 0, tint = '#9fd8ff', scrollX = 0): void {
    const g = ctx.createRadialGradient(this.w / 2, this.h * 0.4, 0, this.w / 2, this.h * 0.4, Math.max(this.w, this.h) * 0.8);
    g.addColorStop(0, '#0a1a2a');
    g.addColorStop(1, '#03070d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
    for (const s of this.stars) {
      const y = (((s.y * this.h + scroll * s.z) % this.h) + this.h) % this.h;
      ctx.fillStyle = rgba(tint, s.b * (0.35 + s.z * 0.5));
      const r = 0.5 + s.z * 0.9;
      const x = (((s.x * this.w + scrollX * s.z) % this.w) + this.w) % this.w;
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
  }
}

/** Abstand eines Punkts zu einer Strecke */
export function distToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Kurzes Vibrieren, wo verfügbar */
export function buzz(ms: number): void {
  globalThis.navigator?.vibrate?.(ms);
}

/** Besonderheit nach Kennung suchen */
export function findMutator(list: Mutator[], id: string | null | undefined): Mutator | null {
  return id ? list.find((m) => m.id === id) ?? null : null;
}

/** Drei Nebenziele aus dem Vorrat ziehen (gleicher Startwert, gleiche Ziele) */
export function pickGoals(pool: GoalDef[], r: () => number, n = 3): Goal[] {
  const left = pool.slice();
  const out: Goal[] = [];
  while (out.length < n && left.length) out.push({ ...left.splice(Math.floor(r() * left.length), 1)[0], done: false });
  return out;
}

export function setGoal(goals: Goal[], id: string, done: boolean): void {
  const g = goals.find((q) => q.id === id);
  if (g) g.done = done;
}

/** Punkte mit Kombo und Rundenfaktor; merkt sich, woraus sie sich zusammensetzen */
export class Score {
  points = 0;
  combo = 1;
  maxCombo = 1;
  /** Restzeit, bis die Kombo verfällt */
  hold = 0;
  /** Grundpunkte je Quelle sowie Zuschläge durch Kombo und Besonderheit */
  private cats = new Map<string, number>();
  private comboExtra = 0;
  private multExtra = 0;

  constructor(public mult = 1, public maxMult = 5) {}

  /** Punkte mit Kombo und Besonderheit; cat: wofür (für die Aufschlüsselung) */
  add(base: number, cat = 'Sonstiges'): number {
    const p = Math.round(base * this.combo * this.mult);
    this.points += p;
    this.track(base, cat, base * this.mult * (this.combo - 1));
    return p;
  }

  /** Bonus ohne Kombo (z. B. Restzeit am Ende), mit dem Faktor der Besonderheit */
  bonus(base: number, cat: string): number {
    const p = Math.max(0, Math.round(base * this.mult));
    this.points += p;
    // gerundet verbuchen, damit auch viele kleine Beträge (z. B. je Bild) in der Aufschlüsselung stimmen
    if (p) this.track(p / this.mult, cat, 0);
    return p;
  }

  /** Abzug (nicht unter null); erscheint in der Aufschlüsselung als eigene Zeile */
  penalty(amount: number, cat: string): number {
    const p = Math.min(this.points, Math.round(amount));
    this.points -= p;
    this.cats.set(cat, (this.cats.get(cat) ?? 0) - p);
    return p;
  }

  private track(base: number, cat: string, combo: number): void {
    this.cats.set(cat, (this.cats.get(cat) ?? 0) + base);
    this.comboExtra += combo;
    this.multExtra += base * (this.mult - 1);
  }

  /** Aufschlüsselung: Grundpunkte je Quelle, Kombo-Bonus, Faktor der Besonderheit – die Summe ergibt die Punkte */
  breakdown(): [string, number][] {
    const rows: [string, number][] = [...this.cats].filter(([, v]) => Math.abs(v) >= 0.5).map(([k, v]) => [k, Math.round(v)]);
    if (this.comboExtra >= 0.5) rows.push(['Kombo-Bonus', Math.round(this.comboExtra)]);
    if (Math.abs(this.multExtra) >= 0.5) rows.push([`Besonderheit ×${String(this.mult).replace('.', ',')}`, Math.round(this.multExtra)]);
    // Rundungsreste in die größte Zeile, damit die Summe stimmt
    const diff = this.points - rows.reduce((a, [, v]) => a + v, 0);
    if (rows.length && diff) { const big = rows.reduce((a, r) => (r[1] > a[1] ? r : a)); big[1] += diff; }
    return rows;
  }

  /** Kombo erhöhen (Schritt), hält `hold` Sekunden */
  bump(step = 0.5, hold = 2.5): void {
    this.combo = Math.min(this.maxMult, Math.round((this.combo + step) * 10) / 10);
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.hold = hold;
  }

  reset(): void {
    this.combo = 1;
    this.hold = 0;
  }

  update(dt: number): void {
    if (this.hold > 0) {
      this.hold -= dt;
      if (this.hold <= 0) this.reset();
    }
  }
}

/** Aufsteigende Texte (Punkte, Hinweise) */
export class Floaters {
  list: { x: number; y: number; text: string; color: string; t: number; size: number }[] = [];

  add(x: number, y: number, text: string, color = '#ffd27a', size = 14): void {
    if (this.list.length > 40) this.list.shift();
    this.list.push({ x, y, text, color, t: 0, size });
  }

  update(dt: number): void {
    for (const f of this.list) f.t += dt;
    this.list = this.list.filter((f) => f.t < 1.1);
  }

  /** rot: Drehung der Welt (Kamera dreht mit) – die Schrift bleibt aufrecht und steigt bildschirmaufwärts */
  draw(ctx: CanvasRenderingContext2D, rot = 0): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const f of this.list) {
      ctx.globalAlpha = Math.min(1, (1.1 - f.t) * 2.5);
      ctx.font = `700 ${f.size}px "Chakra Petch", Barlow, sans-serif`;
      ctx.save();
      ctx.translate(f.x, f.y);
      if (rot) ctx.rotate(-rot);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillText(f.text, 1, -f.t * 34 + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, -f.t * 34);
      ctx.restore();
    }
    ctx.restore();
  }
}

/** Runde Taste auf der Leinwand (Fähigkeit mit Abklingzeit) */
/** Rundknopf mit Ladering; Beschriftung als Text oder als gezeichnetes Symbol (Funktion bekommt Mitte, Größe, Farbe) */
/**
 * Kampfknopf im gemeinsamen Stil: dunkle Metallfassung mit Fase und Schlagschatten, eingelassene Glasscheibe mit
 * Lichtkante oben, farbiger Innenring; ready < 1 zeigt den Ladestand als leuchtenden Bogen in der Fassung, bereit
 * glimmt der Knopf leicht in seiner Farbe. on: hervorgehoben (gedrückt bzw. eingeschaltet), dim: abgeschaltet.
 */
export function drawKnob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, o: { color: string; ready?: number; on?: boolean; dim?: boolean; t?: number }): void {
  const { color } = o, ready = o.ready ?? 1, ok = ready >= 1 && !o.dim, t = o.t ?? 0, ri = r * 0.82;
  ctx.save();
  // Fassung mit Schlagschatten
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = r * 0.45;
  ctx.shadowOffsetY = r * 0.1;
  const bez = ctx.createLinearGradient(x, y - r, x, y + r);
  bez.addColorStop(0, '#33454f');
  bez.addColorStop(0.5, '#18242c');
  bez.addColorStop(1, '#070e13');
  ctx.fillStyle = bez;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = 'transparent';
  // Fase: oben hell, unten dunkel
  const rim = ctx.createLinearGradient(x, y - r, x, y + r);
  rim.addColorStop(0, 'rgba(255,255,255,0.32)');
  rim.addColorStop(0.45, 'rgba(255,255,255,0.05)');
  rim.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath(); ctx.arc(x, y, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
  // Glimmen in der Knopffarbe, wenn bereit (sanft pulsierend), stärker, wenn eingeschaltet
  if (ok) {
    ctx.shadowColor = rgba(color, o.on ? 0.9 : 0.55);
    ctx.shadowBlur = r * (o.on ? 0.7 : 0.35 + 0.12 * Math.sin(t * 3));
  }
  // eingelassene Scheibe: Licht von oben, Farbe der Taste in der Tiefe
  const well = ctx.createRadialGradient(x, y - ri * 0.45, ri * 0.1, x, y, ri);
  well.addColorStop(0, rgba(color, o.dim ? 0.06 : o.on ? 0.42 : 0.2));
  well.addColorStop(0.65, rgba(color, o.dim ? 0.02 : o.on ? 0.18 : 0.07));
  well.addColorStop(1, 'rgba(3,8,12,0.96)');
  ctx.fillStyle = well;
  ctx.beginPath(); ctx.arc(x, y, ri, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = 'transparent';
  // Innenring in der Knopffarbe; darüber die innere Schattenkante
  ctx.strokeStyle = rgba(color, o.dim ? 0.18 : ok ? (o.on ? 0.95 : 0.55 + 0.15 * Math.sin(t * 3)) : 0.3);
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.beginPath(); ctx.arc(x, y, ri, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.beginPath(); ctx.arc(x, y, ri - r * 0.06, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  // Ladestand: dunkle Spur, leuchtender Bogen in der Fassung
  if (ready < 1) {
    const rr = (r + ri) / 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = (r - ri) * 0.8;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowColor = rgba(color, 0.9);
    ctx.shadowBlur = r * 0.3;
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.arc(x, y, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, ready)); ctx.stroke();
    ctx.shadowColor = 'transparent';
  }
  // Glanz auf der Scheibe: weicher Lichtfleck oben
  const gl = ctx.createLinearGradient(x, y - ri, x, y - ri * 0.1);
  gl.addColorStop(0, 'rgba(255,255,255,0.2)');
  gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.beginPath(); ctx.ellipse(x, y - ri * 0.5, ri * 0.72, ri * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/**
 * Steuerstick im Stil der Kampftasten: dunkle Glasscheibe (das Spiel scheint durch), Metallfassung mit Skala und
 * Richtungsmarken, leuchtender Bogen am Rand in Auslenkungsrichtung, Zugseil von der Mitte zum Griff, Griff als Knopf.
 * rings: innere Ringe (Schwellen); band: Ringband (z. B. Feuerzone) von … bis (Anteile von R)
 */
export function drawStick(ctx: CanvasRenderingContext2D, j: { ox: number; oy: number; kx: number; ky: number }, R: number, o: {
  color: string; t?: number; rings?: { r: number; dashed?: boolean; color?: string; a?: number }[];
  band?: { from: number; to: number; color: string; on: boolean }; flash?: { r: number; a: number }; knobR?: number;
}): void {
  const { ox, oy } = j, col = o.color, t = o.t ?? 0, m = Math.min(1, Math.hypot(j.kx, j.ky)), ang = Math.atan2(j.ky, j.kx);
  ctx.save();
  // Glasscheibe: dunkel getönt, zum Rand dunkler – so bleibt der Stick auch über einem großen, hellen Rumpf (Zerstörer,
  // Träger) gut zu sehen
  const plate = ctx.createRadialGradient(ox, oy, R * 0.15, ox, oy, R);
  plate.addColorStop(0, 'rgba(4,12,18,0.34)');
  plate.addColorStop(0.75, 'rgba(4,12,18,0.48)');
  plate.addColorStop(1, 'rgba(4,12,18,0.62)');
  ctx.fillStyle = plate;
  ctx.beginPath(); ctx.arc(ox, oy, R, 0, Math.PI * 2); ctx.fill();
  // Feuerband (unter der Fassung)
  if (o.band) {
    const b = o.band, rr = R * (b.from + b.to) / 2, wd = R * (b.to - b.from);
    ctx.strokeStyle = rgba(b.color, b.on ? 0.34 : 0.12);
    ctx.lineWidth = wd;
    ctx.beginPath(); ctx.arc(ox, oy, rr, 0, Math.PI * 2); ctx.stroke();
    // Rasterung im Band
    ctx.strokeStyle = rgba(b.color, b.on ? 0.55 : 0.22);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      ctx.beginPath(); ctx.moveTo(ox + c * R * b.from, oy + sn * R * b.from); ctx.lineTo(ox + c * R * (b.from + (b.to - b.from) * 0.45), oy + sn * R * (b.from + (b.to - b.from) * 0.45)); ctx.stroke();
    }
    ctx.strokeStyle = rgba(b.color, b.on ? 0.85 : 0.4);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(ox, oy, R * b.from, 0, Math.PI * 2); ctx.stroke();
  }
  // innere Ringe (Schwellen)
  for (const r of o.rings ?? []) {
    ctx.setLineDash(r.dashed ? [4, 5] : []);
    ctx.strokeStyle = rgba(r.color ?? col, r.a ?? 0.32);
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(ox, oy, R * r.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]);
  if (o.flash && o.flash.a > 0) {
    ctx.shadowColor = rgba('#ffd27a', o.flash.a); ctx.shadowBlur = 12;
    ctx.strokeStyle = rgba('#ffd27a', o.flash.a);
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(ox, oy, R * o.flash.r, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // Fassung: Metall (oben hell, unten dunkel) mit Lichtkante in der Stickfarbe
  const bez = ctx.createLinearGradient(ox, oy - R, ox, oy + R);
  bez.addColorStop(0, 'rgba(120,150,160,0.75)');
  bez.addColorStop(0.5, 'rgba(40,58,68,0.7)');
  bez.addColorStop(1, 'rgba(8,14,18,0.8)');
  ctx.strokeStyle = bez;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(ox, oy, R + 3, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = rgba(col, 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(ox, oy, R - 0.5, 0, Math.PI * 2); ctx.stroke();
  // Skala: feine Striche, jeder dritte länger
  ctx.strokeStyle = rgba(col, 0.28);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, l = i % 3 ? 4 : 8, c = Math.cos(a), sn = Math.sin(a);
    ctx.lineWidth = i % 3 ? 1 : 1.5;
    ctx.beginPath(); ctx.moveTo(ox + c * (R - 3), oy + sn * (R - 3)); ctx.lineTo(ox + c * (R - 3 - l), oy + sn * (R - 3 - l)); ctx.stroke();
  }
  // Richtungsmarken: vier kleine Winkel außen
  ctx.fillStyle = rgba(col, 0.45);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2, c = Math.cos(a), sn = Math.sin(a), d = R + 11;
    ctx.beginPath();
    ctx.moveTo(ox + c * (d + 5), oy + sn * (d + 5));
    ctx.lineTo(ox + c * d - sn * 5, oy + sn * d + c * 5);
    ctx.lineTo(ox + c * d + sn * 5, oy + sn * d - c * 5);
    ctx.closePath(); ctx.fill();
  }
  // leuchtender Bogen in Auslenkungsrichtung, länger und heller je weiter
  if (m > 0.05) {
    const span = 0.35 + m * 0.6;
    ctx.shadowColor = rgba(col, 0.9); ctx.shadowBlur = 10;
    ctx.strokeStyle = rgba(col, 0.35 + 0.6 * m);
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(ox, oy, R + 3, ang - span / 2, ang + span / 2); ctx.stroke();
    ctx.shadowBlur = 0; ctx.lineCap = 'butt';
  }
  // Mitte und Zugseil zum Griff
  const kx = ox + j.kx * R, ky = oy + j.ky * R;
  if (m > 0.03) {
    const g = ctx.createLinearGradient(ox, oy, kx, ky);
    g.addColorStop(0, rgba(col, 0.1));
    g.addColorStop(1, rgba(col, 0.6));
    ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  ctx.fillStyle = rgba(col, 0.55);
  ctx.beginPath(); ctx.arc(ox, oy, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Griff: Knopf in der Stickfarbe, eingeschaltet ab merklicher Auslenkung
  drawKnob(ctx, kx, ky, o.knobR ?? 24, { color: col, on: m > 0.5, t });
}

export function drawButton(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ready: number, color: string, label: string | ((x: number, y: number, s: number, color: string) => void), t: number, charges?: number): void {
  const ok = ready >= 1;
  drawKnob(ctx, x, y, r, { color, ready, t });
  // Zeichen mit leichtem Leuchten in der Knopffarbe (bereit), sonst gedämpft
  const fg = ok ? color : 'rgba(169,195,198,0.55)';
  ctx.save();
  if (ok) { ctx.shadowColor = rgba(color, 0.8); ctx.shadowBlur = r * 0.25; }
  ctx.fillStyle = fg;
  if (typeof label === 'function') label(x, y, r * 0.5, fg);
  else {
    ctx.font = `700 ${Math.round(r * 0.62)}px "Chakra Petch", Barlow, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
  if (charges != null) {
    for (let k = 0; k < charges; k++) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x - (charges - 1) * 5 + k * 10, y + r + 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Startwert für einen Tag (gleiche Aufgabe den ganzen Tag) */
export function daySeed(date: string, kind: string): number {
  let h = 2166136261;
  for (const ch of date + ':' + kind) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
