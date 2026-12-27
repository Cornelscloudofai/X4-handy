// Schrift des Trailers „Welle um Welle“ als durchsichtige Bilder (1920 × 1080), alles wie ein japanischer Holzdruck: gezeichnete Wogen mit
// Schaumkrallen schwappen über die Schnitte (SCHWAPP in plan.mjs), ein roter Stempel nennt die Welle, dazu wenige Zeilen und der Titel
import { AT, BIS, FPS, SCHWAPP } from './plan.mjs';
const fonts = new URLSearchParams(location.search).get('fonts'), LAD = async (n, d, f, w = '400') => { const q = new FontFace(n, `url(/@fs${fonts}/@fontsource/${d}/files/${f}.woff2)`, { weight: w }); document.fonts.add(await q.load()); };
await Promise.all([LAD('Dela', 'dela-gothic-one', 'dela-gothic-one-latin-400-normal'), LAD('Zen', 'zen-antique', 'zen-antique-latin-400-normal')]);
const W = 1920, H = 1080, blatt = document.getElementById('c').getContext('2d'), neben = new OffscreenCanvas(W, H).getContext('2d'), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const rng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const TUSCHE = '#0d1d3a', NACHT = '#16315f', BLAU = '#2b5c93', HELL = '#8db7cd', PAPIER = '#f3ecd9', ROT = '#cf3320';
/** Faser und Druckkorn: liegt leicht über allem Gedruckten */
const korn = (() => { const c = new OffscreenCanvas(512, 512), x = c.getContext('2d'), r = rng(5); for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.05 + 0.12 * r()})` : `rgba(0,0,20,${0.05 + 0.12 * r()})`; x.fillRect(r() * 512, r() * 512, 20 + 90 * r(), 0.7 + 1.1 * r()); } return neben.createPattern(c, 'repeat'); })();

// ---------- Woge über dem Schnitt ----------
const VOR = 0.8, NACH = 0.8;
/** Vorderkante: oben neigt sich der Kamm vor, darunter eine Höhlung. y → Versatz nach vorn */
const kante = (y) => 300 * Math.exp(-(((y - 130) / 210) ** 2)) - 190 * Math.exp(-(((y - 610) / 270) ** 2)) + 60 * Math.exp(-(((y - 1040) / 160) ** 2)), hinten = (y) => 130 * Math.sin(y / 170 + 0.6) + 50 * Math.sin(y / 61);
/** Kralle: gebogener, spitz zulaufender Finger */
const finger = (p, x, y, w, l, biege) => { const d = [Math.cos(w), Math.sin(w)], q = [-d[1], d[0]], b = l * 0.17, tx = x + d[0] * l + q[0] * l * biege, ty = y + d[1] * l + q[1] * l * biege; p.moveTo(x - q[0] * b, y - q[1] * b); p.quadraticCurveTo(x + d[0] * l * 0.75 - q[0] * b, y + d[1] * l * 0.75 - q[1] * b, tx, ty); p.quadraticCurveTo(x + d[0] * l * 0.5 + q[0] * b * 0.9, y + d[1] * l * 0.5 + q[1] * b * 0.9, x + q[0] * b, y + q[1] * b); p.closePath(); };
const schaum = (saat, tab, dicht, gross, richtung) => { const r = rng(saat), p = new Path2D(), innen = new Path2D(); for (let y = -90; y < H + 120; y += dicht * (0.7 + 0.6 * r())) { const g = gross * (0.55 + 0.6 * r()) * (tab === kante ? 0.75 + 0.9 * Math.exp(-(((y - 150) / 230) ** 2)) : 1), x = tab(y), w0 = richtung > 0 ? 0.35 - 1.1 * clamp((160 - y) / 400, -0.4, 0.5) : Math.PI - 0.3; const rr = g * (0.34 + 0.14 * r()); p.moveTo(x + rr, y); p.arc(x - richtung * rr * 0.4, y, rr, 0, 7); for (let i = 0; i < 3; i++) finger(p, x - richtung * rr * 0.3, y + (i - 1) * rr * 0.6, w0 + (i - 1) * 0.75 + (r() - 0.5) * 0.4, g * (0.95 + 0.7 * r()), 0.62 - 0.2 * r()); innen.moveTo(x - richtung * rr * 0.6 + rr * 0.4, y + rr * 0.2); innen.arc(x - richtung * rr * 0.6, y + rr * 0.2, rr * 0.4, 0, 7); } return [p, innen]; };
const VORN = [schaum(11, kante, 74, 150, 1), schaum(23, (y) => kante(y) - 105, 66, 120, 1)], HECK = [schaum(37, hinten, 60, 84, -1)];
const tropfen = (saat, n, tab, weit, dir) => { const r = rng(saat); return Array.from({ length: n }, () => { const y = r() ** 1.3 * 900 - 60; return [tab(y) + dir * (60 + weit * r() ** 1.5), y, 3 + 13 * r() ** 2.2]; }); }, SPRITZ = tropfen(3, 120, kante, 420, 1), NASS = tropfen(9, 70, hinten, 300, -1);
/** t: Sekunden vor (−) und nach (+) dem Schnitt. Nur zwei Bilder lang ist alles bedeckt, sonst sieht man die Woge kommen und gehen */
function woge(c, t, seite) {
  c.save(); if (seite === 'r') { c.translate(W, 0); c.scale(-1, 1); } const p = (t + VOR) / (VOR + NACH), z = (k) => k * 0.72 + 0.28 * k * k * (3 - 2 * k), lead = mix(-780, 2330, z(clamp((t + VOR) / (VOR - 0.05)))) + Math.max(0, t) * 1500, tail = mix(-330, 2860, z(clamp((t - 0.03) / (NACH - 0.03)))), hub = 26 * Math.sin(p * 9);
  const linie = (q, tab, x0, k = 1) => { q.moveTo(x0 + tab(-80) * k, -80); for (let y = -50; y <= H + 90; y += 30) q.lineTo(x0 + tab(y) * k, y); };
  // Körper zwischen hinterer und vorderer Kante, darin Bänder, die der Kante folgen
  const K = new Path2D(); linie(K, kante, lead); for (let y = H + 90; y >= -80; y -= 30) K.lineTo(tail + hinten(y), y); K.closePath(); c.fillStyle = NACHT; c.fill(K); c.save(); c.clip(K);
  const B = [[70, 46, HELL], [150, 34, BLAU], [215, 60, HELL], [330, 90, BLAU], [470, 26, PAPIER], [530, 120, BLAU], [720, 40, HELL], [800, 150, BLAU], [1010, 30, PAPIER], [1080, 170, BLAU], [1300, 46, HELL], [1400, 190, BLAU], [1650, 34, PAPIER], [1740, 200, BLAU], [2000, 50, HELL], [2110, 260, BLAU], [2440, 40, PAPIER], [2540, 300, BLAU]];
  for (const [i, [x, b, f]] of B.entries()) { const k = Math.max(0.15, 1 - x / 1700), q = new Path2D(), d = (y) => 0.5 + 0.5 * Math.sin(y / (150 + 11 * i) + i * 1.7 + p * 2); q.moveTo(lead - x + kante(-80) * k, -80); for (let y = -50; y <= H + 90; y += 30) q.lineTo(lead - x + kante(y) * k + 14 * Math.sin(y / 90 + i), y); for (let y = H + 90; y >= -80; y -= 30) q.lineTo(lead - x - b * (0.18 + 0.82 * d(y)) + kante(y) * k + 14 * Math.sin(y / 90 + i), y); q.closePath(); c.fillStyle = f; c.fill(q); }
  c.restore(); c.lineJoin = 'round'; c.strokeStyle = TUSCHE; c.lineWidth = 7; c.stroke(K);
  // Schaum: erst alle Umrisse, dann alle Flächen, sonst läuft Tusche durch das Weiß
  for (const [L, x] of [[HECK, tail], [[VORN[1]], lead], [[VORN[0]], lead]]) for (const [q, innen] of L) { c.save(); c.translate(x, hub); c.strokeStyle = TUSCHE; c.lineWidth = 11; c.stroke(q); c.fillStyle = PAPIER; c.fill(q); c.fillStyle = HELL; c.globalAlpha = 0.75; c.fill(innen); c.restore(); }
  for (const [T, x, v] of [[SPRITZ, lead, 1 + 0.5 * p], [NASS, tail, 1]]) for (const [dx, y, r] of T) { c.beginPath(); c.arc(x + dx * v, y + hub * 1.6, r, 0, 7); c.lineWidth = 5; c.strokeStyle = TUSCHE; c.stroke(); c.fillStyle = PAPIER; c.fill(); }
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = korn; c.fillRect(0, 0, W, H); c.restore();
}


// ---------- Stempel mit der Wellennummer ----------
const siegel = (nr) => { const c = new OffscreenCanvas(420, 420), x = c.getContext('2d'), r = rng(nr * 7 + 1); x.translate(210, 210); const R = 160; x.beginPath(); for (let i = 0; i <= 80; i++) { const w = (i / 80) * 6.2832, n = 5.2, cs = Math.cos(w), sn = Math.sin(w), q = R * (Math.abs(cs) ** n + Math.abs(sn) ** n) ** (-1 / n) + 2.6 * (r() - 0.5); x.lineTo(q * cs, q * sn); } x.closePath(); x.fillStyle = ROT; x.fill(); x.globalCompositeOperation = 'destination-out'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineWidth = 6; x.strokeRect(-138, -138, 276, 276); x.font = '50px Dela'; x.letterSpacing = '5px'; x.fillText('WELLE', 3, -72); x.letterSpacing = '0px'; x.font = `${nr > 9 ? 158 : 212}px Dela`; const m = x.measureText(String(nr)); x.fillText(String(nr), -(m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, nr > 9 ? 98 : 112);
  // Abdruck ist nie ganz satt: kleine Fehlstellen und ausgefranste Ecken
  x.textAlign = 'left'; for (let i = 0; i < 260; i++) { const w = r() * 6.283, q = R * (0.35 + 0.75 * r()); x.globalAlpha = 0.25 + 0.6 * r(); x.beginPath(); x.ellipse(Math.cos(w) * q * 1.1, Math.sin(w) * q * 1.1, 0.8 + 3 * r() ** 3, 0.6 + 1.6 * r(), r() * 3, 0, 7); x.fill(); } /* Papier scheint durch, damit die Zahl auf jedem Bild zu lesen ist */ x.globalAlpha = 0.94; x.globalCompositeOperation = 'destination-over'; x.fillStyle = PAPIER; x.beginPath(); x.roundRect(-150, -150, 300, 300, 44); x.fill(); return c; };
const nrBild = new Map(), stempel = (nr, T, ab, bis, o = {}) => { if (T < ab || T > bis) return; const t = T - ab, k = t < 0.09 ? 1.45 - (0.45 * t) / 0.09 : 1 + 0.03 * Math.exp(-(t - 0.09) * 14), f = 1 - ss(bis - 0.35, bis, T); if (!nrBild.has(nr)) nrBild.set(nr, siegel(nr)); blatt.save(); blatt.translate(o.x ?? 540, o.y ?? 330); blatt.rotate(-0.07); blatt.scale(k * (o.k ?? 0.9), k * (o.k ?? 0.9)); blatt.globalAlpha = f * (t < 0.09 ? 0.75 : 1); blatt.shadowColor = 'rgba(4,8,20,.55)'; blatt.shadowBlur = 26; blatt.drawImage(nrBild.get(nr), -210, -210); blatt.restore(); };

// ---------- Zeilen ----------
/** erst fertig setzen, dann als Ganzes einblenden; dunkler Schein statt Kasten */
function zeile(text, T, a, b, o = {}) {
  if (T < a || T > b) return; const c = neben, g = o.size ?? 66, k = ss(0, o.ein ?? 0.35, T - a) * (1 - ss(b - (o.aus ?? 0.3), b, T)), x = o.x ?? 960, y = o.y ?? 968; c.save(); c.textAlign = o.links ? 'left' : 'center'; c.font = `${g}px ${o.f ?? 'Zen'}`; c.letterSpacing = `${g * (o.weit ?? 0.02)}px`; c.shadowColor = `rgba(4,10,26,${o.dunkel ?? 0.85})`; c.fillStyle = `rgba(4,10,26,${o.dunkel ?? 0.85})`; for (const s of [g * 0.8, g * 0.35, g * 0.12]) { c.shadowBlur = s; c.fillText(text, x, y); } c.shadowBlur = 0; c.fillStyle = o.c ?? PAPIER; c.fillText(text, x, y); if (o.f) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = korn; c.fillRect(0, 0, W, H); } c.restore(); blatt.globalAlpha = k; blatt.drawImage(c.canvas, 0, 0); blatt.globalAlpha = 1; c.clearRect(0, 0, W, H);
}
window.bild = (T) => {
  blatt.clearRect(0, 0, W, H); const Z = (n, text, ab, bis, o) => zeile(text, T, AT[n] + ab, AT[n] + bis, o), N = (n, nr, ab, dauer, o) => stempel(nr, T, AT[n] + ab, AT[n] + ab + dauer, o);
  Z('ruh', 'Keine Fracht. Keine Station.', 1.5, 4.0); Z('ruh', 'Nur du.', 4.6, 7.3);
  N('g_1', 1, 0.8, 2.6); N('g_4', 4, 0.8, 2.6); N('g_12', 12, 0.83, 2.6); N('g_15', 15, 0.83, 2.3, { x: 1030, y: 360 }); N('g_20', 20, 0.3, 2.8, { x: 370, y: 420 }); N('g_27', 27, 0.3, 2.6); N('g_neu', 1, 0.55, 1.9);
  Z('g_karte', 'Nach jeder Welle eine Verbesserung.', 0.4, 4.6, { size: 60, y: 1010 }); Z('linie', 'Und jede Welle ist größer als die letzte.', 1.3, 5.6);
  Z('wrack', 'Bis du fällst.', 1.1, 4.4);
  const t0 = AT.titel, e = BIS.titel - 0.1, tt = { f: 'Dela', links: true, x: 1010, ein: 0.05, aus: 0.7, weit: 0.01, dunkel: 0.5 }; zeile('WELLE', T, t0, e, { ...tt, size: 196, y: 268 }); zeile('UM WELLE', T, t0, e, { ...tt, size: 131, y: 412 }); zeile('Endloses Überleben · im Simulator', T, t0 + 1.7, e, { links: true, x: 1016, y: 486, size: 45, ein: 0.6, aus: 0.7, dunkel: 0.6 }); zeile('X4 SEKTORBAU', T, t0 + 3.1, e, { size: 40, weit: 0.42, y: 1000, ein: 0.8, aus: 0.7, dunkel: 0.6 });
  for (const [n, s] of Object.entries(SCHWAPP)) { const t = T - BIS[n]; if (t > -VOR && t < NACH) { neben.clearRect(0, 0, W, H); woge(neben, t, s); blatt.drawImage(neben.canvas, 0, 0); neben.clearRect(0, 0, W, H); } }
  return new Uint32Array(blatt.getImageData(0, 0, W, H).data.buffer).some((v) => v >>> 24 > 2);
};
window.daten = () => document.getElementById('c').toDataURL('image/png'); window.bereit = true;
