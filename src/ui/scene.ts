// Szenen abspielen: Comic-Seiten (Feld für Feld), Bilder mit langsamer Kamerafahrt, Dialoge mit Porträt und Antwortwahl.
// Antippen führt weiter (laufender Text erscheint zuerst ganz), „Überspringen“ beendet die Szene.
import { FIGURES, FOCUS, SCENES, storyImg, type PlanPart, type Scene, type Shot, type Step } from '../data/scenes';
import { sfx } from './sound';
import { later, track } from '../render/ladestand';

let root: HTMLElement | null = null;
let queue: Step[] = [];
let onTap: (() => void) | null = null;
let typing: { el: HTMLElement; text: string; i: number; timer: number } | null = null;
let backdrop = '';
let done: (() => void) | null = null;
let picked: ((id: string) => void) | null = null;
/** laufende Kamerafahrt auf der Karte (die App führt die Kamera danach) */
let shot: { from: Shot; to: Shot; sec: number; t0: number } | null = null;
let draw = 0;

export const sceneActive = (): boolean => !!root?.classList.contains('on');
/** Kamerapunkt für dieses Bild; null: keine Fahrt */
export function sceneShot(now: number): Shot | null {
  if (!shot || !sceneActive()) return null;
  const f = Math.min(1, Math.max(0, (now - shot.t0) / 1000 / shot.sec)), k = f * f * (3 - 2 * f), { from: a, to: b } = shot;
  return { sector: b.sector, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, zoom: a.zoom * Math.pow(b.zoom / a.zoom, k) };
}
function setShot(s: typeof shot): void { shot = s; el().classList.toggle('map', !!s); document.body.classList.toggle('sc-map', !!s); }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Platzhalter, solange kein Porträt da ist: Kopfumriss (Split länglich, Mensch rund) in der Farbe der Figur */
function silhouette(kind: 'split' | 'mensch', color: string): string {
  const head = kind === 'split'
    ? '<path d="M100 18c-26 0-40 26-40 58 0 30 12 52 26 64l-6 22h40l-6-22c14-12 26-34 26-64 0-32-14-58-40-58z"/>'
    : '<circle cx="100" cy="78" r="44"/><path d="M78 118h44l6 44H72z"/>';
  return `<svg viewBox="0 0 200 260" class="sc-sil"><g fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-opacity="0.5" stroke-width="2">${head}<path d="M30 260c6-52 34-84 70-84s64 32 70 84z"/></g></svg>`;
}

function el(): HTMLElement {
  if (root) return root;
  root = document.createElement('div');
  root.id = 'scene';
  root.innerHTML = '<div class="sc-stage"></div><button class="sc-skip">Überspringen</button>';
  root.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.sc-skip')) { e.stopPropagation(); close(); return; }
    if ((e.target as HTMLElement).closest('.sc-opt')) return;
    if (typing) { finishTyping(); return; }
    onTap?.();
  });
  document.body.appendChild(root);
  return root;
}

function stage(): HTMLElement { return el().querySelector('.sc-stage')!; }

function finishTyping(): void {
  if (!typing) return;
  clearInterval(typing.timer);
  typing.el.textContent = typing.text;
  typing = null;
}

function typeText(target: HTMLElement, text: string, who = ''): void {
  finishTyping();
  target.textContent = '';
  const t = { el: target, text, i: 0, timer: 0 };
  t.timer = window.setInterval(() => {
    t.i += 1;
    target.textContent = text.slice(0, t.i);
    // Stimme: an jedem Wortanfang eine Silbe in der Lage der Figur
    if (who && /\s/.test(text[t.i - 2] ?? ' ')) sfx.voice(who);
    if (t.i >= text.length) { clearInterval(t.timer); if (typing === t) typing = null; }
  }, 24);
  typing = t;
}

function next(): void {
  const s = queue.shift();
  if (!s) { close(); return; }
  show(s);
}

function show(s: Step): void {
  const st = stage();
  onTap = next;
  cancelAnimationFrame(draw);
  setShot(s.kind === 'map' ? { from: s.from, to: s.to, sec: s.sec, t0: performance.now() } : null);
  if (s.kind === 'map' || s.kind === 'plan') {
    st.innerHTML = `${s.kind === 'map' ? '<div class="sc-bars"></div>' : '<canvas class="sc-plan"></canvas>'}<div class="sc-cap">${s.title ? `<small>${esc(s.title)}</small>` : ''}<p></p></div>`;
    if (s.kind === 'plan') drawPlan(st.querySelector('canvas')!, s.parts, s.station);
    if (s.text) typeText(st.querySelector<HTMLElement>('.sc-cap p')!, s.text);
    return;
  }
  if (s.kind === 'image') {
    backdrop = s.img;
    const [[x0, y0, z0], [x1, y1, z1]] = s.move ?? [[0.5, 0.5, 1.15], [0.5, 0.5, 1.02]];
    st.innerHTML = `<div class="sc-img"><img src="${s.img}" alt="" style="--x0:${x0 * 100}%;--y0:${y0 * 100}%;--z0:${z0};--x1:${x1 * 100}%;--y1:${y1 * 100}%;--z1:${z1}"></div>
      ${s.title || s.text ? `<div class="sc-cap">${s.title ? `<small>${esc(s.title)}</small>` : ''}<p></p></div>` : ''}`;
    const p = st.querySelector<HTMLElement>('.sc-cap p');
    if (p && s.text) typeText(p, s.text);
    return;
  }
  if (s.kind === 'page') {
    // Comic-Seite: Felder erscheinen nacheinander
    backdrop = s.panels[s.panels.length - 1]?.img ?? backdrop;
    st.innerHTML = `<div class="sc-page">${s.title ? `<div class="sc-page-title">${esc(s.title)}</div>` : ''}<div class="sc-panels">${s.panels.map((p, i) => {
      const [x, y, w, h] = p.at, f = p.focus ?? [0.5, 0.5];
      const say = p.say ? `<div class="sc-bubble"><b style="color:${FIGURES[p.say.who]?.color ?? '#fff'}">${esc(FIGURES[p.say.who]?.name ?? '')}</b>${esc(p.say.text)}</div>` : '';
      return `<div class="sc-panel" data-i="${i}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%">
        <img src="${p.img}" alt="" style="object-position:${f[0] * 100}% ${f[1] * 100}%">${p.text ? `<div class="sc-box">${esc(p.text)}</div>` : ''}${say}</div>`;
    }).join('')}</div></div>`;
    let shown = 0;
    const reveal = () => { st.querySelector(`.sc-panel[data-i="${shown}"]`)?.classList.add('on'); shown++; };
    reveal();
    onTap = () => { if (shown < s.panels.length) reveal(); else next(); };
    return;
  }
  // Dialog (auch mit Auswahl): Porträt groß, Name in der Farbe der Figur, Text Zeile für Zeile
  const f = FIGURES[s.who];
  const name = storyImg(`${s.who}-${s.mood}`) ? `${s.who}-${s.mood}` : s.who;
  const por = storyImg(name);
  // Bild der Figur mit eigenem Hintergrund: bildfüllend mit leichter Bewegung; ohne Bild Silhouette vor dem letzten Bild
  // quer verdeckt das Textfeld die untere Hälfte: Hochformat-Bilder weiter oben ansetzen
  const [fx, fy0] = FOCUS[name] ?? [0.5, 0.3], fy = innerWidth > innerHeight ? Math.min(fy0, 0.12) : fy0;
  st.innerHTML = por
    ? `<div class="sc-img sc-full"><img src="${por}" alt="" style="object-position:${fx * 100}% ${fy * 100}%;--x0:${fx * 100}%;--y0:${fy * 100}%;--x1:${fx * 100}%;--y1:${fy * 100}%;--z0:1.08;--z1:1.0"></div>`
    : `${backdrop ? `<div class="sc-img dim"><img src="${backdrop}" alt=""></div>` : ''}`;
  // die Stimme kommt über Funk: kurzes Rauschen, dann feine Zeilen über dem Bild
  if (s.who === 'stimme') { st.innerHTML += '<div class="sc-radio"></div>'; sfx.radioStatic(); }
  st.innerHTML += `
    <div class="sc-talk">
      ${por ? '' : `<div class="sc-por">${silhouette(f?.kind ?? 'mensch', f?.color ?? '#9fd')}</div>`}
      <div class="sc-box2"><div class="sc-name" style="color:${f?.color ?? '#fff'}">${esc(f?.name ?? '')}<small>${esc(f?.title ?? '')}</small></div>
        ${s.kind === 'say' ? '<p></p>' : `${s.ask ? `<p class="sc-ask">${esc(s.ask)}</p>` : ''}<div class="sc-opts">${s.options.map((o, i) => `<button class="sc-opt" data-o="${i}">${esc(o.text)}${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</button>`).join('')}</div>`}
      </div>
    </div>`;
  if (s.kind === 'say') { typeText(st.querySelector<HTMLElement>('.sc-box2 p')!, s.text, s.who); return; }
  onTap = null;
  st.querySelectorAll<HTMLButtonElement>('.sc-opt').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    const o = s.options[Number(b.dataset.o)];
    if (o.id) picked?.(o.id);
    sfx.accept();
    queue = [...o.then, ...queue];
    next();
  }));
}

/** Bauzeichnung: Blatt mit Raster und Schriftfeld, die Module ziehen sich Linie für Linie, zuletzt der Anbau in Rot */
function drawPlan(cv: HTMLCanvasElement, parts: PlanPart[], station: string): void {
  const c = cv.getContext('2d')!, t0 = performance.now(), still = matchMedia('(prefers-reduced-motion: reduce)').matches, BLUE = '#cfe3ff', RED = '#ff6a5a';
  // hochkant: die lange Seite der Station steht aufrecht
  const box0 = (l: PlanPart[]) => { let x0 = 0, x1 = 0, y0 = 0, y1 = 0; for (const p of l) for (const [u, v] of [[p.c - p.a, -p.b], [p.c + p.a, -p.b], [p.c + p.a, p.b], [p.c - p.a, p.b]]) { const x = p.x + Math.cos(p.ang) * u - Math.sin(p.ang) * v, y = p.y + Math.sin(p.ang) * u + Math.cos(p.ang) * v; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, x1, y0, y1 }; };
  const raw = box0(parts), turn = (raw.x1 - raw.x0 > raw.y1 - raw.y0) !== (cv.clientWidth > cv.clientHeight), P = turn ? parts.map((p) => ({ ...p, x: -p.y, y: p.x, ang: p.ang + Math.PI / 2, tube: p.tube?.map(([x, y]): [number, number] => [-y, x]) })) : parts, core = P.filter((p) => p.core), mods = P.filter((p) => !p.core);
  // der Anbau: dort, wo ein Ring mit Arm frei ans Ende passt
  const gap = (p: PlanPart, x: number, y: number) => { const dx = x - p.x, dy = y - p.y, u = Math.abs(dx * Math.cos(p.ang) + dy * Math.sin(p.ang) - p.c) - p.a, v = Math.abs(-dx * Math.sin(p.ang) + dy * Math.cos(p.ang)) - p.b; return Math.hypot(Math.max(0, u), Math.max(0, v)); };
  let ring = { x: 0, y: -2, r: 0.62, a: -Math.PI / 2, from: 0.4 }, best = Infinity;
  for (let k = 0; k < 48; k++) {
    const an = (k / 48) * Math.PI * 2, cx = Math.cos(an), cy = Math.sin(an); let d = 0.8, last = 0.3; while (d < 9 && P.some((p) => gap(p, cx * d, cy * d) < 0.95)) d += 0.1;
    let hit = 0; for (const p of mods) { let on = false; for (let q = 0.2; q < d - 0.6; q += 0.08) if (gap(p, cx * q, cy * q) < 0.14) { on = true; last = Math.max(last, q); } if (on) hit++; } for (const p of core) for (let q = 0.1; q < d - 0.6; q += 0.08) if (gap(p, cx * q, cy * q) < 0.02) last = Math.max(last, q);
    const b = box0([...P, { x: cx * d, y: cy * d, ang: 0, c: 0, a: 0.75, b: 0.95, dock: false }]), cost = d + hit * 1.5 + 0.35 * Math.max((b.x1 - b.x0) * 1.5, b.y1 - b.y0) + Math.abs(Math.sin(2 * an)) * 0.2;
    if (cost < best) { best = cost; ring = { x: cx * d, y: cy * d, r: 0.62, a: an, from: last + 0.06 }; }
  }
  const B = box0([...P, { x: ring.x, y: ring.y, ang: 0, c: 0, a: 0.8, b: 1, dock: false }]);
  const frame = (now: number): void => {
    if (!cv.isConnected) return;
    const dpr = Math.min(3, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, t = still ? 99 : (now - t0) / 1000;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#0a1a30'; c.fillRect(0, 0, W, H);
    c.lineWidth = 0.5; for (let i = 0, g = 13; i * g < Math.max(W, H); i++) { c.strokeStyle = i % 5 ? 'rgba(140,180,240,0.07)' : 'rgba(140,180,240,0.17)'; c.beginPath(); c.moveTo(i * g, 0); c.lineTo(i * g, H); c.moveTo(0, i * g); c.lineTo(W, i * g); c.stroke(); }
    const wide = W > H, top = 62, bot = wide ? 104 : 200, u = Math.min((W - 60) / (B.x1 - B.x0), (H - top - bot - 26) / (B.y1 - B.y0)), cx = W / 2 - ((B.x0 + B.x1) / 2) * u, cy = (top + H - bot - 20) / 2 - ((B.y0 + B.y1) / 2) * u;
    c.strokeStyle = 'rgba(207,227,255,0.55)'; c.lineWidth = 1.2; c.strokeRect(12, 12, W - 24, H - 24);
    const mono = (px: number) => `600 ${px}px "Chakra Petch", monospace`, ink = (a: number, col = BLUE) => { c.globalAlpha = Math.max(0, Math.min(1, a)); c.strokeStyle = col; c.fillStyle = col; };
    // Linienzug, der sich mit der Zeit vervollständigt
    const pen = (len: number, k: number) => { c.setLineDash([len * Math.max(0.0001, Math.min(1, k)), len]); };
    ink(1); c.font = mono(11); c.textAlign = 'left'; c.fillText('BLATT 8', 22, 32); c.fillText(`IST-MASS ${station.toUpperCase()}`, 22, 47);
    if (t > 4.6) { c.strokeStyle = RED; c.lineWidth = 2; const w = c.measureText(`IST-MASS ${station.toUpperCase()}`).width; c.beginPath(); c.moveTo(20, 43); c.lineTo(20 + (w + 6) * Math.min(1, (t - 4.6) / 0.4), 43); c.stroke(); }
    c.save(); c.translate(cx, cy);
    ink(0.3); c.setLineDash([9, 3, 2, 3]); c.lineWidth = 0.8; c.beginPath(); c.moveTo(B.x0 * u - 8, 0); c.lineTo(B.x1 * u + 8, 0); c.moveTo(0, B.y0 * u - 8); c.lineTo(0, B.y1 * u + 8); c.stroke();
    // Kern in seiner echten Form
    for (const p of core) { const w = 2 * p.a * u, h = 2 * p.b * u; c.save(); c.translate(p.x * u, p.y * u); c.rotate(p.ang); ink(1); c.lineWidth = 1.6; pen(2 * (w + h), t / 0.8); c.strokeRect(-w / 2, -h / 2, w, h); c.restore(); }
    const per = Math.min(0.28, 2.6 / Math.max(1, mods.length));
    mods.forEach((p, i) => {
      const k = (t - 0.6 - i * per) / 0.6; if (k <= 0) return;
      if (p.tube) { ink(0.8 * Math.min(1, k * 2)); c.setLineDash([]); c.lineWidth = Math.max(2.4, u * 0.09); const [a, b, d, e] = p.tube; c.beginPath(); c.moveTo(a[0] * u, a[1] * u); c.bezierCurveTo(b[0] * u, b[1] * u, d[0] * u, d[1] * u, e[0] * u, e[1] * u); c.stroke(); c.strokeStyle = '#0a1a30'; c.lineWidth = Math.max(1, u * 0.09 - 2); c.stroke(); }
      c.save(); c.translate(p.x * u, p.y * u); c.rotate(p.ang); ink(1); c.lineWidth = 1.3;
      const x = (p.c - p.a) * u, y = -p.b * u, w = 2 * p.a * u, h = 2 * p.b * u, ch = Math.min(w, h) * 0.16; pen(2 * (w + h), k);
      c.beginPath(); c.moveTo(x + ch, y); c.lineTo(x + w - ch, y); c.lineTo(x + w, y + ch); c.lineTo(x + w, y + h - ch); c.lineTo(x + w - ch, y + h); c.lineTo(x + ch, y + h); c.lineTo(x, y + h - ch); c.lineTo(x, y + ch); c.closePath(); c.stroke();
      if (p.dock) { pen(9 * u, k); c.beginPath(); c.arc(0, 0, h * 0.3, 0, 7); c.stroke(); }
      c.setLineDash([]); ink(0.45 * k); c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w, 0); c.stroke(); c.restore();
      ink((k - 0.6) * 1.4); c.setLineDash([]); c.font = mono(Math.max(8.5, Math.min(12, u * 0.2))); c.textAlign = 'center'; c.fillText(`8.${String(i + 1).padStart(2, '0')}`, p.x * u, p.y * u + 4);
    });
    // Maßkette am unteren Rand
    const m = (t - 2.8) / 0.6; if (m > 0) { ink(m * 0.9); c.setLineDash([]); c.lineWidth = 0.9; const y = B.y1 * u + 20, x = B.x0 * u, X = B.x1 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(X, y); for (const q of [x, 0, X]) { c.moveTo(q - 4, y + 4); c.lineTo(q + 4, y - 4); } c.stroke(); c.font = mono(10); c.textAlign = 'center'; for (const [q0, q1] of [[x, 0], [0, X]]) if (q1 - q0 > 46) c.fillText(((q1 - q0) / u * 41.27).toFixed(2).replace('.', ','), (q0 + q1) / 2, y - 5); }
    // der Anbau, den es nicht gibt
    const q = (t - 3.7) / 0.9; if (q > 0) {
      ink(1, RED); c.lineWidth = 2; const X = ring.x * u, Y = ring.y * u, r = ring.r * u, a0 = ring.a + Math.PI; pen(7 * r, q); for (const f of [1, 0.7]) { c.beginPath(); c.arc(X, Y, r * f, a0, a0 + Math.PI * 2); c.stroke(); }
      // Arm vom letzten Bauteil in dieser Richtung bis zum Ring
      const L = Math.max(0.1, Math.hypot(ring.x, ring.y) - ring.r - ring.from) * u, nx = -Math.sin(ring.a) * 0.11 * u, ny = Math.cos(ring.a) * 0.11 * u, sx = Math.cos(ring.a) * ring.from * u, sy = Math.sin(ring.a) * ring.from * u; pen(L, q); for (const d of [1, -1]) { c.beginPath(); c.moveTo(X - Math.cos(ring.a) * r + nx * d, Y - Math.sin(ring.a) * r + ny * d); c.lineTo(sx + nx * d, sy + ny * d); c.stroke(); }
      if (q > 0.8) { ink((q - 0.8) * 3, RED); c.setLineDash([]); c.font = mono(Math.max(10, Math.min(15, r * 0.42))); c.textAlign = 'center'; c.fillText('31,00', X, Y + 4); c.lineWidth = 0.9; c.beginPath(); c.moveTo(X - r, Y - r - 8); c.lineTo(X + r, Y - r - 8); for (const d of [-r, r]) { c.moveTo(X + d - 4, Y - r - 4); c.lineTo(X + d + 4, Y - r - 12); } c.stroke(); }
    }
    c.restore();
    // Stempel
    const s = (t - 5) / 0.16; if (s > 0) { const z = 1 + 1.6 * Math.max(0, 1 - s); c.save(); c.translate(wide ? W - 120 : W - 104, wide ? H - bot - 14 : H - bot + 26); c.rotate(-0.09); c.scale(z, z); ink(Math.min(0.95, s), RED); c.setLineDash([]); c.lineWidth = 2.4; c.strokeRect(-76, -24, 152, 44); c.font = mono(25); c.textAlign = 'center'; c.fillText('DEPOT 8', 0, 7); c.restore(); if (!stamped) { stamped = true; sfx.warn(); } }
    c.globalAlpha = 1; c.setLineDash([]);
    if (t < 7) draw = requestAnimationFrame(frame);
  };
  let stamped = still;
  draw = requestAnimationFrame(frame);
}

function close(): void {
  finishTyping();
  queue = [];
  onTap = null;
  cancelAnimationFrame(draw);
  setShot(null);
  picked = null;
  root?.classList.remove('on');
  const d = done;
  done = null;
  d?.();
}

/** Alle Bilder der Szene schon beim Start holen, damit kein Schritt schwarz beginnt */
const loaded = new Map<string, HTMLImageElement>();
function preload(steps: Step[]): void {
  for (const u of pictures(steps)) if (!loaded.has(u)) { const i = new Image(); i.src = u; void i.decode?.().catch(() => undefined); loaded.set(u, i); }
}
/** Bilder einer Szene, die erst später kommt, schon im Hintergrund holen (z. B. während des Kampfs davor) */
export function warmScene(sc: Scene): void {
  later([...pictures(sc.steps)].filter((u) => !loaded.has(u)).map((u) => () => { const i = track(new Image()); i.src = u; loaded.set(u, i); return i; }), true);
}
function pictures(steps: Step[], out = new Set<string>()): Set<string> {
  const get = (u?: string) => { if (u) out.add(u); };
  for (const s of steps) {
    if (s.kind === 'image') get(s.img); else if (s.kind === 'page') s.panels.forEach((p) => get(p.img)); else if (s.kind === 'say' || s.kind === 'choice') get(storyImg(`${s.who}-${s.mood}`) ?? storyImg(s.who));
    if (s.kind === 'choice') s.options.forEach((o) => pictures(o.then, out));
  }
  return out;
}

export function hasScene(id: string): boolean { return !!SCENES[id]; }
export function sceneList(): { id: string; title: string }[] { return Object.values(SCENES).map((x) => ({ id: x.id, title: x.title })); }

/** Szene abspielen (onEnd: nach dem Ende oder Überspringen); skip = false: Sie lässt sich nicht überspringen */
export function playScene(id: string | Scene, onEnd?: () => void, onPick?: (id: string) => void, skip = true): void {
  const sc = typeof id === 'string' ? SCENES[id] : id;
  if (!sc) return;
  queue = [...sc.steps];
  backdrop = '';
  done = onEnd ?? null;
  picked = onPick ?? null;
  preload(sc.steps);
  el().classList.add('on');
  el().querySelector<HTMLElement>('.sc-skip')!.hidden = !skip;
  next();
}
