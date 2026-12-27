// Echte Spielszenen für den Trailer „Schweres Gefecht“: Das Spiel läuft unverändert, nur Uhr und Zufall gehören uns. Ein Testspieler
// (tests/duelBot.ts) steuert; die beiden Sticks zeigen seine Eingaben. Jede Szene spult bis zu einem Augenblick vor und nimmt ab dort auf.
let clock = 1000, waiting = []; window.requestAnimationFrame = (f) => { waiting.push(f); return waiting.length; }; performance.now = () => clock; { let a = 7; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const K = { ton: '0', 'duell-film': 'aus', 'duell-lage': 'offen', 'duell-geleit': '0' }; for (const [k, v] of Object.entries(K)) localStorage.setItem('x4-sektorbau-' + k, v);
await import('/src/styles.css'); const { openMinigame } = await import('/src/minigames/host.ts'), { bot } = await import('/tests/duelBot.ts');
const Q = new URLSearchParams(location.search); for (const [n, w] of [['barlow', 400], ['barlow', 500], ['barlow', 600], ['barlow', 700], ['chakra-petch', 500], ['chakra-petch', 600], ['chakra-petch', 700]]) { const f = new FontFace(n === 'barlow' ? 'Barlow' : 'Chakra Petch', `url(/@fs${Q.get('fonts')}/@fontsource/${n}/files/${n}-latin-${w}-normal.woff2)`, { weight: String(w) }); document.fonts.add(await f.load()); }
const G = () => window.__mg.game, tick = (dt) => { clock += dt * 1000; const L = waiting; waiting = []; for (const f of L) f(clock); for (const a of document.getAnimations()) { a.pause(); a.currentTime = (a.currentTime ?? 0) + dt * 1000; } };
/** beide Sticks so zeigen, wie der Testspieler sie hält */
const sticks = (g, i) => { const w = (k, a) => k + Math.atan2(Math.sin(a - k), Math.cos(a - k)) * 0.35; const r = g.R?.id === 99 ? w(Math.atan2(g.R.ky, g.R.kx), i.aim ?? 0) : i.aim ?? 0, l = i.charge ? 0.97 : 0.55, q = g.L?.id === 98 ? [g.L.kx + (i.mx * 0.92 - g.L.kx) * 0.3, g.L.ky + (i.my * 0.92 - g.L.ky) * 0.3] : [i.mx * 0.92, i.my * 0.92]; g.R = { id: 99, ox: g.home('r')[0], oy: g.home('r')[1], kx: Math.cos(r) * l, ky: Math.sin(r) * l }; g.L = { id: 98, ox: g.home('l')[0], oy: g.home('l')[1], kx: q[0], ky: q[1] }; };
const weit = (s) => Math.hypot(s.p.x - s.e.x, s.p.y - s.e.y), angriff = (...k) => (s) => s.act && k.includes(s.act.kind);
/** Gegner, eigenes Schiff, Startzahl, Augenblick; vor: danach noch so viele Sekunden vorspulen; mach: Eingriff in die Lage */
export const S = {
  g_anruf: { foe: 'richtmass', bis: (s) => s.ask, vor: 0.1, seed: 105 },
  g_salve: { foe: 'richtmass', bis: (s) => s.open && s.charge > 0.35 && s.t > 9, seed: 105 },
  g_stoss: { foe: 'richtmass', bis: angriff('speer'), seed: 107 },
  g_ramme: { foe: 'richtmass', bis: angriff('rammen'), seed: 105, max: 200 },
  g_brand: { foe: 'richtmass', bis: (s) => s.open && s.t > 26 && !s.ask && weit(s) < 420, seed: 115, mach: (s) => { s.p.hull = s.p.hullMax * 0.46; s.p.shield.fill(0); s.due = { id: 'feuer', u: 0, v: 0.2 }; s.hadCrisis = true; }, vor: 0.5, koennen: 0.35 },
  g_rate: { foe: 'rate', bis: angriff('breitseite', 'enter', 'haken'), seed: 105 },
  g_xenon: { foe: 'xenon', bis: angriff('breitseite', 'speer', 'strahl', 'fluten'), seed: 105 },
  g_khaak: { foe: 'khaak', bis: (s) => s.rays.length > 0, seed: 105 },
  g_senk: { foe: 'senkblei', ship: 'sturmfregatte', bis: angriff('breitseite'), seed: 105 },
  g_breit: { foe: 'richtmass', bis: (s) => s.act?.kind === 'breitseite' && weit(s) < 360 && s.t > 20, seed: 124, vor: 0.5 },
};
let now = null, frame = -1;
/** Das Spiel sagt selbst, wann es welchen Klang spielt: [Zeit, Name, Angaben]. ton.js spielt sie an derselben Stelle */
window.toene = []; { const { sfx } = await import('/src/audio/sounds.ts'); for (const k of Object.keys(sfx)) { const f = sfx[k]; sfx[k] = (...a) => { if (frame >= 0) window.toene.push([+(frame / 24).toFixed(3), k, ...a.map((v) => (typeof v === 'number' ? +v.toFixed(2) : v))]); return f(...a); }; } }
const start = (n, o = {}) => { const c = { koennen: 0.7, max: 90, ...S[n], ...o }; localStorage.setItem('x4-sektorbau-duell-schiff', c.ship ?? 'dragon'); localStorage.setItem('x4-sektorbau-duell-gegner', c.foe); localStorage.setItem('x4-sektorbau-duell-lage', c.lage ?? 'offen'); openMinigame('duell', { level: c.stufe ?? 3, seed: c.seed }, undefined, true); return c; };
window.bild = async (n, i, o) => {
  if (now !== n) { now = n; frame = -1; window.toene.length = 0; const c = (window.szene = start(n, o)); for (let k = 0; k < 40 && !window.__mg?.game; k++) { await new Promise((r) => setTimeout(r, 100)); tick(1 / 24); } document.querySelector('#minigame [data-mg="start"]')?.click(); const g = G(); g.hint = () => {}; g.auto = bot(c.seed, c.koennen); let z = 0; while (!c.bis(g.sim, g) && z++ < c.max * 60 && !g.sim.done) g.update(1 / 60); if (z >= c.max * 60 || g.sim.done) console.error('nicht erreicht', n, g.sim.outcome); c.mach?.(g.sim, g); for (let k = 0; k < (c.vor ?? 0) * 60; k++) g.update(1 / 60); g.sim.events.length = 0; sticks(g, g.auto(g.sim)); for (let k = 0; k < 12; k++) { tick(0.001); await new Promise((r) => setTimeout(r, 60)); } }
  const g = G(); while (frame < i) { frame++; tick(1 / 24); sticks(g, g.auto(g.sim)); window.szene.step?.(g.sim, g, frame / 24); }
};
window.lage = () => { const g = G(), s = g.sim; return { t: +s.t.toFixed(1), act: s.act?.kind ?? null, mode: s.mode, p: +(s.p.hull / s.p.hullMax).toFixed(2), e: +(s.e.hull / s.e.hullMax).toFixed(2), d: Math.round(Math.hypot(s.p.x - s.e.x, s.p.y - s.e.y)), z: +g.zoom.toFixed(2), done: s.done }; };
window.bereit = true;
