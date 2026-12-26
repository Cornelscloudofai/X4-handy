/**
 * „Stille Fahrt“: Rückblick nach dem Einsatz. Rechnet ihn aus den mitgeschriebenen Befehlen nach und zeigt beide Seiten auf einer
 * Karte: alle Schiffe, wie weit man die eigenen bemerken konnte und wo die Hegemonie sie vermutet hat. Darunter die Zeitleiste
 * und die wichtigen Momente; bei einzelnen Einsätzen lässt sich ab jeder Stelle neu spielen.
 */
import { esc } from '../../ui/dom';
import { sfx } from '../../ui/sound';
import { fmtTime, rgba } from '../common';
import { Replay, STEP, type Entry } from './befehle';
import { SYS4, km } from './rad';
import { armed, dist, type P2, type SEvent, type Sim, type Unit } from './sim';

const TEAL = '#3fe0c5', AMBER = '#ffb547', RED = '#ff5c6c', ICE = '#8fd8ff', GREY = '#a9c3c6', FONT = '"Chakra Petch", Barlow, sans-serif', RAYS = 56, DV = 6;
export interface Moment { t: number; text: string; col: string; x: number; y: number; big?: boolean }
/** ein Bild je Spielsekunde: Schiffe (x, y, Winkel, Rumpf, Zustand, Tempo), Umriss der Bemerkbarkeit, vermutete Orte, Torpedos, Einschläge */
interface Frame { u: Float32Array; see: { i: number; r: Float32Array }[]; tr: number[][]; torp: number[][]; hit: number[][]; /** Orte der Felder, Wolken und Monde */ z: number[][] }
export interface Film { frames: Frame[]; units: { name: string; side: Unit['side']; L: number; cls: string }[]; moments: Moment[]; H: number; zones: Sim['zones'] }
const DEAD = 1, GONE = 2, WAR = 4, HUNT = 8, SEEK = 16, QUIT = 32;

/** rechnet nach und sammelt; run() arbeitet ein Stück und gibt den Fortschritt zurück (0 … 1) */
export class Recorder {
  readonly film: Film; private readonly R: Replay; private readonly said = new Map<string, number>(); private hits: number[][] = []; private readonly per = Math.round(1 / STEP);
  constructor(private readonly s: Sim, log: Entry[], end: number) { this.R = new Replay(s, log, end); this.film = { frames: [], units: [], moments: [], H: s.H, zones: s.zones }; this.shot(); }
  run(ms: number): number { const t0 = performance.now(); let more = true; while (more && performance.now() - t0 < ms) for (let i = 0; i < this.per && more; i++) { more = this.R.step(); for (const e of [...this.R.late.splice(0), ...this.s.events.splice(0)]) this.on(e); if (more && this.R.n % this.per === 0) this.shot(); } if (!more) { this.shot(); return 1; } return Math.min(0.999, this.R.n / Math.max(1, this.R.end)); }
  private shot(): void {
    const s = this.s, u = new Float32Array(s.units.length * DV); s.units.forEach((q, i) => { this.film.units[i] ??= { name: q.name, side: q.side, L: q.cls.L, cls: q.cls.id }; u.set([q.x, q.y, q.ang, q.hull / q.hullMax, (q.dead ? DEAD : 0) | (q.gone ? GONE : 0) | (q.battle ? WAR : 0) | (q.mood === 'kampf' ? HUNT : 0) | (q.mood === 'sucht' ? SEEK : 0) | (q.beaten === 'ergeben' ? QUIT : 0), Math.hypot(q.vx, q.vy)], i * DV); });
    this.film.frames.push({ u, see: s.own.filter((q) => armed(q)).map((q) => { const R = s.seenR(q), r = new Float32Array(RAYS); for (let k = 0; k < RAYS; k++) r[k] = s.ray(q, (k / RAYS) * 6.28318, R); return { i: s.units.indexOf(q), r }; }), tr: [...s.tracks].map(([, k]) => [k.x + k.vx * Math.min(12, s.t - k.t), k.y + k.vy * Math.min(12, s.t - k.t), s.t - k.t]), torp: s.torps.map((k) => [k.x, k.y, k.ang, k.side === 'own' ? 1 : 0]), hit: this.hits, z: s.zones.map((q) => [q.x, q.y]) }); this.hits = [];
  }
  private note(key: string, gap: number, text: string, col: string, at: P2, big = false): void { const l = this.said.get(key); if (l != null && this.s.t - l < gap) return; this.said.set(key, this.s.t); this.film.moments.push({ t: this.s.t, text, col, x: at.x, y: at.y, big }); }
  private on(e: SEvent): void {
    const s = this.s, u = 'id' in e ? s.get(e.id) : undefined, n = u?.name ?? '', own = u?.side === 'own';
    switch (e.t) {
      case 'aufmerksam': { const o = s.get(e.of)!; this.note(`a${e.id}`, 60, `${n} wird aufmerksam und bemerkt ${e.why.replace('unseren', 'euren').replace('unserem', 'eurem').replace('wir sind zu nah', 'ihr seid zu nah')}, aus ${km(dist(u!, o))}.`, AMBER, u!); return; }
      case 'alarm': { const o = s.get(e.of)!; this.note('alarm', 20, `${n} weiß jetzt sicher, wo ihr seid. Bemerkt: ${e.why.replace('unseren', 'euer').replace('einen Felsen an unserem Rumpf', 'ein Felsen an eurem Rumpf').replace('wir sind zu nah', 'ihr wart zu nah')}, aus ${km(dist(u!, o))}.`, RED, o, true); return; }
      case 'scan': this.note(`s${e.id}`, 5, `${n} sendet einen Scan. Alle im Umkreis bemerken ihn.`, ICE, u!); return;
      case 'schuss': if (!e.pd && !this.said.has('erster')) this.note('erster', 1e9, `${n} schießt zuerst.`, own ? TEAL : RED, u!); return;
      case 'torpstart': this.note(`t${e.id}`, 8, `${n} startet ${e.n === 1 ? 'einen Torpedo' : `${e.n} Torpedos`}.`, own ? TEAL : RED, u!); return;
      case 'schlag': this.note('schlag', 5, 'Gemeinsamer Angriff beginnt.', TEAL, s.get(e.ids[0])!); return;
      case 'treffer': if (this.hits.length < 14) this.hits.push([e.x, e.y, Math.min(3, e.dmg / 40), e.shield ? 1 : 0]); return;
      case 'ueberrascht': this.note(`ue${e.id}`, 5, `Volltreffer: ${n} hat nichts geahnt.`, TEAL, u!, true); return;
      case 'kollaps': this.note(`k${e.id}`, 20, `Der Schild bricht zusammen: ${n}.`, own ? RED : TEAL, u!); return;
      case 'ausfall': this.note(`o${e.id}${e.sys}`, 60, `${n}: ${SYS4[e.sys]} ausgefallen.`, own ? RED : TEAL, u!); return;
      case 'ergeben': this.note(`e${e.id}`, 1e9, `${n} gibt auf.`, TEAL, u!, true); return;
      case 'tot': if (u!.cls.id !== 'koeder' && u!.cls.id !== 'staffel') this.note(`x${e.id}`, 1e9, `${n} ist zerstört.`, own ? RED : TEAL, u!, true); return;
      case 'weg': this.note(`w${e.id}`, 1e9, `${n} entkommt.`, AMBER, u!); return;
      case 'ende': this.note('ende', 1e9, e.win ? 'Einsatz geschafft.' : 'Einsatz gescheitert.', e.win ? TEAL : RED, s.units[0], true); return;
    }
  }
}

export interface Review { busy: boolean; close(): void }
interface Opts { make: () => Sim; log: Entry[]; end: number; title: string; onClose: () => void; /** ab diesem Rechenschritt neu spielen; null: nicht möglich */ retry: ((step: number) => void) | null }
export function openReview(root: HTMLElement, o: Opts): Review {
  const el = document.createElement('div'); el.className = 'sf-rueck'; el.innerHTML = `<header><div><small>Rückblick</small><b>${esc(o.title)}</b></div><button class="btn ghost" data-r="zu">Schließen</button></header><div class="karte"><canvas></canvas><div class="legende"><span style="--c:${TEAL}">so weit wart ihr zu bemerken</span><span style="--c:${AMBER}">hier hat man euch vermutet</span></div><div class="lade"><b>Der Einsatz wird nachgerechnet</b><i><i></i></i></div></div><div class="unten"><div class="leiste"><button class="btn ghost" data-r="los" aria-label="Abspielen oder anhalten"></button><div class="bahn"><canvas></canvas><input type="range" min="0" max="1" step="0.1" value="0" aria-label="Zeit"></div><button class="btn ghost" data-r="tempo"></button></div><div class="liste"></div>${o.retry ? '<button class="btn primary" data-r="neu"></button>' : ''}</div>`; root.appendChild(el);
  const $ = <T extends HTMLElement>(q: string): T => el.querySelector<T>(q)!, cv = $<HTMLCanvasElement>('.karte > canvas'), bar = $<HTMLCanvasElement>('.bahn canvas'), rng = $<HTMLInputElement>('.bahn input'), list = $('.liste'), los = $<HTMLButtonElement>('[data-r=los]'), tempo = $<HTMLButtonElement>('[data-r=tempo]'), neu = el.querySelector<HTMLButtonElement>('[data-r=neu]'), rec = new Recorder(o.make(), o.log, o.end), F = rec.film;
  let ready = false, t = 0, end = 1, play = true, rate = 20, raf = 0, last = 0, cur = -2, size = ''; const review: Review = { busy: true, close };
  function close(): void { cancelAnimationFrame(raf); el.remove(); review.busy = false; o.onClose(); }
  const put = (): void => { los.textContent = play ? 'Halt' : 'Start'; tempo.textContent = `${rate}×`; };
  el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-r]'); e.stopPropagation(); if (!b) return; sfx.tap(); if (b.dataset.r === 'zu') { close(); return; } if (!ready) return;
    if (b.dataset.r === 'los') { play = !play; if (play && t >= end - 0.5) t = 0; } else if (b.dataset.r === 'tempo') rate = rate === 5 ? 20 : rate === 20 ? 60 : 5; else if (b.dataset.r === 'neu') { const n = Math.floor(t / STEP); cancelAnimationFrame(raf); el.remove(); o.onClose(); o.retry?.(n); return; } else if (b.dataset.r === 'm') { t = Math.max(0, F.moments[Number(b.dataset.i)].t - 0.5); play = false; } put();
  });
  rng.addEventListener('input', () => { t = Number(rng.value); play = false; put(); });
  function fit(c: HTMLCanvasElement): [CanvasRenderingContext2D, number, number] { const d = Math.min(3, window.devicePixelRatio || 1), w = c.offsetWidth, h = c.offsetHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d')!; g.setTransform(d, 0, 0, d, 0, 0); return [g, w, h]; }
  /** Bereich, in dem sich etwas abspielt: alle eigenen Schiffe und alle, die nahe kamen */
  let box = [0, 0, 1];
  function frameBox(): void { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const add = (x: number, y: number, p: number): void => { x0 = Math.min(x0, x - p); x1 = Math.max(x1, x + p); y0 = Math.min(y0, y - p); y1 = Math.max(y1, y + p); }; F.frames.forEach((f, k) => { if (k % 5) return; for (let i = 0; i < f.u.length / DV; i++) if (F.units[i].side === 'own' && F.units[i].cls !== 'koeder') add(f.u[i * DV], f.u[i * DV + 1], 5200); }); for (const m of F.moments) add(m.x, m.y, 2500); const H = F.H * 1.05; x0 = Math.max(-H, x0); x1 = Math.min(H, x1); y0 = Math.max(-H, y0); y1 = Math.min(H, y1); box = [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, 6000), Math.max(y1 - y0, 6000)]; }
  function strip(): void { const [g, w, h] = fit(bar); g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(143,216,255,0.14)'; g.fillRect(0, h / 2 - 3, w, 6); const war = (k: number): boolean => { const f = F.frames[k]; for (let i = 0; i < f.u.length / DV; i++) if (F.units[i].side === 'heg' && f.u[i * DV + 4] & (HUNT | SEEK)) return true; return false; }; g.fillStyle = rgba(RED, 0.5); for (let k = 0; k < F.frames.length; k++) if (war(k)) g.fillRect((k / end) * w, h / 2 - 3, w / end + 0.6, 6); for (const m of F.moments) { g.fillStyle = m.col; g.fillRect((m.t / end) * w - 1, h / 2 - (m.big ? 11 : 7), 2, m.big ? 22 : 14); } }
  function draw(): void {
    const [c, w, h] = fit(cv), z = Math.min(w / box[2], h / box[3]), S = (x: number, y: number): [number, number] => [w / 2 + (x - box[0]) * z, h / 2 + (y - box[1]) * z]; c.fillStyle = '#04090f'; c.fillRect(0, 0, w, h); c.lineWidth = 1; c.lineCap = 'round'; c.textBaseline = 'middle';
    c.strokeStyle = 'rgba(143,216,255,0.055)'; c.beginPath(); for (let q = -25000; q <= 25000; q += 2500) { const [x, y] = S(q, q); c.moveTo(x, 0); c.lineTo(x, h); c.moveTo(0, y); c.lineTo(w, y); } c.stroke();
    F.zones.forEach((q, i) => { const [x, y] = S(...(F.frames[Math.min(F.frames.length - 1, Math.floor(t))].z[i] as [number, number])), r = q.r * z, g = c.createRadialGradient(x, y, 0, x, y, r), k = q.kind === 'mond' ? '#8d8880' : q.kind === 'feld' ? (q.ice ? '#8fc7e8' : '#a08e72') : '#5a86e0'; g.addColorStop(0, rgba(k, q.kind === 'mond' ? 0.5 : 0.24)); g.addColorStop(q.kind === 'mond' ? 0.98 : 0.7, rgba(k, q.kind === 'mond' ? 0.34 : 0.14)); g.addColorStop(1, rgba(k, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
    const k0 = Math.min(F.frames.length - 1, Math.floor(t)), f = F.frames[k0], f1 = F.frames[Math.min(F.frames.length - 1, k0 + 1)], a = Math.min(1, t - k0), at = (i: number, j: number): number => { const p = f.u[i * DV + j], q = f1.u[i * DV + j]; return q == null ? p : p + (q - p) * a; };
    for (const q of f.see) { const [x, y] = [at(q.i, 0), at(q.i, 1)]; c.beginPath(); q.r.forEach((r, k) => { const b = (k / RAYS) * 6.28318, [px, py] = S(x + Math.cos(b) * r, y + Math.sin(b) * r); if (k) c.lineTo(px, py); else c.moveTo(px, py); }); c.closePath(); c.fillStyle = rgba(TEAL, 0.07); c.fill(); c.strokeStyle = rgba(TEAL, 0.5); c.setLineDash([5, 5]); c.stroke(); c.setLineDash([]); }
    // Spuren der letzten zwei Minuten
    F.units.forEach((u, i) => { if (u.cls === 'staffel' || u.L < 30) return; const col = u.side === 'own' ? TEAL : u.side === 'heg' ? RED : GREY; let px = NaN, py = NaN; for (let k = Math.max(0, k0 - 120); k <= k0; k += 4) { const g = F.frames[k]; if (g.u.length <= i * DV) continue; const [x, y] = S(g.u[i * DV], g.u[i * DV + 1]); if (!Number.isNaN(px)) { c.strokeStyle = rgba(col, 0.42 * (1 - (k0 - k) / 124)); c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); } px = x; py = y; } });
    for (const [x, y, age] of f.tr) { const [px, py] = S(x, y), al = Math.max(0.15, 1 - age / 90); c.strokeStyle = rgba(AMBER, al); c.lineWidth = 1.4; c.setLineDash([3, 4]); c.beginPath(); c.arc(px, py, 13 + Math.min(30, age * 0.4), 0, 7); c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(px - 4, py - 4); c.lineTo(px + 4, py + 4); c.moveTo(px + 4, py - 4); c.lineTo(px - 4, py + 4); c.stroke(); }
    for (const [x, y, m, sh] of f.hit) { const [px, py] = S(x, y); c.fillStyle = sh ? rgba(ICE, 0.7) : rgba('#ffd08a', 0.9); c.beginPath(); c.arc(px, py, 2 + m * 1.6, 0, 7); c.fill(); }
    for (const [x, y, b, own] of f.torp) { const [px, py] = S(x, y); c.strokeStyle = own ? AMBER : RED; c.lineWidth = 2; c.beginPath(); c.moveTo(px - Math.cos(b) * 7, py - Math.sin(b) * 7); c.lineTo(px, py); c.stroke(); }
    const used: number[][] = []; F.units.forEach((u, i) => {
      if (f.u.length <= i * DV) return; const fl = f.u[i * DV + 4]; if (fl & GONE && !(fl & DEAD)) return; const [x, y] = S(at(i, 0), at(i, 1)), col = fl & (DEAD | QUIT) ? '#6d7c80' : u.side === 'own' ? TEAL : u.side === 'heg' ? RED : GREY, r = Math.max(5, Math.min(13, 4 + u.L * 0.008)); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) return;
      if (!(fl & DEAD) && fl & (HUNT | SEEK)) { c.strokeStyle = rgba(RED, 0.5 + 0.3 * Math.sin(t * 2)); c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r + 6, 0, 7); c.stroke(); } c.save(); c.translate(x, y); c.rotate(f.u[i * DV + 2]); c.fillStyle = col; c.beginPath(); if (u.cls === 'wrack') { c.arc(0, 0, 3, 0, 7); c.fill(); } else if (fl & DEAD) { c.moveTo(-5, -5); c.lineTo(5, 5); c.moveTo(5, -5); c.lineTo(-5, 5); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); } else { c.moveTo(r * 1.3, 0); c.lineTo(-r, -r * 0.7); c.lineTo(-r * 0.5, 0); c.lineTo(-r, r * 0.7); c.closePath(); c.fill(); } c.restore();
      if (u.L < 60 || u.cls === 'wrack') return; c.font = `600 10.5px ${FONT}`; const tw = c.measureText(u.name).width, tx = Math.min(w - tw - 4, x + r + 7), ty = y - 7; if (used.some(([a, b, d]) => Math.abs(b - ty) < 12 && a < tx + tw && d > tx)) return; used.push([tx, ty, tx + tw]); c.lineWidth = 3; c.strokeStyle = 'rgba(2,6,10,0.85)'; c.strokeText(u.name, tx, ty); c.fillStyle = col; c.fillText(u.name, tx, ty); const hp = at(i, 3); if (hp < 0.995 && !(fl & DEAD)) { c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(tx, ty + 8, 34, 3); c.fillStyle = hp > 0.5 ? col : AMBER; c.fillRect(tx, ty + 8, 34 * hp, 3); }
    });
    const M = F.moments[cur]; if (M && t - M.t < 14) { const [x, y] = S(M.x, M.y), k = Math.min(1, (t - M.t) / 3 + 0.05); c.strokeStyle = rgba(M.col, 1 - k * 0.8); c.lineWidth = 2; c.beginPath(); c.arc(x, y, 12 + 26 * k, 0, 7); c.stroke(); }
  }
  function show(): void {
    rng.value = String(t); let i = -1; F.moments.forEach((m, k) => { if (m.t <= t + 0.6) i = k; }); if (i !== cur) { cur = i; list.querySelectorAll('button').forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('da', k <= i); }); const b = list.children[i] as HTMLElement | undefined; if (b) list.scrollTop = b.offsetTop - list.clientHeight / 2 + b.offsetHeight / 2; else list.scrollTop = 0; } if (neu) { neu.textContent = `Ab ${fmtTime(t)} neu versuchen`; neu.disabled = t > end - 3; }
  }
  function loop(now: number): void {
    raf = requestAnimationFrame(loop); if (!ready) { const p = rec.run(16); $('.lade i i').style.width = `${Math.round(p * 100)}%`; if (p < 1) return; ready = true; $('.lade').remove(); end = Math.max(1, F.frames.length - 1); rng.max = String(end); list.innerHTML = F.moments.map((m, i) => `<button data-r="m" data-i="${i}" style="--c:${m.col}"><em>${fmtTime(m.t)}</em><span>${esc(m.text)}</span></button>`).join('') || '<p>Niemand hat euch bemerkt, und niemand hat geschossen.</p>'; frameBox(); strip(); put(); show(); last = now; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now; if (play) { t = Math.min(end, t + dt * rate); if (t >= end) { play = false; put(); } show(); } else show(); const s = `${bar.offsetWidth}x${bar.offsetHeight}`; if (s !== size) { size = s; strip(); } draw();
  }
  raf = requestAnimationFrame(loop); return review;
}
