// Malproben aufnehmen: Der Grafikchip übersetzt für jede neue Art von Form (Kreis mit Verlauf, gestrichelter Ring, Schrift …) ein kleines
// Programm, und so lange steht das Bild. Dieses Skript spielt den Prolog und Kämpfe im Zeitraffer durch, merkt sich jede Art von
// Zeichenbefehl einmal und schreibt sie nach src/render/malproben.json; das Spiel zeichnet sie hinter dem Ladebalken vor (malproben.ts).
// Nach neuen Anzeigen oder Effekten neu laufen lassen: npx vite build && node scripts/malproben.mjs
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { playSim } from './simNav.mjs';

const url = await distUrl(), browser = await chromium.launch(launchOpts());
/** im Browser: Zeichenbefehle der sichtbaren Flächen mitschreiben statt ausführen */
function aufnahme() {
  const P = CanvasRenderingContext2D.prototype, r2 = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v), OPS = ['moveTo', 'lineTo', 'arc', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo', 'closePath'];
  const paths = new WeakMap(), clips = new WeakMap(), stacks = new WeakMap(), grads = new WeakMap(), p2 = new WeakMap(), probes = window.__proben = new Map();
  window.__probenAn = false;
  // die WebGL-Ebenen gehören nicht dazu und kosten im Testbrowser fast die ganze Zeit
  for (const G of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'texImage2D', 'texSubImage2D', 'readPixels']) { const f = G[n]; if (f) G[n] = function (...a) { if (!window.__probenAn) return f.apply(this, a); }; }
  const an = (c) => window.__probenAn && c.canvas instanceof HTMLCanvasElement && c.canvas.isConnected && c.canvas.classList.contains('mg-canvas');
  for (const [n, k] of [['createLinearGradient', 'l'], ['createRadialGradient', 'r'], ['createConicGradient', 'c']]) { const f = P[n]; P[n] = function (...a) { const g = f.apply(this, a); grads.set(g, { k, a: a.map(r2), s: [] }); return g; }; }
  const pat = P.createPattern; P.createPattern = function (...a) { const g = pat.apply(this, a); if (g) grads.set(g, { k: 'p', a: [a[1]], s: [] }); return g; };
  const stop = CanvasGradient.prototype.addColorStop; CanvasGradient.prototype.addColorStop = function (o, c) { grads.get(this)?.s.push([r2(o), c]); return stop.call(this, o, c); };
  const bp = P.beginPath; P.beginPath = function () { paths.set(this, []); bp.call(this); };
  for (const n of OPS) { const f = P[n]; P[n] = function (...a) { const l = paths.get(this); if (l && l.length < 60) l.push([n, ...a.map(r2)]); return f.apply(this, a); }; const q = Path2D.prototype[n]; Path2D.prototype[n] = function (...a) { const l = p2.get(this) ?? []; if (l.length < 60) l.push([n, ...a.map(r2)]); p2.set(this, l); return q.apply(this, a); }; }
  const P2 = window.Path2D; window.Path2D = class extends P2 { constructor(...a) { super(...a); p2.set(this, typeof a[0] === 'string' ? [['svg', a[0]]] : a[0] ? [...(p2.get(a[0]) ?? [])] : []); } };
  const sv = P.save, rs = P.restore, cl = P.clip;
  P.save = function () { const s = stacks.get(this) ?? []; s.push(clips.get(this) ?? []); stacks.set(this, s); sv.call(this); };
  P.restore = function () { const s = stacks.get(this); if (s?.length) clips.set(this, s.pop()); rs.call(this); };
  const tf = (c) => { const m = c.getTransform(); return [m.a, m.b, m.c, m.d, m.e, m.f].map((v) => Math.round(v * 1000) / 1000); };
  const opsOf = (c, a) => (a[0] instanceof P2 ? p2.get(a[0]) ?? [] : paths.get(c) ?? []);
  P.clip = function (...a) { clips.set(this, [...(clips.get(this) ?? []), { t: tf(this), p: opsOf(this, a).slice(0, 40), r: a.find((x) => typeof x === 'string') }].slice(-3)); cl.apply(this, a); };
  /** Umriss auf dem Bildschirm */
  const box = (ops, t) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const pt = (x, y) => { const X = t[0] * x + t[2] * y + t[4], Y = t[1] * x + t[3] * y + t[5]; x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y); };
    for (const [n, ...a] of ops) { if (n === 'rect' || n === 'roundRect') { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) pt(a[0] + a[2] * i, a[1] + a[3] * j); } else if (n === 'arc' || n === 'ellipse') { const q = Math.max(a[2], n === 'ellipse' ? a[3] : 0); for (const [i, j] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) pt(a[0] + q * i, a[1] + q * j); } else if (n === 'svg') { pt(0, 0); pt(24, 24); } else for (let i = 0; i + 1 < a.length; i += 2) pt(a[i], a[i + 1]); }
    return [x0, y0, x1, y1]; };
  const alpha = (c, s) => (c.globalAlpha < 0.999 || /rgba|hsla|\/|^#(.{4}|.{8})$|transparent/.test(s) ? 'a' : 'o');
  const art = (c, st) => { if (typeof st === 'string') return alpha(c, st); const g = grads.get(st); return g ? `${g.k}${g.k === 'p' ? g.a[0] : Math.min(g.s.length, 9)}${g.s.some((q) => q[0] <= 0) ? '' : 'v'}${g.s.some((q) => q[0] >= 1) ? '' : 'n'}${g.k === 'r' ? (g.a[0] === g.a[3] && g.a[1] === g.a[4] ? (g.a[2] ? 'i' : 'z') : 'f') : ''}${g.s.some((q) => alpha(c, q[1]) === 'a') ? 'a' : 'o'}` : '?'; };
  const form = (ops) => { let s = '', sub = 0, n = 0; for (const [k, ...a] of ops) { if (k === 'moveTo') { sub++; n = 0; } if (k === 'lineTo') { n++; continue; } s += k === 'moveTo' ? '' : k === 'arc' ? (Math.abs(a[4] - a[3]) > 6.27 ? 'O' : 'A') : k === 'closePath' ? 'Z' : k[0] + (k === 'roundRect' ? 'R' : ''); if (s.length > 5) break; } return `${s}/${Math.min(sub, 2)}/${n < 5 ? n : '+'}`; };
  const gr = (d) => (d <= 32 ? 0 : d <= 250 ? 1 : d <= 1100 ? 2 : 3);
  const lin = (t) => (Math.abs(t[1]) + Math.abs(t[2]) < 1e-3 ? 'g' : 'd');
  const add = (c, key, call, ops, b, extra) => {
    const t = tf(c), cs = (clips.get(c) ?? []).map((k) => form(k.p) + lin(k.t)), sh = c.shadowBlur > 0 && !/rgba\(0, 0, 0, 0\)/.test(c.shadowColor);
    const k = [key, lin(t), c.globalCompositeOperation, cs.join('+'), sh ? 's' : '', c.filter === 'none' ? '' : c.filter.replace(/[\d.]+/g, '#')].join('|');
    if (probes.has(k)) return;
    const st = (v) => (typeof v === 'string' ? v : grads.get(v) ?? '#fff'), stroke = /stroke/.test(call[0]), o = { k, t, b: b.map(Math.round), c: call, a: r2(c.globalAlpha) };
    if (ops) o.p = ops.map((x) => [...x]);
    if (call[0] !== 'drawImage') o.s = st(stroke ? c.strokeStyle : c.fillStyle);
    if (stroke) Object.assign(o, { w: r2(c.lineWidth), j: c.lineJoin, e: c.lineCap, d: c.getLineDash() });
    if (c.globalCompositeOperation !== 'source-over') o.g = c.globalCompositeOperation;
    if (sh) o.h = [c.shadowBlur, c.shadowColor, c.shadowOffsetX, c.shadowOffsetY];
    if (c.filter !== 'none') o.f = c.filter;
    if ((clips.get(c) ?? []).length) o.l = clips.get(c);
    probes.set(k, Object.assign(o, extra));
  };
  const dim = (b) => Math.max(b[2] - b[0], b[3] - b[1]), sicht = (c, b) => b[2] > 0 && b[3] > 0 && b[0] < c.canvas.width && b[1] < c.canvas.height && c.globalAlpha > 0.003;
  const lw = (c) => { const t = tf(c), w = c.lineWidth * Math.hypot(t[0], t[1]); return `${w < 1 ? 'h' : w < 8 ? 'n' : 'w'}${c.lineJoin[0]}${c.lineCap[0]}${c.getLineDash().length ? 'D' : ''}`; };
  for (const n of ['fill', 'stroke']) { const f = P[n]; P[n] = function (...a) { if (!an(this)) return f.apply(this, a); const ops = opsOf(this, a); if (!ops.length) return; const b = box(ops, tf(this)); if (sicht(this, b)) add(this, `${n}:${form(ops)}:${gr(dim(b))}:${art(this, n === 'fill' ? this.fillStyle : this.strokeStyle)}${n === 'stroke' ? lw(this) : a.includes('evenodd') ? 'e' : ''}`, [n, ...(a.includes('evenodd') ? ['evenodd'] : [])], ops, b); }; }
  for (const n of ['fillRect', 'strokeRect', 'clearRect']) { const f = P[n]; P[n] = function (...a) { if (!an(this)) return f.apply(this, a); const b = box([['rect', ...a]], tf(this)); if (n !== 'clearRect' && sicht(this, b)) add(this, `${n}:${gr(dim(b))}:${art(this, n === 'fillRect' ? this.fillStyle : this.strokeStyle)}${n === 'strokeRect' ? lw(this) : ''}`, [n, ...a.map(r2)], null, b); }; }
  for (const n of ['fillText', 'strokeText']) { const f = P[n]; P[n] = function (...a) { if (!an(this)) return f.apply(this, a); const t = tf(this), px = (parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? 10)) * Math.hypot(t[0], t[1]), m = this.measureText(a[0]).width, b = box([['rect', a[1] - m, a[2] - px, m * 2, px * 2]], t); if (a[0] && sicht(this, b)) add(this, `${n}:${px < 18 ? 0 : px < 160 ? 1 : px < 320 ? 2 : 3}:${art(this, n === 'fillText' ? this.fillStyle : this.strokeStyle)}${n === 'strokeText' ? lw(this) : ''}`, [n, String(a[0]).slice(0, 12), r2(a[1]), r2(a[2])], null, b, { n: this.font, x: this.textAlign, y: this.textBaseline }); }; }
  const di = P.drawImage; P.drawImage = function (...a) { if (!an(this)) return di.apply(this, a); const i = a[0], w = i.naturalWidth || i.videoWidth || i.width, h = i.naturalHeight || i.videoHeight || i.height, d = a.length > 5 ? a.slice(5) : [a[1], a[2], a[3] ?? w, a[4] ?? h], sw = a.length > 5 ? a[3] : w, t = tf(this), b = box([['rect', ...d]], t), z = d[2] * Math.hypot(t[0], t[1]) / sw, cv = i instanceof HTMLCanvasElement || (window.OffscreenCanvas && i instanceof OffscreenCanvas);
    if (sicht(this, b)) add(this, `img:${cv ? 'c' : 'b'}:${z > 1.02 ? 'g' : z < 0.98 ? 'k' : 'e'}:${this.globalAlpha < 0.999 ? 'a' : 'o'}:${this.imageSmoothingEnabled ? this.imageSmoothingQuality[0] : '-'}${a.length > 5 ? 'q' : ''}`, ['drawImage', cv ? 1 : 0, r2(z)], null, b); };
}
const alle = new Map();
async function lauf(name, start, spiel) {
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  page.on('pageerror', (e) => console.log(name, 'Fehler', String(e).slice(0, 200)));
  await page.addInitScript(() => localStorage.setItem('x4-sektorbau-steuerung', 'zwei'));
  await page.addInitScript(aufnahme);
  await page.goto(url + (name.startsWith('prolog') ? '?welcome=1' : ''));
  await page.waitForTimeout(900);
  await start(page);
  await page.waitForFunction(() => window.__mg?.phase === 'play', null, { timeout: 60000 });
  await page.evaluate(() => { window.__probenAn = true; });
  await spiel(page);
  const l = await page.evaluate(() => [...window.__proben.values()]);
  let neu = 0;
  for (const p of l) if (!alle.has(p.k)) { alle.set(p.k, { ...p, von: name }); neu++; }
  console.log(name, l.length, 'Formarten, neu', neu);
  await page.close();
}
/** im Zeitraffer spielen, jedes n-te Bild zeichnen */
const raffer = (page, sek, jedes, bis = 9) => page.evaluate(async ([sek, jedes, bis]) => {
  const g = window.__mg.game, c = document.querySelector('#minigame canvas.mg-canvas').getContext('2d'), k = c.canvas.width / g.w;
  const u = g.update.bind(g), d = g.draw.bind(g); g.update = () => undefined; g.draw = () => undefined;
  let t = 0, bei = performance.now();
  for (let n = 0; t < sek && !g.result() && (g.prolog?.akt ?? 0) <= bis; n++) {
    if (g.prolog) { if (!g.prolog.locked) g.autopilot(); else if (g.prolog.still) g.prolog.auto(); g.hull = Math.max(g.hull, 45); } else { g.autopilot(); g.hull = Math.max(g.hull, 30); }
    u(1 / 60); t += 1 / 60;
    if (n % jedes === 0) { c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; d(c, performance.now() + t * 1000); }
    if (performance.now() - bei > 200) { await new Promise((r) => setTimeout(r)); bei = performance.now(); }
  }
}, [sek, jedes, bis]);
const kampf = (kind) => async (page) => {
  await page.click('.start-card[data-kind="mining"]', { timeout: 15000 });
  await page.evaluate(() => { window.__game.state.help = { coachOff: true }; });
  await playSim(page, kind, { mission: 'ueberleben' });
  await page.click('#minigame [data-mg="start"]', { timeout: 20000 });
};
const nur = process.argv[2];
// Prolog: die Akte gleichzeitig, jeder ab seinem Lesezeichen
if (!nur || nur === 'prolog') await Promise.all([[1, 1], [2, 3], [4, 4], [5, 6]].map(([a, b]) => lauf(`prolog-${a}`, async (p) => {
  if (a > 1) { await p.evaluate((akt) => localStorage.setItem('x4-sektorbau-prolog', JSON.stringify({ akt, facts: { kills: 3, name: 'Dickkopf', alarm: true, karrak: true } })), a); await p.reload(); await p.waitForTimeout(900); }
  await p.click(`#modal [data-act="prolog-${a > 1 ? 'resume' : 'start'}"]`);
}, (p) => raffer(p, 420, 6, b))));
if (nur !== 'prolog') await Promise.all(['xenon', 'pirates', 'khaak', 'heg'].map((k) => lauf(k, kampf(k), (p) => raffer(p, 240, 4))));
await browser.close();
const liste = [...alle.values()];
writeFileSync(process.argv[3] ?? new URL('../src/render/malproben.json', import.meta.url), '[\n' + liste.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n');
console.log('gesamt', liste.length);
