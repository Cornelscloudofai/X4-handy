// @ts-nocheck – spielt ganze Einsätze mit Attrappen-Zeichenfläche und prüft jede Form: keine negativen Radien (die lassen den
// Browser abstürzen), keine ungültigen Zahlen, keine Lücken in Texten. Dazu jeder Befehl des Bedienfelds in jeder Lage.
import { expect, it } from 'vitest';
import { command } from './stilleBot';
const bad = new Set<string>(); let at = '';
const RAD = { arc: [2], createRadialGradient: [2, 5], ellipse: [2, 3] };
function surface() {
  const c: any = { width: 390, height: 844, style: {}, dataset: {}, parentElement: null, addEventListener() {} }, m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const g: any = new Proxy({ canvas: c, globalAlpha: 1, font: '12px x' }, {
    get: (t, k) => k in t ? t[k] : (...a: any[]) => {
      if (k === 'getTransform') return m; if (k === 'measureText') return { width: String(a[0]).length * 6.4 };
      if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad.add(`${String(k)} ungültige Zahl (${at})`);
      for (const i of RAD[k as string] ?? []) if (a[i] < 0) bad.add(`${String(k)} negativer Radius (${at})`);
      if (k === 'fillText' && /undefined|NaN|\[object/.test(String(a[0]))) bad.add(`Text „${a[0]}“ (${at})`);
      if (String(k).startsWith('create')) return { addColorStop: (q: number) => { if (!(q >= 0 && q <= 1)) bad.add(`Farbverlauf ${q} (${at})`); } };
    }, set: (t, k, v) => { t[k] = v; return true; },
  });
  c.getContext = (k: string) => (k === '2d' ? g : null); return g;
}
const CMDS = ['battle', 'tab:waffen', 'fire:0', 'fire:1', 'use:bug', 'use:bug', 'use:tur', 'use:tur', 'aim:antrieb', 'aim:', 'torp', 'heavy', 'bundle:0', 'evade', 'bundle:3', 'bundle:', 'tab:haltung', 'man:breit', 'dist:60', 'man:bug', 'dist:135', 'man:heck', 'man:ab', 'man:kurs', 'brake', 'tab:technik', 'en:schild', 'en:waffe', 'en:antrieb', 'en:gleich', 'focus:feuer', 'focus:antrieb', 'focus:auto', 'tab:signal', 'scan', 'sonde', 'koeder', 'attack', 'cease', 'attack', 'untarget', 'speed:0', 'speed:10', 'all', 'cam', 'lever:2'];
it('Stille Fahrt zeichnet jeden Einsatz fehlerfrei, hochkant und quer, mit allen Befehlen', async () => {
  globalThis.window ??= Object.assign(globalThis, { addEventListener() {} }) as any; globalThis.window.setInterval ??= () => 0;
  globalThis.document ??= { createElement: () => surface().canvas, documentElement: { classList: { contains: () => false }, style: { setProperty() {} } }, addEventListener() {} } as any;
  const { StilleGame } = await import('../src/minigames/stille/game'), { MISSIONS } = await import('../src/minigames/stille/missions'), ctx = surface(), S = ['dragon', 'cobra', 'sturmfregatte', 'klapperschlange']; let wins = 0;
  for (const [n, M] of MISSIONS.entries()) {
    const g: any = new StilleGame({ level: 1 + (n % 2), seed: 30 + n * 17, stille: { mission: M.id, squad: [S[(n + 2) % 4], S[n % 4], S[(n + 1) % 4]] } } as any), s = g.sim, q = n % 2 === 1; g.resize(q ? 844 : 390, q ? 390 : 844); g.topBar = 70;
    for (let k = 0; k < 6; k++) { at = `${M.id} Besprechung ${k}`; g.page = k; g.draw(ctx, k * 33); if (/undefined|NaN/.test(g.introHtml())) bad.add(at); } g.phase('play'); let k = 0;
    for (let i = 0; i < 9000 && !g.result(); i++) {
      if (!s.outcome && !s.question) command(s); if (s.question && i % 9 === 0) g.cmd('ans', '0'); if (!s.question && i % 40 === 0 && s.t < 260) { const [c, v = ''] = CMDS[k++ % CMDS.length].split(':'); g.cmd(c, v); } if (!g.film) g.speed = 10; g.update(1 / 30); at = `${M.id}, ${Math.round(s.t)} s`; if (g.outro) g.nextLine();
      if (i % 5 === 0) { if (i % 150 === 0) { g.zUser = [0, 0.02, 0.09, 0.6][(i / 150) % 4]; g.sel = [...s.contacts.keys()][(i / 150) % Math.max(1, s.contacts.size)] ?? null; g.auto = i % 300 === 0; if (!g.auto) { g.cx = -s.H; g.cy = s.H; } } g.draw(ctx, i * 33); }
      if (i % 170 === 60) { g.pointerDown(1, 200, 300); for (let j = 1; j < 9; j++) g.pointerMove(1, 200 + j * 12, 300 - j * 9); g.pointerUp(1, 296, 228); g.pointerDown(2, 150, 400); g.pointerUp(2, 150, 400); }
      if (s.t > 1300 && !s.outcome) s.end(false, 'verloren');
    }
    const r = g.result() ?? g.abort(); if (r.success) wins++; expect(r.headline.length).toBeGreaterThan(3); expect(JSON.stringify(r) + JSON.stringify(g.log)).not.toMatch(/undefined|NaN|\[object/);
  }
  expect([...bad]).toEqual([]); expect(wins).toBeGreaterThan(1);
  // Endet der Einsatz durch eine Antwort oder den Knopf „Einsatz beenden“, kommt trotzdem die Auswertung; im Feldzug wird sie eingetragen
  const { newFeldzug, startOf, settle } = await import('../src/minigames/stille/feldzug'), z = newFeldzug(2, ['sturmfregatte', 'cobra'], 3); z.at = 1; for (const how of ['ans', 'won']) {
    const day = z.day, U = z.ships.slice(0, 2).map((q) => q.uid), F = startOf(z, 'versorger', U, (r) => settle(z, 'versorger', U, r)), g: any = new StilleGame({ level: 2, seed: 9, stille: { mission: 'versorger', squad: F.ships.map((q) => q.id), feldzug: F } } as any); g.resize(390, 844); g.phase('play'); g.update(0.03); if (how === 'ans') g.sim.ask({ who: 'gegner', text: 'Wir geben auf.', opts: [{ label: 'Gut', go: (s: any) => s.end(true, 'aufgegeben') }] }); else g.sim.flags.won = 1; g.cmd(how, '0'); for (let i = 0; i < 400 && !g.result(); i++) { g.update(1 / 30); if (g.outro) g.nextLine(); } expect(g.result()?.success, how).toBe(true); expect(JSON.stringify(g.result().lines)).toContain('Teile erbeutet'); expect(z.day).toBe(day + 1);
  }
}, 90000);
