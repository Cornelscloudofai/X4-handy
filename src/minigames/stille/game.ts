/**
 * „Stille Fahrt“: das Spiel um die Regeln herum. Kamera, Befehle per Finger und Maus, taktische Linien und Beschriftungen, Ton,
 * Besprechung vor und Nachspiel nach dem Einsatz. Regeln: sim.ts und missions.ts, Bild: stage.ts und gl.ts, Bedienfeld: ui.ts.
 */
import calmUrl from '../../assets/music/gas-celestial-drift.mp3';
import armadaUrl from '../../assets/music/kampf-hegemonie-iron-armada.mp3';
import { sustain } from '../../audio/ambience';
import { playGameTrack, type GameTrack } from '../../audio/music';
import { projectileSprite } from '../../render/shipArt';
import { esc } from '../../ui/dom';
import { hudScale } from '../../ui/hudScale';
import { sfx } from '../../ui/sound';
import { TOP, buzz, clamp, fmtTime, rgba, type GameCfg, type GameResult, type Goal, type HudItem, type MiniGame, type Rules } from '../common';
import type { SysId } from '../duelSim';
import type { FunkLine } from '../funk';
import { SceneGL, type View } from './gl';
import { missionOf, type Line, type MissionDef } from './missions';
import { CLASSES, type OwnId } from './ships';
import { SEC, Sim, armed, dist, mid, speedOf, wrap, type Contact, type Energy, type Lever, type Man, type P2, type SEvent, type Unit, type Who } from './sim';
import { Stage, picOf, warm } from './stage';
import { SYS4, StilleUI, WHO, km, portrait, storyPic, type Tab } from './ui';

const TEAL = '#3fe0c5', AMBER = '#ffb547', RED = '#ff5c6c', ICE = '#8fd8ff', GREY = '#a9c3c6', FONT = '"Chakra Petch", Barlow, sans-serif';
const DIRS = ['Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten', 'Norden', 'Nordosten'], heading = (dx: number, dy: number): string => DIRS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
const ROCKS = ['asteroid-stein-1', 'asteroid-stein-2', 'asteroid-stein-3', 'asteroid-stein-4', 'asteroid-stein-5', 'asteroid-1-ki', 'asteroid-2-ki', 'asteroid-3-ki', 'asteroid-4-ki', 'asteroid-eis-1-ki', 'asteroid-eis-2-ki'];
interface Radio { who: Who; text: string; t: number; hot: boolean }
const der = (u: Unit): string => (u.fem ? 'die' : 'der'), Der = (u: Unit): string => (u.fem ? 'Die' : 'Der');

export class StilleGame implements MiniGame {
  readonly eyebrow = 'Stille Fahrt'; readonly title: string; readonly quiet = true; readonly mutator = null; readonly goals: Goal[] = []; readonly intro: string; readonly rules: Rules;
  readonly controls = ['Karte antippen: Dein Schiff fährt dorthin', 'Vom Schiff aus eine Linie ziehen: Es fährt diese Strecke', 'Gegner antippen, dann „Angreifen“', 'Verschieben: ziehen. Näher heran: zwei Finger'];
  safeL = 0; topBar = TOP; readonly mission: MissionDef; readonly sim: Sim; private readonly stage: Stage; private gl: SceneGL | null = null; private ui: StilleUI | null = null; private root: HTMLElement | null = null; private readonly squad: OwnId[];
  private w = 390; private h = 800; private t = 0; private wall = 0; private lastDraw = 0; private playing = false; private started = false;
  // Kamera: Mitte (m), Bildpunkte je Meter; auto: rahmt Schiffe und Ziel selbst ein
  private cx = 0; private cy = 0; private z = 0.05; private zUser = 0; private auto = true; private film: { x: number; y: number; z: number; t: number; id: number } | null = null; private shakeX = 0; private shakeY = 0;
  private picked: Set<number> = new Set(); private sel: number | null = null; private tab: Tab = null; private speed = 1; private arm: 'sonde' | 'koeder' | null = null;
  private ptr = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>(); private pinch: { d: number; z: number; mx: number; my: number } | null = null; private drag: 'karte' | 'strecke' | null = null; private line: P2[] = []; private lastTap = { t: -9, x: 0, y: 0 };
  private radio: Radio | null = null; private queue: Radio[] = []; private log: FunkLine[] = []; private told = new Set<string>(); private guideI = 0; private guideT = 0; private marks: { x: number; y: number; t: number; c: string }[] = []; private trails = new Map<number, P2[]>(); private trailT = 0;
  private track: GameTrack | null = null; private trackKind: 'ruhe' | 'kampf' | '' = ''; private calmT = 99; private beatT = 0; private page = 0; private outro: { L: Line[]; i: number; t: number } | null = null; private endT = -1; private res: GameResult | null = null; private aborted = false; private lost: string[] = [];

  constructor(private readonly cfg: GameCfg) {
    const o = cfg.stille; this.mission = missionOf(o?.mission); this.squad = (o?.squad?.length ? o.squad : (['sturmfregatte'] as OwnId[])).slice(0, this.mission.ships); this.title = this.mission.name; this.intro = this.mission.teaser;
    this.sim = new Sim(this.mission, cfg.level, cfg.seed, this.squad, o?.lage); this.gl = SceneGL.create(); this.stage = new Stage(this.sim, this.gl); this.gl?.setPlace(o?.lage?.sky ?? this.mission.sky, this.sim.zones, (z) => !!z.ice); this.rules = { stars: this.mission.stars, points: ['Einsatz geschafft: 2.000', 'Je weiterer Stern: 1.000', 'Rumpf aller Schiffe: bis 1.000', 'Je besiegter Gegner: 150 bis 1.200', 'Höhere Stufe: mehr Punkte'] };
    for (const u of this.sim.own) if (armed(u)) this.picked.add(u.id); const c = mid(this.sim.own); this.cx = c.x; this.cy = c.y;
  }
  points(): number { return this.res?.points ?? 0; }
  combo(): number { return 1; }
  hud(): HudItem[] { return this.started ? [{ label: 'Zeit', value: fmtTime(this.sim.t) }] : []; }
  perfInfo(): string { return `${this.stage.pts.length} Teilchen · ${this.gl?.draws ?? 0} Zeichenaufrufe · ${this.sim.shells.length} Geschosse · ${this.gl ? 'WebGL' : '2D'}`; }
  funk(): FunkLine[] { return this.log.slice(-14); }
  private get quer(): boolean { return this.w > this.h; }
  private get own(): Unit[] { return this.sim.own; }
  private get pick(): Unit[] { const L = this.own.filter((u) => this.picked.has(u.id)); return L.length ? L : this.own.slice(0, 1); }

  // ---------- Rahmen ----------

  /** vom Rahmen aufgerufen, sobald die Ebene steht: Szene unter die Fläche, Bedienfeld darüber */
  mount(root: HTMLElement): void { this.root = root; this.under(); root.classList.add('mg-stille'); this.ui = new StilleUI(root, (cmd, v) => this.cmd(cmd, v)); this.ui.el.style.setProperty('--k', String(hudScale())); }
  /** Szene unter die 2D-Fläche legen */
  private under(): void { const c = this.root?.querySelector('.mg-canvas'); if (!this.gl || !c) return; this.gl.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none'; this.gl.canvas.dataset.gl = 'stille'; this.root!.insertBefore(this.gl.canvas, c); }
  /** Handys nehmen dem Spiel im Hintergrund manchmal die Grafikkarte weg: Szene neu aufbauen, höchstens alle zwei Sekunden */
  private revive(): void { if (!this.gl || this.gl.ok || this.wall - this.revived < 2) return; this.revived = this.wall; const n = SceneGL.create(); if (!n) return; this.gl.canvas.remove(); this.gl = this.stage.gl = n; this.ready = false; n.setPlace(this.cfg.stille?.lage?.sky ?? this.mission.sky, this.sim.zones, (z) => !!z.ice); this.under(); }
  private revived = -9;
  resize(w: number, h: number): void { this.w = w; this.h = h; this.ui?.el.style.setProperty('--k', String(hudScale())); this.ui?.el.classList.toggle('quer', w > h); this.ui?.el.classList.toggle('weit', w > 900 && h > 560); }
  phase(p: 'play' | 'pause' | 'end'): void {
    this.playing = p === 'play'; if (p === 'play') { if (!this.started) { this.started = true; this.zUser = 0; this.track?.stop(1.5); this.track = null; this.trackKind = ''; } this.music(); this.track?.resume(); } else if (p === 'pause') this.track?.pause(); else { this.track?.stop(3); this.track = null; }
    if (p !== 'play') { this.ptr.clear(); this.pinch = null; this.drag = null; this.line = []; } this.root?.classList.toggle('sf-live', this.started && !this.res);
  }
  dispose(): void { if (this.started && !this.res) { this.aborted = true; this.toWorld(); } this.gl?.dispose(); this.gl = null; this.ui?.destroy(); }
  private music(): void { const want = this.calmT < 24 ? 'kampf' : 'ruhe'; if (want === this.trackKind) return; this.trackKind = want; this.track = playGameTrack(want === 'kampf' ? armadaUrl : calmUrl, want === 'kampf' ? 0.42 : 0.36); }
  /** Bild für „Feedback geben“: beide Ebenen übereinander */
  shot(under: HTMLCanvasElement): HTMLCanvasElement { if (!this.gl) return under; const c = document.createElement('canvas'); c.width = under.width; c.height = under.height; const g = c.getContext('2d'); if (!g) return under; this.scene(); g.drawImage(this.gl.canvas, 0, 0, c.width, c.height); g.drawImage(under, 0, 0); return c; }

  /** Besprechung: Szene bleibt zu sehen, unten spricht jemand. Letzte Seite: Ziel, Sterne, Hinweise, Start */
  introHtml(): string {
    const M = this.mission, L = M.brief, i = Math.min(this.page, L.length), head = `<small class="eyebrow">Stille Fahrt · ${M.nr > 7 ? 'Sektorkarte' : M.nr === 7 ? 'Freie Jagd' : `Einsatz ${M.nr}`} · Stufe ${this.cfg.level}</small><h2>${esc(M.name)}</h2><p class="place">${esc(this.cfg.stille?.lage?.place ?? M.place)}</p>`;
    if (i < L.length) return `<div class="sf-brief"><div class="head">${head}</div>${this.speech(L[i])}<div class="sf-r"><button class="btn ghost" data-mg="quit">Zurück</button><span class="dots">${L.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</span><button class="btn ghost" data-sf="brief:${L.length}">Überspringen</button><button class="btn primary" data-sf="brief:${i + 1}">Weiter</button></div></div>`;
    return `<div class="sf-brief last"><div class="card"><div class="head">${head}</div><h4>Dein Auftrag</h4><p class="auftrag">${esc(M.goal)}</p><div class="squad">${this.squad.map((id, k) => { const q = this.sim.units.filter((u) => u.side === 'own')[k]; return `<span><img src="${q ? picOf(q.cls)?.img.src ?? '' : ''}" alt=""><b>${esc(q?.name ?? CLASSES[id].name)}</b></span>`; }).join('')}</div><h4>Gut zu wissen</h4><ul>${M.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul><h4>Sterne</h4><div class="stars">${M.stars.map((t, k) => `<div><em>${'★'.repeat(k + 1)}</em>${esc(t)}</div>`).join('')}</div>
      <div class="sf-r"><button class="btn ghost" data-mg="quit">Zurück</button><button class="btn ghost" data-sf="brief:0">Besprechung noch einmal</button><button class="btn primary" data-mg="start">Einsatz beginnen</button></div></div></div>`;
  }
  private speech(l: Line): string { const w = WHO[l.who], big = storyPic(l.pic); return `<div class="talk ${big ? 'big' : ''}" style="--c:${w.color}">${portrait(l.who, l.pic, 'huge')}<div class="say"><b>${w.name}</b><p>${esc(l.text)}</p></div></div>`; }
  private brief(i: number): void { this.page = i; const q = this.root?.querySelector('.mg-layer'); if (q) q.innerHTML = this.introHtml(); sfx.radioStatic(); }

  // ---------- Befehle ----------

  private cmd(c: string, v: string): void {
    const s = this.sim, P = this.pick, A = P.filter(armed), n = Number(v); if (c === 'brief') { this.brief(n); return; } if (c === 'film') { this.nextLine(); return; } if (!this.playing) return; sfx.tap();
    if (c === 'ans') { s.answer(n); return; } if (s.question || this.outro) return;
    switch (c) {
      case 'ship': { const u = s.get(n); if (!u) return; if (this.picked.size === 1 && this.picked.has(n)) { this.auto = true; this.zUser = this.zUser > 0.2 ? 0 : 0.42 * Math.min(this.w, this.h) / u.cls.L; } this.picked = new Set([n]); break; }
      case 'all': this.picked = new Set(this.own.map((u) => u.id)); this.auto = true; break;
      case 'lever': s.setLever(P, n as Lever); if (n && P.every((u) => !u.to && u.man === 'kurs')) this.once('ohneziel', 'steuer', 'Fahrstufe ist eingestellt. Tippe auf die Karte, wohin wir fahren sollen.'); break;
      case 'battle': { const on = !A.every((u) => u.battle); s.setBattle(A, on); if (on) this.once('klar', 'geschuetz', 'Klarmachen zum Gefecht. Schilde und Geschütze brauchen sieben Sekunden.'); break; }
      case 'tab': this.tab = this.tab === v ? null : (v as Tab); this.arm = null; break;
      case 'man': s.manoeuvre(A, v as Man); if (v !== 'kurs' && !A.every((u) => u.battle) && v !== 'ab') s.setBattle(A, true); break;
      case 'dist': for (const u of A) u.dist = (u.cls.pref * n) / 100; break;
      case 'en': for (const u of A) u.energy = v as Energy; break;
      case 'focus': for (const u of A) u.focus = v === 'auto' ? null : (v as SysId | 'feuer'); break;
      case 'fire': for (const u of A) u.fire = v === '1'; break;
      case 'use': { const k = v as 'bug' | 'tur', on = !A.every((u) => u.use[k]); for (const u of A) u.use[k] = on; break; }
      case 'aim': { const T = A[0]?.target; if (T != null) for (const u of A) u.aim = v ? (v as SysId) : null; break; }
      case 'torp': { let k = 0; for (const u of A) if (s.canTorp(u) && s.torpedo(u)) k++; if (k) sfx.launch(); break; }
      case 'attack': if (this.sel != null) { s.attack(A, this.sel); this.order(A.length > 1 ? 'Alle Schiffe greifen an.' : 'Ziel ist erfasst.'); this.auto = true; this.tab = null; } break;
      case 'cease': s.cease(A); break;
      case 'untarget': this.sel = null; break;
      case 'scan': if (P[0]) s.scan(P[0]); this.tab = null; break;
      case 'sonde': case 'koeder': this.arm = this.arm === c ? null : c; this.tab = null; break;
      case 'speed': this.speed = n; break;
      case 'cam': this.auto = true; this.zUser = 0; break;
      case 'won': s.end(true, 'fertig'); break;
    }
  }
  private order(t: string): void { this.once('ziel' + this.sim.t.toFixed(0), 'geschuetz', t); }
  key(code: string, down: boolean): boolean {
    if (code === '*' || !down) return false; const m: Record<string, [string, string]> = { Digit1: ['lever', '0'], Digit2: ['lever', '1'], Digit3: ['lever', '2'], Digit4: ['lever', '3'], KeyG: ['battle', ''], KeyH: ['tab', 'haltung'], KeyV: ['tab', 'waffen'], KeyE: ['tab', 'technik'], KeyR: ['tab', 'signal'], KeyF: ['attack', ''], KeyT: ['torp', ''], KeyC: ['cam', ''], KeyX: ['scan', ''], KeyA: ['all', ''], Enter: ['film', ''] };
    if (code === 'Space') { this.cmd('speed', this.speed ? '0' : '1'); return true; } if (code === 'Tab') { const L = this.own, i = L.findIndex((u) => this.picked.has(u.id)); this.cmd('ship', String(L[(i + 1) % L.length]?.id)); return true; } const q = m[code]; if (!q || (code === 'Enter' && !this.outro)) return false; this.cmd(...q); return true;
  }
  wheel(dy: number): void { this.zUser = clamp((this.zUser || this.z) * Math.exp(-dy * 0.0012), this.zMin, 1.1); }

  // ---------- Finger ----------

  private get lowH(): number { return (this.ui?.low ?? 130) / hudScale(); }
  private get midY(): number { return (this.topBar + this.h - (this.quer ? this.lowH * 0.6 : this.lowH)) / 2; }
  private get zMin(): number { return Math.min(this.w, this.h - this.topBar - this.lowH) / (this.sim.H * 2.1); }
  private toMap(x: number, y: number): P2 { return { x: this.cx + (x - this.w / 2) / this.z, y: this.cy + (y - this.midY) / this.z }; }
  private toScr(x: number, y: number): [number, number] { return [this.w / 2 + (x - this.cx) * this.z + this.shakeX, this.midY + (y - this.cy) * this.z + this.shakeY]; }
  pointerDown(id: number, x: number, y: number): void {
    if (this.res || this.outro || this.sim.question) return; this.film = null; this.ptr.set(id, { x, y, sx: x, sy: y, t: this.wall });
    if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; this.drag = null; this.line = []; return; }
    const near = this.own.find((u) => { const [px, py] = this.toScr(u.x, u.y); return Math.hypot(px - x, py - y) < Math.max(34, u.cls.L * this.z * 0.4); }); this.drag = near ? 'strecke' : 'karte'; if (near && !this.picked.has(near.id)) this.drag = 'karte'; this.line = [];
  }
  pointerMove(id: number, x: number, y: number): void {
    const q = this.ptr.get(id); if (!q) return; const dx = x - q.x, dy = y - q.y; q.x = x; q.y = y;
    if (this.pinch && this.ptr.size >= 2) { const [a, b] = [...this.ptr.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, z = clamp((this.pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(20, this.pinch.d), this.zMin, 1.1), g = this.toMap(mx, my); this.z = this.zUser = z; const n = this.toMap(mx, my); if (!this.auto || Math.hypot(mx - this.pinch.mx, my - this.pinch.my) > 26) { this.auto = false; this.cx += g.x - n.x - (mx - this.pinch.mx) / z; this.cy += g.y - n.y - (my - this.pinch.my) / z; } this.pinch.mx = mx; this.pinch.my = my; return; }
    if (Math.hypot(x - q.sx, y - q.sy) < 9 && !this.line.length) return;
    if (this.drag === 'strecke') { const g = this.toMap(x, y), l = this.line[this.line.length - 1]; if (!l || dist(g, l) * this.z > 16) this.line.push(g); } else if (this.drag === 'karte') { this.auto = false; this.cx = clamp(this.cx - dx / this.z, -this.sim.H, this.sim.H); this.cy = clamp(this.cy - dy / this.z, -this.sim.H, this.sim.H); }
  }
  pointerUp(id: number, x: number, y: number): void {
    const q = this.ptr.get(id); this.ptr.delete(id); if (!q) return; if (this.pinch) { if (!this.ptr.size) this.pinch = null; this.drag = null; return; }
    if (this.drag === 'strecke' && this.line.length > 1) { const L = [...this.line, this.toMap(x, y)], n = Math.max(1, Math.floor(L.length / 14)); this.sim.follow(this.pick, L.filter((_, i) => i % n === n - 1 || i === L.length - 1)); this.go(L[L.length - 1]); } else if (Math.hypot(x - q.sx, y - q.sy) < 12) this.tap(x, y); this.drag = null; this.line = [];
  }
  private go(g: P2): void { sfx.tick(); buzz(12); for (const u of this.pick) if (!u.lever) u.lever = 1; this.marks.push({ ...g, t: 0, c: TEAL }); }
  private tap(x: number, y: number): void {
    const s = this.sim, g = this.toMap(x, y), dbl = this.wall - this.lastTap.t < 0.35 && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 30; this.lastTap = { t: this.wall, x, y }; this.tab = null;
    if (this.arm) { const u = this.pick[0], ok = this.arm === 'sonde' ? s.probe(u, g) : s.decoy(u, g); if (ok) this.marks.push({ ...g, t: 0, c: ICE }); this.arm = null; return; }
    let best: number | null = null, bd = 34; for (const c of s.contacts.values()) { const u = s.get(c.id); if (!u || u.gone) continue; const [a, b] = this.toScr(c.x, c.y), d = Math.hypot(a - x, b - y) - Math.min(60, u.cls.L * this.z * 0.3); if (d < bd) { bd = d; best = c.id; } }
    const mine = this.own.find((u) => { const [a, b] = this.toScr(u.x, u.y); return Math.hypot(a - x, b - y) < Math.max(24, u.cls.L * this.z * 0.4); });
    if (best != null && (!mine || bd < 10)) { if (dbl && this.sel === best) { const c = s.contacts.get(best)!; this.auto = false; this.cx = c.x; this.cy = c.y; this.zUser = this.z = (0.6 * Math.min(this.w, this.h)) / s.get(best)!.cls.L; } this.sel = best; sfx.tick(); return; }
    if (mine) { if (this.picked.size !== 1 || !this.picked.has(mine.id)) { this.picked = new Set([mine.id]); sfx.tick(); } else if (dbl) this.cmd('ship', String(mine.id)); return; }
    s.course(this.pick, g.x, g.y); this.go(g);
  }

  // ---------- Ablauf ----------

  private say(who: Who, text: string, hot = false): void { const q = { who, text, t: 0, hot }; this.log.push({ who: WHO[who].name, text, color: WHO[who].color }); if (!this.radio || (hot && !this.radio.hot)) { if (this.radio && this.radio.t < 1.4) this.queue.unshift(this.radio); this.radio = q; sfx.radioStatic(); } else { this.queue.push(q); if (this.queue.length > 4) this.queue.splice(this.queue.findIndex((k) => !k.hot), 1); } }
  private once(id: string, who: Who, text: string, hot = false): void { if (!this.told.has(id)) { this.told.add(id); this.say(who, text, hot); } }
  private slow(): void { if (this.speed > 1) this.speed = 1; }
  update(dt: number): void {
    const s = this.sim; this.t += dt; if (this.outro) { this.outro.t += dt; this.stage.update(dt, this.wall); return; }
    if (this.radio) { this.radio.t += dt; if (this.radio.t > 2.4 + this.radio.text.length * 0.052) { this.radio = this.queue.shift() ?? null; if (this.radio) sfx.radioStatic(); } }
    // nach dem Ende läuft das Bild noch einige Sekunden weiter, dann das Nachspiel
    if (this.endT >= 0) { this.endT += dt; this.stage.update(dt, this.wall); if (this.endT > (s.outcome?.win ? 2.2 : 3)) this.epilogue(); return; }
    const k = this.film ? 0.45 : this.speed, n = Math.max(1, Math.ceil((k * dt) / 0.05)); if (!s.question && k > 0) for (let i = 0; i < n && !s.outcome && !s.question; i++) { s.update((k * dt) / n); for (const e of s.events.splice(0)) this.on(e); } this.stage.update(s.question || !k ? 0 : dt * Math.min(k, 3), this.wall);
    for (const m of this.marks) m.t += dt; this.marks = this.marks.filter((m) => m.t < 0.9);
    this.trailT -= dt * k; if (this.trailT <= 0) { this.trailT = 5; for (const u of [...this.own, ...s.units.filter((q) => q.side !== 'own' && this.stage.sees(q))]) { const L = this.trails.get(u.id) ?? []; if (speedOf(u) > 8) L.push({ x: u.x, y: u.y }); if (L.length > 34) L.shift(); this.trails.set(u.id, L); } }
    const lead = this.pick[0]; if (lead && lead.thr > 0.03 && k) sustain('stille', 'engine', 0.1 + lead.thr * 0.45); this.calmT = s.fighting || s.torps.length ? 0 : this.calmT + dt * Math.max(1, k); this.music();
    // Herzschlag, wenn jemand fast sicher ist, uns bemerkt zu haben
    const aw = s.foes.reduce((a, q) => Math.max(a, ...[...q.aw].filter(([id]) => !s.tracks.has(id)).map(([, v]) => v), 0), 0); this.beatT -= dt; if (aw > 0.35 && this.beatT <= 0 && k) { this.beatT = 1.15 - aw * 0.55; sfx.heartbeat(0.3 + aw * 0.6); }
    if (this.calmT > 22 && !s.hunted && this.own.some((u) => u.battle) && s.fired) this.once(`ruhe${s.losses}${Math.floor(s.t / 240)}`, 'steuer', 'Es schießt niemand mehr. In Tarnfahrt wären wir schwerer zu finden.');
    const G = this.mission.guide; if (G && this.guideI < G.length && !this.guideOff) { this.guideT += dt; if (this.guideT > 3.5 && G[this.guideI].ok(s)) { this.guideI++; this.guideT = 0; } if (s.alarms && this.guideI < 5) this.guideI = 5; }
    if (this.film) { this.film.t -= dt; if (this.film.t <= 0) this.film = null; }
  }
  private get guideOff(): boolean { return !!this.sim.fired; }
  private nam(u: Unit, cap = true): string { const c = this.sim.contacts.get(u.id); if (u.side !== 'own' && (c?.k ?? 0) < 3) return cap ? 'Jemand' : 'jemand'; const own = u.side === 'own' && armed(u); if (own) return `${cap ? Der(u) : der(u)} ${u.name}`; return /^(Wachboot|Horchposten|Depot|Versorger|Zerstörer)/.test(u.name) ? `${/^(Wachboot|Depot)/.test(u.name) ? (cap ? 'Das' : 'das') : cap ? 'Der' : 'der'} ${u.name}` : /^(Kessel|Frachter)/.test(u.name) ? u.name : `${cap ? 'Die' : 'die'} ${u.name}`; }
  private pan(x: number): number { return clamp(((this.toScr(x, 0)[0] / this.w) * 2 - 1) * 0.8, -1, 1); }
  private loud(x: number, y: number): boolean { const [a, b] = this.toScr(x, y); return a > -80 && b > -80 && a < this.w + 80 && b < this.h + 80; }
  private on(e: SEvent): void {
    const s = this.sim; this.stage.on(e); const u = 'id' in e ? s.get(e.id) : undefined, me = this.pick[0] ?? s.units[0], c = u && s.contacts.get(u.id), where = c ? heading(c.x - me.x, c.y - me.y) : '', mine = u?.side === 'own';
    switch (e.t) {
      case 'funk': this.slow(); this.say(e.who, e.text, e.hot); return;
      case 'frage': this.speed = 1; sfx.accept(); return;
      case 'ziel': sfx.success(); return;
      case 'kontakt': this.slow(); sfx.ping(); buzz(15); if (u!.cls.id !== 'staffel') this.say('funk', `Signal im ${where}, ungefähr ${km(dist(c!, me))} entfernt. Mehr erkenne ich noch nicht.`); this.sel ??= e.id; return;
      case 'stufe': sfx.tick(); if (e.k === 3 && u!.cls.id !== 'staffel') { this.slow(); sfx.accept(); const k = u!.cls.id; this.once(`typ${k}${k === 'wachboot' || k === 'wrack' || k === 'frachter' ? '' : e.id}`, 'funk', k === 'wachboot' ? 'Ein Wachboot der Hegemonie. Es sucht mit Scans. Wenn es uns bemerkt, kommen die anderen.' : k === 'wrack' ? 'Nur ein altes Wrack. Der Rumpf kühlt noch aus, daher das schwache Signal.' : k === 'frachter' ? `${u!.name}, ein Händler. Er beachtet uns nicht.` : k === 'versorger' ? `${u!.name}. Unbewaffnet, sendet aber ein sehr starkes Signal.` : `Erkannt: ${u!.name}, ${u!.cls.m} Meter. ${u!.cls.text}.`); } return;
      case 'scan': sfx.zap(1, 0); buzz(40); this.once('scan', 'funk', 'Scan ist draußen. Jetzt wissen wir, wer hier ist. Alle anderen wissen es auch.'); return;
      case 'fremdscan': this.slow(); sfx.zap(0.5, 0); this.once('fremd', 'funk', `Fremder Scan aus ${heading(e.x - me.x, e.y - me.y)}. Mit kaltem Antrieb werfen wir nur ein schwaches Echo.`); return;
      case 'aufmerksam': { this.slow(); sfx.missileWarn(); buzz(60); const o = s.get(e.of)!; this.say('steuer', `${this.nam(u!)} im ${where || 'Dunkeln'} ist aufmerksam geworden. ${o.cls.id === 'frachter' ? `Verraten hat uns ${o.name}` : `Bemerkt hat man ${e.why}`}.`, true); return; }
      case 'alarm': this.slow(); sfx.alarm(); buzz(160); this.stage.hurt = 0.7; this.say('steuer', `${this.nam(u!)} hat uns sicher bemerkt, und zwar ${e.why}. Alle Schiffe der Hegemonie kennen jetzt unseren Ort.`, true); return;
      case 'ruhig': if (!s.hunted) this.say('funk', 'Sie geben die Suche auf.'); return;
      case 'sonde': sfx.launch(); this.once('sonde', 'maschine', 'Sonde ist unterwegs. Sie fängt etwa acht Minuten lang Signale für uns auf.'); return;
      case 'koeder': sfx.launch(); this.say('maschine', 'Täuschkörper ist unterwegs. Er sendet 100 Sekunden lang wie ein großes Schiff.'); return;
      case 'stein': sfx.hull(); buzz(90); this.say('maschine', 'Ein Brocken am Rumpf! Das Signal davon reicht kilometerweit. Im Feld langsamer fahren.', true); return;
      case 'mond': sfx.hull(); this.say('steuer', 'Zu nah am Mond, ich musste abfangen.', true); return;
      case 'da': if (this.picked.has(e.id)) { this.slow(); sfx.accept(); this.once('da', 'steuer', 'Angekommen. Der Antrieb ist aus.'); } return;
      case 'neuziel': { const T = s.get(e.to)!; this.say('geschuetz', `Neues Ziel: ${this.nam(T, false)}.`); if (this.picked.has(e.id)) { const old = s.get(this.sel); if (!old || old.dead || old.beaten) this.sel = e.to; } return; }
      case 'bereit': sfx.accept(); buzz(20); return; case 'tarn': sfx.toggle(false); return;
      case 'schuss': { if (!this.loud(e.x, e.y) && !mine) return; const p = this.pan(e.x); if (e.bow || e.big > 80) sfx.heavyShot(mine ? 'reisszahn' : 'massdriver', p); else if (e.big > 30) sfx.heavyShot('boson', p); else if (mine) sfx.turretShot('puls', p); else sfx.enemyShot(p); if (mine && e.bow) buzz(18); if (!mine) this.slow(); return; }
      case 'treffer': if (mine) { if (e.shield) sfx.shield(); else { sfx.hull(); if (e.dmg > 20) sfx.explosion(clamp(e.dmg / 90, 0.6, 2.4), this.pan(e.x)); } buzz(e.shield ? 18 : 45); this.slow(); } else if (this.loud(e.x, e.y)) sfx.explosion(clamp(e.dmg / 70, 0.5, 2.6), this.pan(e.x)); return;
      case 'schildweg': if (mine) { sfx.zap(1, 0); this.say('maschine', `Schild ${['am Bug', 'an Steuerbord', 'am Heck', 'an Backbord'][e.sec]} ausgefallen${this.own.length > 1 ? `, ${this.nam(u!, false)}` : ''}. ${e.sec === 0 ? 'Mit der Breitseite zum Gegner zeigt ihm eine andere Seite.' : 'Diese Seite sollte vom Gegner weg zeigen.'}`); } else if (this.stage.sees(u!)) this.once(`sw${e.id}${e.sec}`, 'geschuetz', `Ihr Schild ${['am Bug', 'an Steuerbord', 'am Heck', 'an Backbord'][e.sec]} ist weg. Jetzt treffen wir den Rumpf.`); return;
      case 'ausfall': sfx.explosion(1.6, 0); if (mine) { this.say('maschine', `${this.nam(u!)}: ${SYS4[e.sys]} ausgefallen. Trupps sind unterwegs.`, true); buzz(120); } else this.say('geschuetz', `${this.nam(u!)}: ${SYS4[e.sys]} ausgeschaltet!`, true); return;
      case 'heil': if (mine) this.say('maschine', `${this.nam(u!)}: ${SYS4[e.sys]} ${/^T|kanonen$/.test(SYS4[e.sys]) ? 'arbeiten' : 'arbeitet'} wieder.`); return;
      case 'feuer': if (mine) this.once(`feu${e.id}${Math.floor(s.t / 40)}`, 'maschine', `Feuer an Bord${this.own.length > 1 ? `, ${this.nam(u!, false)}` : ''}! Es frisst am Rumpf, bis es gelöscht ist.`, true); return;
      case 'torpstart': sfx.missile(); return;
      case 'torpwarn': this.slow(); sfx.missileWarn(); buzz(90); this.once(`tw${Math.floor(s.t / 12)}`, 'steuer', `Torpedo läuft auf ${this.nam(u!, false).replace('der ', 'den ')} zu! Die Türme schießen von selbst darauf.`, true); return;
      case 'torptot': if (this.loud(e.x, e.y)) sfx.explosion(1, this.pan(e.x)); return;
      case 'boom': sfx.explosion(3, this.pan(e.x)); sfx.thunder(); buzz(140); return;
      case 'tot': { if (u!.cls.id === 'staffel') { sfx.explosion(2, 0); return; } if (u!.cls.id === 'koeder') return; sfx.explosion(4, 0); sfx.thunder(); buzz(260); if (mine) { this.lost.push(u!.name); this.say(u!.cls.id === 'frachter' ? 'tevka' : 'kerra', u!.cls.id === 'frachter' ? 'Kessel 3! Onkel, antworte!' : `Wir haben ${this.nam(u!, false).replace('der ', 'den ')} verloren.`, true); } if (this.stage.sees(u!) && u!.cls.L > 280 && !this.ptr.size) this.film = { x: u!.x, y: u!.y, z: (0.55 * Math.min(this.w, this.h)) / u!.cls.L, t: 4.6 + u!.cls.L / 900, id: u!.id }; return; }
      case 'ergeben': sfx.accept(); if (u!.cls.id !== 'versorger' && u!.tag !== 'senk') this.say('gegner', `Hier ${u!.name}. Wir stellen das Feuer ein. Schiff ist nicht mehr zu halten.`, true); else if (this.mission.id !== 'versorger') this.say('gegner', `${u!.name}: Maschinen sind aus. Wir sind unbewaffnet, stellen Sie das Feuer ein.`); return;
      case 'flucht': this.say('funk', `${this.nam(u!)} dreht ab und flieht!`, true); return; case 'weg': this.say('funk', `${this.nam(u!)} hat den Raum verlassen.`); return;
      case 'start': sfx.launch(); this.sel ??= e.id; return; case 'sprung': sfx.thunder(); sfx.boost(); return;
      case 'ende': this.slow(); this.endT = 0; this.film = null; this.tab = null; if (e.win) sfx.success(); return;
    }
  }
  /** Nachspiel: ein, zwei Sätze der Beteiligten, danach die Auswertung des Rahmens */
  private epilogue(): void { const L = this.aborted ? [] : this.sim.outcome?.win ? this.mission.win : this.mission.lose; this.endT = -1; if (!L.length || !this.ui) { this.finish(); return; } this.outro = { L, i: 0, t: 0 }; this.playLine(); }
  private playLine(): void { const o = this.outro!; sfx.radioStatic(); this.ui!.film(`<div class="sf-brief end">${this.speech(o.L[o.i])}<div class="sf-r"><span class="dots">${o.L.map((_, k) => `<i class="${k <= o.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn primary" data-sf="film:1">${o.i < o.L.length - 1 ? 'Weiter' : 'Zur Auswertung'}</button></div></div>`); }
  private nextLine(): void { const o = this.outro; if (!o || !this.playing) return; sfx.tap(); if (++o.i < o.L.length) this.playLine(); else { this.ui?.film(null); this.finish(); } }
  private finish(): GameResult {
    if (this.res) return this.res; const s = this.sim, win = !!s.outcome?.win && !this.aborted, [a, b] = this.mission.rate(s), own = s.units.filter((u) => u.side === 'own' && armed(u)), hull = own.reduce((q, u) => q + (u.dead ? 0 : u.hull / u.hullMax), 0) / (own.length || 1), st = (win ? 1 + (a ? 1 : 0) + (b ? 1 : 0) : 0) as 0 | 1 | 2 | 3, beat = s.units.filter((u) => u.side === 'heg' && (u.beaten === 'zerstört' || u.beaten === 'ergeben') && u.cls.id !== 'boje'), W: Record<string, number> = { zerstoerer: 1200, fregatte: 700, korvette: 400, versorger: 300, wachboot: 150, staffel: 150, depot: 1200 };
    const br: [string, number][] = win ? [['Einsatz geschafft', 2000], ['Weitere Sterne', (st - 1) * 1000], ['Rumpf', Math.round(hull * 1000)], ['Besiegte Gegner', beat.reduce((q, u) => q + (W[u.cls.id] ?? 100), 0)], ...(s.flags.daten ? [['Bordrechner geholt', 600] as [string, number]] : []), ['Stufe', this.cfg.level * 300]] : [['Besiegte Gegner', beat.reduce((q, u) => q + Math.round((W[u.cls.id] ?? 100) / 2), 0)]];
    const names = own.map((u) => u.name).join(', '); return (this.res = { success: win, stars: st, score: Math.round(hull * 100), points: br.reduce((q, [, v]) => q + v, 0), breakdown: br, goals: [], headline: this.aborted ? 'Abgebrochen' : win ? this.mission.name : this.mission.fails[s.outcome?.how ?? ''] ?? 'Einsatz gescheitert',
      lines: [['Schiffe', names], ['Dauer', fmtTime(s.t)], ['Sicher bemerkt', s.alarms ? `${s.alarms}-mal` : 'nie'], ['Treffer', s.shots ? `${s.hits} von ${s.shots} (${Math.round((s.hits / s.shots) * 100)} %)` : 'kein Schuss'], ['Besiegt', beat.length ? beat.map((u) => u.name).join(', ') : 'niemand'], ['Verloren', this.lost.length ? this.lost.join(', ') : 'kein Schiff'], ['Scans', String(s.scans)], ...this.toWorld()], starRules: this.mission.stars.map((text, i) => ({ text, ok: win && (i === 0 || (i === 1 ? a : b)) })) });
  }
  /** Folgen für die echten Schiffe der Sektorkarte: einmal, mit Zeilen für die Auswertung */
  private toWorld(): [string, string][] {
    const L = this.cfg.stille?.lage, W = this.cfg.world, s = this.sim; if (!L || !W || this.settled) return []; this.settled = true; const own = s.units.filter((u) => u.side === 'own' && armed(u)), me = own[0], B = s.units.find((u) => u.tag.startsWith('ziel'))!, h = (u: Unit): number => (u.dead ? 0 : clamp(u.hull / u.hullMax, 0.05, 1));
    const how = me.dead && !s.outcome?.win ? 'verloren' : !s.outcome || this.aborted ? 'abgebrochen' : s.outcome.how === 'zerstört' ? 'zerstoert' : s.outcome.how === 'aufgegeben' ? 'aufgebracht' : s.outcome.how === 'flucht' ? 'entkommen' : 'verloren', deal = how !== 'aufgebracht' ? null : s.flags.deal === 2 ? 'frei' : W.room ? 'prise' : 'teil';
    const out = W.done({ how, hull: me.dead ? 0.05 : h(me), through: false, foe: { hull: clamp(B.hull / B.hullMax, 0.02, 1), scars: (Object.keys(B.sys) as SysId[]).filter((k) => B.sys[k]!.out), torps: B.torps }, deal, captain: deal === 'prise' ? 'steuer' : null, ally: null, paid: null, past: W.past, wings: s.units.filter((u) => u.cls.id === 'wachboot' && u.beaten && u.beaten !== 'entkommen').length }); return [...out, ...L.after(own.slice(1).map((u) => ({ hull: h(u), lost: u.dead })))];
  }
  private settled = false;
  result(): GameResult | null { return this.res; }
  abort(): GameResult { this.aborted = true; const r = this.finish(); if (this.cfg.world) r.headline = 'Abgedreht'; return r; }

  // ---------- Bild ----------

  private camera(dt: number): void {
    const s = this.sim, F = this.film, k = (r: number): number => 1 - Math.exp(-dt * r), free = Math.min(this.w, this.h - this.topBar - this.lowH);
    if (!this.started) { const c = mid(this.own), g = (0.5 * Math.min(this.w, this.h)) / Math.max(...this.own.map((u) => u.cls.L)) * (this.own.length > 1 ? 0.55 : 0.8), a = this.wall * 0.05; this.cx += (c.x + Math.cos(a) * 160 - this.cx) * k(2); this.cy += (c.y + (this.h * 0.16) / this.z + Math.sin(a) * 120 - this.cy) * k(2); this.z += (g * (1 - 0.25 * Math.min(1, this.page / 3)) - this.z) * k(1.2); return; }
    if (F) { const u = s.get(F.id); if (u) { F.x = u.x; F.y = u.y; } this.cx += (F.x - this.cx) * k(3.4); this.cy += (F.y - this.cy) * k(3.4); this.z *= Math.exp(Math.log(F.z / this.z) * k(2.2)); return; }
    if (this.auto) {
      const P = this.pick, T = P.map((u) => s.get(u.target)).find((q) => q && !q.dead && !q.beaten && !q.gone), c = T ? s.contacts.get(T.id) : null, L: P2[] = [...P, ...(c ? [c] : [])], x0 = Math.min(...L.map((q) => q.x)), x1 = Math.max(...L.map((q) => q.x)), y0 = Math.min(...L.map((q) => q.y)), y1 = Math.max(...L.map((q) => q.y)), pad = 850 + Math.max(...P.map((u) => u.cls.L), T?.cls.L ?? 0), fit = clamp(Math.min(this.w / (x1 - x0 + pad), (this.h - this.topBar - this.lowH) / (y1 - y0 + pad)), this.zMin, 0.3), base = free / 11500, z = this.zUser || (L.length > 1 ? Math.min(fit, 0.2) : base);
      if (L.length) { this.cx += ((x0 + x1) / 2 - this.cx) * k(2.4); this.cy += ((y0 + y1) / 2 - this.cy) * k(2.4); } this.z *= Math.exp(Math.log(z / this.z) * k(2.6));
    } else if (this.zUser) this.z *= Math.exp(Math.log(this.zUser / this.z) * k(9));
  }
  private view(dpr: number): View { return { x: this.cx, y: this.cy, z: this.z * dpr, mx: (this.w / 2 + this.shakeX) * dpr, my: (this.midY + this.shakeY) * dpr }; }
  private dpr = 1; private ready = false;
  private scene(): void {
    if (!this.gl || !this.root) return; if (!this.ready) this.ready = this.gl.setRocks(ROCKS.map((n) => projectileSprite(n))) && warm(this.sim, this.gl); const V = this.view(this.dpr), sel = new Set(this.sel == null ? [] : [this.sel]), items = this.stage.build(V, sel), r = this.started ? this.ui?.scopeRect(this.root) : null, u = this.sim.get(this.sel), c = this.sel == null ? null : this.sim.contacts.get(this.sel), q = this.dpr / hudScale(); let scope: Parameters<SceneGL['render']>[4] = null;
    if (r && u && c) { const see = this.stage.sees(u), x = see ? u.x : c.x, y = see ? u.y : c.y, size = Math.max(u.cls.L, 260), bad = u.dead ? 0.08 : c.k < 2 ? 1 : !c.now ? 0.8 : c.k < 3 ? 0.62 : c.k < 4 ? 0.26 : 0.07, w = r.w * q, h = r.h * q; scope = { x: r.x * q, y: r.y * q, w, h, bad, items, v: { x: x + (c.k < 2 ? Math.sin(this.wall * 1.7) * 60 : 0), y, z: (Math.min(w, h * 1.25) * 0.86) / size, mx: w / 2, my: h / 2 } }; }
    this.gl.render(Math.round(this.w * this.dpr), Math.round(this.h * this.dpr), V, { t: this.wall, items, under: this.stage.under, over: this.stage.over, lights: this.stage.lights, hurt: Math.max(this.stage.hurt, this.sim.tracks.size && this.sim.hunted ? 0.1 : 0), shake: this.stage.shake, flash: this.stage.flash }, scope);
  }
  draw(ctx: CanvasRenderingContext2D, now: number): void {
    const dt = this.lastDraw ? Math.min(0.05, (now - this.lastDraw) / 1000) : 0.016; this.lastDraw = now; this.wall += dt; const m = ctx.getTransform(); this.dpr = m.a || 1; if (!this.playing && !this.res) this.stage.update(this.started ? 0 : dt, this.wall);
    this.camera(dt); const sh = this.stage.shake * 9; this.shakeX = (Math.random() - 0.5) * sh; this.shakeY = (Math.random() - 0.5) * sh; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
    this.revive(); if (this.gl?.ok) this.scene(); else this.flat(ctx); if (this.started && !this.res && !this.outro) { this.overlay(ctx); const r = this.root && this.gl?.ok ? this.ui?.scopeRect(this.root) : null, k = hudScale(); if (r) ctx.clearRect(r.x / k, r.y / k, r.w / k, r.h / k); }
    if (this.ui && this.started) this.ui.update({ s: this.sim, pick: this.pick, all: this.own.length > 1 && this.own.every((u) => this.picked.has(u.id)), sel: this.sel, tab: this.tab, speed: this.speed, arm: this.arm, radio: this.radio, guide: this.mission.guide && !this.guideOff ? this.mission.guide[this.guideI]?.text ?? null : null, follow: this.auto, paused: !this.playing }); this.ui?.el.classList.toggle('off', !this.started || !!this.res);
  }
  /** Ersatz ohne WebGL: schlichte Karte mit Schiffsbildern */
  private flat(c: CanvasRenderingContext2D): void {
    c.fillStyle = '#05080e'; c.fillRect(0, 0, this.w, this.h); for (const z of this.sim.zones) { const [x, y] = this.toScr(z.x, z.y); c.fillStyle = z.kind === 'mond' ? '#3a3733' : z.kind === 'feld' ? 'rgba(120,110,95,0.25)' : 'rgba(90,140,220,0.2)'; c.beginPath(); c.arc(x, y, z.r * this.z, 0, 7); c.fill(); }
    for (const it of this.stage.build(this.view(1), new Set())) { const [x, y] = this.toScr(it.x, it.y), s = Math.max(it.size * this.z, it.small ? 2 : 20); c.save(); c.globalAlpha = it.alpha ?? 1; c.translate(x, y); c.rotate(it.a + Math.PI / 2); c.drawImage(it.img, -s / 2 - (it.piv?.[0] ?? 0) * s, -s / 2 - (it.piv?.[1] ?? 0) * s, s, s); c.restore(); } c.fillStyle = '#ffd08a'; for (const p of this.sim.shells) { const [x, y] = this.toScr(p.x, p.y); c.fillRect(x - 1.5, y - 1.5, 3, 3); }
  }
  private overlay(c: CanvasRenderingContext2D): void {
    const s = this.sim, z = this.z, t = this.wall, P = this.pick, S = (q: P2): [number, number] => this.toScr(q.x, q.y); c.lineCap = 'round'; c.lineJoin = 'round'; c.textBaseline = 'middle'; const film = !!this.film; if (film) return;
    const label = (x: number, y: number, a: string, b: string, col: string, al: CanvasTextAlign = 'left'): void => { c.textAlign = al; c.font = `600 11px ${FONT}`; c.lineWidth = 3; c.strokeStyle = 'rgba(2,6,10,0.75)'; c.strokeText(a, x, y); c.fillStyle = col; c.fillText(a, x, y); if (b) { c.font = `500 9.5px ${FONT}`; c.strokeText(b, x, y + 12); c.fillStyle = 'rgba(200,220,224,0.82)'; c.fillText(b, x, y + 12); } };
    // Fahrspuren
    for (const [id, L] of this.trails) { const u = s.get(id); if (!u || u.gone || L.length < 2) continue; const col = u.side === 'own' ? TEAL : u.side === 'heg' ? RED : GREY; for (let i = 1; i < L.length; i++) { const [a, b] = S(L[i - 1]), [d, e] = S(L[i]); c.strokeStyle = rgba(col, (0.3 * i) / L.length); c.lineWidth = 1.1; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); } }
    // Rand des Raums, wenn man weit herausgeht
    { const [x0, y0] = S({ x: -s.H, y: -s.H }), [x1, y1] = S({ x: s.H, y: s.H }); c.strokeStyle = 'rgba(143,216,255,0.13)'; c.lineWidth = 1; c.setLineDash([3, 9]); c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.setLineDash([]); }
    // Ring des eigenen Signals: so weit ist man zu bemerken
    for (const u of this.own) { if (!armed(u) && !this.picked.has(u.id) && u.cls.id !== 'frachter') continue; const r = s.seenR(u) * z, [x, y] = S(u), noted = s.tracks.has(u.id) && s.t - s.tracks.get(u.id)!.t < 6, near = s.foes.some((q) => q.cls.ear && dist(q, u) < s.seenR(u) * q.cls.ear * 1.35 && (s.contacts.get(q.id)?.k ?? 0) >= 1), col = noted ? RED : near ? AMBER : TEAL, on = this.picked.has(u.id); if (r < 8 || r > 3000) continue; const g = c.createRadialGradient(x, y, r * 0.82, x, y, r); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, on ? 0.1 : 0.05)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = rgba(col, on ? 0.6 : 0.28); c.lineWidth = 1.2; c.setLineDash([10, 7]); c.lineDashOffset = -t * 7; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]); if (on && u === P[0]) { const a = -Math.PI / 2, lx = clamp(x + Math.cos(a) * r, 70, this.w - 70), up = y - r - 9, dn = y + r + 11, ly = up > this.topBar + 70 ? up : dn < this.h - this.lowH - 46 ? dn : -99; c.font = `500 9.5px ${FONT}`; c.textAlign = 'center'; c.fillStyle = rgba(col, 0.95); c.fillText(noted ? 'Sie kennen euren Ort' : `bemerkbar bis ${km(s.seenR(u))}`, lx, ly); } }
    // Waffenreichweite der gewählten Schiffe im Gefecht oder mit Ziel
    for (const u of P) if (armed(u) && (u.battle || this.sel != null)) { const [x, y] = S(u), r = s.reach(u) * z, B = u.cls.bow; c.strokeStyle = 'rgba(255,154,90,0.3)'; c.lineWidth = 1; c.setLineDash([2, 6]); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]); if (B && u.use.bug && u.battle && z < 0.16) { const q = B.range * z, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,154,90,0)'); g.addColorStop(1, 'rgba(255,154,90,0.12)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.arc(x, y, q, u.ang - B.arc, u.ang + B.arc); c.closePath(); c.fill(); } }
    // Kurs und Strecke
    for (const u of this.own) { if (!u.to) continue; const L = [u, u.to, ...u.route], on = this.picked.has(u.id); c.strokeStyle = rgba(TEAL, on ? 0.8 : 0.32); c.lineWidth = on ? 1.6 : 1; c.setLineDash([7, 6]); c.lineDashOffset = -t * 16; c.beginPath(); L.forEach((q, i) => { const [x, y] = S(q); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); c.setLineDash([]); const e = L[L.length - 1], [x, y] = S(e); c.strokeStyle = rgba(TEAL, on ? 0.95 : 0.4); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 7, 0, 7); c.moveTo(x - 11, y); c.lineTo(x - 4, y); c.moveTo(x + 4, y); c.lineTo(x + 11, y); c.moveTo(x, y - 11); c.lineTo(x, y - 4); c.moveTo(x, y + 4); c.lineTo(x, y + 11); c.stroke(); if (on && u === P[0]) { let d = 0; for (let i = 1; i < L.length; i++) d += dist(L[i - 1], L[i]); const v = s.vmax(u) * [0, 0.32, 0.62, 1][u.lever]; label(x + 14, y - 5, v ? fmtTime(d / v) : 'Antrieb ist aus', km(d), TEAL); } }
    if (this.line.length > 1) { c.strokeStyle = rgba(TEAL, 0.9); c.lineWidth = 2.4; c.beginPath(); this.line.forEach((q, i) => { const [x, y] = S(q); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); }
    for (const m of this.marks) { const [x, y] = S(m), k = m.t / 0.9; c.strokeStyle = rgba(m.c, 1 - k); c.lineWidth = 2; c.beginPath(); c.arc(x, y, 8 + 34 * k, 0, 7); c.stroke(); }
    // Ziellinien
    for (const u of this.own) { const T = s.get(u.target), q = T && s.contacts.get(T.id); if (!T || !q || T.dead || T.beaten || !u.battle) continue; const [x, y] = S(u), [a, b] = S(q); c.strokeStyle = rgba(AMBER, this.picked.has(u.id) ? 0.34 : 0.15); c.lineWidth = 1; c.setLineDash([1, 7]); c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke(); c.setLineDash([]); }
    // Treffpunkt
    if (s.flags.ausgang) { const [x, y] = S({ x: s.flags.ex, y: s.flags.ey }), r = 1900 * z; c.strokeStyle = rgba(ICE, 0.75); c.lineWidth = 1.6; c.setLineDash([6, 6]); c.lineDashOffset = t * 10; c.beginPath(); c.arc(x, y, Math.max(12, r), 0, 7); c.stroke(); c.setLineDash([]); label(x, y, 'Treffpunkt', '', ICE, 'center'); this.edge(c, x, y, ICE, 'Treffpunkt'); }
    { const G = s.tagged('tor'); if (G) { const [x, y] = S(G); if (z < 0.05) label(x, y + G.cls.L * z * 0.5 + 10, 'Sprungtor', '', ICE, 'center'); this.edge(c, x, y, ICE, 'Sprungtor'); } }
    for (const k of s.contacts.values()) this.contact(c, k, label);
    // Sonden, Torpedos
    for (const p of s.probes) { const [x, y] = S(p); c.strokeStyle = rgba(ICE, 0.7); c.lineWidth = 1; c.beginPath(); c.arc(x, y, 6 + 2 * Math.sin(t * 3), 0, 7); c.stroke(); }
    for (const k of s.torps) { if (!k.seen) continue; const [x, y] = S(k), T = s.get(k.tgt); if (k.side === 'heg' && T) { const [a, b] = S(T); c.strokeStyle = rgba(RED, 0.4 + 0.3 * Math.sin(t * 12)); c.lineWidth = 1.2; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke(); c.setLineDash([]); } c.strokeStyle = rgba(k.side === 'heg' ? RED : AMBER, 0.95); c.lineWidth = 1.5; c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.strokeRect(-6, -6, 12, 12); c.restore(); }
    for (const u of this.own) this.mine(c, u, label);
  }
  /** Pfeil am Bildrand für etwas, das gerade nicht im Bild ist */
  private edge(c: CanvasRenderingContext2D, x: number, y: number, col: string, text: string): void { const x0 = 16, y0 = this.topBar + 22, x1 = this.w - 16, y1 = this.h - this.lowH - 14; if (x > x0 - 6 && x < x1 + 6 && y > y0 - 10 && y < y1 + 10) return; const mx = this.w / 2, my = this.midY, a = Math.atan2(y - my, x - mx), k = Math.min(Math.abs(((Math.cos(a) > 0 ? x1 : x0) - mx) / (Math.cos(a) || 1e-6)), Math.abs(((Math.sin(a) > 0 ? y1 : y0) - my) / (Math.sin(a) || 1e-6))), K = this.ui?.card, q = hudScale(); let px = mx + Math.cos(a) * k, py = my + Math.sin(a) * k; if (K && px > K.x / q - 8 && py < K.y / q + 8) { if (K.y / q - py < px - K.x / q) py = K.y / q + 16; else px = K.x / q - 16; } c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = rgba(col, 0.9); c.beginPath(); c.moveTo(8, 0); c.lineTo(-5, -6); c.lineTo(-2, 0); c.lineTo(-5, 6); c.closePath(); c.fill(); c.restore(); c.font = `600 9px ${FONT}`; c.textAlign = px > this.w - 60 ? 'right' : px < 60 ? 'left' : 'center'; c.fillStyle = rgba(col, 0.9); c.fillText(text, px + (px > this.w - 60 ? -12 : px < 60 ? 12 : 0), py + (py > my ? -13 : 13)); }
  private contact(c: CanvasRenderingContext2D, k: Contact, label: (x: number, y: number, a: string, b: string, col: string, al?: CanvasTextAlign) => void): void {
    const s = this.sim, u = s.get(k.id); if (!u || u.gone) return; const [x, y] = this.toScr(k.x, k.y), z = this.z, sel = this.sel === k.id, foe = u.side === 'heg', out = u.dead || !!u.beaten, col = out ? GREY : k.k < 3 ? '#dfeef0' : foe ? RED : GREY, R = Math.max(15, u.cls.L * z * 0.55 + 7), a = k.now ? 1 : 0.6, nm = k.k >= 3 ? u.name : k.k >= 2 ? (u.cls.L > 600 ? 'Großes Schiff' : 'Kleines Schiff') : 'Signal';
    if (u.dead && u.deadT > 45 && !sel) return; if (k.err > 260 && !out) { const e = k.err * z; if (e > 9) { c.fillStyle = rgba(col, 0.045); c.strokeStyle = rgba(col, 0.4); c.lineWidth = 1; c.setLineDash([3, 5]); c.beginPath(); c.arc(x, y, e, 0, 7); c.fill(); c.stroke(); c.setLineDash([]); } }
    if (x < 4 || x > this.w - 4 || y < this.topBar + 14 || y > this.h - this.lowH + 8) { if (!out && (foe || sel) && k.k >= 2 && u.cls.id !== 'staffel') this.edge(c, x, y, col, nm.replace(/^(Korvette|Fregatte|Versorger|Zerstörer|Wachboot) /, '')); return; }
    const big = clamp(1.7 - R / 70, 0.16, 1); c.strokeStyle = rgba(sel ? AMBER : col, (sel ? 1 : 0.75) * a * big); c.lineWidth = sel ? 2 : 1.3; const q = Math.min(R * 0.42, 18); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(x + i * R, y + j * (R - q)); c.lineTo(x + i * R, y + j * R); c.lineTo(x + i * (R - q), y + j * R); c.stroke(); }
    if (k.k < 2) { c.fillStyle = rgba(col, 0.5 + 0.4 * Math.sin(this.wall * 4)); c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
    // Fahrtrichtung
    const v = Math.hypot(k.vx, k.vy); if (k.k >= 2 && v > 12 && !out) { const d = Math.atan2(k.vy, k.vx), l = 10 + v * 0.13; c.strokeStyle = rgba(col, 0.8 * a); c.lineWidth = 1.3; c.beginPath(); c.moveTo(x + Math.cos(d) * R * 1.2, y + Math.sin(d) * R * 1.2); c.lineTo(x + Math.cos(d) * (R * 1.2 + l), y + Math.sin(d) * (R * 1.2 + l)); c.stroke(); }
    // wie sicher es uns bemerkt hat: Bogen, der sich füllt
    const aw = foe && !out ? Math.max(0, ...[...u.aw.values()]) : 0; if (aw > 0.02 && k.k >= 2 && big > 0.3) { const w = u.mood === 'kampf' || aw >= 1 ? RED : AMBER; c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, R + 8, -Math.PI / 2, -Math.PI / 2 + 6.283 * aw); c.stroke(); c.strokeStyle = w; c.lineWidth = 2.6; c.stroke(); }
    // Schildseiten und Rumpf bei vollem Wissen
    if (foe && k.k >= 4 && !out && (u.battle || sel) && u.shMax && big > 0.3) for (let i = 0; i < 4; i++) { const m = u.ang + [0, 1.571, 3.1416, -1.571][i], f = u.shield[i] / u.shMax; c.strokeStyle = f > 0.02 ? `rgba(143,184,255,${0.3 + 0.7 * f})` : 'rgba(255,92,108,0.5)'; c.lineWidth = f > 0.02 ? 1.5 + 2 * f : 1; c.beginPath(); c.arc(x, y, R + 3, m - 0.62, m + 0.62); c.stroke(); }
    if (sel || (!out && z > 0.012) || k.k < 3) { const st = out ? (u.dead ? 'zerstört' : u.beaten) : !k.now ? 'zuletzt hier' : km(Math.min(...this.pick.map((p) => dist(p, k)))); label(x + R + 6, y - 6, nm, st ?? '', sel ? AMBER : col); if (foe && k.k >= 4 && !out && u.hull < u.hullMax * 0.995) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x - R, y + R + 5, 2 * R, 3.5); c.fillStyle = u.hull / u.hullMax > 0.5 ? '#ffb0a8' : RED; c.fillRect(x - R, y + R + 5, (2 * R * u.hull) / u.hullMax, 3.5); } }
  }
  private mine(c: CanvasRenderingContext2D, u: Unit, label: (x: number, y: number, a: string, b: string, col: string, al?: CanvasTextAlign) => void): void {
    const [x, y] = this.toScr(u.x, u.y), on = this.picked.has(u.id), R = Math.max(13, u.cls.L * this.z * 0.56 + 5), h = u.hull / u.hullMax; this.edge(c, x, y, TEAL, u.name); if (u.cls.L * this.z < 15) { c.save(); c.translate(x, y); c.rotate(u.ang); c.fillStyle = TEAL; c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -5.5); c.lineTo(-3, 0); c.lineTo(-6, 5.5); c.closePath(); c.fill(); c.restore(); }
    const big = clamp(1.7 - R / 70, 0.2, 1); if (u.battle || u.ready > 0) for (let i = 0; i < 4; i++) { const m = u.ang + [0, 1.571, 3.1416, -1.571][i], f = u.shield[i] / u.shMax; c.strokeStyle = f > 0.02 ? `rgba(63,224,197,${(0.35 + 0.65 * f) * big})` : `rgba(255,92,108,${0.45 + 0.3 * Math.sin(this.wall * 8)})`; c.lineWidth = f > 0.02 ? 1.5 + 2.4 * f : 1.2; c.beginPath(); c.arc(x, y, R + 3, m - 0.62, m + 0.62); c.stroke(); }
    else if (on) { c.strokeStyle = rgba(TEAL, 0.55); c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, R + 3, 0, 7); c.stroke(); }
    if (h < 0.995) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x - R, y + R + 7, 2 * R, 3.5); c.fillStyle = h > 0.6 ? TEAL : h > 0.3 ? AMBER : RED; c.fillRect(x - R, y + R + 7, 2 * R * h, 3.5); } if (this.own.length > 1 || this.z < 0.03) label(x, y + R + 18, u.name, '', TEAL, 'center'); void SEC; void wrap;
  }
}
