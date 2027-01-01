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
import { STEP, Replay, apply, checksum, type Entry, type Order } from './befehle';
import { equip } from './feldzug';
import { cut } from './funkzeile';
import { SceneGL, type Scope, type View } from './gl';
import { Kino, setKinoMode, type KinoMode, type Shot } from './kino';
import { missionOf, type Line, type MissionDef } from './missions';
import { HABITS, LESSONS, chiefOf, keyOf4 } from './kommandanten';
import { firstTime, knowsChief } from './pick';
import { lengthOf, smooth } from './route';
import { openReview, type Review } from './rueckblick';
import { CLASSES, type OwnId } from './ships';
import { Sim, armed, dist, mid, speedOf, spot, type Contact, type Man, type P2, type SEvent, type Sec, type Tell, type Unit, type Way, type Who } from './sim';
import { Stage, picOf, warm } from './stage';
import { voice } from './who';
import { SYS4, StilleUI, WHO, km, portrait, storyPic, type Tab } from './ui';
import { dropWeiter, keepWeiter, type Slot, type Weiter } from './weiter';

/** so lange (ms) auf die Karte halten, dann zeichnet der Finger eine Route */
const HOLD = 330;
const TEAL = '#3fe0c5', AMBER = '#ffb547', RED = '#ff5c6c', ICE = '#8fd8ff', GREY = '#a9c3c6', FONT = '"Chakra Petch", Barlow, sans-serif';
const DIRS = ['Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten', 'Norden', 'Nordosten'], heading = (dx: number, dy: number): string => DIRS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
const ROCKS = ['asteroid-stein-1', 'asteroid-stein-2', 'asteroid-stein-3', 'asteroid-stein-4', 'asteroid-stein-5', 'asteroid-1-ki', 'asteroid-2-ki', 'asteroid-3-ki', 'asteroid-4-ki', 'asteroid-eis-1-ki', 'asteroid-eis-2-ki'];
const FOLK4: Record<string, string> = { xenon: 'Gegen Xenon', khaak: 'Gegen Kha’ak', pirat: 'Gegen Piraten' };
interface Radio { who: Who; from?: string; /** in Stücken, die in zwei kleine Zeilen passen */ parts: string[]; i: number; t: number; hot: boolean }
const der = (u: Unit): string => (u.fem ? 'die' : 'der'), Der = (u: Unit): string => (u.fem ? 'Die' : 'Der');

export class StilleGame implements MiniGame {
  readonly eyebrow = 'Stille Fahrt'; readonly title: string; readonly quiet = true; readonly mutator = null; readonly goals: Goal[] = []; readonly intro: string; readonly rules: Rules;
  readonly controls = ['Karte antippen: Dein Schiff fährt dorthin', 'Route zeichnen: Finger kurz auf die Karte halten, dann ziehen. Oder direkt am Schiff losziehen', 'Route verlängern: am Ende der Linie weiterziehen', 'Auf die Kurslinie tippen: Dort einen Befehl hinterlegen, etwa „Gemeinsam losschlagen“', 'Gegner antippen, dann „Angreifen“', 'Unten links auf die Geschwindigkeit tippen: Fahrstufe wählen', 'Haltung, Waffen, Technik, Signale: antippen und ein Feld wählen, oder gleich vom Knopf aufs Feld ziehen', 'Karte verschieben: gleich ziehen, ohne zu halten. Näher heran: zwei Finger'];
  safeL = 0; topBar = TOP; readonly mission: MissionDef; sim!: Sim; private stage!: Stage; private gl: SceneGL | null = null; private ui: StilleUI | null = null; private root: HTMLElement | null = null; private readonly squad: OwnId[]; private readonly brief4: Line[];
  private w = 390; private h = 800; private t = 0; private wall = 0; private lastDraw = 0; private playing = false; private started = false;
  // Kamera: Mitte (m), Bildpunkte je Meter; auto: rahmt Schiffe und Ziel selbst ein
  private cx = 0; private cy = 0; private z = 0.05; private zUser = 0; private auto = true; private readonly kino = new Kino((id) => this.calm4(id)); private back: { x: number; y: number; z: number } | null = null; private shakeX = 0; private shakeY = 0;
  private picked: Set<number> = new Set(); private sel: number | null = null; private tab: Tab = null; private speed = 1; private arm: 'sonde' | 'koeder' | 'route' | null = null;
  private ptr = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>(); private pinch: { d: number; z: number; mx: number; my: number } | null = null; private drag: 'karte' | 'strecke' | null = null; private line: P2[] = []; private lastTap = { t: -9, x: 0, y: 0 };
  private radio: Radio | null = null; private queue: Radio[] = []; private log: FunkLine[] = []; private told = new Set<string>(); private guideI = 0; private guideT = 0; private marks: { x: number; y: number; t: number; c: string }[] = []; private trails = new Map<number, P2[]>(); private trailT = 0;
  private track: GameTrack | null = null; private trackKind: 'ruhe' | 'kampf' | '' = ''; private calmT = 99; private beatT = 0; private page = 0; private outro: { L: Line[]; i: number; t: number } | null = null; private endT = -1; private res: GameResult | null = null; private aborted = false; private lost: string[] = [];

  constructor(private readonly cfg: GameCfg) {
    // Vorbeifahrende Frachter und Geschosse kommen erst unterwegs vor: gleich mitladen
    for (const n of ['frachter-m-ki', 'heg-torpedo-ki', 'split-rakete-ki', 'mine-ki']) projectileSprite(n);
    const o = cfg.stille; this.mission = missionOf(o?.mission); this.squad = (o?.squad?.length ? o.squad : (['sturmfregatte'] as OwnId[])).slice(0, o?.feldzug ? 3 : this.mission.ships); this.title = this.mission.name; this.intro = this.mission.teaser;
    this.slot = o?.lage ? null : o?.feldzug ? 'feldzug' : 'einzeln'; this.probe = !!o?.weiter?.probe; this.gl = SceneGL.create(); this.build(); const W = o?.weiter; if (W) { this.back4 = W; this.load = new Replay(this.sim, W.log as Entry[], W.n); } this.brief4 = [...(o?.feldzug?.brief ?? []), ...this.mission.brief]; this.rules = { stars: this.mission.stars, points: ['Einsatz geschafft: 2.000', 'Je weiterer Stern: 1.000', 'Rumpf aller Schiffe: bis 1.000', 'Je besiegter Gegner: 150 bis 1.200', 'Höhere Stufe: mehr Punkte'] };
    const c = mid(this.sim.own); this.cx = c.x; this.cy = c.y;
  }
  /** Einsatz neu aufbauen: Regeln, Lage des Feldzugs, Bühne */
  private build(): void { this.sim = this.fresh(); this.stage = new Stage(this.sim, this.gl); this.gl?.setPlace(this.cfg.stille?.lage?.sky ?? this.mission.sky, this.sim.zones, (z) => !!z.ice); this.picked = new Set(this.sim.own.filter(armed).map((u) => u.id)); this.steps = 0; this.acc = 0; this.prot = []; }
  private fresh(): Sim { const o = this.cfg.stille, s = new Sim(this.mission, this.cfg.level, this.cfg.seed, this.squad, o?.lage); if (o?.feldzug) equip(s, o.feldzug, this.cfg.seed); return s; }

  // ---------- Mitschreiben, Weiterspielen, Rückblick ----------

  /** alle Befehle seit Beginn, Zahl der Rechenschritte, noch nicht verrechnete Zeit */
  private prot: Entry[] = []; private steps = 0; private acc = 0; private readonly slot: Slot | null; private readonly probe: boolean; private keptAt = -9; private load: Replay | null = null; private back4: Weiter | null = null; private lostLoad = false; private review: Review | null = null;
  /** einziger Weg, auf dem der Spieler den Spielstand ändert */
  private give(c: string, us: Unit[], ...v: (number | string | null | number[])[]): boolean { const o: Order = [c, us.map((u) => u.id), ...v]; this.prot.push([this.steps, ...o]); const { ok, events } = apply(this.sim, o); this.late.push(...events); this.keep(); return ok; }
  /** von Befehlen ausgelöst, wird im nächsten Bild gemeldet */ private late: SEvent[] = [];
  /** Stand zum Weiterspielen ablegen; Einsätze der Sektorkarte ausgenommen, dort hängt die ganze Lage im Sektor daran */
  private keep(): void {
    if (!this.slot || !this.started || this.res || this.aborted || this.load) return; this.keptAt = this.wall; const o = this.cfg.stille!, s = this.sim; let feld: Weiter['feld']; if (o.feldzug) { const { done, ...rest } = o.feldzug; void done; feld = rest; }
    keepWeiter(this.slot, { v: 1, mission: this.mission.id, squad: this.squad, level: this.cfg.level, seed: this.cfg.seed, ...(feld ? { feld } : {}), log: this.prot, n: this.steps, sum: checksum(s), own: this.state4(), t: s.t, at: Date.now(), ui: { picked: [...this.picked], sel: this.sel, log: this.log.slice(-14), told: [...this.told], guide: this.guideI, lost: this.lost, goals: s.goals.map((g) => [g.text, g.done]) }, ...(this.probe ? { probe: true } : {}) });
  }
  private state4(): Weiter['own'] { return this.sim.units.filter((u) => u.side === 'own' && armed(u)).map((u) => ({ hull: u.dead ? 0 : u.hull / u.hullMax, torps: u.torps, lost: u.dead, kills: u.kills })); }
  /** laufender Einsatz lässt sich ablegen (Knopf im Pausenmenü) */
  get later(): boolean { return !!this.slot && this.started && !this.res; }
  /** gespeicherten Einsatz nachrechnen, ein Stück je Bild; danach geht es genau dort weiter */
  private loading(): void {
    const L = this.load!, W = this.back4!, t0 = performance.now(), p0 = Math.floor((L.n / Math.max(1, L.end)) * 100); let more = true; while (more && performance.now() - t0 < 15) for (let i = 0; i < 20 && more; i++) { more = L.step(); for (const e of this.sim.events.splice(0)) this.stage.past(e); }
    const bar = this.root?.querySelector<HTMLElement>('.sf-load i'), p = Math.floor((L.n / Math.max(1, L.end)) * 100); if (bar && p !== p0) bar.style.width = `${p}%`; if (more) return; this.load = null;
    if (checksum(this.sim) !== W.sum) { this.lostLoad = true; this.build(); this.stage.gl = this.gl; } else { const u = W.ui; this.prot = W.log as Entry[]; this.steps = W.n; this.log = [...u.log]; this.told = new Set(u.told); this.guideI = u.guide; this.lost = [...u.lost]; this.sel = u.sel; const P = u.picked.filter((i) => this.own.some((q) => q.id === i)); if (P.length) this.picked = new Set(P); if (this.sim.outcome) this.endT = 0; } this.brief(this.page);
  }
  points(): number { return this.res?.points ?? 0; }
  combo(): number { return 1; }
  hud(): HudItem[] { return []; }
  perfInfo(): string { return `${this.stage.pts.length} Teilchen · ${this.gl?.draws ?? 0} Zeichenaufrufe · ${this.sim.shells.length} Geschosse · ${this.gl ? 'WebGL' : '2D'}`; }
  funk(): FunkLine[] { return this.log.slice(-14); }
  private get quer(): boolean { return this.w > this.h; }
  private get own(): Unit[] { return this.sim.own; }
  private get pick(): Unit[] { const L = this.own.filter((u) => this.picked.has(u.id)); return L.length ? L : this.own.slice(0, 1); }

  // ---------- Rahmen ----------

  /** vom Rahmen aufgerufen, sobald die Ebene steht: Szene unter die Fläche, Bedienfeld darüber */
  mount(root: HTMLElement): void { this.root = root; root.addEventListener('contextmenu', (e) => e.preventDefault()); /* langes Halten zeichnet, kein Menü des Browsers */ this.under(); root.classList.add('mg-stille'); this.ui = new StilleUI(root, (cmd, v) => this.cmd(cmd, v)); this.ui.el.style.setProperty('--k', String(hudScale())); }
  /** Szene unter die 2D-Fläche legen */
  private under(): void { const c = this.root?.querySelector('.mg-canvas'); if (!this.gl || !c) return; this.gl.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none'; this.gl.canvas.dataset.gl = 'stille'; this.root!.insertBefore(this.gl.canvas, c); }
  /** Handys nehmen dem Spiel im Hintergrund manchmal die Grafikkarte weg: Szene neu aufbauen, höchstens alle zwei Sekunden */
  private revive(): void { if (!this.gl || this.gl.ok || this.wall - this.revived < 2) return; this.revived = this.wall; const n = SceneGL.create(); if (!n) return; this.gl.canvas.remove(); this.gl = this.stage.gl = n; this.ready = false; n.setPlace(this.cfg.stille?.lage?.sky ?? this.mission.sky, this.sim.zones, (z) => !!z.ice); this.under(); }
  private revived = -9;
  resize(w: number, h: number): void { this.w = w; this.h = h; this.ui?.el.style.setProperty('--k', String(hudScale())); this.ui?.el.classList.toggle('quer', w > h); this.ui?.el.classList.toggle('weit', w > 900 && h > 560); }
  phase(p: 'play' | 'pause' | 'end'): void {
    this.playing = p === 'play'; if (p === 'play') { if (!this.started) { this.started = true; this.zUser = 0; this.track?.stop(1.5); this.track = null; this.trackKind = ''; } this.music(); this.track?.resume(); } else if (p === 'pause') this.track?.pause(); else { this.track?.stop(3); this.track = null; }
    if (p === 'pause') this.keep(); if (p !== 'play') { this.ptr.clear(); this.pinch = null; this.drag = null; this.line = []; this.hold = null; } this.root?.classList.toggle('sf-live', this.started && !this.res);
  }
  dispose(): void { this.review?.close(); if (this.started && !this.res) { if (this.slot) this.keep(); else { this.aborted = true; this.toWorld(); } } this.gl?.dispose(); this.gl = null; this.ui?.destroy(); }
  private music(): void { const want = this.calmT < 24 ? 'kampf' : 'ruhe'; if (want === this.trackKind) return; this.trackKind = want; this.track = playGameTrack(want === 'kampf' ? armadaUrl : calmUrl, want === 'kampf' ? 0.42 : 0.36); }
  /** Bild für „Feedback geben“: beide Ebenen übereinander */
  shot(under: HTMLCanvasElement): HTMLCanvasElement { if (!this.gl) return under; const c = document.createElement('canvas'); c.width = under.width; c.height = under.height; const g = c.getContext('2d'); if (!g) return under; this.scene(); g.drawImage(this.gl.canvas, 0, 0, c.width, c.height); g.drawImage(under, 0, 0); return c; }

  /** Besprechung: Szene bleibt zu sehen, unten spricht jemand. Letzte Seite: Ziel, Sterne, Hinweise, Start */
  introHtml(): string {
    if (this.back4 && !this.lostLoad) return this.againHtml(); const M = this.mission, L = this.brief4, i = Math.min(this.page, L.length), head = `<small class="eyebrow">Stille Fahrt · ${M.nr > 19 ? 'Sektorkarte' : M.folk ? FOLK4[M.folk] : M.nr === 7 ? 'Freie Jagd' : `${this.cfg.stille?.feldzug ? 'Feldzug, ' : ''}Einsatz ${M.nr}`} · Stufe ${this.cfg.level}</small><h2>${esc(M.name)}</h2><p class="place">${esc(this.cfg.stille?.lage?.place ?? M.place)}</p>${this.lostLoad ? '<p class="neu">Das Spiel wurde inzwischen erneuert. Der angefangene Einsatz beginnt deshalb noch einmal von vorn.</p>' : ''}`;
    if (i < L.length) return `<div class="sf-brief"><div class="head">${head}</div>${this.speech(L[i])}<div class="sf-r"><button class="btn ghost" data-mg="quit">Zurück</button><span class="dots">${L.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</span><button class="btn ghost" data-sf="brief:${L.length}">Überspringen</button><button class="btn primary" data-sf="brief:${i + 1}">Weiter</button></div></div>`;
    return `<div class="sf-brief last"><div class="card"><div class="head">${head}</div><h4>Dein Auftrag</h4><p class="auftrag">${esc(M.goal)}</p><div class="squad">${this.squad.map((id, k) => { const q = this.sim.units.filter((u) => u.side === 'own')[k]; return `<span><img src="${q ? picOf(q.cls)?.img.src ?? '' : ''}" alt=""><b>${esc(q?.name ?? CLASSES[id].name)}</b></span>`; }).join('')}</div><h4>Gut zu wissen</h4><ul>${M.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul><h4>Sterne</h4><div class="stars">${M.stars.map((t, k) => `<div><em>${'★'.repeat(k + 1)}</em>${esc(t)}</div>`).join('')}</div>
      <div class="sf-r"><button class="btn ghost" data-mg="quit">Zurück</button><button class="btn ghost" data-sf="brief:0">Besprechung noch einmal</button><button class="btn primary" data-mg="start">Einsatz beginnen</button></div></div></div>`;
  }
  /** Karte beim Fortsetzen: Stand der Ziele und Schiffe, letzte Funksprüche */
  private againHtml(): string {
    const M = this.mission, W = this.back4!, wait = !!this.load, own = this.sim.units.filter((u) => u.side === 'own' && u.cls.id !== 'koeder');
    return `<div class="sf-brief last"><div class="card"><div class="head"><small class="eyebrow">${this.probe ? 'Neuer Versuch, ohne Wertung' : 'Weiterspielen'} · Stufe ${this.cfg.level}</small><h2>${esc(M.name)}</h2><p class="place">Nach ${fmtTime(W.t)} Minuten Einsatz</p></div><h4>Dein Auftrag</h4><ul class="ziele">${(W.ui.goals.length ? W.ui.goals : [[M.goal, false] as [string, boolean]]).map(([t, ok]) => `<li class="${ok ? 'ok' : ''}">${esc(t)}</li>`).join('')}</ul>${wait ? '' : `<h4>Deine Schiffe</h4><div class="squad">${own.map((u) => `<span class="${u.dead ? 'weg' : ''}"><img src="${picOf(u.cls)?.img.src ?? ''}" alt=""><b>${esc(u.name)}<small>${u.dead ? 'verloren' : `Rumpf ${Math.round((u.hull / u.hullMax) * 100)} %`}</small></b></span>`).join('')}</div>`}${W.ui.log.length ? `<h4>Zuletzt gefunkt</h4><div class="funk">${W.ui.log.slice(-3).map((l) => `<p><b style="color:${l.color}">${esc(l.who)}</b> ${esc(l.text)}</p>`).join('')}</div>` : ''}
      ${wait ? '<div class="sf-load"><i></i></div>' : ''}<div class="sf-r"><button class="btn ghost" data-mg="quit">Zurück</button><button class="btn primary" data-mg="start" ${wait ? 'disabled' : ''}>${wait ? 'Einsatz wird geladen' : this.probe ? 'Ab hier spielen' : 'Weiterspielen'}</button></div></div></div>`;
  }
  /** Knöpfe des Rahmens: Kameramomente im Pausenmenü, Rückblick auf der Auswertung */
  pauseHtml(): string { const m = this.kino.mode; return `<div class="sf-set"><small class="eyebrow">Kameramomente</small><div>${([['auto', 'Automatisch'], ['fenster', 'Nur Fenster'], ['aus', 'Aus']] as [KinoMode, string][]).map(([k, t]) => `<button class="${m === k ? 'on' : ''}" data-sf="kinomode:${k}">${t}</button>`).join('')}</div><p>${m === 'aus' ? 'Die Kamera bleibt immer auf der Karte.' : m === 'fenster' ? 'Einschläge und Salven laufen nur in einem kleinen Fenster. Die Karte bleibt sichtbar.' : 'Das ganze Bild gibt es nur, wenn dich gerade niemand bedroht. Sonst läuft der Moment in einem kleinen Fenster.'}</p></div>`; }
  endHtml(): string { return this.prot.length ? '<button class="btn ghost" data-sf="rueck">Rückblick</button>' : ''; }
  private openRueck(): void {
    if (!this.root || this.review) return; const single = this.slot === 'einzeln'; this.review = openReview(this.root, { make: () => this.fresh(), log: this.prot, end: this.steps, title: this.mission.name, onClose: () => { this.review = null; },
      retry: single ? (n) => { const log = this.prot.filter((e) => e[0] < n), s = this.fresh(), R = new Replay(s, log, n); while (R.step()) s.events.length = 0; const W: Weiter = { v: 1, mission: this.mission.id, squad: this.squad, level: this.cfg.level, seed: this.cfg.seed, log, n, sum: checksum(s), own: [], t: s.t, at: Date.now(), probe: true, ui: { picked: s.own.filter(armed).map((u) => u.id), sel: null, log: [], told: [...this.told], guide: 99, lost: s.units.filter((u) => u.side === 'own' && u.dead).map((u) => u.name), goals: s.goals.map((g) => [g.text, g.done]) } }; this.root!.dispatchEvent(new CustomEvent('mg-again', { detail: { level: this.cfg.level, seed: this.cfg.seed, stille: { ...this.cfg.stille!, weiter: W } } })); } : null });
  }
  private speech(l: Line): string { const w = WHO[l.who], big = storyPic(l.pic); return `<div class="talk ${big ? 'big' : ''}" style="--c:${w.color}">${portrait(l.who, l.pic, 'huge')}<div class="say"><b>${w.name}</b><p>${esc(l.text)}</p></div></div>`; }
  private brief(i: number): void { this.page = i; const q = this.root?.querySelector('.mg-layer'); if (q) q.innerHTML = this.introHtml(); sfx.radioStatic(); }

  // ---------- Befehle ----------

  private cmd(c: string, v: string): void {
    const s = this.sim, P = this.pick, A = P.filter(armed), n = Number(v); if (c === 'brief') { this.brief(n); return; } if (c === 'film') { this.nextLine(); return; } if (c === 'rueck') { sfx.tap(); this.openRueck(); return; }
    if (c === 'kinomode') { sfx.tap(); this.kino.mode = v as KinoMode; setKinoMode(this.kino.mode); const q = this.root?.querySelector('.sf-set'); if (q) q.outerHTML = this.pauseHtml(); return; } if (!this.playing) return; sfx.tap(); if (c === 'kino') { if (v) this.kino.enlarge(); else this.kino.stop(); return; }
    if (c === 'ans') { this.give('ans', [], n); return; } if (s.question || this.outro) return;
    switch (c) {
      case 'ship': { const u = s.get(n); if (!u) return; if (this.picked.size === 1 && this.picked.has(n)) { this.auto = true; this.zUser = this.zUser > 0.2 ? 0 : 0.42 * Math.min(this.w, this.h) / u.cls.L; } this.picked = new Set([n]); break; }
      case 'all': this.picked = new Set(this.own.map((u) => u.id)); this.auto = true; break;
      case 'lever': this.give('lever', P, n); if (n && P.every((u) => !u.to && u.man === 'kurs')) this.once('ohneziel', 'steuer', 'Fahrstufe ist eingestellt. Tippe auf die Karte, wohin wir fahren sollen.'); break;
      case 'battle': { const on = !A.every((u) => u.battle); this.give('battle', A, on ? 1 : 0); if (on) this.once('klar', 'geschuetz', 'Klarmachen zum Gefecht. Schilde und Geschütze brauchen sieben Sekunden.'); break; }
      case 'tab': this.tab = !v || this.tab === v ? null : (v as Tab); if (v) this.arm = null; break;
      case 'zeit': this.speed = this.speed === 1 ? 3 : this.speed === 3 ? 10 : 1; break;
      case 'pause': if (this.speed) { this.before = this.speed; this.speed = 0; } else this.speed = this.before; break;
      case 'man': this.give('man', A, v as Man); if (v !== 'kurs' && !A.every((u) => u.battle) && v !== 'ab') this.give('battle', A, 1); break;
      case 'dist': this.give('dist', A, n); break;
      case 'en': this.give('en', A, v); break;
      case 'focus': this.give('focus', A, v === 'auto' ? null : v); break;
      case 'fire': this.give('fire', A, n); break;
      case 'use': { const k = v as 'bug' | 'tur', on = !A.every((u) => u.use[k]); this.give('use', A, k, on ? 1 : 0); break; }
      case 'aim': if (A[0]?.target != null) this.give('aim', A, v || null); break;
      case 'torp': if (this.give('torp', A)) sfx.launch(); break;
      case 'attack': if (this.sel != null) { this.give('attack', A, this.sel); this.order(A.length > 1 ? 'Alle Schiffe greifen an.' : 'Ziel ist erfasst.'); this.auto = true; this.tab = null; } break;
      case 'bundle': this.give('bundle', A, v === '' ? null : (n as Sec)); break;
      case 'evade': this.give('evade', A); break;
      case 'heavy': this.give('heavy', A); break;
      case 'brake': if (P.some((u) => speedOf(u) > 3)) { this.give('brake', P); this.once('brems', 'steuer', 'Gegenschub. Wir bremsen bis zum Stillstand.'); } break;
      case 'cease': this.give('cease', A); break;
      case 'untarget': this.sel = null; break;
      case 'scan': if (P[0]) this.give('scan', [P[0]]); break;
      case 'los': this.give('los', []); break;
      case 'wp': this.waypoint(v); break;
      case 'sonde': case 'koeder': this.arm = this.arm === c ? null : c; break;
      case 'route': this.arm = this.arm === 'route' ? null : 'route'; break;
      case 'speed': this.speed = n; break;
      case 'cam': this.auto = true; this.zUser = 0; break;
      case 'won': this.give('won', []); break;
    }
  }
  private before = 1; /** Wegpunkt, der gerade im Auswahlrad bearbeitet wird */ private wp: number | null = null;
  /** Befehl für den gewählten Wegpunkt */
  private waypoint(v: string): void { const s = this.sim, P = this.pick; if (this.wp == null) return; const [k, x] = v.split('.') as [Tell, string?]; if (k === 'schlag') { const T = this.prey(); if (T) this.give('tell', P, this.wp, k, T.id); } else this.give('tell', P, this.wp, k, Number(x ?? 0)); if (k === 'weg') { this.wp = null; this.tab = null; } else buzz(12); void s; }
  /** Gegner, dem ein geplanter Schlag gilt: das gewählte Ziel, sonst der nächste erkannte */
  private prey(): Unit | undefined { const s = this.sim, ok = (q: Unit | undefined): boolean => !!q && q.side === 'heg' && !q.dead && !q.gone && !q.beaten && (s.contacts.get(q.id)?.k ?? 0) >= 2, me = this.pick[0], T = s.get(this.sel); if (ok(T)) return T; return s.foes.filter(ok).sort((a, b) => dist(s.contacts.get(a.id)!, me) - dist(s.contacts.get(b.id)!, me))[0]; }
  private order(t: string): void { this.once('ziel' + this.sim.t.toFixed(0), 'geschuetz', t); }
  key(code: string, down: boolean): boolean {
    if (code === '*' || !down) return false; const m: Record<string, [string, string]> = { Digit1: ['lever', '0'], Digit2: ['lever', '1'], Digit3: ['lever', '2'], Digit4: ['lever', '3'], KeyG: ['battle', ''], KeyH: ['tab', 'haltung'], KeyV: ['tab', 'waffen'], KeyE: ['tab', 'technik'], KeyR: ['tab', 'signal'], KeyF: ['attack', ''], KeyT: ['torp', ''], KeyC: ['cam', ''], KeyW: ['tab', 'fahrt'], Period: ['zeit', ''], KeyX: ['scan', ''], KeyA: ['all', ''], KeyQ: ['evade', ''], KeyS: ['heavy', ''], KeyB: ['brake', ''], KeyD: ['route', ''], ArrowUp: ['bundle', '0'], ArrowRight: ['bundle', '1'], ArrowDown: ['bundle', '2'], ArrowLeft: ['bundle', '3'], Enter: ['film', ''] };
    if (code === 'Space') { this.cmd('pause', ''); return true; } if (code === 'Escape' && (this.tab || this.kino.take)) { if (this.kino.take) this.kino.stop(); else this.tab = null; return true; } if (code === 'KeyL') { this.cmd('los', ''); return true; } if (code === 'Tab') { const L = this.own, i = L.findIndex((u) => this.picked.has(u.id)); this.cmd('ship', String(L[(i + 1) % L.length]?.id)); return true; } const q = m[code]; if (!q || (code === 'Enter' && !this.outro)) return false; this.cmd(...q); return true;
  }
  wheel(dy: number): void { this.zUser = clamp((this.zUser || this.z) * Math.exp(-dy * 0.0012), this.zMin, 1.1); }

  // ---------- Finger ----------

  private get lowH(): number { return (this.ui?.low ?? 130) / hudScale(); }
  private get midY(): number { return (this.topBar + this.h - (this.quer ? this.lowH * 0.6 : this.lowH)) / 2; }
  private get zMin(): number { return Math.min(this.w, this.h - this.topBar - this.lowH) / (this.sim.H * 2.1); }
  private toMap(x: number, y: number): P2 { return { x: this.cx + (x - this.w / 2) / this.z, y: this.cy + (y - this.midY) / this.z }; }
  private toScr(x: number, y: number): [number, number] { return [this.w / 2 + (x - this.cx) * this.z + this.shakeX, this.midY + (y - this.cy) * this.z + this.shakeY]; }
  pointerDown(id: number, x: number, y: number): void {
    if (this.res || this.outro || this.sim.question) return; if (this.kino.full) { this.kino.stop(); return; } if (this.tab) { this.tab = null; return; } this.back = null; this.ptr.set(id, { x, y, sx: x, sy: y, t: this.wall });
    if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; this.drag = null; this.line = []; this.hold = null; return; }
    // am Schiff oder am Ende seiner Route losziehen: zeichnen. Sonst verschiebt Ziehen die Karte, und erst nach kurzem Halten wird gezeichnet
    this.line = []; this.more = false; this.from = null; this.hold = null; if (this.arm === 'route') { this.drag = 'strecke'; this.line = [this.toMap(x, y)]; return; }
    const N = this.own.map((u) => { const [a, b] = this.toScr(u.x, u.y); return { u, d: Math.hypot(a - x, b - y) - (this.picked.has(u.id) ? 6 : 0), r: clamp(u.cls.L * this.z * 0.4, 36, 58) }; }).filter((q) => q.d < q.r).sort((a, b) => a.d - b.d)[0], F = this.pick[0] ?? this.own[0] as Unit | undefined, E = F && this.sim.legs(F).pop(), [ex, ey] = E ? this.toScr(E.x, E.y) : [1e9, 1e9];
    if (N) { this.drag = 'strecke'; this.from = N.u.id; } else if (E && E.schlag == null && Math.hypot(ex - x, ey - y) < 28) { this.drag = 'strecke'; this.more = true; } else { this.drag = 'karte'; this.hold = { id, t: performance.now() }; }
  }
  /** Zeichnen: hängt an die bisherige Route an, begann an diesem Schiff, wartet noch auf das Ende des Haltens */
  private more = false; private from: number | null = null; private hold: { id: number; t: number } | null = null;
  private get drawing(): boolean { return this.drag === 'strecke' && this.line.length > 0; }
  /** je Bild: langes Halten beginnt eine Route; beim Zeichnen am Rand rückt die Karte nach */
  private finger(dt: number): void {
    const H = this.hold, q = H && this.ptr.get(H.id); if (H && (!q || this.ptr.size !== 1 || Math.hypot(q.x - q.sx, q.y - q.sy) >= 10 || this.sim.question || !this.playing)) this.hold = null; else if (H && q && performance.now() - H.t > HOLD) { this.hold = null; this.drag = 'strecke'; this.line = [this.toMap(q.x, q.y)]; sfx.tick(); buzz(25); }
    if (!this.drawing) return; const f = [...this.ptr.values()][0]; if (!f) return; const m = 44, y0 = this.topBar + 26, y1 = this.h - (this.quer ? 10 : this.lowH), e = (v: number): number => (v > 0 ? 70 + Math.min(1, v / m) * 330 : 0), dx = e(f.x - this.w + m) - e(m - f.x), dy = e(f.y - y1 + m) - e(y0 + m - f.y); if (!dx && !dy) return;
    this.cx = clamp(this.cx + (dx * dt) / this.z, -this.sim.H, this.sim.H); this.cy = clamp(this.cy + (dy * dt) / this.z, -this.sim.H, this.sim.H); this.trace(f.x, f.y);
  }
  /** Finger weitergezogen: nächster Punkt der Linie */
  private trace(x: number, y: number): void { const g = this.toMap(x, y), l = this.line[this.line.length - 1]; if (!l || dist(g, l) * this.z > 9) this.line.push(g); }
  /** fertig gezeichnete Linie als Route geben */
  private drawn(x: number, y: number): void {
    this.trace(x, y); const u = this.pick[0], E = this.more ? this.sim.legs(u).pop() ?? u : u; let raw = this.line; if (this.from != null) { // das Schiff ist beim Zeichnen weitergefahren: Stücke weglassen, die schon hinter ihm liegen
      let k = 0, run = 0; for (let i = 0, b = 1e9; i < raw.length && run < 4000; i++) { if (i) run += dist(raw[i - 1], raw[i]); const e = dist(raw[i], u); if (e < b) { b = e; k = i; } } raw = raw.slice(Math.min(k + 1, raw.length - 1)); }
    const P = smooth([{ x: E.x, y: E.y }, ...raw]).slice(1); this.give('follow', this.pick, P.flatMap((g) => [Math.round(g.x), Math.round(g.y)]), this.more ? 1 : null); this.go(P[P.length - 1]);
  }
  pointerMove(id: number, x: number, y: number): void {
    const q = this.ptr.get(id); if (!q) return; const dx = x - q.x, dy = y - q.y; q.x = x; q.y = y;
    if (this.pinch && this.ptr.size >= 2) { const [a, b] = [...this.ptr.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, z = clamp((this.pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(20, this.pinch.d), this.zMin, 1.1), g = this.toMap(mx, my); this.z = this.zUser = z; const n = this.toMap(mx, my); if (!this.auto || Math.hypot(mx - this.pinch.mx, my - this.pinch.my) > 26) { this.auto = false; this.cx += g.x - n.x - (mx - this.pinch.mx) / z; this.cy += g.y - n.y - (my - this.pinch.my) / z; } this.pinch.mx = mx; this.pinch.my = my; return; }
    if (Math.hypot(x - q.sx, y - q.sy) < 9 && !this.line.length) return;
    if (this.drag === 'strecke') { if (!this.line.length) { if (this.from != null && !this.picked.has(this.from)) this.picked = new Set([this.from]); this.line = [this.toMap(q.sx, q.sy)]; } this.trace(x, y); } else if (this.drag === 'karte') { this.auto = false; this.cx = clamp(this.cx - dx / this.z, -this.sim.H, this.sim.H); this.cy = clamp(this.cy - dy / this.z, -this.sim.H, this.sim.H); }
  }
  pointerUp(id: number, x: number, y: number): void {
    const q = this.ptr.get(id); this.ptr.delete(id); if (!q) return; if (this.pinch) { if (!this.ptr.size) this.pinch = null; this.drag = null; return; }
    const go = this.drawing && lengthOf(this.line) * this.z + Math.hypot(x - q.x, y - q.y) > 26; this.hold = null; if (this.arm === 'route') this.arm = null; if (go) this.drawn(x, y); else if (Math.hypot(x - q.sx, y - q.sy) < 12) this.tap(x, y); this.drag = null; this.line = [];
  }
  private go(g: P2): void { sfx.tick(); buzz(12); if (this.sim.t > 40 && this.prey() && !this.sim.fighting && firstTime('wegpunkt')) this.say('steuer', 'Tippst du auf unsere Kurslinie, kannst du dort einen Befehl hinterlegen. Zum Beispiel: Antrieb aus, oder mit allen Schiffen gemeinsam losschlagen.'); this.marks.push({ ...g, t: 0, c: TEAL }); }
  private tap(x: number, y: number): void {
    const s = this.sim, g = this.toMap(x, y), dbl = this.wall - this.lastTap.t < 0.35 && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 30; this.lastTap = { t: this.wall, x, y }; this.tab = null;
    if (this.arm) { const u = this.pick[0], ok = this.give(this.arm as string, [u], Math.round(g.x), Math.round(g.y)); if (ok) this.marks.push({ ...g, t: 0, c: ICE }); this.arm = null; return; }
    let best: number | null = null, bd = 34; for (const c of s.contacts.values()) { const u = s.get(c.id); if (!u || u.gone) continue; const [a, b] = this.toScr(c.x, c.y), d = Math.hypot(a - x, b - y) - Math.min(60, u.cls.L * this.z * 0.3); if (d < bd) { bd = d; best = c.id; } }
    const mine = this.own.find((u) => { const [a, b] = this.toScr(u.x, u.y); return Math.hypot(a - x, b - y) < Math.max(24, u.cls.L * this.z * 0.4); });
    if (best != null && (!mine || bd < 10)) { if (dbl && this.sel === best) { const c = s.contacts.get(best)!; this.auto = false; this.cx = c.x; this.cy = c.y; this.zUser = this.z = (0.6 * Math.min(this.w, this.h)) / s.get(best)!.cls.L; } this.sel = best; sfx.tick(); return; }
    if (mine) { if (this.picked.size !== 1 || !this.picked.has(mine.id)) { this.picked = new Set([mine.id]); sfx.tick(); } else if (dbl) this.cmd('ship', String(mine.id)); return; }
    if (this.onRoute(x, y)) return; this.give('course', this.pick, Math.round(g.x), Math.round(g.y)); this.go(g); if (!this.mission.guide && firstTime('zeichnen')) this.say('steuer', 'Halte den Finger kurz auf die Karte und zieh dann: So zeichnest du mir die Route vor, und ich folge ihr.');
  }
  /** Tippen auf die eigene Kurslinie: Wegpunkt dort öffnen oder neu setzen, damit er Befehle bekommt */
  private onRoute(x: number, y: number): boolean {
    const u = this.pick[0], s = this.sim; if (!u?.to) return false; const L = s.legs(u), [ux, uy] = this.toScr(u.x, u.y); let best: { i: number; f: number; d: number; n?: number } | null = null; L.forEach((w, i) => { const [a, b] = this.toScr(w.x, w.y), d = Math.hypot(a - x, b - y); if ((w.n != null || i === L.length - 1) && d < 22 && (!best || d < best.d)) best = { i, f: 1, d, n: w.n }; }); const hit = best as { i: number; f: number; d: number; n?: number } | null;
    if (!hit) { if (Math.hypot(x - ux, y - uy) < 46) return false; L.forEach((w, i) => { const p = i ? L[i - 1] : u, [a, b] = this.toScr(p.x, p.y), [e, f] = this.toScr(w.x, w.y), l = (e - a) ** 2 + (f - b) ** 2, k = l ? clamp(((x - a) * (e - a) + (y - b) * (f - b)) / l, 0, 1) : 0, d = Math.hypot(a + (e - a) * k - x, b + (f - b) * k - y); if (d < 13 && k > 0.02 && (!best || d < best.d)) best = { i, f: Math.min(0.999, k), d }; }); }
    const B = best as { i: number; f: number; d: number; n?: number } | null; if (!B) return false; if (B.n == null) { this.give('mark', this.pick, B.i, Math.round(B.f * 1000) / 1000); this.wp = s.legs(u)[B.i]?.n ?? null; } else this.wp = B.n; this.tab = 'punkt'; sfx.tick(); buzz(15); return true;
  }

  // ---------- Ablauf ----------

  private say(who: Who, text: string, hot = false, from?: string): void { const q: Radio = { who, from, parts: cut(text), i: 0, t: 0, hot }; this.log.push({ who: voice(who, from).name, text, color: voice(who, from).color }); if (!this.radio || (hot && !this.radio.hot)) { if (this.radio && !this.radio.i && this.radio.t < 1.4) this.queue.unshift(this.radio); this.radio = q; sfx.radioStatic(); } else { this.queue.push(q); if (this.queue.length > 4) this.queue.splice(this.queue.findIndex((k) => !k.hot), 1); } }
  private once(id: string, who: Who, text: string, hot = false): void { if (!this.told.has(id)) { this.told.add(id); this.say(who, text, hot); } }
  private slow(): void { if (this.speed > 1) this.speed = 1; }
  update(dt: number): void {
    if (this.load) return; const s = this.sim; this.t += dt; if (this.wall - this.keptAt > 5) this.keep(); this.kino.step(dt); if (this.outro) { this.outro.t += dt; this.stage.update(dt, this.wall); return; }
    if (this.radio) { const R = this.radio; R.t += dt; if (R.t > 1.5 + R.parts[R.i].length * 0.05) { R.t = 0; if (++R.i >= R.parts.length) { this.radio = this.queue.shift() ?? null; if (this.radio) sfx.radioStatic(); } } }
    // nach dem Ende läuft das Bild noch einige Sekunden weiter, dann das Nachspiel
    if (this.endT >= 0) { this.endT += dt; this.stage.update(dt, this.wall); if (this.endT > (s.outcome?.win ? 2.2 : 3) && (!this.kino.take || this.endT > 10)) { this.kino.stop(); this.epilogue(); } return; }
    // immer gleich lange Rechenschritte: Nur so lässt sich ein Einsatz später genau nachrechnen. Was übrig bleibt, gleicht das Bild aus
    const k = Math.min(this.speed, this.drawing ? 0.3 : this.kino.take ? 1 : 99) * this.kino.pace; if (!s.question && k > 0) { this.acc += k * dt; while (this.acc >= STEP && !s.outcome && !s.question) { this.acc -= STEP; this.shade4(); s.update(STEP); this.steps++; for (const e of s.events.splice(0)) this.on(e); } }
    // auch, was Antworten und Knöpfe außerhalb der Rechenschritte auslösen (etwa das Ende des Einsatzes)
    for (const e of [...this.late.splice(0), ...s.events.splice(0)]) this.on(e); this.stage.update(s.question || !k ? 0 : dt * (this.kino.take ? this.kino.fx : Math.min(k, 3)), this.wall);
    this.stormK += ((s.storm > 0 ? Math.min(1, s.storm / 4) : s.regie.stormAt ? 0.25 : 0) - this.stormK) * Math.min(1, dt * 1.6);
    for (const m of this.marks) m.t += dt; this.marks = this.marks.filter((m) => m.t < 0.9);
    this.trailT -= dt * k; if (this.trailT <= 0) { this.trailT = 5; for (const u of [...this.own, ...s.units.filter((q) => q.side !== 'own' && this.stage.sees(q))]) { const L = this.trails.get(u.id) ?? []; if (speedOf(u) > 8) L.push({ x: u.x, y: u.y }); if (L.length > 34) L.shift(); this.trails.set(u.id, L); } }
    { const q = this.pick[0]; if (q && q.lever === 0 && q.thr < 0.05 && speedOf(q) > 25 && !s.fighting) this.once('treibt', 'steuer', `Der Antrieb ist aus. Wir treiben mit ${Math.round(speedOf(q))} Metern je Sekunde weiter. Zum Abbremsen auf die Geschwindigkeit tippen und „Bremsen“ wählen.`); }
    const lead = this.pick[0]; if (lead && lead.thr > 0.03 && k) sustain('stille', 'engine', 0.1 + lead.thr * 0.45); this.calmT = s.fighting || s.torps.length ? 0 : this.calmT + dt * Math.max(1, k); this.music(); if (k) this.hull(dt, lead);
    // Herzschlag, wenn jemand fast sicher ist, uns bemerkt zu haben
    const aw = s.foes.reduce((a, q) => Math.max(a, ...[...q.aw].filter(([id]) => !s.tracks.has(id)).map(([, v]) => v), 0), 0); this.beatT -= dt; if (aw > 0.35 && this.beatT <= 0 && k) { this.beatT = 1.15 - aw * 0.55; sfx.heartbeat(0.3 + aw * 0.6); }
    if (this.calmT > 22 && !s.hunted && this.own.some((u) => u.battle) && s.fired) this.once(`ruhe${s.losses}${Math.floor(s.t / 240)}`, 'steuer', 'Es schießt niemand mehr. In Tarnfahrt wären wir schwerer zu finden.');
    const G = this.mission.guide; if (G && this.guideI < G.length && !this.guideOff) { this.guideT += dt; if (this.guideT > 3.5 && G[this.guideI].ok(s)) { this.guideI++; this.guideT = 0; } if (s.alarms && this.guideI < 5) this.guideI = 5; }
    this.torpCam();
    // Wegpunkt erreicht oder ohne Befehl verlassen: Rad schließen, leeren Punkt wieder entfernen
    if (this.wp != null) { const w = this.own.map((u) => s.wayOf(u, this.wp!)).find((q) => q); if (this.tab === 'punkt' ? !w : true) { if (w && w.lever == null && !w.war && !w.torp && w.schlag == null) this.give('tell', this.own, this.wp, 'weg', 0); this.wp = null; if (this.tab === 'punkt') this.tab = null; } }
  }
  private creakT = 8;
  /** Rumpf: knarrt unter Schub und in Kurven, bei Schäden öfter. Mit Antrieb aus wird es still, nur das Metall knackt noch */
  private hull(dt: number, u: Unit | undefined): void {
    if (!u) return; const calm = this.calmT > 24, adrift = calm && u.thr < 0.04, hurt = 1 - u.hull / u.hullMax; this.track?.level?.(adrift ? 0.13 : this.trackKind === 'kampf' ? 0.42 : 0.36, adrift ? 5 : 3); this.creakT -= dt * (adrift ? 0.55 : 0.35 + u.thr * 0.6 + hurt * 2.2 + (u.dash > 0 ? 9 : 0)); if (this.creakT > 0) return;
    this.creakT = 7 + Math.random() * 9; const p = (Math.random() - 0.5) * 1.2; if (adrift) sfx.rumpf('knacken', 0.28 + 0.2 * Math.random(), p); else sfx.rumpf('knarren', 0.2 + 0.25 * u.thr + 0.5 * hurt, p);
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
      case 'kontakt': this.slow(); sfx.ping(); buzz(15); if (s.regie.findOf(e.id)) { this.say('funk', `Schwaches Signal im ${where}, ungefähr ${km(dist(c!, me))} entfernt. Es bewegt sich nicht.${this.told.has('fund') ? '' : ' Ein Wrack vielleicht, oder etwas, das wie eins aussehen soll. Eine Sonde würde es uns verraten.'}`); this.told.add('fund'); return; } if (u!.cls.id === 'frachter') return; if (u!.cls.id !== 'staffel') this.say('funk', `Signal im ${where}, ungefähr ${km(dist(c!, me))} entfernt. Mehr erkenne ich noch nicht.`); this.sel ??= e.id; return;
      case 'stufe': sfx.tick(); if (s.regie.findOf(e.id)) return; if (e.k === 3 && u!.cls.id !== 'staffel') { this.slow(); sfx.accept(); const k = u!.cls.id; if (k === 'koeder') { this.say('funk', 'Das war kein Schiff, nur ein Täuschkörper. Das echte Signal ist woanders.', true); return; } this.once(`typ${k}${k === 'wachboot' || k === 'wrack' || k === 'frachter' ? '' : e.id}`, 'funk', k === 'wachboot' ? 'Ein Wachboot der Hegemonie. Es sucht mit Scans. Wenn es uns bemerkt, kommen die anderen.' : k === 'wrack' ? 'Nur ein altes Wrack. Der Rumpf kühlt noch aus, daher das schwache Signal.' : k === 'frachter' ? `${u!.name}, ein Händler. Er beachtet uns nicht.` : k === 'versorger' ? `${u!.name}. Unbewaffnet, sendet aber ein sehr starkes Signal.` : `Erkannt: ${u!.name}, ${u!.cls.m} Meter. ${u!.cls.text}.`); } return;
      case 'scan': sfx.zap(1, 0); buzz(40); this.once('scan', 'funk', 'Scan ist draußen. Jetzt wissen wir, wer hier ist. Alle anderen wissen es auch.'); return;
      case 'fremdscan': this.slow(); if (e.hit != null) sfx.rumpf('scan', 0.8); else sfx.zap(0.5, 0); this.once('fremd', 'funk', `Fremder Scan aus ${heading(e.x - me.x, e.y - me.y)}. Mit kaltem Antrieb werfen wir nur ein schwaches Echo.`); return;
      case 'aufmerksam': { this.slow(); sfx.missileWarn(); buzz(60); const o = s.get(e.of)!; this.say('steuer', `${this.nam(u!)} im ${where || 'Dunkeln'} ist aufmerksam geworden. ${o.cls.id === 'frachter' ? `Verraten hat uns ${o.name}` : `Bemerkt hat man ${e.why}`}.`, true); return; }
      case 'alarm': this.slow(); sfx.alarm(); buzz(160); this.stage.hurt = 0.7; this.say('steuer', `${this.nam(u!)} hat ${e.why} bemerkt und weiß jetzt sicher, wo wir sind. ${{ heg: 'Alle Schiffe der Hegemonie kennen', xenon: 'Alle Xenon kennen', khaak: 'Der ganze Schwarm kennt', pirat: 'Kantors ganze Bande kennt' }[s.folk]} unseren Ort.`, true); return;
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
      case 'laden': if (mine) { sfx.zap(0.4, 0); return; } { const T = s.get(e.tgt); if (T?.side !== 'own' || !c || c.k < 2) return; this.slow(); sfx.missileWarn(); buzz(70); this.once('laden1', 'geschuetz', `${this.nam(u!)} lädt ${u!.cls.salvo?.xl ? 'die Drillingstürme' : 'die Bugkanonen'}. Sobald das Ziel feststeht, können wir ausweichen, oder du bündelst den Schild auf seine Seite.`, true); return; }
      case 'salve': if (mine) { sfx.thunder(); buzz(120); this.stage.shake = Math.max(this.stage.shake, 0.6); this.salvoCam(u!); } else if (c?.now) { sfx.thunder(); buzz(60); } return;
      case 'gestoert': sfx.explosion(1.8, this.pan(u!.x)); if (mine) this.say('geschuetz', `Treffer am Bug, die Ladung ist weg${this.own.length > 1 ? `, ${this.nam(u!, false)}` : ''}.`, true); else if (c && c.k >= 2) this.say('geschuetz', `${this.nam(u!)}: Ladung zusammengebrochen! Sie müssen von vorn anfangen.`, true); return;
      case 'buendeln': if (mine) { sfx.toggle(e.sec != null); buzz(15); if (e.sec != null) this.once('buend', 'maschine', 'Alle Schildenergie auf eine Seite. Dort hält er dreimal so viel aus, aber jeder Treffer zehrt an allen Schilden. Die anderen Seiten sind jetzt offen.'); } else if (e.sec != null && c && c.k >= 4) this.once(`gb${e.id}`, 'geschuetz', `${this.nam(u!)} hat den Schild auf ${['den Bug', 'die Steuerbordseite', 'das Heck', 'die Backbordseite'][e.sec]} gebündelt. Von jeder anderen Seite treffen wir den Rumpf.`); return;
      case 'kollaps': sfx.zap(1, 0); sfx.explosion(2, this.pan(u!.x)); if (mine) { buzz(200); this.stage.hurt = Math.max(this.stage.hurt, 0.6); this.say('maschine', `Schild zusammengebrochen${this.own.length > 1 ? `, ${this.nam(u!, false)}` : ''}! Alle Seiten offen. Neustart in 14 Sekunden.`, true); } else if (this.stage.sees(u!)) this.say('geschuetz', `Der Schild ${/^(Wachboot|Depot|Versorger|Zerstörer)/.test(u!.name) ? 'des Gegners' : `der ${u!.name}`} ist zusammengebrochen! 14 Sekunden lang ist der Rumpf ungeschützt.`, true); if (this.stage.sees(u!)) this.kino.offer({ prio: mine ? 1 : 3, id: u!.id, big: !mine && u!.cls.L > 280, slow: mine ? 1 : 0.6, cap: `Schild zusammengebrochen: ${u!.name}`, shots: [{ d: 2.4, at: () => ({ x: u!.x, y: u!.y, size: u!.cls.L * 1.9 }) }] }); return;
      case 'ueberrascht': sfx.thunder(); buzz(180); this.say('geschuetz', `Volltreffer! ${this.nam(u!)} hat nichts geahnt.${e.sys ? ` ${SYS4[e.sys]} ${/^T|kanonen$/.test(SYS4[e.sys]) ? 'sind' : 'ist'} ausgefallen.` : ''}${armed(u!) ? ' Bis sie kämpfen können, vergehen zwanzig Sekunden.' : ''}`, true); this.kino.offer({ prio: 4, id: u!.id, big: true, slow: 0.5, cap: `${u!.name} hat nichts geahnt${e.sys ? `. Ausgefallen: ${SYS4[e.sys]}` : ''}`, shots: [{ d: 3, at: () => ({ x: u!.x, y: u!.y, size: Math.max(260, u!.cls.L * 1.6) }) }] }); return;
      case 'ausweichen': if (mine) { sfx.boost(); buzz(40); } return;
      case 'flimmer': this.slow(); sfx.zap(0.8, 0); buzz(60); this.once('flimmer', 'steuer', 'Es flimmert hinter uns! In zwei Sekunden springt dort eine Korvette hin. Schild auf das Heck, oder herumdrehen!', true); return;
      case 'kasprung': sfx.boost(); sfx.zap(1, this.pan(e.b.x)); return;
      case 'gruss': { const K = chiefOf(u!.name), M = this.cfg.stille?.feldzug?.rivals?.[keyOf4(u!.name)]; if (K) this.say('gegner', M?.learn ? `${K.wieder} ${LESSONS[M.learn].line}` : M?.met ? K.wieder : K.hallo, false, u!.name); return; }
      case 'art': { const K = chiefOf(u!.name), H = u!.habit && HABITS[u!.habit]; if (!K || !H) return; const neu = !knowsChief(K.ship); firstTime(`kom:${K.ship}`); if (neu) { this.say('geschuetz', `Die ${K.ship} ${H.seen}. ${H.tip}`); sfx.accept(); } return; }
      case 'schildweg': if (mine) { sfx.zap(1, 0); this.say('maschine', `Schild ${['am Bug', 'an Steuerbord', 'am Heck', 'an Backbord'][e.sec]} ausgefallen${this.own.length > 1 ? `, ${this.nam(u!, false)}` : ''}. ${e.sec === 0 ? 'Zeig ihm eine andere Seite, oder bündle den Rest dorthin.' : 'Diese Seite sollte vom Gegner weg zeigen.'}`); } else if (this.stage.sees(u!)) this.once(`sw${e.id}${e.sec}`, 'geschuetz', `Ihr Schild ${['am Bug', 'an Steuerbord', 'am Heck', 'an Backbord'][e.sec]} ist weg. Jetzt treffen wir den Rumpf.`); return;
      case 'ausfall': sfx.explosion(1.6, 0); if (mine) { this.say('maschine', `${this.nam(u!)}: ${SYS4[e.sys]} ausgefallen. Trupps sind unterwegs.`, true); buzz(120); } else this.say('geschuetz', `${this.nam(u!)}: ${SYS4[e.sys]} ausgeschaltet!`, true); if (this.stage.sees(u!)) this.kino.offer({ prio: mine ? 1 : 2, id: u!.id, big: false, slow: mine ? 1 : 0.75, cap: `${u!.name}: ${SYS4[e.sys]} ausgefallen`, shots: [{ d: 2.6, at: () => { const p = u!.cls.at[e.sys], q = p ? spot(u!, (p[0] - 0.5) * 0.7, (p[1] - 0.5) * 0.7) : u!; return { x: q.x, y: q.y, size: Math.max(200, u!.cls.L * 0.95) }; } }] }); return;
      case 'abriss': sfx.explosion(1.8, this.pan(u!.x)); if (mine) this.once(`ab${e.id}${e.i}`, 'maschine', `Einer unserer Türme ist abgerissen${this.own.length > 1 ? `, ${this.nam(u!, false)}` : ''}. Der ist erst im Dock wieder zu ersetzen.`); return;
      case 'platz': this.say('steuer', `${this.nam(u!)} ist in Position.${e.left ? ` Es fehlt noch ${e.left === 1 ? 'ein Schiff' : `${e.left} Schiffe`}.` : ''}`); return;
      case 'schlag': { this.slow(); sfx.accept(); buzz(60); const T = s.get(e.tgt); this.sel = e.tgt; this.say('geschuetz', e.found ? 'Sie haben uns bemerkt. Wir schlagen sofort los!' : e.sec > 14 ? `Angriff läuft. In ${Math.round(e.sec)} Sekunden schlägt alles zugleich ein${T ? `, Ziel ist ${this.nam(T, false).replace('der ', e.ids.length ? 'der ' : '')}` : ''}.` : 'Angriff läuft.', true); return; }
      case 'punkt': if (e.torp) { if (e.miss) this.say('geschuetz', `${this.nam(u!)}: kein Torpedo gestartet. Kein Ziel in Reichweite oder keine Rohre bereit.`); } else sfx.tick(); return;
      case 'heil': if (mine) this.say('maschine', `${this.nam(u!)}: ${SYS4[e.sys]} ${/^T|kanonen$/.test(SYS4[e.sys]) ? 'arbeiten' : 'arbeitet'} wieder.`); return;
      case 'feuer': if (mine) this.once(`feu${e.id}${Math.floor(s.t / 40)}`, 'maschine', `Feuer an Bord${this.own.length > 1 ? `, ${this.nam(u!, false)}` : ''}! Es frisst am Rumpf, bis es gelöscht ist.`, true); return;
      case 'torpstart': sfx.missile(); return;
      case 'torpwarn': this.slow(); sfx.missileWarn(); buzz(90); this.once(`tw${Math.floor(s.t / 12)}`, 'steuer', `Torpedo läuft auf ${this.nam(u!, false).replace('der ', 'den ')} zu! Die Türme schießen von selbst darauf.`, true); return;
      case 'torptot': if (this.loud(e.x, e.y)) sfx.explosion(1, this.pan(e.x)); return;
      case 'boom': sfx.explosion(3, this.pan(e.x)); sfx.thunder(); buzz(140); return;
      case 'tot': { if (u!.cls.id === 'staffel') { sfx.explosion(2, 0); return; } if (u!.cls.id === 'koeder') return; sfx.explosion(4, 0); sfx.thunder(); buzz(260); if (mine) { this.lost.push(u!.name); this.say(u!.cls.id === 'frachter' ? 'tevka' : 'kerra', u!.cls.id === 'frachter' ? 'Kessel 3! Onkel, antworte!' : `Wir haben ${this.nam(u!, false).replace('der ', 'den ')} verloren.`, true); } if (this.stage.sees(u!) && u!.cls.L > 280) { const L = u!.cls.L; if (L > 440 && firstTime('wrack')) this.say('steuer', 'Das Wrack schluckt Signale und fängt Geschosse ab. Dahinter sind wir gut aufgehoben.'); this.kino.offer({ prio: 5, id: u!.id, big: true, slow: 0.7, fx: 0.9, cap: `${this.nam(u!)} bricht auseinander`, shots: [{ d: 4 + L / 500, at: () => ({ x: u!.x, y: u!.y, size: Math.max(760, L * 1.55) }), push: -0.3 }] }); } return; }
      case 'ergeben': sfx.accept(); if (u!.cls.id !== 'versorger' && u!.tag !== 'senk') this.say(u!.cls.folk === 'pirat' ? 'kantor' : 'gegner', chiefOf(u!.name)?.ergibt ?? (u!.cls.id === 'rate' ? 'Gut, gut, nicht schießen. Neunzehn Mann und ein Hund. Nehmt, was ihr tragen könnt.' : undefined) ?? `Hier ${u!.name}. Wir stellen das Feuer ein. Schiff ist nicht mehr zu halten.`, true, u!.name); else if (this.mission.id !== 'versorger') this.say('gegner', `${u!.name}: Maschinen sind aus. Wir sind unbewaffnet, stellen Sie das Feuer ein.`); return;
      case 'flucht': this.say('funk', `${this.nam(u!)} dreht ab und flieht!`, true); return; case 'weg': this.say('funk', `${this.nam(u!)} hat den Raum verlassen.`); return;
      case 'start': sfx.launch(); this.sel ??= e.id; return; case 'sprung': sfx.thunder(); sfx.boost(); return;
      case 'ende': this.slow(); this.endT = 0; this.tab = null; if (e.win) sfx.success(); return;
    }
  }
  /** Bedroht uns gerade jemand außer diesem Schiff? Dann behält die Karte das ganze Bild */
  private calm4(id: number): boolean {
    const s = this.sim, O = this.own; if (this.ptr.size || this.tab || this.arm || s.question) return false; if (O.some((u) => s.aimed(u) || u.hull < u.hullMax * 0.2) || s.torps.some((k) => k.side === 'heg' && k.seen)) return false;
    return !s.foes.some((q) => q.id !== id && armed(q) && q.mood === 'kampf' && !q.shock && O.some((u) => dist(u, q) < s.reach(q) * 1.15));
  }
  /** schwere Salve: Mündungen, Flug der Geschosse, Einschlag */
  private salvoCam(u: Unit): void {
    const s = this.sim, T = s.get(u.target), B = new Set(s.shells.filter((p) => p.from === u.id && p.pd == null).slice(-(u.cls.bow?.n ?? 6)).map((p) => p.id)), fly = (): (P2 & { size: number }) | null => { const L = s.shells.filter((p) => B.has(p.id)); return L.length ? { ...mid(L), size: 900 } : T ? { x: T.x, y: T.y, size: 900 } : null; }, near = (): boolean => { const q = fly(); return !s.shells.some((p) => B.has(p.id)) || (!!T && !!q && dist(q, T) < 900); };
    const shots: Shot[] = [{ d: 0.9, at: () => ({ x: u.x + Math.cos(u.ang) * u.cls.L * 0.4, y: u.y + Math.sin(u.ang) * u.cls.L * 0.4, size: u.cls.L * 1.3 }) }, { d: 3.4, at: fly, until: near, push: 0.05 }]; if (T && this.stage.sees(T)) shots.push({ d: 2, at: () => ({ x: T.x, y: T.y, size: Math.max(300, T.cls.L * 1.7) }) }); this.kino.offer({ prio: 3, id: T?.id ?? u.id, big: false, slow: 0.7, cap: `Schwere Salve: ${u.name}`, shots });
  }
  private filmed = new Map<number, number>();
  /** Torpedo kurz vor dem Ziel: Kamera fliegt mit */
  private torpCam(): void {
    const s = this.sim; for (const k of s.torps) { if (k.side !== 'own' || this.wall - (this.filmed.get(k.from * 1e6 + k.tgt) ?? -99) < 20) continue; const T = s.get(k.tgt); if (!T || T.dead || dist(k, T) > 1300 || !this.stage.sees(T)) continue; this.filmed.set(k.from * 1e6 + k.tgt, this.wall);
      this.kino.offer({ prio: 3, id: T.id, big: false, slow: 0.6, cap: `Torpedo auf ${T.name}`, shots: [{ d: 5, at: () => (k.gone ? { x: T.x, y: T.y, size: T.cls.L * 1.6 } : { x: k.x + Math.cos(k.ang) * 120, y: k.y + Math.sin(k.ang) * 120, size: 620 }), until: () => k.gone, push: 0 }, { d: 2.4, at: () => ({ x: T.x, y: T.y, size: Math.max(300, T.cls.L * 1.6) }) }] }); return; }
  }
  /** Nachspiel: ein, zwei Sätze der Beteiligten, danach die Auswertung des Rahmens */
  private epilogue(): void { const L = this.aborted ? [] : this.sim.outcome?.win ? this.mission.win : this.mission.lose; this.endT = -1; if (!L.length || !this.ui) { this.finish(); return; } this.outro = { L, i: 0, t: 0 }; this.playLine(); }
  private playLine(): void { const o = this.outro!; sfx.radioStatic(); this.ui!.film(`<div class="sf-brief end">${this.speech(o.L[o.i])}<div class="sf-r"><span class="dots">${o.L.map((_, k) => `<i class="${k <= o.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn primary" data-sf="film:1">${o.i < o.L.length - 1 ? 'Weiter' : 'Zur Auswertung'}</button></div></div>`); }
  private nextLine(): void { const o = this.outro; if (!o || !this.playing) return; sfx.tap(); if (++o.i < o.L.length) this.playLine(); else { this.ui?.film(null); this.finish(); } }
  private finish(): GameResult {
    if (this.res) return this.res; if (this.slot) dropWeiter(this.slot); const s = this.sim, win = !!s.outcome?.win && !this.aborted, [a, b] = this.mission.rate(s), own = s.units.filter((u) => u.side === 'own' && armed(u)), hull = own.reduce((q, u) => q + (u.dead ? 0 : u.hull / u.hullMax), 0) / (own.length || 1), st = (win ? 1 + (a ? 1 : 0) + (b ? 1 : 0) : 0) as 0 | 1 | 2 | 3, beat = s.units.filter((u) => u.side === 'heg' && (u.beaten === 'zerstört' || u.beaten === 'ergeben') && u.cls.id !== 'boje' && u.cls.id !== 'koeder'), W: Record<string, number> = { zerstoerer: 1200, fregatte: 700, korvette: 400, versorger: 300, wachboot: 150, staffel: 150, depot: 1200 };
    const br: [string, number][] = win ? [['Einsatz geschafft', 2000], ['Weitere Sterne', (st - 1) * 1000], ['Rumpf', Math.round(hull * 1000)], ['Besiegte Gegner', beat.reduce((q, u) => q + (W[u.cls.id] ?? 100), 0)], ...(s.flags.daten ? [['Bordrechner geholt', 600] as [string, number]] : []), ['Stufe', this.cfg.level * 300]] : [['Besiegte Gegner', beat.reduce((q, u) => q + Math.round((W[u.cls.id] ?? 100) / 2), 0)]];
    const names = own.map((u) => u.name).join(', '); return (this.res = { success: win, stars: st, score: Math.round(hull * 100), points: br.reduce((q, [, v]) => q + v, 0), breakdown: br, goals: [], headline: this.aborted ? 'Abgebrochen' : win ? this.mission.name : this.mission.fails[s.outcome?.how ?? ''] ?? 'Einsatz gescheitert',
      lines: [['Schiffe', names], ['Dauer', fmtTime(s.t)], ['Sicher bemerkt', s.alarms ? `${s.alarms}-mal` : 'nie'], ['Treffer', s.shots ? `${s.hits} von ${s.shots} (${Math.round((s.hits / s.shots) * 100)} %)` : 'kein Schuss'], ['Besiegt', beat.length ? beat.map((u) => u.name).join(', ') : 'niemand'], ['Verloren', this.lost.length ? this.lost.join(', ') : 'kein Schiff'], ['Scans', String(s.scans)], ...this.toWorld(), ...this.toFeldzug(st)], starRules: this.mission.stars.map((text, i) => ({ text, ok: win && (i === 0 || (i === 1 ? a : b)) })) });
  }
  /** Folgen für die echten Schiffe der Sektorkarte: einmal, mit Zeilen für die Auswertung */
  private toWorld(): [string, string][] {
    const L = this.cfg.stille?.lage, W = this.cfg.world, s = this.sim; if (!L || !W || this.settled) return []; this.settled = true; const own = s.units.filter((u) => u.side === 'own' && armed(u)), me = own[0], B = s.units.find((u) => u.tag.startsWith('ziel'))!, h = (u: Unit): number => (u.dead ? 0 : clamp(u.hull / u.hullMax, 0.05, 1));
    const how = me.dead && !s.outcome?.win ? 'verloren' : !s.outcome || this.aborted ? 'abgebrochen' : s.outcome.how === 'zerstört' ? 'zerstoert' : s.outcome.how === 'aufgegeben' ? 'aufgebracht' : s.outcome.how === 'flucht' ? 'entkommen' : 'verloren', deal = how !== 'aufgebracht' ? null : s.flags.deal === 2 ? 'frei' : W.room ? 'prise' : 'teil';
    const out = W.done({ how, hull: me.dead ? 0.05 : h(me), through: false, foe: { hull: clamp(B.hull / B.hullMax, 0.02, 1), scars: (Object.keys(B.sys) as SysId[]).filter((k) => B.sys[k]!.out), torps: B.torps }, deal, captain: deal === 'prise' ? 'steuer' : null, ally: null, paid: null, past: W.past, wings: s.units.filter((u) => u.cls.id === 'wachboot' && u.beaten && u.beaten !== 'entkommen').length }); return [...out, ...L.after(own.slice(1).map((u) => ({ hull: h(u), lost: u.dead })))];
  }
  /** Ergebnis für den Feldzug, einmal */
  private toFeldzug(stars: number): [string, string][] {
    const z = this.cfg.stille?.feldzug, s = this.sim; if (!z || this.settled) return []; this.settled = true; const own = s.units.filter((u) => u.side === 'own' && armed(u)), B = s.units.filter((u) => u.side === 'heg' && u.cls.id !== 'koeder' && (u.beaten === 'zerstört' || u.beaten === 'ergeben')); for (const b of B) { const k = s.get(b.lastBy); (k && k.side === 'own' && own.includes(k) ? k : own.find((u) => !u.dead))?.kills.push(`${b.cls.id}|${b.name}`); }
    return z.done({ win: !!s.outcome?.win && !this.aborted, how: s.outcome?.how ?? 'abgebrochen', stars, alarms: s.alarms, time: s.t, ships: this.state4(), beaten: B.map((b) => ({ cls: b.cls.id, name: b.name, how: b.beaten })), flags: { ...s.flags }, saved: !!s.flags.gerettet, met: s.units.filter((u) => u.habit && u.greeted).map((u) => ({ ship: keyOf4(u.name), cls: u.cls.id, state: u.beaten === 'zerstört' ? 'zerstört' as const : u.beaten === 'ergeben' ? 'ergeben' as const : 'frei' as const, learn: u.felt.sneak ? 'wache' as const : u.felt.torp > u.taken * 0.35 ? 'abwehr' as const : u.felt.rear > u.taken * 0.3 ? 'heck' as const : undefined })) });
  }
  private settled = false;
  result(): GameResult | null { return this.res; }
  abort(): GameResult { this.aborted = true; const r = this.finish(); if (this.cfg.world) r.headline = 'Abgedreht'; return r; }

  // ---------- Bild ----------

  private camera(dt: number): void {
    const s = this.sim, F = this.kino.full ? this.kino.take : null, k = (r: number): number => 1 - Math.exp(-dt * r), free = Math.min(this.w, this.h - this.topBar - this.lowH);
    if (!this.started) { const c = mid(this.own), g = (0.5 * Math.min(this.w, this.h)) / Math.max(...this.own.map((u) => u.cls.L)) * (this.own.length > 1 ? 0.55 : 0.8), a = this.wall * 0.05; this.cx += (c.x + Math.cos(a) * 160 - this.cx) * k(2); this.cy += (c.y + (this.h * 0.16) / this.z + Math.sin(a) * 120 - this.cy) * k(2); this.z += (g * (1 - 0.25 * Math.min(1, this.page / 3)) - this.z) * k(1.2); return; }
    if (F) { this.back ??= { x: this.cx, y: this.cy, z: this.z }; this.cx += (F.x - this.cx) * k(5); this.cy += (F.y - this.cy) * k(5); this.z *= Math.exp(Math.log(Math.min(this.w, this.h * 0.8) / F.size / this.z) * k(3.4)); return; }
    if (this.drawing) return; // die Karte steht still, solange gezeichnet wird
    // nach einem Kameramoment zurück zum vorigen Ausschnitt
    const Q = this.back; if (Q && !this.auto) { this.cx += (Q.x - this.cx) * k(5); this.cy += (Q.y - this.cy) * k(5); this.z *= Math.exp(Math.log(Q.z / this.z) * k(5)); if (Math.abs(Q.x - this.cx) * this.z < 2 && Math.abs(Math.log(Q.z / this.z)) < 0.01) this.back = null; return; } this.back = null;
    if (this.auto) {
      const P = this.pick, T = P.map((u) => s.get(u.target)).find((q) => q && !q.dead && !q.beaten && !q.gone), c = T ? s.contacts.get(T.id) : null, L: P2[] = [...P, ...(c ? [c] : [])], x0 = Math.min(...L.map((q) => q.x)), x1 = Math.max(...L.map((q) => q.x)), y0 = Math.min(...L.map((q) => q.y)), y1 = Math.max(...L.map((q) => q.y)), pad = 850 + Math.max(...P.map((u) => u.cls.L), T?.cls.L ?? 0), fit = clamp(Math.min(this.w / (x1 - x0 + pad), (this.h - this.topBar - this.lowH) / (y1 - y0 + pad)), this.zMin, 0.3), base = free / 11500, z = this.zUser || (L.length > 1 ? Math.min(fit, 0.2) : base);
      if (L.length) { this.cx += ((x0 + x1) / 2 - this.cx) * k(2.4); this.cy += ((y0 + y1) / 2 - this.cy) * k(2.4); } this.z *= Math.exp(Math.log(z / this.z) * k(2.6));
    } else if (this.zUser) this.z *= Math.exp(Math.log(this.zUser / this.z) * k(9));
  }
  private view(dpr: number): View { return { x: this.cx, y: this.cy, z: this.z * dpr, mx: (this.w / 2 + this.shakeX) * dpr, my: (this.midY + this.shakeY) * dpr }; }
  private dpr = 1; private ready = false;
  private scene(): void {
    if (!this.gl || !this.root) return; if (!this.ready) this.ready = this.gl.setRocks(ROCKS.map((n) => projectileSprite(n))) && warm(this.sim, this.gl); const V = this.view(this.dpr), sel = new Set(this.sel == null ? [] : [this.sel]), T = this.kino.take, win = this.started && T && !T.full ? this.ui?.kinoRect(this.root) : null, r = this.started && !win && !this.kino.full ? this.ui?.scopeRect(this.root) : null, u = this.sim.get(this.sel), c = this.sel == null ? null : this.sim.contacts.get(this.sel), q = this.dpr / hudScale(), S: Omit<Scope, 'items'>[] = [];
    if (r && u && c) { const see = this.stage.sees(u), x = see ? u.x : c.x, y = see ? u.y : c.y, size = Math.max(u.cls.L, 260), bad = u.dead ? 0.08 : c.k < 2 ? 1 : !c.now ? 0.8 : c.k < 3 ? 0.62 : c.k < 4 ? 0.26 : 0.07, w = r.w * q, h = r.h * q; S.push({ x: r.x * q, y: r.y * q, w, h, bad, v: { x: x + (c.k < 2 ? Math.sin(this.wall * 1.7) * 60 : 0), y, z: (Math.min(w, h * 1.25) * 0.86) / size, mx: w / 2, my: h / 2 } }); }
    if (win && T) { const w = win.w * q, h = win.h * q, sh = this.stage.shake * 5 * this.dpr; S.push({ x: win.x * q, y: win.y * q, w, h, bad: 0, film: true, v: { x: T.x, y: T.y, z: Math.min(w, h * 1.35) / T.size, mx: w / 2 + (Math.random() - 0.5) * sh, my: h / 2 + (Math.random() - 0.5) * sh } }); }
    // Einzelheiten (Türme) richten sich nach der nächsten der Kameras
    const items = this.stage.build({ ...V, z: Math.max(V.z, ...S.map((k) => k.v.z)) }, sel);
    this.gl.render(Math.round(this.w * this.dpr), Math.round(this.h * this.dpr), V, { t: this.wall, items, under: this.stage.under, over: this.stage.over, lights: this.stage.lights, hurt: Math.max(this.stage.hurt, this.sim.tracks.size && this.sim.hunted ? 0.1 : 0), shake: this.stage.shake, flash: this.stage.flash, see: this.reachable(), storm: this.stormK }, S.map((k) => ({ ...k, items })));
  }
  private stormK = 0;
  private fan = new Float32Array(3 * 9 * 200 * 6); private seeK = 0;
  /** Bereich, den unsere Empfänger gerade erreichen, als Dreiecke für die Grafikkarte: Fächer um jedes Schiff und jede Sonde, Rand weich */
  private reachable(): { a: Float32Array; n: number; m: number; k: number } | null {
    const s = this.sim; this.seeK += ((this.started && !this.outro && !this.kino.full ? 1 : 0) - this.seeK) * 0.06; if (this.seeK < 0.02) return null; const E: [P2, number][] = [...this.own.filter((u) => u.cls.ear).map((u): [P2, number] => [u, s.listenR(u)]), ...s.probes.map((p): [P2, number] => [p, 9300 * (s.storm > 0 ? 0.6 : 1)])], N = 200; if (!E.length) return null;
    const M = 60, need = E.length * (N + M) * 27; if (this.fan.length < need) this.fan = new Float32Array(need); const A = this.fan; let i = 0; const put = (x: number, y: number, v: number): void => { A[i++] = x; A[i++] = y; A[i++] = v; };
    for (const [p, R] of E) { const L = s.area(p, R, N); for (let j = 0; j < N; j++) { const a = L[j], b = L[(j + 1) % N], f = (q: P2): number => { const d = dist(q, p); return d < 1 ? 0 : 1 - Math.min(0.2, 700 / d); }, fa = f(a), fb = f(b), ax = p.x + (a.x - p.x) * fa, ay = p.y + (a.y - p.y) * fa, bx = p.x + (b.x - p.x) * fb, by = p.y + (b.y - p.y) * fb; put(p.x, p.y, 1); put(ax, ay, 1); put(bx, by, 1); put(ax, ay, 1); put(a.x, a.y, 0); put(b.x, b.y, 0); put(ax, ay, 1); put(b.x, b.y, 0); put(bx, by, 1); } }
    const n = i / 3; for (const [p, R] of E) for (let j = 0; j < M; j++) { const a = (j / M) * 6.28318, b = ((j + 1) / M) * 6.28318; const q = (g: number, d: number, v: number): void => put(p.x + Math.cos(g) * d, p.y + Math.sin(g) * d, v), r = R * (1 - Math.min(0.2, 700 / R)); put(p.x, p.y, 1); q(a, r, 1); q(b, r, 1); q(a, r, 1); q(a, R, 0); q(b, R, 0); q(a, r, 1); q(b, R, 0); q(b, r, 1); }
    return { a: A, n, m: i / 3 - n, k: this.seeK };
  }
  /** Stand vor dem letzten Rechenschritt: Das Bild liegt immer zwischen zwei Schritten, sonst ruckelten Schiffe und Zeitlupe */
  private was = new Map<object, [number, number, number]>();
  private shade4(): void { const s = this.sim, W = this.was; W.clear(); for (const u of s.units) { W.set(u, [u.x, u.y, u.ang]); for (const m of u.mounts) W.set(m, [m.ang, 0, 0]); } for (const c of s.contacts.values()) W.set(c, [c.x, c.y, c.ang]); for (const k of s.torps) W.set(k, [k.x, k.y, k.ang]); for (const p of s.shells) W.set(p, [p.x, p.y, 0]); for (const w of s.waves) W.set(w, [w.r, 0, 0]); for (const p of s.probes) W.set(p, [p.x, p.y, 0]); for (const z of s.zones) if (z.vx || z.vy) W.set(z, [z.x, z.y, 0]); }
  /** Orte zwischen dem vorigen und dem jetzigen Schritt einsetzen, zeichnen, genaue Werte wiederherstellen */
  private between(f: () => void): void {
    const s = this.sim, k = clamp(this.acc / STEP, 0, 1), R: (() => void)[] = []; if (this.was.size && k < 1) { const put = (q: { x: number; y: number; ang?: number }): void => { const w = this.was.get(q); if (!w || Math.hypot(q.x - w[0], q.y - w[1]) > 400) return; const { x, y, ang } = q; q.x = w[0] + (x - w[0]) * k; q.y = w[1] + (y - w[1]) * k; if (ang != null) q.ang = w[2] + Math.atan2(Math.sin(ang - w[2]), Math.cos(ang - w[2])) * k; R.push(() => { q.x = x; q.y = y; if (ang != null) q.ang = ang; }); }; for (const u of s.units) { put(u); for (const m of u.mounts) { const w = this.was.get(m), a = m.ang; if (w && a !== w[0]) { m.ang = w[0] + Math.atan2(Math.sin(a - w[0]), Math.cos(a - w[0])) * k; R.push(() => { m.ang = a; }); } } } for (const c of s.contacts.values()) put(c); for (const t of s.torps) put(t); for (const p of s.shells) put(p); for (const p of s.probes) put(p); for (const z of s.zones) put(z); for (const w of s.waves) { const o = this.was.get(w), r = w.r; if (o) { w.r = o[0] + (r - o[0]) * k; R.push(() => { w.r = r; }); } } }
    try { f(); } finally { for (const r of R) r(); }
  }
  draw(ctx: CanvasRenderingContext2D, now: number): void {
    const dt = this.lastDraw ? Math.min(0.05, (now - this.lastDraw) / 1000) : 0.016; this.lastDraw = now; this.wall += dt; const m = ctx.getTransform(); this.dpr = m.a || 1; if (this.load) this.loading(); if (!this.playing && !this.res) this.stage.update(this.started ? 0 : dt, this.wall); if (this.review?.busy) return;
    this.finger(dt); this.between(() => { this.camera(dt); const sh = this.stage.shake * 9; this.shakeX = (Math.random() - 0.5) * sh; this.shakeY = (Math.random() - 0.5) * sh; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
      this.revive(); if (this.gl?.ok) this.scene(); else this.flat(ctx); if (this.started && !this.res && !this.outro) { this.overlay(ctx); const L = this.root && this.gl?.ok && !this.kino.full ? [this.kino.take ? this.ui?.kinoRect(this.root) : this.ui?.scopeRect(this.root)] : [], k = hudScale(); for (const r of L) if (r) ctx.clearRect(r.x / k, r.y / k, r.w / k, r.h / k); }
      const T = this.kino.take; if (this.ui && this.started) this.ui.update({ s: this.sim, pick: this.pick, all: this.own.length > 1 && this.own.every((u) => this.picked.has(u.id)), sel: this.sel, tab: this.tab, wp: this.wp, prey: this.tab === 'punkt' ? this.prey() ?? null : null, kino: T && !this.res && !this.outro ? { full: T.full, cap: T.cap } : null, speed: this.speed, arm: this.arm, radio: this.radio && { who: this.radio.who, from: this.radio.from, text: this.radio.parts[this.radio.i], hot: this.radio.hot }, log: this.log, guide: this.mission.guide && !this.guideOff ? this.mission.guide[this.guideI]?.text ?? null : null, follow: this.auto, paused: !this.playing }); this.ui?.el.classList.toggle('off', !this.started || !!this.res); });
  }
  /** Ersatz ohne WebGL: schlichte Karte mit Schiffsbildern */
  private flat(c: CanvasRenderingContext2D): void {
    c.fillStyle = '#05080e'; c.fillRect(0, 0, this.w, this.h); for (const z of this.sim.zones) { const [x, y] = this.toScr(z.x, z.y); c.fillStyle = z.kind === 'mond' ? '#3a3733' : z.kind === 'feld' ? 'rgba(120,110,95,0.25)' : 'rgba(90,140,220,0.2)'; c.beginPath(); c.arc(x, y, z.r * this.z, 0, 7); c.fill(); }
    for (const it of this.stage.build(this.view(1), new Set())) { const [x, y] = this.toScr(it.x, it.y), s = Math.max(it.size * this.z, it.small ? 2 : 20); c.save(); c.globalAlpha = it.alpha ?? 1; c.translate(x, y); c.rotate(it.a + Math.PI / 2); c.drawImage(it.img, -s / 2 - (it.piv?.[0] ?? 0) * s, -s / 2 - (it.piv?.[1] ?? 0) * s, s, s); c.restore(); } c.fillStyle = '#ffd08a'; for (const p of this.sim.shells) { const [x, y] = this.toScr(p.x, p.y); c.fillRect(x - 1.5, y - 1.5, 3, 3); }
  }
  private overlay(c: CanvasRenderingContext2D): void {
    const s = this.sim, z = this.z, t = this.wall, P = this.pick, S = (q: P2): [number, number] => this.toScr(q.x, q.y); c.lineCap = 'round'; c.lineJoin = 'round'; c.textBaseline = 'middle'; if (this.kino.full) return;
    // Beschriftungen weichen einander aus; findet sich kein Platz, fällt die spätere weg
    const boxes: [number, number, number, number][] = [], label = (x: number, y0: number, a: string, b: string, col: string, al: CanvasTextAlign = 'left'): void => { c.textAlign = al; c.font = `600 11px ${FONT}`; const w = Math.max(c.measureText(a).width, b ? b.length * 4.8 : 0) + 6, h = b ? 25 : 13, over = Math.max(0, (al === 'center' ? x + w / 2 : al === 'right' ? x : x + w) - this.w + 3); x -= over; if (over > 10) y0 -= 20; const x0 = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x; let y = NaN; for (const d of [0, 14, -14, 27, -27]) { const t = y0 + d - 7; if (boxes.every(([p, q, r, v]) => x0 > r || x0 + w < p || t > v || t + h < q)) { y = y0 + d; boxes.push([x0, t, x0 + w, t + h]); break; } } if (Number.isNaN(y)) return; c.lineWidth = 3; c.strokeStyle = 'rgba(2,6,10,0.75)'; c.strokeText(a, x, y); c.fillStyle = col; c.fillText(a, x, y); if (b) { c.font = `500 9.5px ${FONT}`; c.strokeText(b, x, y + 12); c.fillStyle = 'rgba(200,220,224,0.82)'; c.fillText(b, x, y + 12); } };
    // Fahrspuren
    for (const [id, L] of this.trails) { const u = s.get(id); if (!u || u.gone || L.length < 2) continue; const col = u.side === 'own' ? TEAL : u.side === 'heg' ? RED : GREY; for (let i = 1; i < L.length; i++) { const [a, b] = S(L[i - 1]), [d, e] = S(L[i]); c.strokeStyle = rgba(col, (0.3 * i) / L.length); c.lineWidth = 1.1; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); } }
    // Rand des Raums, wenn man weit herausgeht
    { const [x0, y0] = S({ x: -s.H, y: -s.H }), [x1, y1] = S({ x: s.H, y: s.H }); c.strokeStyle = 'rgba(143,216,255,0.13)'; c.lineWidth = 1; c.setLineDash([3, 9]); c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.setLineDash([]); }
    // Felder und Wolken treiben: kurzer Pfeil in der Mitte, solange man die Karte überblickt
    if (z < 0.07) for (const q of s.zones) { const v = Math.hypot(q.vx, q.vy); if (v < 1 || q.r * z < 26) continue; const [x, y] = S(q), g = Math.atan2(q.vy, q.vx), l = 9 + v * 0.9, dx = Math.cos(g), dy = Math.sin(g); c.strokeStyle = 'rgba(200,220,224,0.34)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x - dx * l, y - dy * l); c.lineTo(x + dx * l, y + dy * l); c.lineTo(x + dx * (l - 6) - dy * 4.5, y + dy * (l - 6) + dx * 4.5); c.moveTo(x + dx * l, y + dy * l); c.lineTo(x + dx * (l - 6) + dy * 4.5, y + dy * (l - 6) - dx * 4.5); c.stroke(); }
    // Umrisse der Gruppe sind miteinander verbunden: Gezeichnet wird nur der äußere Rand aller Schiffe zusammen
    const G = this.own.filter((u) => armed(u) || this.picked.has(u.id) || u.cls.id === 'frachter'); if (z < 0.12) this.rim(c, G.filter((u) => u.cls.ear).map((u) => { const R = s.listenR(u); return { p: u, R, A: s.area(u, R, 160), col: ICE, al: 0.17 }; }), 0, []);
    { const L = G.map((u) => { const R = s.seenR(u), noted = s.tracks.has(u.id) && s.t - s.tracks.get(u.id)!.t < 6, near = s.foes.some((q) => q.cls.ear && s.way(q, u) < R * q.cls.ear * 1.35 && (s.contacts.get(q.id)?.k ?? 0) >= 1); return { p: u, R, A: s.area(u, R, 160), col: noted ? RED : near ? AMBER : TEAL, al: 0.72, noted }; }).filter((q) => q.R * z > 8 && q.R * z < 3000), lead = P[0], me = L.find((q) => q.p === lead); const [top, low] = this.rim(c, L, 0.05, [10, 6]); if (me && lead) { const up = top && top[1] - 9 > this.topBar + 34 ? top : null, q = up ?? (low && low[1] + 11 < this.h - this.lowH - 30 ? low : null), hot = L.some((k) => k.noted); if (q) label(clamp(q[0], 70, this.w - 70), q[1] + (up ? -9 : 11), hot ? 'Sie kennen euren Ort' : s.veiled(lead) ? 'im Signal des Händlers versteckt' : `bemerkbar bis ${km(s.mean(lead, me.R))}`, '', hot ? '#ff9aa4' : me.col, 'center'); } }
    // Waffenreichweite im Gefecht oder mit einem Gegner als Ziel, ebenfalls verbunden
    const foe = s.get(this.sel)?.side === 'heg' || P.some((u) => u.battle); if (foe) this.rim(c, P.filter(armed).map((u) => { const R = s.reach(u); return { p: u, R, A: Array.from({ length: 90 }, (_, i) => ({ x: u.x + Math.cos(i * 0.069813) * R, y: u.y + Math.sin(i * 0.069813) * R })), col: '#ff9a5a', al: 0.3 }; }), 0, [2, 6]);
    for (const u of P) { const B = u.cls.bow; if (!B || !u.use.bug || !u.battle || z >= 0.16) continue; const [x, y] = S(u), q = B.range * z, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,154,90,0)'); g.addColorStop(1, 'rgba(255,154,90,0.12)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.arc(x, y, q, u.ang - B.arc, u.ang + B.arc); c.closePath(); c.fill(); }
    // Kurs und Strecke
    for (const u of this.own) { if (!u.to) continue; const L = [u, u.to, ...u.route], on = this.picked.has(u.id), F = P[0], mit = u !== F && on && !!F?.to && dist(u.to, F.to) < 5200; c.strokeStyle = rgba(TEAL, mit ? 0.2 : on ? 0.8 : 0.32); c.lineWidth = on && !mit ? 1.6 : 1; c.setLineDash([7, 6]); c.lineDashOffset = -t * 16; c.beginPath(); L.forEach((q, i) => { const [x, y] = S(q); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); c.setLineDash([]); if (mit) continue; const e = L[L.length - 1], [x, y] = S(e); c.strokeStyle = rgba(TEAL, on ? 0.95 : 0.4); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 7, 0, 7); c.moveTo(x - 11, y); c.lineTo(x - 4, y); c.moveTo(x + 4, y); c.lineTo(x + 11, y); c.moveTo(x, y - 11); c.lineTo(x, y - 4); c.moveTo(x, y + 4); c.lineTo(x, y + 11); c.stroke(); if (on && u === P[0]) { let d = 0; for (let i = 1; i < L.length; i++) d += dist(L[i - 1], L[i]); const T = this.times(u); if (u.to.n == null || L.length > 2 || u.route.length) label(x + 14, y - 5, T.length && Number.isFinite(T[T.length - 1]) ? fmtTime(T[T.length - 1]) : 'Antrieb ist aus', km(d), TEAL); } if (on) this.wayMarks(c, S, u, label, u === P[0]); }
    for (const u of this.own) if (u.post != null || (u.due && u.due.gun < 1e9)) { const [x, y] = S(u), r = Math.max(20, u.cls.L * z * 0.6 + 12); c.strokeStyle = rgba(AMBER, 0.55 + 0.4 * Math.sin(t * 4)); c.lineWidth = 1.6; c.setLineDash([4, 5]); c.lineDashOffset = -t * 14; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]); label(x, y - r - 10, u.due ? `greift an in ${Math.max(0, Math.ceil(u.due.gun - s.t))} s` : 'in Position, wartet', '', AMBER, 'center'); }
    // ohne Kurs und Schub: Linie zeigt, wohin das Schiff treibt, mit einer Marke alle dreißig Sekunden
    for (const u of this.own) { const v = speedOf(u); if (u.to || v < 4 || u.lever > 0 || u.man !== 'kurs' || !this.picked.has(u.id)) continue; const [x, y] = S(u), n = 4, e = S({ x: u.x + u.vx * 30 * n, y: u.y + u.vy * 30 * n }), g = c.createLinearGradient(x, y, e[0], e[1]); g.addColorStop(0, rgba(AMBER, 0.85)); g.addColorStop(1, rgba(AMBER, 0)); c.strokeStyle = g; c.lineWidth = 1.5; c.setLineDash([2, 5]); c.beginPath(); c.moveTo(x, y); c.lineTo(...e); c.stroke(); c.setLineDash([]); const a = Math.atan2(u.vy, u.vx) + Math.PI / 2; for (let i = 1; i < n; i++) { const [px, py] = S({ x: u.x + u.vx * 30 * i, y: u.y + u.vy * 30 * i }); c.strokeStyle = rgba(AMBER, 0.8 * (1 - i / n)); c.beginPath(); c.moveTo(px - Math.cos(a) * 5, py - Math.sin(a) * 5); c.lineTo(px + Math.cos(a) * 5, py + Math.sin(a) * 5); c.stroke(); } }
    this.salvos(c, S, label); this.routes(c, S);
    if (this.hold) { const q = this.ptr.get(this.hold.id), k = (performance.now() - this.hold.t - 110) / (HOLD - 110); if (q && k > 0) { c.strokeStyle = rgba(TEAL, 0.85); c.lineWidth = 3; c.beginPath(); c.arc(q.x, q.y, 34, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, k)); c.stroke(); } }
    if (this.drawing) this.sketch(c, S);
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
  /** Fahrzeit (s) bis zu jedem Punkt der Strecke, mit den Fahrstufen, die unterwegs befohlen sind */
  private times(u: Unit): number[] { return this.sim.eta(u); }
  /** Route, die gerade gezeichnet wird: Linie, Finger, Länge und ungefähre Fahrzeit */
  private sketch(c: CanvasRenderingContext2D, S: (q: P2) => [number, number]): void {
    const u = this.pick[0], f = [...this.ptr.values()][0]; if (!u || !f) return; const E = this.more ? this.sim.legs(u).pop() ?? u : u, L = [E, ...(this.from != null ? this.line.slice(1) : this.line), this.toMap(f.x, f.y)]; for (const [w, a] of [[9, 0.16], [2.6, 1]]) { c.strokeStyle = rgba(TEAL, a); c.lineWidth = w; c.beginPath(); L.forEach((q, i) => { const [x, y] = S(q); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); }
    c.strokeStyle = rgba(TEAL, 0.7); c.lineWidth = 2; c.beginPath(); c.arc(f.x, f.y, 34, 0, 7); c.stroke(); const m = lengthOf(L), v = Math.min(this.sim.vmax(u), u.pace) * [0.32, 0.32, 0.62, 1][u.lever], T = `${km(m)}  ·  ${fmtTime(m / Math.max(1, v))}`; c.font = `600 13px ${FONT}`; c.textAlign = 'center'; const x = clamp(f.x, 62, this.w - 62), y = f.y - 52 < this.topBar + 20 ? f.y + 54 : f.y - 52; c.lineWidth = 4; c.strokeStyle = 'rgba(2,6,10,0.8)'; c.strokeText(T, x, y); c.fillStyle = '#e8fffa'; c.fillText(T, x, y);
  }
  /** Wegpunkte mit Befehlen: kleine Raute, was dort geschieht und wann */
  private wayMarks(c: CanvasRenderingContext2D, S: (q: P2) => [number, number], u: Unit, label: (x: number, y: number, a: string, b: string, col: string, al?: CanvasTextAlign) => void, lead: boolean): void {
    const L = this.sim.legs(u), T = lead ? this.times(u) : []; L.forEach((w: Way, i) => { if (w.n == null) return; const [x, y] = S(w), hot = w.schlag != null, col = hot ? AMBER : TEAL, on = this.tab === 'punkt' && this.wp === w.n, r = on ? 9 + Math.sin(this.wall * 6) : 7; c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = on ? rgba(col, 0.55) : 'rgba(3,10,15,0.85)'; c.strokeStyle = rgba(col, 0.95); c.lineWidth = on ? 2.4 : 1.6; c.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); c.strokeRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); c.restore(); if (hot) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fillStyle = AMBER; c.fill(); }
      if (!lead) return; const W = [...(w.lever != null ? [['Antrieb aus', 'Schleichen', 'Halbe Fahrt', 'Volle Fahrt'][w.lever]] : []), ...(w.war ? ['klar zum Gefecht'] : []), ...(w.torp ? ['Torpedos'] : []), ...(hot ? ['losschlagen'] : [])]; label(x + 14, y - 5, W.length ? W.join(', ') : 'Wegpunkt', Number.isFinite(T[i]) ? `in ${fmtTime(T[i])}` : '', col); });
  }
  /** angekündigte Salven: rote Schussbahn und Zielgebiet der Hegemonie, eigener Ladestand */
  private salvos(c: CanvasRenderingContext2D, S: (q: P2) => [number, number], label: (x: number, y: number, a: string, b: string, col: string, al?: CanvasTextAlign) => void): void {
    const s = this.sim, z = this.z; for (const q of s.units) {
      const C = q.charge; if (!C || q.dead) continue; const left = Math.max(0, C.max - C.t), k = Math.min(1, C.t / C.max);
      if (q.side === 'own') { const [x, y] = S(q), R = Math.max(13, q.cls.L * z * 0.56 + 5) + 9; c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); c.stroke(); c.strokeStyle = '#ffb070'; c.lineWidth = 2.6; c.stroke(); continue; }
      const K = s.contacts.get(q.id), T = s.get(q.target); if (!K || K.k < 2 || !K.now || T?.side !== 'own') continue; const [x, y] = S(K);
      if (!C.at) { const [a, b] = S(T); c.strokeStyle = rgba(RED, 0.35 + 0.2 * Math.sin(this.wall * 10)); c.lineWidth = 1.2; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(a, b, 26, 0, 6.283 * (C.t / (C.max * 0.4))); c.stroke(); continue; }
      const [a, b] = S(C.at), d = Math.hypot(a - x, b - y) || 1, R = Math.max(16, clamp(dist(K, C.at) * 0.05, 170, 420) * z), nx = (-(b - y) / d) * R, ny = ((a - x) / d) * R, p = 0.5 + 0.5 * Math.sin(this.wall * (6 + 12 * k)), g = c.createLinearGradient(x, y, a, b); g.addColorStop(0, rgba(RED, 0.02)); g.addColorStop(1, rgba(RED, 0.12 + 0.1 * p)); c.fillStyle = g; c.beginPath(); c.moveTo(x + nx * 0.25, y + ny * 0.25); c.lineTo(a + nx, b + ny); c.lineTo(a - nx, b - ny); c.lineTo(x - nx * 0.25, y - ny * 0.25); c.closePath(); c.fill(); c.strokeStyle = rgba(RED, 0.45); c.lineWidth = 1; c.beginPath(); c.moveTo(x + nx * 0.25, y + ny * 0.25); c.lineTo(a + nx, b + ny); c.moveTo(x - nx * 0.25, y - ny * 0.25); c.lineTo(a - nx, b - ny); c.stroke();
      c.fillStyle = rgba(RED, 0.1 + 0.12 * p); c.beginPath(); c.arc(a, b, R, 0, 7); c.fill(); c.strokeStyle = rgba(RED, 0.95); c.lineWidth = 2; c.stroke(); c.lineWidth = 3.5; c.beginPath(); c.arc(a, b, R + 6, -Math.PI / 2, -Math.PI / 2 + 6.283 * (left / (C.max * 0.6))); c.stroke(); for (let i = 0; i < 4; i++) { const w = i * 1.5708; c.lineWidth = 1.5; c.beginPath(); c.moveTo(a + Math.cos(w) * (R - 7), b + Math.sin(w) * (R - 7)); c.lineTo(a + Math.cos(w) * (R + 3), b + Math.sin(w) * (R + 3)); c.stroke(); } label(a, b - R - 18, left > 0.1 ? `Salve in ${Math.ceil(left)} s` : 'Salve!', '', '#ff9aa4', 'center');
    }
  }
  /** abgefangene Strecken mit Ankunftszeiten, horchende Schiffe und die Arbeit an einer Fundstelle */
  private routes(c: CanvasRenderingContext2D, S: (q: P2) => [number, number]): void {
    const s = this.sim, R = s.regie, t = this.wall; for (const id of R.intel.keys()) {
      const q = s.get(id); if (!q || q.beaten || q.dead) continue; const on = q.mood === 'runde' || q.mood === 'faehrt', L = q.mood === 'faehrt' || q.role === 'faehrt' ? [q.to, ...q.loop.slice(q.leg + 1)].filter((p): p is P2 => !!p) : [...q.loop.slice(q.leg), ...q.loop.slice(0, q.leg)]; if (!L.length) continue; const a = on ? (this.sel === id ? 0.75 : 0.42) : 0.14; c.strokeStyle = rgba(ICE, a); c.lineWidth = 1.3; c.setLineDash([2, 6]); c.lineDashOffset = -t * 9; c.beginPath(); const k = s.contacts.get(id), P: P2[] = [k ?? q, ...L]; P.forEach((p, i) => { const [x, y] = S(p); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); if (q.role === 'runde') { const [x, y] = S(L[0]); c.lineTo(x, y); } c.stroke(); c.setLineDash([]); if (!on) continue;
      // Ankunftszeiten an den Wendepunkten
      const v = Math.max(20, s.vmax(q) * [0.62, 0.32, 0.62, 1][q.lever]); let d = 0; c.font = `600 10px ${FONT}`; c.textAlign = 'center'; for (let i = 1; i < P.length; i++) { d += dist(P[i - 1], P[i]); const [x, y] = S(P[i]); c.fillStyle = rgba(ICE, a); c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); if (y > this.h - this.lowH - 4) continue; const T = fmtTime(d / v); c.lineWidth = 3; c.strokeStyle = 'rgba(2,6,10,0.7)'; c.strokeText(T, x, y - 11); c.fillStyle = rgba('#d6f0ff', Math.min(1, a + 0.35)); c.fillText(T, x, y - 11); }
    }
    const K = R.keen, q = K && s.get(K.id), kc = q && s.contacts.get(q.id); if (K && q && kc) { const [x, y] = S(kc), go = s.t > K.from, l = go ? K.to - s.t : K.from - s.t; for (let i = 0; i < 3; i++) { const p = 1 - ((t * 0.5 + i / 3) % 1); c.strokeStyle = rgba(go ? RED : AMBER, (1 - p) * 0.8); c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, 18 + p * 60, 0, 7); c.stroke(); } c.font = `600 11px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(2,6,10,0.75)'; const T = go ? `sucht noch ${Math.ceil(l)} s` : `sucht gleich: ${Math.ceil(l)} s`; c.strokeText(T, x, y + 40); c.fillStyle = go ? '#ff9aa4' : AMBER; c.fillText(T, x, y + 40); }
    const W = R.work, f = W && s.get(W.find.id); if (W && f) { const [x, y] = S(f), r = 1900 * this.z, k = W.t / W.max; c.strokeStyle = rgba(W.far ? AMBER : TEAL, 0.55); c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 24, 0, 7); c.stroke(); c.strokeStyle = W.far ? AMBER : TEAL; c.lineWidth = 3.4; c.beginPath(); c.arc(x, y, 24, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); c.stroke(); }
  }
  /** Pfeil am Bildrand für etwas, das gerade nicht im Bild ist */
  private edge(c: CanvasRenderingContext2D, x: number, y: number, col: string, text: string): void { const x0 = 16, y0 = this.topBar + 22, x1 = this.w - 16, y1 = this.h - this.lowH - 14; if (x > x0 - 6 && x < x1 + 6 && y > y0 - 10 && y < y1 + 10) return; const mx = this.w / 2, my = this.midY, a = Math.atan2(y - my, x - mx), k = Math.min(Math.abs(((Math.cos(a) > 0 ? x1 : x0) - mx) / (Math.cos(a) || 1e-6)), Math.abs(((Math.sin(a) > 0 ? y1 : y0) - my) / (Math.sin(a) || 1e-6))), K = this.ui?.card, q = hudScale(); let px = mx + Math.cos(a) * k, py = my + Math.sin(a) * k; if (K && px > K.x / q - 8 && py < K.y / q + 8) { if (K.y / q - py < px - K.x / q) py = K.y / q + 16; else px = K.x / q - 16; } c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = rgba(col, 0.9); c.beginPath(); c.moveTo(8, 0); c.lineTo(-5, -6); c.lineTo(-2, 0); c.lineTo(-5, 6); c.closePath(); c.fill(); c.restore(); c.font = `600 9px ${FONT}`; c.textAlign = px > this.w - 60 ? 'right' : px < 60 ? 'left' : 'center'; c.fillStyle = rgba(col, 0.9); c.fillText(text, px + (px > this.w - 60 ? -12 : px < 60 ? 12 : 0), py + (py > my ? -13 : 13)); }
  private contact(c: CanvasRenderingContext2D, k: Contact, label: (x: number, y: number, a: string, b: string, col: string, al?: CanvasTextAlign) => void): void {
    const s = this.sim, u = s.get(k.id); if (!u || u.gone) return; const [x, y] = this.toScr(k.x, k.y), z = this.z, sel = this.sel === k.id, foe = u.side === 'heg', out = u.dead || !!u.beaten, col = out ? GREY : k.k < 3 ? '#dfeef0' : foe ? RED : GREY, R = Math.max(15, u.cls.L * z * 0.55 + 7), a = k.now ? 1 : 0.6, fund = s.regie.findOf(k.id), nm = k.k >= 3 ? u.name : fund ? 'Schwaches Signal' : k.k >= 2 ? ((u.guise ? CLASSES[u.guise] : u.cls).L > 600 ? 'Großes Schiff' : 'Kleines Schiff') : 'Signal'; if (fund?.state === 'fertig' && !sel) return;
    if (u.dead && u.deadT > 45 && !sel) return; if (k.err > 260 && !out) { const e = k.err * z; if (e > 9) { c.fillStyle = rgba(col, 0.045); c.strokeStyle = rgba(col, 0.4); c.lineWidth = 1; c.setLineDash([3, 5]); c.beginPath(); c.arc(x, y, e, 0, 7); c.fill(); c.stroke(); c.setLineDash([]); } }
    if (x < 4 || x > this.w - 4 || y < this.topBar + 14 || y > this.h - this.lowH + 8) { if (!out && (foe || sel) && k.k >= 2 && u.cls.id !== 'staffel') this.edge(c, x, y, col, nm.replace(/^(Korvette|Fregatte|Versorger|Zerstörer|Wachboot) /, '')); return; }
    const big = clamp(1.7 - R / 70, 0.16, 1); c.strokeStyle = rgba(sel ? AMBER : col, (sel ? 1 : 0.75) * a * big); c.lineWidth = sel ? 2 : 1.3; const q = Math.min(R * 0.42, 18); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(x + i * R, y + j * (R - q)); c.lineTo(x + i * R, y + j * R); c.lineTo(x + i * (R - q), y + j * R); c.stroke(); }
    if (k.k < 2) { c.fillStyle = rgba(col, 0.5 + 0.4 * Math.sin(this.wall * 4)); c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
    // Fahrtrichtung
    const v = Math.hypot(k.vx, k.vy); if (k.k >= 2 && v > 12 && !out) { const d = Math.atan2(k.vy, k.vx), l = 10 + v * 0.13; c.strokeStyle = rgba(col, 0.8 * a); c.lineWidth = 1.3; c.beginPath(); c.moveTo(x + Math.cos(d) * R * 1.2, y + Math.sin(d) * R * 1.2); c.lineTo(x + Math.cos(d) * (R * 1.2 + l), y + Math.sin(d) * (R * 1.2 + l)); c.stroke(); }
    // wie sicher es uns bemerkt hat: Bogen, der sich füllt
    const aw = foe && !out ? Math.max(0, ...[...u.aw.values()]) : 0; if (aw > 0.02 && k.k >= 2 && big > 0.3) { const w = u.mood === 'kampf' || aw >= 1 ? RED : AMBER; c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, R + 8, -Math.PI / 2, -Math.PI / 2 + 6.283 * aw); c.stroke(); c.strokeStyle = w; c.lineWidth = 2.6; c.stroke(); }
    // Schildseiten und Rumpf bei vollem Wissen
    if (foe && k.k >= 4 && !out && (u.battle || sel) && u.shMax && big > 0.3) this.shieldArcs(c, u, x, y, R + 3, '143,184,255', 1);
    if (sel || (!out && z > 0.012) || k.k < 3) { const st = out ? (u.dead ? 'zerstört' : u.beaten) : !k.now ? 'zuletzt hier' : km(Math.min(...this.pick.map((p) => dist(p, k)))); label(x + R + 6, y - 6, nm, st ?? '', sel ? AMBER : col); if (foe && k.k >= 4 && !out && u.hull < u.hullMax * 0.995) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x - R, y + R + 5, 2 * R, 3.5); c.fillStyle = u.hull / u.hullMax > 0.5 ? '#ffb0a8' : RED; c.fillRect(x - R, y + R + 5, (2 * R * u.hull) / u.hullMax, 3.5); } }
  }
  private mine(c: CanvasRenderingContext2D, u: Unit, label: (x: number, y: number, a: string, b: string, col: string, al?: CanvasTextAlign) => void): void {
    const [x, y] = this.toScr(u.x, u.y), on = this.picked.has(u.id), R = Math.max(13, u.cls.L * this.z * 0.56 + 5), h = u.hull / u.hullMax; this.edge(c, x, y, TEAL, u.name); if (u.cls.L * this.z < 15) { c.save(); c.translate(x, y); c.rotate(u.ang); c.fillStyle = TEAL; c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -5.5); c.lineTo(-3, 0); c.lineTo(-6, 5.5); c.closePath(); c.fill(); c.restore(); }
    const big = clamp(1.7 - R / 70, 0.2, 1); if (u.battle || u.ready > 0) this.shieldArcs(c, u, x, y, R + 3, '63,224,197', big);
    else if (on) { c.strokeStyle = rgba(TEAL, 0.55); c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, R + 3, 0, 7); c.stroke(); }
    if (h < 0.995) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x - R, y + R + 7, 2 * R, 3.5); c.fillStyle = h > 0.6 ? TEAL : h > 0.3 ? AMBER : RED; c.fillRect(x - R, y + R + 7, 2 * R * h, 3.5); } if (this.own.length > 1) label(x, y + R + 15, u.name, '', TEAL, 'center');
  }
  /** Rand mehrerer Bereiche als ein Umriss: Stücke, die in einem anderen Bereich liegen, bleiben weg. Gibt höchsten und tiefsten Punkt (Bildschirm) zurück */
  private rim(c: CanvasRenderingContext2D, L: { p: P2; R: number; A: P2[]; col: string; al: number }[], fill: number, dash: number[]): [[number, number] | null, [number, number] | null] {
    const inside = (q: P2, B: (typeof L)[number]): boolean => { const dx = q.x - B.p.x, dy = q.y - B.p.y, d = Math.hypot(dx, dy); if (d >= B.R) return false; const n = B.A.length, f = ((Math.atan2(dy, dx) / 6.283185 + 1) % 1) * n, i = Math.floor(f) % n, k = f - Math.floor(f), r0 = dist(B.A[i], B.p), r1 = dist(B.A[(i + 1) % n], B.p); return d < (r0 + (r1 - r0) * k) * 0.998; };
    let top: [number, number] | null = null, low: [number, number] | null = null; if (fill) { c.beginPath(); for (const { A } of L) { A.forEach((q, i) => { const [x, y] = this.toScr(q.x, q.y); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); } c.fillStyle = rgba(L[0]?.col ?? TEAL, fill); c.fill(); }
    c.lineWidth = 1.2; c.setLineDash(dash); c.lineDashOffset = -this.wall * 7; for (const B of L) { const n = B.A.length, hid = B.A.map((q) => L.some((o) => o !== B && inside(q, o))); c.strokeStyle = rgba(B.col, B.al); c.beginPath(); let pen = false; for (let i = 0; i <= n; i++) { const k = i % n; if (hid[k]) { pen = false; continue; } const [x, y] = this.toScr(B.A[k].x, B.A[k].y); if (pen) c.lineTo(x, y); else c.moveTo(x, y); pen = true; if (!top || y < top[1]) top = [x, y]; if (!low || y > low[1]) low = [x, y]; } c.stroke(); } c.setLineDash([]); return [top, low];
  }
  /** vier Schildseiten als Bögen; gebündelt: eine dicke Seite, die anderen offen; zusammengebrochen: roter Ring */
  private shieldArcs(c: CanvasRenderingContext2D, u: Unit, x: number, y: number, R: number, col: string, big: number): void {
    const all = (u.shield[0] + u.shield[1] + u.shield[2] + u.shield[3]) / Math.max(1, u.shMax * 4), down = u.over > 0 || (u.shock > 0 && u.side !== 'own'); for (let i = 0; i < 4; i++) {
      const m = u.ang + [0, 1.571, 3.1416, -1.571][i], F = u.foc === i, f = down ? 0 : u.foc == null ? u.shield[i] / Math.max(1, u.shMax) : F ? all : (u.shield[i] / Math.max(1, u.shMax)) * (1 - u.focT) * 0.5; c.beginPath(); c.arc(x, y, F ? R + 2 : R, m - (F ? 0.74 : 0.62), m + (F ? 0.74 : 0.62));
      if (f > 0.02) { if (F) { c.strokeStyle = `rgba(${col},${0.3 * u.focT * big})`; c.lineWidth = 11; c.stroke(); } c.strokeStyle = `rgba(${col},${(0.35 + 0.65 * f) * big})`; c.lineWidth = F ? 2 + 5 * f * (0.4 + 0.6 * u.focT) : 1.5 + 2.4 * f; } else { c.strokeStyle = down ? `rgba(255,92,108,${0.5 + 0.4 * Math.sin(this.wall * 9)})` : u.foc != null ? 'rgba(255,92,108,0.28)' : `rgba(255,92,108,${0.45 + 0.3 * Math.sin(this.wall * 8)})`; c.lineWidth = down ? 2 : 1.2; } c.stroke();
    }
  }
}
