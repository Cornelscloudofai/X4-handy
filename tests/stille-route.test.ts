// @ts-nocheck – Stille Fahrt: Route mit dem Finger zeichnen, ohne die Kamera zu stören, und ihr genau folgen
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { missionOf } from '../src/minigames/stille/missions';
import { curve, lengthOf, resample, smooth } from '../src/minigames/stille/route';
import { Sim, dist } from '../src/minigames/stille/sim';

let T = 0; beforeEach(() => { T = 1000; vi.spyOn(performance, 'now').mockImplementation(() => T); });
globalThis.window ??= Object.assign(globalThis, { addEventListener() {} }) as any; globalThis.window.setInterval ??= () => 0; globalThis.document ??= { createElement: () => ({ style: {}, dataset: {}, getContext: () => null, addEventListener() {} }), documentElement: { classList: { contains: () => false }, style: { setProperty() {} } }, addEventListener() {} } as any;
const ctx = (): any => new Proxy({ canvas: { width: 390, height: 844 } }, { get: (t, k) => (k in t ? t[k] : () => (k === 'getTransform' ? { a: 1 } : k === 'measureText' ? { width: 40 } : String(k).startsWith('create') ? { addColorStop() {} } : undefined)), set: (t, k, v) => { t[k] = v; return true; } });
async function game(squad = ['cobra', 'dragon']) {
  const { StilleGame } = await import('../src/minigames/stille/game'), g: any = new StilleGame({ level: 1, seed: 5, stille: { mission: 'jagd', squad } } as any); g.resize(390, 844); g.topBar = 70; g.kino.mode = 'aus'; g.phase('play'); g.auto = false; const u = g.sim.own[0]; g.cx = u.x; g.cy = u.y; g.z = g.zUser = 0.05; const c = ctx(); let n = 0;
  const frame = (k = 1) => { for (let i = 0; i < k; i++) { T += 33; g.update(0.033); g.draw(c, ++n * 33); } }, line = (id: number, L: number[][]) => { for (const [x, y] of L) { g.pointerMove(id, x, y); frame(); } }; frame(); return { g, u, frame, line, s: g.sim };
}
const L = [[120, 560], [140, 540], [170, 530], [200, 535], [230, 560], [250, 600], [255, 640]];
describe('Route zeichnen', () => {
  it('gleich ziehen verschiebt nur die Karte, kurz halten und ziehen zeichnet eine Route', async () => {
    const { g, u, frame, line } = await game(), x0 = g.cx; g.pointerDown(1, 100, 580); line(1, L); g.pointerUp(1, 255, 640); expect(u.to).toBeNull(); expect(g.cx).not.toBe(x0); expect(g.prot.some((e) => e[1] === 'follow')).toBe(false);
    const x1 = g.cx, y1 = g.cy, m = g.toMap(255, 640); g.pointerDown(2, 100, 580); frame(14); expect(g.drawing).toBe(true); line(2, L); expect(g.cx).toBe(x1); expect(g.cy).toBe(y1); g.pointerUp(2, 255, 640); const P = g.sim.legs(u); expect(P.length).toBeGreaterThan(5); expect(P.every((w) => w.line)).toBe(true); expect(dist(P.at(-1), m)).toBeLessThan(5); expect(u.lever).toBe(1); expect(g.drawing).toBe(false);
  });
  it('am Schiff losziehen wählt es aus und zeichnet; am Ende der Route weiterziehen verlängert sie', async () => {
    const { g, line, s } = await game(), d = s.own[1]; d.x = s.own[0].x + 2400; d.y = s.own[0].y + 1000; g.picked = new Set([s.own[0].id]); const [x, y] = g.toScr(d.x, d.y); g.pointerDown(1, x, y); line(1, [[x + 12, y - 12], [x + 30, y - 30], [x + 44, y - 60]]); g.pointerUp(1, x + 44, y - 60); expect([...g.picked]).toEqual([d.id]); const n = s.legs(d).length, len = lengthOf([d, ...s.legs(d)]); expect(n).toBeGreaterThan(1); expect(s.own[0].to).toBeNull();
    const E = s.legs(d).at(-1), [ex, ey] = g.toScr(E.x, E.y); g.pointerDown(2, ex, ey); line(2, [[ex - 14, ey - 14], [ex - 40, ey - 30], [ex - 80, ey - 30]]); g.pointerUp(2, ex - 80, ey - 30); expect(lengthOf([d, ...s.legs(d)])).toBeGreaterThan(len + 1200); expect(g.prot.at(-1)[1]).toBe('follow'); expect(g.prot.at(-1)[4]).toBe(1);
  });
  it('am Rand rückt die Karte nach, die Zeit läuft langsamer, ein zweiter Finger bricht ab', async () => {
    const { g, u, frame, line, s } = await game(); g.pointerDown(1, 100, 580); frame(14); line(1, [[200, 560], [300, 540], [382, 530]]); const x0 = g.cx, t0 = s.t, n = g.line.length; frame(30); expect(g.cx).toBeGreaterThan(x0 + 2000); expect(g.line.length).toBeGreaterThan(n + 10); expect(s.t - t0).toBeLessThan(0.45); g.pointerDown(2, 60, 300); expect(g.drawing).toBe(false); g.pointerUp(2, 60, 300); g.pointerUp(1, 382, 530); expect(u.to).toBeNull();
    // über das Auswahlrad: einmal sofort zeichnen, danach verschiebt Ziehen wieder die Karte
    g.cmd('route', ''); expect(g.arm).toBe('route'); g.pointerDown(3, 100, 580); line(3, L); g.pointerUp(3, 255, 640); expect(s.legs(u).length).toBeGreaterThan(4); expect(g.arm).toBeNull();
  });
  it('kurzes Tippen setzt weiter nur einen Punkt, Halten ohne Ziehen ebenso', async () => { const { g, u, frame, s } = await game(); g.pointerDown(1, 100, 600); frame(2); g.pointerUp(1, 100, 600); expect(s.legs(u).length).toBe(1); s.halt(s.own); g.pointerDown(2, 300, 620); frame(14); g.pointerUp(2, 300, 620); expect(s.legs(u).length).toBe(1); });
});
describe('Route folgen', () => {
  it('Glätten behält Anfang, Ende und Verlauf', () => { const raw = Array.from({ length: 200 }, (_, i) => ({ x: i * 40, y: Math.sin(i / 25) * 1500 + (i % 2 ? 40 : -40) })), P = smooth(raw); expect(P[0]).toEqual(raw[0]); expect(P.at(-1)).toEqual(raw.at(-1)); expect(P.length).toBeLessThan(65); expect(lengthOf(P)).toBeLessThan(lengthOf(raw)); expect(resample([{ x: 0, y: 0 }, { x: 1000, y: 0 }], 250).length).toBe(5); const V = curve([{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 800, y: 0 }, { x: 800, y: 400 }, { x: 800, y: 800 }], 10, 250); expect(V[2]).toBeLessThan(80); expect(V[1]).toBeLessThan(V[0]); });
  it('jedes Schiff bleibt auch bei voller Fahrt dicht an der Linie und hält am Ende', () => {
    const seg = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k); };
    for (const id of ['dragon', 'cobra', 'sturmfregatte', 'klapperschlange']) { const s: any = new Sim(missionOf('jagd'), 1, 5, [id]); s.units = s.units.filter((u) => u.side === 'own'); s.zones = []; s.regie.finds = []; s.regie.event = () => false; s.mission = { ...s.mission, tick() {} }; const u = s.own[0]; u.x = -9000; u.y = 0; u.ang = 0; const P = Array.from({ length: 41 }, (_, i) => ({ x: -9000 + i * 400, y: Math.sin(i / 5) * 2600 })); s.follow([u], P.slice(1)); u.lever = 3; const eta = s.eta(u).at(-1), D: number[] = []; let n = 0; while (u.to && s.t < 900) { s.update(0.05); s.events.length = 0; if (n++ % 20 === 0) D.push(Math.min(...P.slice(1).map((q, i) => seg(u, P[i], q)))); } expect(D.reduce((a, b) => a + b, 0) / D.length, id).toBeLessThan(130); expect(Math.max(...D), id).toBeLessThan(520); expect(dist(u, P[40])).toBeLessThan(200); expect(Math.abs(s.t - eta) / s.t, `${id}: ${Math.round(eta)} s geschätzt, ${Math.round(s.t)} s gefahren`).toBeLessThan(0.3); }
  });
  it('kleine Zacken bremsen nicht: Die Fahrt dauert kaum länger als auf einer geraden Linie', () => {
    const fahrt = (Y: (i: number) => number) => { const s: any = new Sim(missionOf('jagd'), 1, 5, ['dragon']); s.units = s.units.filter((u) => u.side === 'own'); s.zones = []; s.regie.finds = []; s.regie.event = () => false; s.mission = { ...s.mission, tick() {} }; const u = s.own[0]; u.x = -9000; u.y = 0; u.ang = 0; s.follow([u], smooth([{ x: -9000, y: 0 }, ...Array.from({ length: 160 }, (_, i) => ({ x: -8900 + i * 100, y: Y(i) }))]).slice(1)); u.lever = 3; while (u.to && s.t < 400) { s.update(0.05); s.events.length = 0; } return s.t; };
    const gerade = fahrt(() => 0), zackig = fahrt((i) => [0, 180, 60, -170, -90, 130][Math.floor(i / 3) % 6]); expect(zackig).toBeLessThan(gerade * 1.08);
  });
  it('eine Gruppe fährt nebeneinander her, Befehle an Wegpunkten gelten auch auf gezeichneten Routen', () => { const s: any = new Sim(missionOf('jagd'), 1, 5, ['cobra', 'dragon']), [a, b] = s.own; s.zones = []; a.x = 0; a.y = 0; b.x = 0; b.y = 900; s.follow([a, b], Array.from({ length: 20 }, (_, i) => ({ x: 300 + i * 300, y: 0 }))); expect(s.legs(a)[5].y).toBe(0); expect(s.legs(b)[5].y).toBeCloseTo(630, 0); b.to = b.route.shift(); const n = s.mark([a, b], 10, 0.5); s.tell([a, b], n, 'war', 0); expect(Math.abs(s.wayOf(a, n).x - s.wayOf(b, n).x)).toBeLessThan(5); a.lever = b.lever = 2; for (let i = 0; i < 20 * 90 && !(a.battle && b.battle); i++) s.update(0.05); expect(a.battle && b.battle).toBe(true); });
});
