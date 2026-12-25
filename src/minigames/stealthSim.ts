/**
 * „Stille Fahrt“: Suchen und Anschleichen mit einem schweren Schiff (Konzept in docs/konzept-stille-fahrt.md). Hier stehen
 * nur die Regeln, ohne Bild. Maße in Metern und Sekunden, der Raum ist SIZE × SIZE groß, Mitte (0, 0).
 *
 * Grundregel für alle: Jedes Schiff ist bis zu einer bestimmten Entfernung zu bemerken (loudR). Laute Antriebe tragen weit,
 * ein abgeschalteter fast nicht. Wer näher ist als diese Entfernung und freie Sicht hat, bemerkt es. Für den Spieler ist
 * das der Ring um sein Schiff: Ist ein Gegner im Ring, wird er aufmerksam.
 */
import { clamp, rng, type Level } from './common';
import type { DuelShipId } from './duelShip';

export const SIZE = 50000;
const H = SIZE / 2;
/** Fahrstufen: Aus, Schleichfahrt, Halbe Fahrt, Volle Fahrt */
export type Lever = 0 | 1 | 2 | 3;
export const LEVER = ['Aus', 'Schleichen', 'Halbe Fahrt', 'Volle Fahrt'] as const;
const THR = [0, 0.32, 0.62, 1], HEAR = [1, 0.9, 0.7, 0.45];
/** nur schwerere Schiffe: Höchstfahrt (m/s), Sekunden bis dahin, Drehung (rad/s), wie laut */
export interface Hull4 { /** nur eigene Schiffe: so weit reichen die Hauptkanonen im Fernkampf (m) */ reach?: number; v: number; acc: number; turn: number; loud: number; m: number }
export type HeavyId = Extract<DuelShipId, 'dragon' | 'cobra' | 'sturmfregatte' | 'klapperschlange'>;
export const HEAVIES: Record<HeavyId, Hull4 & { text: string }> = {
  dragon: { v: 175, acc: 18, turn: 0.16, loud: 0.8, m: 120, reach: 3000, text: 'schnell und schwer zu entdecken, im Kampf die schwächste der vier' },
  cobra: { v: 155, acc: 22, turn: 0.13, loud: 0.88, m: 160, reach: 3400, text: 'etwas langsamer als die Dragon, dafür mit starkem Schild' },
  sturmfregatte: { v: 130, acc: 30, turn: 0.085, loud: 1.05, m: 400, reach: 4300, text: 'schwer und leichter zu entdecken, ihre Kanonen reichen aber weiter' },
  klapperschlange: { v: 100, acc: 42, turn: 0.05, loud: 1.3, m: 906, reach: 5600, text: 'sehr langsam und weithin zu entdecken, trifft dafür aus der größten Entfernung' },
};
export const isHeavyId = (id: string): id is HeavyId => id in HEAVIES;

/** ab hier sieht man ein Schiff mit bloßem Auge, auch wenn es still liegt */
export const SIGHT = 2100;
/** so nah stellt sie einen selbst */
export const CAUGHT_R = 4200;
export const SCAN_R = 24000, SCAN_CD = 45, SCAN_LOUD = 8, WAVE_V = 7000;
/** Suchscan einer Streife: so weit wirft ein fahrendes Schiff ein Echo; ein kaltes, treibendes viel weniger */
export const PING_R = 7000, COLD = 0.5;

export interface Zone { kind: 'feld' | 'wolke' | 'mond'; x: number; y: number; r: number; seed: number }
export type FoeKind = 'senkblei' | 'versorger' | 'streife' | 'haendler' | 'wrack';
export type Mood4 = 'runde' | 'horcht' | 'sucht' | 'verfolgt' | 'wartet' | 'tankt' | 'legtab' | 'faehrt' | 'liegt';
export interface Mover {
  id: number; kind: FoeKind; name: string; x: number; y: number; vx: number; vy: number; ang: number; hull: Hull4; lever: Lever; /** Antrieb läuft hoch und aus (0 … 1) */ thr: number;
  to: { x: number; y: number } | null; mood: Mood4; t: number; /** Runde einer Streife */ loop: { x: number; y: number }[]; leg: number;
  /** wie sicher sie den Spieler bemerkt hat (0 … 1); bemerkt ihn gerade */ aware: number; hears: boolean;
  /** Suchscan: Zeit bis zum nächsten */ ping: number; /** Sekunden, die sein eigener Scan ihn noch verrät */ loud: number; gone: boolean;
}
/** was man über ein fremdes Schiff weiß */
export interface Contact {
  id: number; /** 0 … 4: nichts, Geräusch, Größe und Kurs, Typ, alle Einzelheiten */ k: number; x: number; y: number; vx: number; vy: number; ang: number;
  /** Unsicherheit (m), zuletzt bemerkt (Spielzeit), gerade zu bemerken */ err: number; at: number; now: boolean;
}
export interface Probe { x: number; y: number; vx: number; vy: number; t: number }
export interface Wave { x: number; y: number; r: number; max: number; own: boolean; by: number; done: Set<number> }
export type SEvent =
  | { t: 'kontakt'; id: number } | { t: 'stufe'; id: number; k: number } | { t: 'scan' } | { t: 'fremdscan'; x: number; y: number; hit: boolean }
  | { t: 'aufmerksam'; id: number; why: string } | { t: 'alarm'; id: number; why: string } | { t: 'ruhig'; id: number }
  | { t: 'sonde' } | { t: 'stein' } | { t: 'da' } | { t: 'mond' } | { t: 'tankt' } | { t: 'legtab' } | { t: 'faehrt' } | { t: 'ende'; how: Ending };
export type Ending = 'ueberfall' | 'gestellt' | 'weg';

/** Hörvermögen der Gegner und Zeit am Versorger je Stufe */
const LV = { 1: { hear: 0.6, fuel: 700, ping: 110, watch: 1 }, 2: { hear: 0.74, fuel: 620, ping: 90, watch: 1 }, 3: { hear: 0.88, fuel: 560, ping: 75, watch: 2 }, 4: { hear: 1, fuel: 480, ping: 62, watch: 3 }, 5: { hear: 1.12, fuel: 420, ping: 52, watch: 3 } } as const;
/** so weit hört man die Pumpen beim Betanken */
const PUMPS = 10000;
const SENK: Hull4 = { v: 140, acc: 34, turn: 0.08, loud: 1.15, m: 420 }, TANK: Hull4 = { v: 135, acc: 40, turn: 0.06, loud: 1.5, m: 380 }, WATCH: Hull4 = { v: 230, acc: 14, turn: 0.3, loud: 0.75, m: 90 }, TRADE: Hull4 = { v: 125, acc: 40, turn: 0.06, loud: 1.4, m: 360 }, DEAD: Hull4 = { v: 0, acc: 1, turn: 0, loud: 1, m: 300 };

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

export class StealthSim {
  t = 0; readonly zones: Zone[] = []; readonly foes: Mover[] = []; readonly contacts = new Map<number, Contact>(); probes: Probe[] = []; waves: Wave[] = []; events: SEvent[] = [];
  p: { x: number; y: number; vx: number; vy: number; ang: number; lever: Lever; thr: number; to: { x: number; y: number } | null; /** weitere Wegpunkte der befohlenen Strecke */ route: { x: number; y: number }[]; hull: number; /** Rest eines lauten Schlags (s) */ bang: number };
  probesLeft = 3; scanCd = 0; scanLoud = 0; scans = 0; knocks = 0; outcome: Ending | null = null;
  /** Treffpunkt von Senkblei und Versorger, Zeitpunkt der Übergabe */ readonly meet: { x: number; y: number }; fuelT = 0;
  /** jemand hat den Spieler sicher bemerkt: letzter bekannter Ort, wie oft */ alarm: { x: number; y: number; t: number } | null = null; alarms = 0;
  readonly ship: Hull4; private readonly L; private r: () => number; private knockT = 0; private moonSaid = -99;

  constructor(readonly level: Level, seed: number, readonly shipId: HeavyId = 'sturmfregatte') {
    this.ship = HEAVIES[shipId]; this.L = LV[level]; const r = (this.r = rng(seed ^ 0x5717));
    const place = (kind: Zone['kind'], R: number, gap: number, lim = H * 0.86): Zone => { let z: Zone = { kind, x: 0, y: 0, r: R, seed: r() * 1000 }; for (let i = 0; i < 80; i++) { z = { ...z, x: (r() * 2 - 1) * lim, y: (r() * 2 - 1) * lim }; if (this.zones.every((q) => dist(q, z) > q.r + R + gap)) break; } this.zones.push(z); return z; };
    { const a = r() * 6.283; this.zones.push({ kind: 'mond', x: Math.cos(a) * 5000, y: Math.sin(a) * 5000, r: 3300, seed: r() * 1000 }); }
    for (let i = 0; i < 7; i++) place('feld', 2300 + r() * 2300, 900);
    for (let i = 0; i < 3; i++) place('wolke', 3000 + r() * 1700, 500);
    // Treffpunkt: am Rand eines Felds, weit weg vom Start
    const far = this.zones.filter((q) => q.kind === 'feld').sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y))[Math.floor(r() * 3)], out = Math.atan2(far.y, far.x);
    this.meet = { x: far.x - Math.cos(out) * far.r * 0.8, y: far.y - Math.sin(out) * far.r * 0.8 };
    const m = Math.atan2(this.meet.y, this.meet.x), s = m + Math.PI + (r() - 0.5) * 1.1, sx = Math.cos(s) * H * 0.62, sy = Math.sin(s) * H * 0.62;
    this.p = { x: sx, y: sy, vx: 0, vy: 0, ang: Math.atan2(-sy, -sx), lever: 0, thr: 0, to: null, route: [], hull: 1, bang: 0 };
    this.clear(this.p, 700);
    let id = 0; const add = (kind: FoeKind, name: string, x: number, y: number, hull: Hull4, mood: Mood4): Mover => { const q: Mover = { id: id++, kind, name, x, y, vx: 0, vy: 0, ang: r() * 6.28, hull, lever: 0, thr: 0, to: null, mood, t: 0, loop: [], leg: 0, aware: 0, hears: false, ping: this.L.ping * (0.5 + r() * 0.5), loud: 0, gone: false }; this.foes.push(q); return q; };
    const S = add('senkblei', 'Senkblei', this.meet.x, this.meet.y, SENK, 'wartet'); S.ang = m + Math.PI / 2;
    // der Versorger kommt von der Seite herein, sodass man ihn unterwegs hören kann
    const side = m + (r() < 0.5 ? 1 : -1) * (1.5 + r() * 0.5), T = add('versorger', 'Versorger', Math.cos(side) * H * 1.02, Math.sin(side) * H * 1.02, TANK, 'faehrt'); T.lever = 3; T.to = { ...this.meet };
    for (let i = 0; i < this.L.watch; i++) {
      const c = i === 0 ? this.meet : { x: (r() - 0.5) * H, y: (r() - 0.5) * H }, R = i === 0 ? 6500 : 7500, a0 = r() * 6.28, W = add('streife', `Streife ${i + 1}`, 0, 0, WATCH, 'runde');
      W.loop = [0, 1, 2, 3].map((k) => { const a = a0 + (k * Math.PI) / 2, q = { x: clamp(c.x + Math.cos(a) * R, -H, H), y: clamp(c.y + Math.sin(a) * R, -H, H) }; this.clear(q, 500); return q; });
      Object.assign(W, W.loop[0]); W.leg = 1; W.lever = 2; if (dist(W, this.p) < 15000) { W.leg = 3; Object.assign(W, W.loop[2]); }
    }
    for (let i = 0; i < 2; i++) { const a = r() * 6.28, b = a + Math.PI + (r() - 0.5) * 1.2, W = add('haendler', ['Frachter Morgenwind', 'Frachter Ohm'][i], Math.cos(a) * H, Math.sin(a) * H, TRADE, 'faehrt'); W.to = { x: Math.cos(b) * H * 1.1, y: Math.sin(b) * H * 1.1 }; W.lever = 3; }
    for (let i = 0; i < 2; i++) { let q = { x: 0, y: 0 }; for (let k = 0; k < 40; k++) { q = { x: (r() * 2 - 1) * H * 0.8, y: (r() * 2 - 1) * H * 0.8 }; if (dist(q, this.p) > 7000 && dist(q, this.meet) > 6000 && !this.zoneAt(q.x, q.y)) break; } add('wrack', 'Altes Wrack', q.x, q.y, DEAD, 'liegt'); }
  }

  // ---------- Gelände ----------

  get moon(): Zone { return this.zones[0]; }
  zoneAt(x: number, y: number): Zone | null { return this.zones.find((q) => Math.hypot(q.x - x, q.y - y) < q.r) ?? null; }
  private clear(q: { x: number; y: number }, gap: number): void { const M = this.moon, d = dist(q, M); if (d < M.r + gap) { const a = d > 1 ? Math.atan2(q.y - M.y, q.x - M.x) : 0; q.x = M.x + Math.cos(a) * (M.r + gap); q.y = M.y + Math.sin(a) * (M.r + gap); } }
  /** freie Sicht: nur der Mond hält alles auf */
  los(a: { x: number; y: number }, b: { x: number; y: number }): boolean { return !this.crosses(a, b, 0); }
  private crosses(a: { x: number; y: number }, b: { x: number; y: number }, gap: number): boolean {
    const M = this.moon, dx = b.x - a.x, dy = b.y - a.y, k = clamp(((M.x - a.x) * dx + (M.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(a.x + dx * k - M.x, a.y + dy * k - M.y) < M.r + gap;
  }
  /** wie weit ein Geräusch von hier trägt */
  private cover(q: { x: number; y: number }): number { const z = this.zoneAt(q.x, q.y); return z?.kind === 'feld' ? 0.5 : z?.kind === 'wolke' ? 0.38 : 1; }
  /** bis zu dieser Entfernung ist ein Schiff zu bemerken (ohne das Gehör des anderen) */
  private noise(q: { x: number; y: number; thr: number }, loud: number): number { return loud * (1500 + 7600 * Math.pow(q.thr, 1.45)) * this.cover(q); }
  /** Ring um das eigene Schiff: Wer darin ist und freie Sicht hat, bemerkt es */
  get seenR(): number {
    const p = this.p, near = SIGHT * (p.thr < 0.05 ? 0.42 : 1) * (this.zoneAt(p.x, p.y) ? 0.6 : 1) * (0.7 + 0.3 * Math.min(1.5, this.ship.loud));
    return Math.max(near, this.noise(p, this.ship.loud) * this.L.hear, this.scanLoud > 0 ? SCAN_R * Math.min(1, this.scanLoud / 3) : 0, p.bang > 0 ? 9000 * Math.min(1, p.bang / 1.5) : 0);
  }
  /** Vorschau: so groß wird der Ring bei dieser Fahrstufe, sobald sich der Antrieb eingependelt hat */
  ringAt(l: Lever): number { const p = this.p, thr = THR[l]; return Math.max(SIGHT * (l ? 1 : 0.42) * (this.zoneAt(p.x, p.y) ? 0.6 : 1) * (0.7 + 0.3 * Math.min(1.5, this.ship.loud)), this.noise({ x: p.x, y: p.y, thr }, this.ship.loud) * this.L.hear); }
  /** Wodurch man gerade am lautesten ist (für die Meldung, wenn man bemerkt wird) */
  get why(): string { return this.scanLoud > 0 ? 'deinen Scan' : this.p.bang > 0 ? 'einen Felsen an deinem Rumpf' : this.p.thr > 0.05 ? 'deinen Antrieb' : 'dein Schiff'; }

  // ---------- Eingaben ----------

  setLever(l: Lever): void { this.p.lever = l; }
  private spot(x: number, y: number): { x: number; y: number } { const q = { x: clamp(x, -H, H), y: clamp(y, -H, H) }; this.clear(q, 500); return q; }
  /** Befehl: dorthin; more: an die Strecke anhängen */
  course(x: number, y: number, more = false): void { const q = this.spot(x, y); if (more && this.p.to) this.p.route.push(q); else { this.p.to = q; this.p.route = []; } }
  /** Befehl: diese gezeichnete Strecke entlang */
  follow(pts: { x: number; y: number }[]): void { const L = pts.map((q) => this.spot(q.x, q.y)); if (!L.length) return; this.p.to = L[0]; this.p.route = L.slice(1); }
  halt(): void { this.p.to = null; this.p.route = []; }
  scan(): boolean {
    if (this.scanCd > 0 || this.outcome) return false;
    this.scanCd = SCAN_CD; this.scanLoud = SCAN_LOUD; this.scans++; this.waves.push({ x: this.p.x, y: this.p.y, r: 0, max: SCAN_R, own: true, by: -1, done: new Set() }); this.events.push({ t: 'scan' }); return true;
  }
  /** Sonde: treibt voraus, lauscht und ist selbst nicht zu hören */
  probe(): boolean {
    if (!this.probesLeft || this.outcome) return false;
    const p = this.p, a = p.to ? Math.atan2(p.to.y - p.y, p.to.x - p.x) : p.ang; this.probesLeft--; this.probes.push({ x: p.x, y: p.y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, t: 0 }); this.events.push({ t: 'sonde' }); return true;
  }
  /** Feuerposition: so nah muss man heran, die schweren Schiffe schießen weiter */
  get reach(): number { return this.ship.reach ?? 3000; }
  get target(): Mover { return this.foes[0]; }
  /** nah genug, erkannt und noch unbemerkt */
  get canStrike(): boolean { const S = this.target, c = this.contacts.get(S.id); return !this.outcome && !S.gone && dist(S, this.p) < this.reach && this.los(S, this.p) && !!c && c.k >= 3 && S.aware < 1 && !this.hunted; }
  /** sie weiß, dass jemand da ist, und jagt */
  get hunted(): boolean { return this.target.mood === 'sucht' || this.target.mood === 'verfolgt' || this.target.mood === 'legtab'; }
  strike(): boolean { if (!this.canStrike) return false; this.end('ueberfall'); return true; }
  private end(how: Ending): void { if (this.outcome) return; this.outcome = how; this.events.push({ t: 'ende', how }); }

  // ---------- Ablauf ----------

  update(dt: number): void {
    if (this.outcome) return;
    this.t += dt; this.scanCd = Math.max(0, this.scanCd - dt); this.scanLoud = Math.max(0, this.scanLoud - dt); this.p.bang = Math.max(0, this.p.bang - dt);
    this.movePlayer(dt);
    for (const q of this.foes) if (!q.gone) { this.think(q, dt); this.moveFoe(q, dt); this.notice(q, dt); }
    for (const q of this.probes) { q.t += dt; if (q.t < 32) { q.x += q.vx * dt; q.y += q.vy * dt; if (dist(q, this.moon) < this.moon.r + 100) q.t = 32; } }
    this.probes = this.probes.filter((q) => q.t < 420);
    this.moveWaves(dt); this.listen(dt);
    const S = this.target;
    if (!this.outcome && S.mood === 'verfolgt' && S.aware >= 1 && dist(S, this.p) < CAUGHT_R && this.los(S, this.p)) this.end('gestellt');
  }
  /** Fahrt aufnehmen, Kurs halten; ohne Antrieb gleitet das Schiff ungebremst weiter */
  private drive(q: { x: number; y: number; vx: number; vy: number; ang: number; lever: Lever; thr: number }, H4: Hull4, to: { x: number; y: number } | null, dt: number, stop = true): boolean {
    q.thr += clamp(THR[q.lever] - q.thr, -dt / 2.5, dt / 2);
    if (!q.lever || !to) { q.x += q.vx * dt; q.y += q.vy * dt; return false; }
    // um den Mond herum
    let g = to; const M = this.moon;
    if (this.crosses(q, to, 350) && dist(to, M) >= M.r + 350) { const a = Math.atan2(q.y - M.y, q.x - M.x), b = wrap(Math.atan2(to.y - M.y, to.x - M.x) - a), k = a + Math.sign(b || 1) * Math.min(Math.abs(b), 0.75), R = Math.max(M.r + 900, Math.min(dist(q, M), M.r + 2600)); g = { x: M.x + Math.cos(k) * R, y: M.y + Math.sin(k) * R }; }
    const dx = g.x - q.x, dy = g.y - q.y, d = Math.hypot(dx, dy) || 1, a = H4.v / H4.acc, top = H4.v * THR[q.lever], left = dist(q, to), v = stop ? Math.min(top, Math.sqrt(2 * a * 0.4 * Math.max(0, left - 40))) : top, want = Math.atan2(dy, dx);
    if (left > 60) q.ang = wrap(q.ang + clamp(wrap(want - q.ang), -H4.turn * dt, H4.turn * dt));
    // Schub wirkt nach vorn voll, quer und zurück schwächer
    const wx = (dx / d) * v - q.vx, wy = (dy / d) * v - q.vy, w = Math.hypot(wx, wy), f = 0.45 + 0.55 * Math.max(0, w ? (wx * Math.cos(q.ang) + wy * Math.sin(q.ang)) / w : 1), k = w ? Math.min(1, (a * f * dt) / w) : 0;
    q.vx += wx * k; q.vy += wy * k; q.x += q.vx * dt; q.y += q.vy * dt;
    return stop && left < 130 && Math.hypot(q.vx, q.vy) < 22;
  }
  private movePlayer(dt: number): void {
    const p = this.p;
    // Wegpunkt erreicht: ohne anzuhalten zum nächsten
    if (p.to && p.route.length && dist(p, p.to) < 380 + Math.hypot(p.vx, p.vy) * 2) p.to = p.route.shift()!;
    const there = this.drive(p, this.ship, p.to, dt, !p.route.length);
    if (there) { p.to = null; p.lever = 0; p.vx = p.vy = 0; this.events.push({ t: 'da' }); }
    // ohne Ziel und mit Antrieb: anhalten
    else if (p.lever && !p.to) { const k = Math.min(1, dt / 9); p.vx -= p.vx * k; p.vy -= p.vy * k; if (Math.hypot(p.vx, p.vy) < 3) { p.vx = p.vy = 0; p.lever = 0; } }
    const M = this.moon, d = dist(p, M);
    if (d < M.r + 140) { const nx = (p.x - M.x) / d, ny = (p.y - M.y) / d, vn = p.vx * nx + p.vy * ny; p.x = M.x + nx * (M.r + 140); p.y = M.y + ny * (M.r + 140); if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; } if (this.t - this.moonSaid > 20) { this.moonSaid = this.t; p.bang = Math.max(p.bang, 3); this.events.push({ t: 'mond' }); } }
    for (const k of ['x', 'y'] as const) if (Math.abs(p[k]) > H) { p[k] = Math.sign(p[k]) * H; if (k === 'x') p.vx = 0; else p.vy = 0; }
    // im Asteroidenfeld schlagen bei schneller Fahrt Brocken an den Rumpf: das hört man weit
    const v = Math.hypot(p.vx, p.vy); this.knockT -= dt;
    if (this.zoneAt(p.x, p.y)?.kind === 'feld' && v > this.ship.v * 0.42 && this.knockT <= 0 && this.r() < dt * 0.16 * (v / this.ship.v)) { this.knockT = 9; this.knocks++; p.bang = 5; p.hull = Math.max(0.4, p.hull - 0.02 - 0.02 * (v / this.ship.v)); this.events.push({ t: 'stein' }); }
  }
  private moveFoe(q: Mover, dt: number): void {
    q.t += dt; q.loud = Math.max(0, q.loud - dt); if (q.mood === 'liegt') return;
    if (!q.lever) { const k = Math.min(1, dt / 12); q.vx -= q.vx * k; q.vy -= q.vy * k; }
    this.drive(q, q.hull, q.to, dt, q.mood !== 'verfolgt');
    const M = this.moon, d = dist(q, M); if (d < M.r + 120) this.clear(q, 120);
  }
  private go(q: Mover, m: Mood4, to: { x: number; y: number } | null, l: Lever): void { if (q.mood !== m) q.t = 0; q.mood = m; q.to = to; q.lever = l; }
  /** Punkt nahe dem letzten bekannten Ort: je länger die Suche, desto weiter draußen */
  private hunt(q: Mover): { x: number; y: number } { const A = this.alarm ?? this.p, a = this.r() * 6.28, R = 1200 + Math.min(6500, (this.t - (this.alarm?.t ?? this.t)) * 45) * this.r(), g = { x: clamp(A.x + Math.cos(a) * R, -H, H), y: clamp(A.y + Math.sin(a) * R, -H, H) }; this.clear(g, 500); void q; return g; }

  private think(q: Mover, dt: number): void {
    const A = this.alarm, near = q.to ? dist(q, q.to) < 260 : true;
    if (q.kind === 'haendler') { if (near) q.gone = true; return; }
    if (q.kind === 'versorger') {
      const S = this.target;
      if (q.mood === 'faehrt' && dist(q, this.meet) < 260 && !this.fuelT) { this.go(q, 'tankt', null, 0); q.vx = q.vy = 0; q.x = S.x + Math.cos(S.ang + 1.57) * 190; q.y = S.y + Math.sin(S.ang + 1.57) * 190; q.ang = S.ang; this.fuelT = this.t; this.go(S, 'tankt', null, 0); this.events.push({ t: 'tankt' }); }
      else if (q.mood === 'tankt' && S.mood !== 'tankt') { const a = Math.atan2(this.meet.y, this.meet.x) + 0.9; this.go(q, 'faehrt', { x: Math.cos(a) * H * 1.6, y: Math.sin(a) * H * 1.6 }, 3); }
      else if (q.mood === 'faehrt' && this.fuelT && Math.max(Math.abs(q.x), Math.abs(q.y)) > H) q.gone = true;
      return;
    }
    if (q.kind === 'streife') {
      if (q.aware >= 1 && q.hears) { this.go(q, 'verfolgt', { x: this.p.x, y: this.p.y }, dist(q, this.p) > 2600 ? 3 : 1); q.t = 0; }
      else if (q.mood === 'verfolgt' && q.t > 6) this.go(q, 'sucht', this.hunt(q), 3);
      else if (q.mood === 'sucht') { if (near) q.to = this.hunt(q); if (!A || this.t - A.t > 95) { this.go(q, 'runde', q.loop[q.leg], 2); this.events.push({ t: 'ruhig', id: q.id }); } }
      else if (A && this.t - A.t < 5 && dist(q, A) < 15000 && q.mood !== 'verfolgt') this.go(q, 'sucht', this.hunt(q), 3);
      else if (q.mood === 'horcht') { if (q.t > 14 && q.aware < 0.3) this.go(q, 'runde', q.loop[q.leg], 2); }
      else if (q.aware > 0.4 && q.mood === 'runde') this.go(q, 'horcht', { x: this.p.x, y: this.p.y }, 0);
      else if (q.mood === 'runde') { if (near) q.leg = (q.leg + 1) % q.loop.length; q.to = q.loop[q.leg]; q.lever = 2; }
      // Suchscan in festem Takt, auf der Suche doppelt so oft
      q.ping -= dt * (q.mood === 'sucht' || q.mood === 'verfolgt' ? 2 : 1);
      if (q.ping <= 0) { q.ping = this.L.ping; q.loud = 7; this.waves.push({ x: q.x, y: q.y, r: 0, max: PING_R, own: false, by: q.id, done: new Set() }); }
      return;
    }
    if (q.kind !== 'senkblei') return;
    if (q.aware >= 1 && q.hears) {
      if (q.mood === 'tankt' || q.mood === 'wartet') { this.go(q, 'legtab', null, 0); this.events.push({ t: 'legtab' }); }
      else if (q.mood !== 'legtab') { this.go(q, 'verfolgt', { x: this.p.x, y: this.p.y }, 3); q.t = 0; }
    } else if ((q.mood === 'tankt' || q.mood === 'wartet') && A && this.t - A.t < 5 && dist(q, A) < 12000) { this.go(q, 'legtab', null, 0); this.events.push({ t: 'legtab' }); }
    if (q.mood === 'legtab' && q.t > 26) this.go(q, 'sucht', this.hunt(q), 2);
    else if (q.mood === 'verfolgt' && q.t > 8) this.go(q, 'sucht', this.hunt(q), 2);
    else if (q.mood === 'sucht') { if (near) q.to = this.hunt(q); if (!A || this.t - A.t > 120) this.leave(q); }
    else if (q.mood === 'tankt' && this.t - this.fuelT > this.L.fuel) this.leave(q);
    else if (q.mood === 'faehrt' && Math.max(Math.abs(q.x), Math.abs(q.y)) > H) { q.gone = true; this.end('weg'); }
  }
  /** sie bricht auf und verlässt den Raum */
  private leave(q: Mover): void { const a = Math.atan2(q.y, q.x) + (this.r() < 0.5 ? 1 : -1) * 1.2; this.go(q, 'faehrt', { x: Math.cos(a) * H * 1.6, y: Math.sin(a) * H * 1.6 }, 2); this.events.push({ t: 'faehrt' }); }

  /** bemerkt dieses Schiff den Spieler? Händler und Wracks melden niemanden */
  private notice(q: Mover, dt: number): void {
    if (q.kind === 'haendler' || q.kind === 'wrack') return;
    const p = this.p, d = dist(q, p), R = this.seenR * (q.kind === 'versorger' ? 0.55 : q.mood === 'tankt' ? 0.75 : 1), was = q.aware;
    q.hears = d < R && this.los(q, p);
    q.aware = clamp(q.aware + (q.hears ? 0.09 + 0.5 * (1 - d / R) : -0.05) * dt, 0, 1);
    if (was < 0.4 && q.aware >= 0.4) this.events.push({ t: 'aufmerksam', id: q.id, why: this.why });
    if (q.aware >= 1 && q.hears) this.raise(q, this.why);
  }
  /** sicher bemerkt: alle erfahren den Ort; gemeldet wird es nur, wenn sie ihn vorher verloren hatten */
  private raise(q: Mover, why: string): void { const p = this.p; if (!this.alarm || this.t - this.alarm.t > 25) { this.alarms++; this.events.push({ t: 'alarm', id: q.id, why }); } this.alarm = { x: p.x, y: p.y, t: this.t }; }
  /** so weit wirft das eigene Schiff auf einen fremden Scan ein Echo */
  get echoR(): number { const p = this.p, z = this.zoneAt(p.x, p.y); return PING_R * (p.thr < 0.05 ? COLD : 1) * (z ? 0.42 : 1); }
  private moveWaves(dt: number): void {
    const p = this.p;
    for (const w of this.waves) {
      w.r += WAVE_V * dt;
      if (w.own) for (const q of this.foes) { const d = dist(q, w); if (!q.gone && !w.done.has(q.id) && d < w.r) { w.done.add(q.id); if (d < w.max && this.los(q, w)) this.learn(q, d < 11000 ? 4 : 3, 0); } }
      else if (!w.done.has(-1) && dist(p, w) < w.r) {
        w.done.add(-1); const d = dist(p, w), z = this.zoneAt(p.x, p.y), q = this.foes.find((k) => k.id === w.by)!, hit = d < this.echoR && this.los(p, w); void z;
        // einen Scan hört man auch von weit her: er verrät, wo die Streife ist
        if (d < 20000 && this.los(p, w)) { this.learn(q, 2, 250); this.events.push({ t: 'fremdscan', x: w.x, y: w.y, hit }); }
        if (hit) { const was = q.aware; q.aware = Math.min(1, q.aware + 0.5); if (was < 0.4) this.events.push({ t: 'aufmerksam', id: q.id, why: 'ein Echo auf seinem Scan' }); if (q.aware >= 1) this.raise(q, 'ein Echo auf seinem Scan'); }
      }
    }
    this.waves = this.waves.filter((w) => w.r < Math.max(w.max, w.own ? 0 : 20000));
  }
  /** Wissen über ein Schiff auffrischen */
  private learn(q: Mover, k: number, err: number): void {
    let c = this.contacts.get(q.id); const was = c ? Math.floor(c.k) : 0;
    if (!c) { c = { id: q.id, k: 0, x: q.x, y: q.y, vx: 0, vy: 0, ang: q.ang, err: 9000, at: this.t, now: true }; this.contacts.set(q.id, c); }
    c.k = Math.max(c.k, k); c.at = this.t; c.now = true;
    if (err < c.err || err < 400) { const a = this.r() * 6.28; c.err = err; c.x = q.x + Math.cos(a) * err * 0.5; c.y = q.y + Math.sin(a) * err * 0.5; }
    c.vx = q.vx; c.vy = q.vy; c.ang = q.ang;
    const now = Math.floor(c.k); if (!was && now) this.events.push({ t: 'kontakt', id: q.id }); if (now > was && now > 1) this.events.push({ t: 'stufe', id: q.id, k: now });
  }
  /** Lauschen: das eigene Schiff und die Sonden */
  private listen(dt: number): void {
    const p = this.p, own = HEAR[p.lever] * (this.zoneAt(p.x, p.y)?.kind === 'wolke' ? 0.45 : 1);
    for (const c of this.contacts.values()) { c.now = false; c.x += c.vx * dt; c.y += c.vy * dt; c.err = Math.min(7000, c.err + (18 + Math.hypot(c.vx, c.vy) * 0.22) * dt); }
    for (const q of this.foes) {
      if (q.gone) { const c = this.contacts.get(q.id); if (c && this.t - c.at > 60) this.contacts.delete(q.id); continue; }
      const R = Math.max(q.kind === 'wrack' ? 4200 : this.noise(q, q.hull.loud) * 1.3, q.loud > 0 ? 15000 : 0,
        // beim Betanken laufen die Pumpen: die beste Gelegenheit, sie zu finden und genau zu erkennen
        q.mood === 'tankt' ? PUMPS : 0);
      // stärkster Eindruck aus Schiff und Sonden; ganz nah sieht man es
      let s = 0, eye = false;
      for (const [x, y, hear] of [[p.x, p.y, own], ...this.probes.map((z) => [z.x, z.y, 1.35])] as [number, number, number][]) { const o = { x, y }, d = dist(q, o); if (!this.los(q, o)) continue; s = Math.max(s, (R * hear) / Math.max(1, d)); if (d < SIGHT * 1.25) eye = true; }
      if (eye) s = Math.max(s, 3.2);
      if (s < 1) continue;
      const c = this.contacts.get(q.id), cap = s < 1.4 ? 1 : s < 2 ? 2 : s < 3 ? 3 : 4, k = Math.max(c?.k ?? 0, Math.min(cap, Math.max(1, (c?.k ?? 0.98) + dt * 0.16 * Math.min(3, s)))), err = clamp(3600 / (s * s) - 250, 0, 3200);
      const e0 = c ? Math.max(err, c.err - dt * 420) : Math.max(err, 1600);
      if (c && e0 >= 400) { const go = Math.min(1, dt * 0.35); c.x += (q.x - c.x) * go; c.y += (q.y - c.y) * go; c.err = e0; }
      this.learn(q, k, c && e0 >= 400 ? 1e9 : e0);
    }
  }
}
