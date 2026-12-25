/**
 * „Stille Fahrt“: Bild, Befehle und Ton zum Suchen und Anschleichen. Man steuert nicht selbst, sondern gibt Befehle: Kurs
 * antippen oder Strecke zeichnen, Fahrstufe, Scan, Sonde. Die Regeln stehen in stealthSim.ts.
 */
import trackUrl from '../assets/music/gas-celestial-drift.mp3';
import skyUrl from '../assets/bg/nebelband-tuerkis.jpg';
import { playGameTrack, type GameTrack } from '../audio/music';
import { sustain } from '../audio/ambience';
import { drawJet } from '../render/engineFx';
import { drawFace, slug, type Face } from '../render/portraits';
import { enemySprite, projectileSprite, shipSprite } from '../render/shipArt';
import { sfx } from '../ui/sound';
import { fogVeil } from './battleBg';
import { drawBelow } from './bgGL';
import { Particles, TOP, buzz, clamp, drawButton, fmtTime, rgba, rng, type GameCfg, type GameResult, type Goal, type HudItem, type Level, type MiniGame, type Rules } from './common';
import { JOB_COLOR, JOB_NAME, type Job } from './duelCrew';
import { duelPast } from './duelMemory';
import { DUEL_SHIPS } from './duelShip';
import { ScarSheet } from './capital';
import { stealthShip } from './stealthPick';
import { HEAVIES, LEVER, SCAN_CD, SIZE, StealthSim, type Contact, type HeavyId, type Lever, type Mover, type SEvent, type Zone } from './stealthSim';

const TEAL = '#3fe0c5', AMBER = '#ffb547', RED = '#ff5c6c', ICE = '#8fd8ff', GREY = '#a9c3c6', FONT = '"Chakra Petch", Barlow, sans-serif', TEXT = 'Barlow, system-ui, sans-serif';
const km = (m: number): string => `${(m / 1000).toLocaleString('de-DE', { minimumFractionDigits: m < 9950 ? 1 : 0, maximumFractionDigits: m < 9950 ? 1 : 0 })} km`;
const DIRS = ['Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten', 'Norden', 'Nordosten'];
const heading = (dx: number, dy: number): string => DIRS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
/** Bild und Rumpfanteil der fremden Schiffe */
const ART: Record<Mover['kind'], { art: string; side: 'heg' | 'pirat'; what: string; size: string }> = {
  senkblei: { art: 'heg-fregatte', side: 'heg', what: 'Fregatte der Hegemonie, 420 Meter', size: 'Großes Schiff' },
  versorger: { art: 'cargo', side: 'pirat', what: 'Versorgungsschiff der Hegemonie', size: 'Großes Schiff' },
  streife: { art: 'heg-korvette', side: 'heg', what: 'Wachboot der Hegemonie. Es sucht nach Eindringlingen', size: 'Kleines, schnelles Schiff' },
  haendler: { art: 'cargo', side: 'pirat', what: 'Ein Händler auf der Durchreise. Er beachtet dich nicht', size: 'Großes Schiff' },
  wrack: { art: 'wrack', side: 'pirat', what: 'Ein verlassener Rumpf. Er gibt nur noch Restwärme ab', size: 'Großer Körper, bewegt sich nicht' },
};
const MOOD: Partial<Record<Mover['mood'], [string, string]>> = { horcht: ['aufmerksam', AMBER], sucht: ['sucht dich', RED], verfolgt: ['verfolgt dich', RED], tankt: ['wird betankt', ICE], legtab: ['legt ab', RED], wartet: ['wartet', GREY], faehrt: ['fährt', GREY], runde: ['auf Rundfahrt', GREY] };

/** kleine Fassungen großer Bilder, damit hunderte Felsen flüssig bleiben */
const small = new Map<string, HTMLCanvasElement>();
function rock(name: string, px: number): CanvasImageSource | null {
  const im = projectileSprite(name); if (!im?.naturalWidth || typeof document === 'undefined') return im;
  if (px > 200) return im;
  const N = px > 60 ? 256 : 72, k = `${name}|${N}`; let c = small.get(k);
  if (!c) { c = document.createElement('canvas'); c.width = N; c.height = Math.round((N * im.naturalHeight) / im.naturalWidth); const g = c.getContext('2d'); if (!g) return im; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); small.set(k, c); }
  return c;
}
/** Mond: einmal gerechnete Kugel mit Kratern, Licht von links oben */
let moonCv: HTMLCanvasElement | null = null;
function moonImg(seed: number): HTMLCanvasElement | null {
  if (moonCv || typeof document === 'undefined') return moonCv;
  const N = 1000, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); if (!g?.createImageData) return null;
  const im = g.createImageData(N, N), d = im?.data; if (!d) return null;
  const r = rng(Math.floor(seed) + 9), P = Array.from({ length: 256 }, () => r()), h = (x: number, y: number) => P[(Math.floor(P[((x % 256) + 256) % 256] * 255) + y * 7 + 512) & 255];
  const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  const fbm = (x: number, y: number) => { let s = 0, a = 0.5; for (let k = 0; k < 6; k++) { s += a * noise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return s; };
  const pits = Array.from({ length: 90 }, () => { const a = r() * 6.283, q = Math.sqrt(r()) * 0.94; return { x: Math.cos(a) * q, y: Math.sin(a) * q, r: 0.012 + 0.1 * r() ** 3.4 }; });
  const high = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * 2 - 1, v = (y / N) * 2 - 1; if (u * u + v * v > 1) continue; const z = Math.sqrt(1 - u * u - v * v), s = 1 / (0.55 + 0.45 * z); high[y * N + x] = fbm(u * s * 5 + 20, v * s * 5 + 20); }
  for (const p of pits) { const R = p.r * 1.35, x0 = Math.floor(((p.x - R + 1) / 2) * N), x1 = Math.ceil(((p.x + R + 1) / 2) * N), y0 = Math.floor(((p.y - R + 1) / 2) * N), y1 = Math.ceil(((p.y + R + 1) / 2) * N); for (let y = Math.max(0, y0); y < Math.min(N, y1); y++) for (let x = Math.max(0, x0); x < Math.min(N, x1); x++) { const q = Math.hypot((x / N) * 2 - 1 - p.x, (y / N) * 2 - 1 - p.y) / p.r; if (q < 1.35) high[y * N + x] += q < 0.85 ? -0.16 * (1 - (q / 0.85) ** 3) : 0.09 * Math.max(0, 1 - Math.abs(q - 1) / 0.3); } }
  const L = [-0.62, -0.55, 0.56];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * 2 - 1, v = (y / N) * 2 - 1, q = u * u + v * v; if (q > 1) continue;
    const i = y * N + x, z = Math.sqrt(1 - q), gx = (high[Math.min(N * N - 1, i + 2)] - high[Math.max(0, i - 2)]) * 3.2, gy = (high[Math.min(N * N - 1, i + 2 * N)] - high[Math.max(0, i - 2 * N)]) * 3.2;
    const nx = u - gx, ny = v - gy, l = Math.hypot(nx, ny, z) || 1, lit = Math.max(0, (nx * L[0] + ny * L[1] + z * L[2]) / l), a = Math.min(1, (1 - Math.sqrt(q)) * N * 0.5), t = 0.55 + 0.75 * high[i], b = 0.035 + lit ** 0.9 * t;
    d[i * 4] = Math.min(255, 236 * b); d[i * 4 + 1] = Math.min(255, 222 * b); d[i * 4 + 2] = Math.min(255, 206 * b + 5); d[i * 4 + 3] = 255 * a;
  }
  g.putImageData(im, 0, 0); return (moonCv = c);
}

interface Btn { x: number; y: number; w: number; h: number; go: () => void }
interface Radio { job: Job | null; text: string; t: number; hot: boolean }
const HINTS = ['Tippe auf die Karte: Das Schiff fährt dorthin', 'Ziehe von deinem Schiff aus eine Linie: Es fährt genau diese Strecke', 'Unten bestimmst du, wie schnell ihr fahrt und wie stark euer Signal ist'];

export class StealthGame implements MiniGame {
  readonly eyebrow = 'Stille Fahrt'; readonly title = 'Die Senkblei finden'; readonly quiet = true; readonly mutator = null; readonly goals: Goal[] = [];
  readonly intro: string;
  readonly controls = ['Karte antippen: Das Schiff fährt dorthin', 'Vom Schiff aus eine Linie ziehen: Es fährt diese Strecke', 'Karte verschieben: ziehen. Näher heran: zwei Finger', 'Ein fremdes Schiff antippen: Was wissen wir darüber?'];
  readonly rules: Rules = { stars: ['In Feuerposition kommen, ohne dass die Senkblei euch bemerkt', '... ohne dass euch überhaupt jemand sicher bemerkt', '... und ohne einen einzigen Scan'], points: ['Feuerposition erreicht: 2.000', 'Nie sicher bemerkt: 1.000', 'Ohne Scan: 800', 'Je unbenutzte Sonde: 150', 'Unbeschädigter Rumpf: bis 500', 'Höhere Stufe: mehr Punkte'] };
  safeL = 0; topBar = TOP;
  readonly sim: StealthSim; private readonly shipId: HeavyId; private readonly level: Level; private w = 390; private h = 800;
  /** Kamera: Mitte in Metern, Bildpunkte je Meter */
  private cx = 0; private cy = 0; private z = 0.01; private zGo = 0; private follow = true; private t = 0; private speed = 1; private fx = new Particles();
  private btns: Btn[] = []; private ptr = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>(); private pinch: { d: number; z: number } | null = null; private drag: 'karte' | 'strecke' | null = null; private line: { x: number; y: number }[] = [];
  private sel: number | null = null; private radio: Radio | null = null; private queue: Radio[] = []; private red = 0; private hint = 0; private hintT = 0; private told = new Set<string>(); private trail: { x: number; y: number }[] = []; private trailT = 0;
  private track: GameTrack | null = null; private res: GameResult | null = null; private strikeT = -1; private bolts: { x: number; y: number; t: number; d: number; n: number }[] = []; private hits = 0; private shake = 0;
  private rocks: { z: Zone; L: { x: number; y: number; s: number; a: number; n: string }[] }[] = [];

  constructor(cfg: GameCfg) {
    this.level = cfg.level; this.shipId = stealthShip(); this.sim = new StealthSim(cfg.level, cfg.seed, this.shipId); const n = DUEL_SHIPS[this.shipId].name;
    this.intro = `Die Fregatte Senkblei liegt irgendwo in diesem Raum und wartet mit abgeschaltetem Antrieb auf ihren Versorger. Dessen Antrieb sendet ein starkes Signal. Findet ihn, folgt ihm unbemerkt und bringt ${n === 'Waran' ? 'den Waran' : `die ${n}`} auf ${km(HEAVIES[this.shipId].reach!)} heran, bevor sie auftankt und verschwindet. Der Ring um euer Schiff zeigt, wie weit man euch bemerken kann. Kommt ein Wachboot in den Ring, wird es aufmerksam.`;
    const r = rng(cfg.seed ^ 0x77), names = ['asteroid-stein-1', 'asteroid-stein-2', 'asteroid-stein-3', 'asteroid-stein-4', 'asteroid-stein-5', 'asteroid-1-ki', 'asteroid-3-ki', 'asteroid-4-ki'];
    for (const z of this.sim.zones) if (z.kind === 'feld') this.rocks.push({ z, L: Array.from({ length: 92 }, () => { const a = r() * 6.283, q = Math.sqrt(r()) * z.r * (0.94 + r() * 0.12); return { x: z.x + Math.cos(a) * q, y: z.y + Math.sin(a) * q, s: 90 + 620 * r() ** 3.2, a: r() * 6.283, n: names[Math.floor(r() * names.length)] }; }).sort((a, b) => a.s - b.s) });
    this.cx = this.sim.p.x; this.cy = this.sim.p.y; this.fx.max = 1500;
    this.say('funk', `Alle Maschinen aus, ich suche nach Signalen. Der Versorger der Senkblei muss bald auftauchen, sein Antrieb ist nicht zu übersehen.`);
  }
  points(): number { return this.res?.points ?? 0; }
  combo(): number { return 1; }
  hud(): HudItem[] { return []; }
  private get quer(): boolean { return this.w > this.h; }
  private get zMin(): number { return Math.min(this.w, this.h - 230) / (SIZE * 1.04); }
  resize(w: number, h: number): void { const first = !this.zGo; this.w = w; this.h = h; if (first) this.z = this.zGo = Math.min(w, h) / 26000; this.zGo = clamp(this.zGo, this.zMin, 0.55); }
  phase(p: 'play' | 'pause' | 'end'): void { if (p === 'play') { if (this.track) this.track.resume(); else this.track = playGameTrack(trackUrl, 0.34); } else if (p === 'pause') this.track?.pause(); else { this.track?.stop(3); this.track = null; } if (p !== 'play') { this.ptr.clear(); this.pinch = null; this.drag = null; this.line = []; } }

  // ---------- Ablauf ----------

  private say(job: Job | null, text: string, hot = false): void { const q = { job, text, t: 0, hot }; if (!this.radio || hot) { if (this.radio && !this.radio.hot && this.radio.t < 1.5) this.queue.unshift(this.radio); this.radio = q; } else { this.queue.push(q); if (this.queue.length > 3) this.queue.shift(); } }
  private once(id: string, job: Job, text: string, hot = false): void { if (!this.told.has(id)) { this.told.add(id); this.say(job, text, hot); } }
  /** etwas Neues: Zeitraffer aus */
  private slow(): void { this.speed = 1; }
  update(dt: number): void {
    const s = this.sim; this.t += dt; this.red = Math.max(0, this.red - dt * 0.7); this.shake = Math.max(0, this.shake - dt * 1.6); this.hintT += dt;
    if (this.radio) { this.radio.t += dt; if (this.radio.t > 2.6 + this.radio.text.length * 0.05) this.radio = this.queue.shift() ?? null; }
    if (this.strikeT < 0) { for (let i = 0; i < this.speed; i++) s.update(dt); for (const e of s.events.splice(0)) this.on(e); } else this.salvo(dt);
    this.fx.update(dt);
    // Spur hinter dem Schiff
    this.trailT -= dt * this.speed; if (this.trailT <= 0) { this.trailT = 6; this.trail.push({ x: s.p.x, y: s.p.y }); if (this.trail.length > 60) this.trail.shift(); }
    if (s.p.thr > 0.03) sustain('stille', 'engine', 0.12 + s.p.thr * 0.5);
    if (this.follow) { const k = Math.min(1, dt * 2.6); this.cx += (s.p.x - this.cx) * k; this.cy += (s.p.y - this.cy) * k; }
    this.z += (this.zGo - this.z) * Math.min(1, dt * 7);
    if (this.hint < HINTS.length && this.hintT > 9) { this.hint++; this.hintT = 0; }
  }
  private name(q: Mover): string { const c = this.sim.contacts.get(q.id); return c && c.k >= 3 ? (q.kind === 'streife' ? 'Das Wachboot' : q.kind === 'senkblei' ? 'Die Senkblei' : q.kind === 'versorger' ? 'Der Versorger' : q.name) : 'Jemand'; }
  private on(e: SEvent): void {
    const s = this.sim, p = s.p, foe = 'id' in e ? s.foes[e.id] : null, c = foe && s.contacts.get(foe.id), where = c ? heading(c.x - p.x, c.y - p.y) : '';
    switch (e.t) {
      case 'kontakt': this.slow(); sfx.ping(); buzz(15); this.say('funk', `Signal im ${where}, ungefähr ${km(Math.hypot(c!.x - p.x, c!.y - p.y))}. Mehr erkenne ich noch nicht.`); this.sel ??= e.id; return;
      case 'stufe': {
        sfx.tick(); const k = foe!.kind;
        if (e.k === 3) { this.slow(); sfx.accept(); this.say('funk', { senkblei: 'Das ist sie. Die Senkblei. Antrieb kalt, sie wartet.', versorger: 'Ein Versorger der Hegemonie. Der führt uns zu ihr. Abstand halten und hinterher.', streife: 'Ein Wachboot. Wenn das unser Signal auffängt, sind wir gemeldet.', haendler: `${foe!.name}, ein Händler. Uninteressant.`, wrack: 'Nur ein Wrack. Der Rumpf kühlt noch aus, daher das schwache Signal.' }[k], k === 'senkblei'); }
        return;
      }
      case 'scan': sfx.zap(1, 0); buzz(40); this.once('scan', 'funk', 'Scan ist raus. Jetzt wissen wir, wer hier ist. Alle anderen wissen es auch.'); return;
      case 'fremdscan': this.slow(); sfx.zap(0.5, 0); if (e.hit) this.red = Math.max(this.red, 0.5); this.once('fremd', 'funk', `Fremder Scan aus ${heading(e.x - p.x, e.y - p.y)}. Mit kaltem Antrieb werfen wir nur ein schwaches Echo.`); return;
      case 'aufmerksam': this.slow(); sfx.missileWarn(); buzz(60); this.red = Math.max(this.red, 0.6); this.say('steuer', `${this.name(foe!)} im ${where || 'Dunkeln'} ist aufmerksam geworden. Bemerkt hat man ${e.why}.`, true); return;
      case 'alarm': this.slow(); sfx.alarm(); buzz(160); this.red = 1; this.say('steuer', `${this.name(foe!)} hat uns sicher bemerkt, und zwar ${e.why}. Sie kennen unseren Ort. Antrieb aus und weg von hier.`, true); return;
      case 'ruhig': this.say('funk', 'Sie geben die Suche auf.'); return;
      case 'sonde': sfx.launch(); this.once('sonde', 'maschine', 'Sonde treibt voraus. Sie fängt Signale für uns auf, bis die Batterie leer ist. Etwa sieben Minuten.'); return;
      case 'stein': sfx.hull(); buzz(90); this.shake = 0.6; this.say('maschine', 'Ein Brocken am Rumpf! Das Signal davon reicht kilometerweit. Im Feld langsamer fahren.', true); return;
      case 'mond': sfx.hull(); this.shake = 0.5; this.say('steuer', 'Zu nah am Mond, ich musste abfangen. Das hat uns verraten können.', true); return;
      case 'da': this.slow(); sfx.accept(); this.once('da', 'steuer', 'Angekommen. Antrieb ist aus.'); return;
      case 'tankt': { const V = s.contacts.get(1); if (V && V.k >= 2) this.say('funk', 'Der Versorger hat angehalten, und Pumpen laufen. Sie tanken.', true); return; }
      case 'legtab': if (s.contacts.get(0)) this.say('funk', 'Die Senkblei legt ab. Sie weiß, dass jemand hier ist.', true); return;
      case 'faehrt': if (s.contacts.get(0)) this.say('funk', 'Die Senkblei fährt ab. Das ist die letzte Gelegenheit.', true); return;
      case 'ende': this.slow(); if (e.how === 'ueberfall') { this.strikeT = 0; this.say('geschuetz', 'Ziel liegt an. Volle Salve!', true); sfx.heavyShot('reisszahn', 0); this.shake = 1; this.zoomTo(s.target); } else this.finish(); return;
    }
  }
  private zoomTo(q: { x: number; y: number }): void { this.follow = false; const p = this.sim.p; this.cx = (q.x + p.x) / 2; this.cy = (q.y + p.y) / 2; this.zGo = clamp(Math.min(this.w, this.h - 260) / (Math.hypot(q.x - p.x, q.y - p.y) * 1.35), this.zMin, 0.55); }
  /** Feuerposition erreicht: die eigene Salve fliegt hinüber und schlägt ein */
  private salvo(dt: number): void {
    const s = this.sim, p = s.p, S = s.target, d = Math.hypot(S.x - p.x, S.y - p.y), T = Math.max(2.2, d / 1500), was = this.strikeT; this.strikeT += dt; p.x += p.vx * dt; p.y += p.vy * dt; this.follow = false;
    if (this.bolts.length < 8 && this.strikeT > this.bolts.length * 0.16) { const n = this.bolts.length; this.bolts.push({ x: p.x, y: p.y, t: 0, d: T, n }); if (n) { sfx.heavyShot('reisszahn', 0); this.shake = Math.max(this.shake, 0.4); } }
    for (const b of this.bolts) { const old = b.t; b.t += dt; if (old < b.d && b.t >= b.d) { this.hits++; { const u = 0.5 + (Math.random() - 0.5) * 0.13, v = 0.2 + 0.6 * ((this.hits * 0.38) % 1), r = 0.05 + Math.random() * 0.05; this.marks.push({ u, v, t: this.strikeT, r }); this.scars?.stamp(u, v, 0.03 + Math.random() * 0.015, Math.random() * 6); } const x = S.x + (Math.random() - 0.5) * 260, y = S.y + (Math.random() - 0.5) * 120, m = 1 / this.z; sfx.explosion(2.6, 0); buzz(80); this.shake = 1; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, v = (20 + Math.random() * 90) * m; this.fx.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind: i % 3 ? 'spark' : 'fire', color: i % 2 ? '#ffb070' : '#ff7a3a', size: (i % 3 ? 2 : 13) * m, max: 0.5 + Math.random() * 0.9, drag: 1.8 }); } this.fx.add({ x, y, kind: 'ring', color: '#ffd9a0', size: 12 * m, max: 0.6 }); } }
    if (was < T + 4.4 && this.strikeT >= T + 4.4) this.finish();
  }
  private finish(aborted = false): GameResult {
    const s = this.sim, how = s.outcome, win = how === 'ueberfall', quiet = win && s.alarms === 0, blind = quiet && s.scans === 0, n = DUEL_SHIPS[this.shipId].name;
    const st: [string, number][] = win ? [['Feuerposition erreicht', 2000], ...(quiet ? [['Nie sicher bemerkt', 1000] as [string, number]] : []), ...(s.scans === 0 ? [['Ohne Scan', 800] as [string, number]] : []), ['Unbenutzte Sonden', s.probesLeft * 150], ['Rumpf', Math.round(s.p.hull * 500)], ['Stufe', this.level * 250]] : [];
    const r: GameResult = {
      success: win, stars: (win ? 1 + (quiet ? 1 : 0) + (blind ? 1 : 0) : 0) as 0 | 1 | 2 | 3, score: Math.round(s.p.hull * 100), points: st.reduce((a, [, v]) => a + v, 0), breakdown: st, goals: [],
      headline: aborted ? 'Abgebrochen' : win ? 'Die erste Salve sitzt' : how === 'gestellt' ? 'Die Senkblei hat euch gestellt' : 'Die Senkblei ist verschwunden',
      lines: [['Schiff', n], ['Dauer', fmtTime(s.t)], ['Sicher bemerkt', s.alarms ? `${s.alarms}-mal` : 'nie'], ['Scans', String(s.scans)], ['Felsen am Rumpf', String(s.knocks)], ...(win ? [['Entfernung beim Feuern', km(Math.hypot(s.target.x - s.p.x, s.target.y - s.p.y))] as [string, string]] : how === 'gestellt' ? [['Woran es lag', 'Sie wusste, wo ihr seid, und kam mit geladenen Rohren'] as [string, string]] : how === 'weg' ? [['Woran es lag', 'Sie war aufgetankt, bevor ihr in Reichweite wart'] as [string, string]] : [])],
      starRules: [{ text: this.rules.stars[0], ok: win }, { text: this.rules.stars[1], ok: quiet }, { text: this.rules.stars[2], ok: blind }],
    };
    return (this.res = r);
  }
  result(): GameResult | null { return this.res; }
  abort(): GameResult { return this.finish(true); }

  // ---------- Befehle ----------

  private toMap(x: number, y: number): [number, number] { return [this.cx + (x - this.w / 2) / this.z, this.cy + (y - this.midY) / this.z]; }
  private toScreen(x: number, y: number): [number, number] { return [this.w / 2 + (x - this.cx) * this.z, this.midY + (y - this.cy) * this.z]; }
  /** Mitte der freien Fläche zwischen Kopfleiste und Bedienfeld */
  private get midY(): number { return this.quer ? this.h / 2 : (this.topBar + this.h - 128) / 2; }
  pointerDown(id: number, x: number, y: number): void {
    if (y < this.topBar || this.res || this.strikeT >= 0) return;
    for (const b of this.btns) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.go(); return; }
    this.ptr.set(id, { x, y, sx: x, sy: y, t: this.t });
    if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.zGo }; this.drag = null; this.line = []; return; }
    const [px, py] = this.toScreen(this.sim.p.x, this.sim.p.y); this.drag = Math.hypot(px - x, py - y) < 40 ? 'strecke' : 'karte'; this.line = [];
  }
  pointerMove(id: number, x: number, y: number): void {
    const q = this.ptr.get(id); if (!q) return; const dx = x - q.x, dy = y - q.y; q.x = x; q.y = y;
    if (this.pinch && this.ptr.size >= 2) { const [a, b] = [...this.ptr.values()]; this.zGo = this.z = clamp((this.pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(20, this.pinch.d), this.zMin, 0.55); return; }
    if (Math.hypot(x - q.sx, y - q.sy) < 9 && !this.line.length) return;
    if (this.drag === 'strecke') { const [mx, my] = this.toMap(x, y), l = this.line[this.line.length - 1]; if (!l || Math.hypot(mx - l.x, my - l.y) * this.z > 16) this.line.push({ x: mx, y: my }); }
    else if (this.drag === 'karte') { this.follow = false; this.cx = clamp(this.cx - dx / this.z, -SIZE / 2, SIZE / 2); this.cy = clamp(this.cy - dy / this.z, -SIZE / 2, SIZE / 2); }
  }
  pointerUp(id: number, x: number, y: number): void {
    const q = this.ptr.get(id); this.ptr.delete(id); if (!q) return;
    if (this.pinch) { if (!this.ptr.size) this.pinch = null; this.drag = null; return; }
    if (this.drag === 'strecke' && this.line.length > 1) { const [mx, my] = this.toMap(x, y); this.sim.follow([...this.line, { x: mx, y: my }]); this.go(); this.hint = Math.max(this.hint, 2); }
    else if (Math.hypot(x - q.sx, y - q.sy) < 12) this.tap(x, y);
    this.drag = null; this.line = [];
  }
  /** wer Kurs befiehlt, will fahren: aus „Aus“ wird Schleichfahrt */
  private go(): void { sfx.tap(); buzz(12); if (this.sim.p.lever === 0) this.sim.setLever(1); }
  private tap(x: number, y: number): void {
    let best: number | null = null, bd = 30;
    for (const c of this.sim.contacts.values()) { const [a, b] = this.toScreen(c.x, c.y), d = Math.hypot(a - x, b - y); if (d < Math.max(bd, Math.min(46, c.err * this.z * 0.6)) && d < bd + 16) { best = c.id; bd = Math.min(bd, d); } }
    if (best != null) { this.sel = best; sfx.tick(); return; }
    const [mx, my] = this.toMap(x, y); this.sim.course(mx, my); this.go(); this.hint = Math.max(this.hint, 1); this.hintT = 0;
  }
  wheel(dy: number): void { this.zGo = clamp(this.zGo * Math.exp(-dy * 0.0014), this.zMin, 0.55); }
  key(code: string, down: boolean, repeat: boolean): boolean {
    if (!down || repeat) return false; const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code);
    if (n >= 0) { this.lever(n as Lever); return true; }
    if (code === 'KeyF') { this.scan(); return true; } if (code === 'KeyE') { this.probe(); return true; } if (code === 'Space') { this.fire(); return true; } if (code === 'KeyC') { this.follow = true; return true; }
    return false;
  }
  private lever(l: Lever): void { this.sim.setLever(l); sfx.toggle(l > 0); buzz(12); this.hint = HINTS.length; }
  private scan(): void { if (!this.sim.scan()) sfx.deny(); }
  private probe(): void { if (!this.sim.probe()) sfx.deny(); }
  private fire(): void { if (!this.sim.strike()) sfx.deny(); }

  // ---------- Bild ----------

  private sees(x: number, y: number, r: number): boolean { const [a, b] = this.toScreen(x, y), q = r * this.z; return a > -q && a < this.w + q && b > -q && b < this.h + q; }
  draw(ctx: CanvasRenderingContext2D, now: number): void {
    const s = this.sim, t = now / 1000, W = this.w, H = this.h, z = this.z; this.btns = [];
    const sky = this.bgImg(), mist = [0, 1].map((i) => fogVeil('heg', i, [150, 110, 235]));
    const bg = (c: CanvasRenderingContext2D) => {
      c.fillStyle = '#03070d'; c.fillRect(0, 0, W, H);
      // ferner Himmel gleitet nur wenig mit
      if (sky) { const k = Math.max(W / sky.naturalWidth, H / sky.naturalHeight) * (1.12 + 0.1 * Math.log2(1 + z / this.zMin)), w = sky.naturalWidth * k, h = sky.naturalHeight * k; c.globalAlpha = 0.42; c.drawImage(sky, W / 2 - w / 2 - (this.cx / SIZE) * (w - W) * 0.7, H / 2 - h / 2 - (this.cy / SIZE) * (h - H) * 0.7, w, h); c.globalAlpha = 1; }
      c.globalCompositeOperation = 'lighter';
      for (const q of s.zones) if (q.kind === 'wolke' && this.sees(q.x, q.y, q.r * 1.6)) { const [x, y] = this.toScreen(q.x, q.y); mist.forEach((im, i) => { if (!im) return; for (let k = 0; k < 2; k++) { const D = q.r * z * (2.7 - k * 0.7), h = (D * im.height) / im.width; c.save(); c.translate(x, y); c.rotate(q.seed + k * 1.9 + (i ? -1 : 1) * t * 0.012); c.globalAlpha = 0.75; c.drawImage(im, -D / 2, -h / 2, D, h); c.restore(); } }); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    };
    if (drawBelow(ctx, bg)) ctx.clearRect(0, 0, W, H); else bg(ctx);
    ctx.save(); if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 9 * this.shake, (Math.random() - 0.5) * 9 * this.shake);
    this.drawGrid(ctx); this.drawZones(ctx, t); this.drawWaves(ctx); this.drawOwnRings(ctx, t); this.drawCourse(ctx, t);
    for (const q of s.probes) this.drawProbe(ctx, q, t);
    for (const c of s.contacts.values()) this.drawContact(ctx, c, t);
    this.drawOwn(ctx, t); this.drawSalvo(ctx, t);
    ctx.save(); ctx.translate(W / 2 - this.cx * z, this.midY - this.cy * z); ctx.scale(z, z); this.fx.draw(ctx); ctx.restore(); ctx.restore();
    if (this.red > 0.02) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.66); g.addColorStop(0, rgba(RED, 0)); g.addColorStop(1, rgba(RED, 0.42 * this.red * (0.8 + 0.2 * Math.sin(t * 9)))); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (this.strikeT < 0 && !this.res) this.drawPanel(ctx, t);
    this.drawRadio(ctx, t);
  }
  private sky: HTMLImageElement | null = null;
  private bgImg(): HTMLImageElement | null { if (!this.sky && typeof Image !== 'undefined') { this.sky = new Image(); this.sky.src = skyUrl; } return this.sky?.complete && this.sky.naturalWidth ? this.sky : null; }
  private drawGrid(ctx: CanvasRenderingContext2D): void {
    const step = this.z > 0.05 ? 1000 : 5000, H = SIZE / 2; ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(110,220,205,0.055)'; ctx.beginPath();
    for (let v = -H; v <= H; v += step) { const [x, y] = this.toScreen(v, v), [x0, y0] = this.toScreen(-H, -H), [x1, y1] = this.toScreen(H, H); if (x > 0 && x < this.w) { ctx.moveTo(x, Math.max(0, y0)); ctx.lineTo(x, Math.min(this.h, y1)); } if (y > 0 && y < this.h) { ctx.moveTo(Math.max(0, x0), y); ctx.lineTo(Math.min(this.w, x1), y); } }
    ctx.stroke(); const [a, b] = this.toScreen(-H, -H); ctx.strokeStyle = 'rgba(110,220,205,0.28)'; ctx.setLineDash([3, 9]); ctx.strokeRect(a, b, SIZE * this.z, SIZE * this.z); ctx.setLineDash([]);
  }
  private drawZones(ctx: CanvasRenderingContext2D, t: number): void {
    const z = this.z;
    for (const { z: F, L } of this.rocks) if (this.sees(F.x, F.y, F.r * 1.15)) {
      const [x, y] = this.toScreen(F.x, F.y), R = F.r * z, g = ctx.createRadialGradient(x, y, R * 0.2, x, y, R * 1.1); g.addColorStop(0, 'rgba(150,128,104,0.17)'); g.addColorStop(0.75, 'rgba(140,120,98,0.1)'); g.addColorStop(1, 'rgba(140,120,98,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 1.1, 0, 7); ctx.fill();
      for (const q of L) { const px = Math.max(3.4 + q.s * 0.006, q.s * z), [a, b] = this.toScreen(q.x, q.y); if (a < -px || a > this.w + px || b < -px || b > this.h + px) continue; const im = rock(q.n, px * 2); if (!im) continue; ctx.save(); ctx.translate(a, b); ctx.rotate(q.a + t * 0.004 * (q.s > 300 ? 1 : 3)); ctx.globalAlpha = 0.92; ctx.drawImage(im, -px / 2, -px / 2, px, px); ctx.restore(); }
    }
    const M = this.sim.moon, [x, y] = this.toScreen(M.x, M.y), R = M.r * z, im = moonImg(M.seed);
    if (this.sees(M.x, M.y, M.r * 1.3)) { const g = ctx.createRadialGradient(x, y, R * 0.96, x, y, R * 1.12); g.addColorStop(0, 'rgba(190,205,225,0.2)'); g.addColorStop(1, 'rgba(190,205,225,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 1.12, 0, 7); ctx.fill(); if (im) ctx.drawImage(im, x - R, y - R, R * 2, R * 2); else { ctx.fillStyle = '#6d675f'; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); } }
    // Namen der Verstecke, solange man weit genug weg ist
    if (z < 0.06) { ctx.textAlign = 'center'; ctx.font = `500 11px ${TEXT}`; for (const q of this.sim.zones) if (q.kind !== 'mond' || R > 30) { const [a, b] = this.toScreen(q.x, q.y); ctx.fillStyle = q.kind === 'wolke' ? 'rgba(200,180,255,0.6)' : 'rgba(200,190,175,0.5)'; ctx.fillText(q.kind === 'feld' ? 'Asteroidenfeld' : q.kind === 'wolke' ? 'Ionenwolke' : '', a, b + q.r * z + 13); } }
  }
  private drawWaves(ctx: CanvasRenderingContext2D): void {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const w of this.sim.waves) {
      if (!w.own && !this.sim.contacts.has(w.by)) continue;
      const [x, y] = this.toScreen(w.x, w.y), r = w.r * this.z, a = Math.max(0, 1 - w.r / w.max), col = w.own ? TEAL : RED; if (a <= 0 || r < 2) continue;
      const g = ctx.createRadialGradient(x, y, r * 0.72, x, y, r); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, 0.2 * a)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = rgba(col, 0.9 * a); ctx.lineWidth = w.own ? 2.4 : 1.8; ctx.stroke();
    }
    ctx.restore();
  }
  /** Ring: so weit ist man zu bemerken; außerdem die Reichweite der eigenen Kanonen, sobald das Ziel bekannt ist */
  private drawOwnRings(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, p = s.p, [x, y] = this.toScreen(p.x, p.y), R = s.seenR * this.z;
    const inside = [...s.contacts.values()].filter((c) => ['streife', 'senkblei', 'versorger'].includes(s.foes[c.id].kind) && Math.hypot(c.x - p.x, c.y - p.y) < s.seenR + c.err * 0.3), hot = s.foes.some((q) => q.hears && q.aware > 0.05 && q.kind !== 'haendler'), col = hot ? RED : inside.length ? AMBER : TEAL;
    const g = ctx.createRadialGradient(x, y, R * 0.55, x, y, R); g.addColorStop(0, rgba(col, 0.015)); g.addColorStop(1, rgba(col, 0.13)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
    ctx.strokeStyle = rgba(col, 0.75 + (hot ? 0.25 * Math.sin(t * 10) : 0)); ctx.lineWidth = hot ? 2.4 : 1.5; ctx.stroke();
    if (R > 26) { ctx.font = `600 11px ${TEXT}`; ctx.textAlign = 'center'; ctx.fillStyle = rgba(col, 0.95); const ly = clamp(y - R - 6, this.topBar + 64, this.h); if (y - R > this.topBar) ctx.fillText(this.t < 40 ? `So weit kann man euch bemerken: ${km(s.seenR)}` : km(s.seenR), x, ly); }
    const T = s.contacts.get(0); if (T && T.k >= 2) { ctx.setLineDash([2, 7]); ctx.strokeStyle = rgba('#ffd9a0', 0.6); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, s.reach * this.z, 0, 7); ctx.stroke(); ctx.setLineDash([]); if (s.reach * this.z > 40) { ctx.font = `500 11px ${TEXT}`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,217,160,0.8)'; ctx.fillText(`Reichweite der Kanonen: ${km(s.reach)}`, x, y + s.reach * this.z + 14); } }
  }
  private drawCourse(ctx: CanvasRenderingContext2D, t: number): void {
    const p = this.sim.p, L = this.line.length ? this.line : p.to ? [p.to, ...p.route] : [];
    if (this.trail.length > 1) { ctx.lineWidth = 1.4; for (let i = 1; i < this.trail.length; i++) { const [a, b] = this.toScreen(this.trail[i - 1].x, this.trail[i - 1].y), [c, d] = this.toScreen(this.trail[i].x, this.trail[i].y); ctx.strokeStyle = rgba(TEAL, 0.28 * (i / this.trail.length)); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); } }
    // Treiben: gestrichelt, wohin das Schiff ohne Antrieb gleitet
    if (!p.lever && Math.hypot(p.vx, p.vy) > 6) { const [a, b] = this.toScreen(p.x, p.y), [c, d] = this.toScreen(p.x + p.vx * 60, p.y + p.vy * 60); ctx.strokeStyle = rgba(ICE, 0.6); ctx.lineWidth = 1.4; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); ctx.setLineDash([]); }
    if (!L.length) return;
    ctx.strokeStyle = rgba(TEAL, this.line.length ? 0.95 : p.lever ? 0.65 : 0.25); ctx.lineWidth = 1.8; ctx.setLineDash([9, 7]); ctx.lineDashOffset = p.lever ? -t * 16 : 0; ctx.beginPath(); ctx.moveTo(...this.toScreen(p.x, p.y)); for (const q of L) ctx.lineTo(...this.toScreen(q.x, q.y)); ctx.stroke(); ctx.setLineDash([]);
    const [x, y] = this.toScreen(L[L.length - 1].x, L[L.length - 1].y); ctx.strokeStyle = TEAL; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.stroke(); ctx.fillStyle = TEAL; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
  }
  private drawProbe(ctx: CanvasRenderingContext2D, q: { x: number; y: number; t: number }, t: number): void { const [x, y] = this.toScreen(q.x, q.y), k = (t * 0.45) % 1; ctx.strokeStyle = rgba(ICE, 0.7 * (1 - k)); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 4 + k * 20, 0, 7); ctx.stroke(); ctx.fillStyle = ICE; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 4, y); ctx.closePath(); ctx.fill(); if (q.t < 60) { ctx.font = `500 11px ${TEXT}`; ctx.textAlign = 'center'; ctx.fillStyle = rgba(ICE, 0.8); ctx.fillText('Sonde', x, y + 18); } }
  private hull(ctx: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, ang: number, S: number, a: number): void { ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2); ctx.globalAlpha *= a; ctx.drawImage(img, -S / 2, -S / 2, S, S); ctx.restore(); }
  private wedge(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, r: number, col: string): void { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(3,8,14,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * 0.75, r * 0.62); ctx.lineTo(-r * 0.4, 0); ctx.lineTo(-r * 0.75, -r * 0.62); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); }
  private drawContact(ctx: CanvasRenderingContext2D, c: Contact, t: number): void {
    const q = this.sim.foes[c.id], A = ART[q.kind], [x, y] = this.toScreen(c.x, c.y), k = Math.floor(c.k), old = this.sim.t - c.at, fade = c.now ? 1 : Math.max(0.3, 1 - old / 240), sel = this.sel === c.id, foe = q.kind !== 'haendler' && q.kind !== 'wrack', col = k < 3 ? GREY : q.kind === 'senkblei' ? '#ffd27a' : foe ? '#ff9a7a' : '#8fb7c4', err = c.err * this.z;
    if (x < -err - 40 || x > this.w + err + 40 || y < -err - 40 || y > this.h + err + 40) { this.edge(ctx, x, y, col, sel); return; }
    ctx.save(); ctx.globalAlpha = fade;
    if (err > 9) { const g = ctx.createRadialGradient(x, y, 0, x, y, err); g.addColorStop(0, rgba(col, 0.2)); g.addColorStop(0.8, rgba(col, 0.07)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, err, 0, 7); ctx.fill(); ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = 1; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.arc(x, y, err, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    if (c.now) { const u = (t * 0.7 + c.id * 0.3) % 1; ctx.strokeStyle = rgba(col, 0.6 * (1 - u)); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 7 + u * 17, 0, 7); ctx.stroke(); }
    const S = Math.max(q.kind === 'streife' ? 26 : 36, q.hull.m * this.z * (q.kind === 'senkblei' ? 1.02 : 1.1)), pair = q.kind === 'versorger' && q.mood === 'tankt' && (this.sim.contacts.get(0)?.k ?? 0) >= 3, spr = k >= 3 && q.kind !== 'wrack' ? enemySprite(A.art, A.side) : null, im = q.kind === 'wrack' && k >= 3 ? projectileSprite('wrack-frachter-2') : spr?.img;
    if (im) {
      // dunkle Rümpfe heben sich mit einem weichen Schein vom Himmel ab
      { const g = ctx.createRadialGradient(x, y, 0, x, y, S * 0.7); g.addColorStop(0, rgba(col, 0.26)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, S * 0.7, 0, 7); ctx.fill(); }
      if (spr && q.thr > 0.05) { ctx.save(); ctx.translate(x, y); ctx.rotate(c.ang + Math.PI / 2); for (const e of spr.engines.xs) drawJet(ctx, e * S, spr.engines.y * S, S * 0.03, S * 0.4, spr.engines.color, q.thr, t, e * 40); ctx.restore(); } this.hull(ctx, im, x, y, c.ang, S, 1); }
    else if (k >= 2 && Math.hypot(c.vx, c.vy) > 5) this.wedge(ctx, x, y, c.ang, q.kind === 'streife' ? 7 : 10, col);
    else if (k >= 2) { ctx.fillStyle = col; ctx.fillRect(x - 5, y - 5, 10, 10); }
    else { ctx.font = `700 17px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText('?', x, y + 6); }
    if (k >= 2 && Math.hypot(c.vx, c.vy) > 5) { const [a, b] = this.toScreen(c.x + c.vx * 45, c.y + c.vy * 45); ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(a, b); ctx.stroke(); }
    if (sel) { ctx.strokeStyle = '#eafffb'; ctx.lineWidth = 1.8; const r = Math.max(17, S * 0.55); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; ctx.beginPath(); ctx.arc(x, y, r, a - 0.3, a + 0.3); ctx.stroke(); } }
    // Name und, was es gerade tut (erst wenn man es kennt)
    const lab = k >= 3 ? (q.kind === 'streife' ? 'Wachboot' : q.name) : k >= 2 ? A.size.split(',')[0] : 'Signal', mood = k >= 3 && c.now ? MOOD[q.mood] : undefined; ctx.textAlign = 'center'; ctx.font = `600 11.5px ${TEXT}`; ctx.fillStyle = rgba(col, 0.95); const ly = y + Math.max(20, S * 0.5 + 14); if (!pair) ctx.fillText(lab, x, ly); if (mood && !pair && (sel || mood[1] === RED || mood[1] === AMBER)) { ctx.fillStyle = mood[1]; ctx.font = `500 11px ${TEXT}`; ctx.fillText(mood[0], x, ly + 13); }
    // wie aufmerksam es ist: ein Bogen, der sich füllt
    if (foe && q.aware > 0.04 && k >= 2) { const r = Math.max(22, S * 0.5 + 8); ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(3,8,14,0.65)'; ctx.beginPath(); ctx.arc(x, y, r, -2.4, -0.74); ctx.stroke(); ctx.strokeStyle = q.aware >= 1 ? RED : q.aware > 0.4 ? '#ff9a5a' : AMBER; ctx.beginPath(); ctx.arc(x, y, r, -2.4, -2.4 + 1.66 * q.aware); ctx.stroke(); }
    ctx.restore();
  }
  /** Kontakt außerhalb des Bilds: Pfeil am Rand */
  private edge(ctx: CanvasRenderingContext2D, x: number, y: number, col: string, sel: boolean): void { const y0 = this.topBar + 20, y1 = this.h - (this.quer ? 20 : 150), a = Math.atan2(y - (y0 + y1) / 2, x - this.w / 2), ex = clamp(x, 16, this.w - 16), ey = clamp(y, y0, y1); this.wedge(ctx, ex, ey, a, sel ? 9 : 6.5, rgba(col, 0.8)); }
  private drawOwn(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, p = s.p, [x, y] = this.toScreen(p.x, p.y), D = DUEL_SHIPS[this.shipId], S = (s.ship.m * this.z) / (2 * D.body.hl), spr = shipSprite(D.art, 'split-jaeger-s');
    if (spr && S > 26) { ctx.save(); ctx.translate(x, y); ctx.rotate(p.ang + Math.PI / 2); if (p.thr > 0.04) for (const e of spr.engines.xs) drawJet(ctx, e * S, spr.engines.y * S, S * 0.035, S * 0.42, spr.engines.color, p.thr, t, e * 40); ctx.restore(); this.hull(ctx, spr.img, x, y, p.ang, S, 1); }
    else { ctx.strokeStyle = rgba(TEAL, 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.stroke(); if (spr) this.hull(ctx, spr.img, x, y, p.ang, 30, 1); else this.wedge(ctx, x, y, p.ang, 11, TEAL); }
  }
  private drawSalvo(ctx: CanvasRenderingContext2D, t: number): void {
    if (this.strikeT < 0) return; const S = this.sim.target; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const b of this.bolts) { const k = b.t / b.d; if (k >= 1) continue; const at = (q: number): [number, number] => this.toScreen(b.x + (S.x - b.x) * q, b.y + (S.y - b.y) * q), [x, y] = at(k), [u, v] = at(Math.max(0, k - 0.09)); for (const [w, c, a] of [[9, '#ff8a3a', 0.25], [4, '#ffc27a', 0.7], [1.8, '#fff4dc', 1]] as const) { ctx.strokeStyle = rgba(c, a); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(u, v); ctx.lineTo(x, y); ctx.stroke(); } }
    ctx.restore(); this.drawScope(ctx, t);
  }
  private scars: ScarSheet | null = null; private marks: { u: number; v: number; t: number; r: number }[] = [];
  /** Fernrohr: kurz vor dem Einschlag sieht man die Senkblei in voller Größe */
  private drawScope(ctx: CanvasRenderingContext2D, t: number): void {
    const d = this.bolts[0]?.d ?? 9, k = clamp((this.strikeT - d + 1.1) / 0.35, 0, 1); if (k <= 0) return;
    const spr = enemySprite('heg-fregatte', 'heg'), w = Math.min(this.w - 28, 460), h = Math.min(this.quer ? this.h - this.topBar - 30 : 330, w * 0.92) * k, x = (this.w - w) / 2, cy = this.quer ? (this.topBar + this.h) / 2 : this.topBar + 100 + 165, y = cy - h / 2; if (h < 8) return;
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.clip(); const G = ctx.createRadialGradient(x + w / 2, cy, 10, x + w / 2, cy, w * 0.75); G.addColorStop(0, '#0d2030'); G.addColorStop(1, '#02060b'); ctx.fillStyle = G; ctx.fillRect(x, y, w, h);
    const r = rng(5); for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(210,230,240,${0.15 + 0.5 * r()})`; ctx.fillRect(x + r() * w, cy - 165 + r() * 330, 1.3, 1.3); }
    const S = w * 1.02, sh = this.shake * 7, X = x + w / 2 + (Math.random() - 0.5) * sh, Y = cy + (Math.random() - 0.5) * sh;
    if (spr) { if (!this.scars && spr.img.complete && spr.img.naturalWidth && typeof document !== 'undefined') this.scars = new ScarSheet(spr.img); ctx.save(); ctx.translate(X, Y); ctx.rotate(-1.15 + 0.02 * Math.sin(t)); ctx.drawImage(this.scars ? this.scars.pick(S * 2) : spr.img, -S / 2, -S / 2, S, S);
      // Einschläge: Blitz, Feuerball, danach brennt die Stelle weiter
      ctx.globalCompositeOperation = 'lighter'; for (const m of this.marks) { const e = this.strikeT - m.t, px = (m.u - 0.5) * S, py = (m.v - 0.5) * S, R = S * m.r * (e < 0.5 ? 0.5 + 2.6 * Math.sqrt(e) : 0.75 + 0.12 * Math.sin(t * 13 + m.u * 40)), a = e < 0.5 ? 1 - e * 0.9 : 0.55, g = ctx.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, `rgba(255,246,224,${a})`); g.addColorStop(0.32, `rgba(255,170,80,${0.75 * a})`); g.addColorStop(1, 'rgba(255,90,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, R, 0, 7); ctx.fill(); if (e < 0.8) { ctx.strokeStyle = `rgba(255,214,160,${(1 - e / 0.8) * 0.8})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, S * (0.03 + e * 0.3), 0, 7); ctx.stroke(); } }
      ctx.restore(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,217,160,0.75)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.stroke(); if (k < 1) return;
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,217,160,0.35)'; ctx.beginPath(); for (const a of [-1, 1]) { ctx.moveTo(x + w / 2 + a * w * 0.32, cy); ctx.lineTo(x + w / 2 + a * w * 0.47, cy); ctx.moveTo(x + w / 2, cy + a * h * 0.36); ctx.lineTo(x + w / 2, cy + a * h * 0.47); } ctx.stroke();
    ctx.textAlign = 'left'; ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(255,217,160,0.95)'; ctx.fillText('Fernrohr · Senkblei', x + 13, y + 20); ctx.textAlign = 'right'; ctx.fillText(km(Math.hypot(this.sim.target.x - this.sim.p.x, this.sim.target.y - this.sim.p.y)), x + w - 13, y + 20);
  }

  // ---------- Bedienfeld ----------

  private box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, on = false, col = TEAL): void { ctx.beginPath(); ctx.roundRect(x, y, w, h, 11); ctx.fillStyle = 'rgba(5,15,24,0.88)'; ctx.fill(); if (on) { ctx.fillStyle = rgba(col, 0.22); ctx.fill(); } ctx.strokeStyle = on ? rgba(col, 0.95) : 'rgba(110,220,205,0.24)'; ctx.lineWidth = on ? 1.6 : 1; ctx.stroke(); }
  private drawPanel(ctx: CanvasRenderingContext2D, t: number): void {
    const s = this.sim, q = this.quer, W = this.w, H = this.h, L0 = this.safeL + 10, wide = q ? Math.min(400, W * 0.5) : W - L0 - 10, y0 = H - (q ? 66 : 82);
    // Fahrstufen: dazu gleich, wie groß der Ring wird
    ctx.textAlign = 'center';
    for (const l of [0, 1, 2, 3] as Lever[]) {
      const w = (wide - 18) / 4, x = L0 + l * (w + 6), on = s.p.lever === l, col = l === 3 ? AMBER : TEAL; this.box(ctx, x, y0, w, 56, on, col);
      ctx.font = `600 13px ${FONT}`; ctx.fillStyle = on ? '#ffffff' : '#c9dcdc'; ctx.fillText(LEVER[l], x + w / 2, y0 + 23); ctx.font = `500 11px ${TEXT}`; ctx.fillStyle = on ? rgba(col, 1) : 'rgba(169,195,198,0.8)'; ctx.fillText(km(s.ringAt(l)), x + w / 2, y0 + 41);
      this.btns.push({ x, y: y0, w, h: 56, go: () => this.lever(l) });
    }
    // rechts: Scan, Sonde, zurück zum Schiff
    const bx = W - 40, by = q ? H - 46 : y0 - 44, R = 25, gap = 62;
    const list: [string, number, string, string, (x: number, y: number, z: number, c: string) => void, () => void][] = [
      ['Scan', s.scanCd > 0 ? 1 - s.scanCd / SCAN_CD : 1, TEAL, s.scanCd > 0 ? `${Math.ceil(s.scanCd)} s` : 'Scan', (x, y, z, c) => { ctx.strokeStyle = c; ctx.lineWidth = 2; for (const k of [0.35, 0.75, 1.15]) { ctx.beginPath(); ctx.arc(x, y + z * 0.5, z * k, -2.5, -0.64); ctx.stroke(); } ctx.beginPath(); ctx.arc(x, y + z * 0.5, 2.2, 0, 7); ctx.fill(); }, () => this.scan()],
      ['Sonde', s.probesLeft ? 1 : 0, ICE, `Sonde ${s.probesLeft}×`, (x, y, z, c) => { ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - z * 0.9); ctx.lineTo(x + z * 0.6, y); ctx.lineTo(x, y + z * 0.9); ctx.lineTo(x - z * 0.6, y); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); }, () => this.probe()],
      ['Mitte', 1, this.follow ? GREY : '#eafffb', 'Zum Schiff', (x, y, z, c) => { ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, z * 0.62, 0, 7); ctx.stroke(); for (const a of [0, 1.571, 3.142, 4.712]) { ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * z * 0.4, y + Math.sin(a) * z * 0.4); ctx.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z); ctx.stroke(); } }, () => { this.follow = true; sfx.tap(); }],
    ];
    list.forEach(([, ready, col, text, draw, go], i) => { const y = q ? by : by - i * gap, x = q ? bx - i * 74 : bx; drawButton(ctx, x, y - 6, R, ready, col, draw, t); ctx.textAlign = 'center'; ctx.font = `600 11px ${TEXT}`; ctx.fillStyle = 'rgba(3,8,14,0.8)'; ctx.fillText(text, x + 0.8, y + 31.8); ctx.fillStyle = ready >= 1 ? '#d6e8e6' : GREY; ctx.fillText(text, x, y + 31); this.btns.push({ x: x - 31, y: y - 34, w: 62, h: 62, go }); });
    // Zeitraffer
    const T = [1, 4, 10], ty = this.topBar + 6; T.forEach((v, i) => { const w = 40, x = W - 12 - (T.length - i) * (w + 5) + 5; this.box(ctx, x, ty, w, 32, this.speed === v); ctx.textAlign = 'center'; ctx.font = `600 13px ${FONT}`; ctx.fillStyle = this.speed === v ? '#fff' : '#b9cfd0'; ctx.fillText(`${v}×`, x + w / 2, ty + 21); this.btns.push({ x: x - 2, y: ty - 4, w: w + 4, h: 42, go: () => { this.speed = v; sfx.tick(); } }); });
    // Uhr: seit wann getankt wird, weiß man nur, wenn man es gehört hat
    this.drawCard(ctx, L0, q ? y0 - 78 : y0 - 84, q ? wide : W - L0 - 84, t);
    if (this.hint < HINTS.length && !this.radio) { ctx.textAlign = 'center'; ctx.font = `500 13px ${TEXT}`; const tx = HINTS[this.hint], w = ctx.measureText(tx).width + 24, hx = clamp(W / 2, w / 2 + 6, W - w / 2 - 6); ctx.fillStyle = 'rgba(4,12,20,0.72)'; ctx.beginPath(); ctx.roundRect(hx - w / 2, this.topBar + 46, w, 28, 9); ctx.fill(); ctx.fillStyle = '#e4f3f0'; ctx.fillText(tx, hx, this.topBar + 65); }
  }
  /** was wir über das gewählte Schiff wissen, dazu der passende Befehl */
  private drawCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, t: number): void {
    const s = this.sim, p = s.p;
    if (s.canStrike) { const k = 0.6 + 0.4 * Math.sin(t * 6); ctx.beginPath(); ctx.roundRect(x, y, w, 74, 13); ctx.fillStyle = rgba('#ff7a3a', 0.3 + 0.16 * k); ctx.fill(); ctx.strokeStyle = rgba('#ffc27a', 0.7 + 0.3 * k); ctx.lineWidth = 2; ctx.stroke(); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `700 21px ${FONT}`; ctx.fillText('Feuer frei!', x + w / 2, y + 33); ctx.font = `500 12.5px ${TEXT}`; ctx.fillStyle = '#ffe0bd'; ctx.fillText('Die Senkblei ist in Reichweite und ahnt nichts', x + w / 2, y + 54); this.btns.push({ x, y, w, h: 74, go: () => this.fire() }); return; }
    const c = this.sel != null ? s.contacts.get(this.sel) : undefined; if (!c) return;
    const q = s.foes[c.id], k = Math.floor(c.k), A = ART[q.kind], d = Math.hypot(c.x - p.x, c.y - p.y), v = Math.hypot(c.vx, c.vy);
    this.box(ctx, x, y, w, 74); ctx.textAlign = 'left'; ctx.font = `600 15px ${FONT}`; ctx.fillStyle = '#eaf6f4'; ctx.fillText(k >= 3 ? (q.kind === 'streife' ? 'Wachboot' : q.name) : k >= 2 ? A.size : 'Unbekanntes Signal', x + 11, y + 21);
    ctx.font = `500 12px ${TEXT}`; ctx.fillStyle = '#a9c3c6'; const line = k >= 3 ? A.what : k >= 2 ? (v > 5 ? `fährt nach ${heading(c.vx, c.vy)}, ${Math.round(v)} Meter je Sekunde` : 'bewegt sich nicht') : 'Näher heran, eine Sonde oder ein Scan zeigt mehr'; this.fit(ctx, line, x + 11, y + 39, w - 22);
    ctx.fillStyle = c.now ? TEAL : AMBER; this.fit(ctx, `${c.err > 700 ? 'etwa ' : ''}${km(d)} im ${heading(c.x - p.x, c.y - p.y)} · ${c.now ? 'Signal da' : `Signal weg seit ${fmtTime(s.t - c.at)}`}`, x + 11, y + 60, w - 104);
    const bw = 80, bx = x + w - bw - 8; this.box(ctx, bx, y + 42, bw, 26, true); ctx.textAlign = 'center'; ctx.font = `600 12px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText('Hinterher', bx + bw / 2, y + 59); this.btns.push({ x: bx - 6, y: y + 34, w: bw + 14, h: 42, go: () => { s.course(c.x + c.vx * 20, c.y + c.vy * 20); this.go(); } });
  }
  private fit(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number): void { let s = text; if (ctx.measureText(s).width > w) { while (s.length > 4 && ctx.measureText(`${s}…`).width > w) s = s.slice(0, -1); s = `${s.trimEnd()}…`; } ctx.fillText(s, x, y); }
  private drawRadio(ctx: CanvasRenderingContext2D, t: number): void {
    const r = this.radio; if (!r) return; const M = r.job ? duelPast().crew.mates.find((m) => m.job === r.job) : null, P = 30, W = Math.min(this.w - 24 - (this.quer ? 180 : 0), 430), x = this.safeL + 10, y = this.topBar + (this.quer ? 4 : 44), a = Math.min(1, r.t * 5, (2.6 + r.text.length * 0.05 - r.t) * 3);
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.font = `500 13px ${TEXT}`; const words = r.text.split(' '), lines: string[] = []; let l = ''; for (const q of words) { const n = l ? `${l} ${q}` : q; if (ctx.measureText(n).width > W - P - 26 && l) { lines.push(l); l = q; } else l = n; } if (l) lines.push(l);
    const h = Math.max(P + 12, lines.length * 16 + 26); ctx.beginPath(); ctx.roundRect(x, y, W, h, 11); ctx.fillStyle = 'rgba(5,14,23,0.7)'; ctx.fill(); ctx.strokeStyle = r.hot ? rgba(RED, 0.6) : 'rgba(110,220,205,0.2)'; ctx.lineWidth = 1; ctx.stroke();
    if (M) { const f: Face = { id: slug(M.name), kind: 'split', color: JOB_COLOR[M.job] }; drawFace(ctx, f, x + 7, y + 7, P, { t, talk: r.t < 1.5 + r.text.length * 0.04 ? 1 : 0.1, state: 'ok' }); }
    ctx.textAlign = 'left'; ctx.font = `600 11px ${TEXT}`; ctx.fillStyle = M ? JOB_COLOR[M.job] : GREY; ctx.fillText(M ? `${M.name} · ${JOB_NAME[M.job]}` : '', x + P + 15, y + 15); ctx.font = `500 13px ${TEXT}`; ctx.fillStyle = '#e4f3f0'; lines.forEach((q, i) => ctx.fillText(q, x + P + 15, y + 31 + i * 16)); ctx.restore();
  }
}
