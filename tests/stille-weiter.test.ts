// @ts-nocheck – Weiterspielen, Rückblick, Angriffsplan und Kameramomente der Stillen Fahrt
import { beforeAll, describe, expect, it } from 'vitest';
import { STEP, apply, checksum } from '../src/minigames/stille/befehle';
import { KINO, Kino } from '../src/minigames/stille/kino';
import { MISSIONS, missionOf } from '../src/minigames/stille/missions';
import { Sim } from '../src/minigames/stille/sim';

function duel(squad: any[], foe: any, d: number) {
  const s = new Sim(missionOf('jagd'), 2, 5, squad); s.units = s.units.filter((u) => u.side === 'own'); s.zones = []; s.tracks.clear(); s.contacts.clear(); s.regie.finds = []; s.flags = { n: 9 };
  s.own.forEach((u, i) => { u.x = 0; u.y = i * 1500; u.ang = 0; }); const F = s.add(foe, 'heg', 'Prüfling', d, 0, { role: 'wache', ang: Math.PI, tag: 'ziel stur' }); return { s, F };
}
const store = new Map<string, string>();
beforeAll(() => {
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) } as any;
  globalThis.window ??= Object.assign(globalThis, { addEventListener() {} }) as any; globalThis.window.setInterval ??= () => 0;
  const el = (): any => ({ width: 390, height: 844, style: {}, dataset: {}, addEventListener() {}, getContext: () => null }); globalThis.document ??= { createElement: el, documentElement: { classList: { contains: () => false }, style: { setProperty() {} } }, addEventListener() {} } as any;
});
const ctx = (): any => new Proxy({ canvas: { width: 390, height: 844 } }, { get: (t, k) => (k in t ? t[k] : (...a) => (k === 'getTransform' ? { a: 1 } : k === 'measureText' ? { width: 40 } : String(k).startsWith('create') ? { addColorStop() {} } : undefined)), set: (t, k, v) => { t[k] = v; return true; } });

describe('Weiterspielen', () => {
  it('ein mitgeschriebener Einsatz ergibt beim Nachrechnen genau denselben Stand, auch mit Zeitraffer und Bildern dazwischen', async () => {
    const { StilleGame } = await import('../src/minigames/stille/game'), { weiter, keepWeiter } = await import('../src/minigames/stille/weiter');
    for (const [n, M] of MISSIONS.entries()) {
      const cfg = { level: 2, seed: 71 + n * 13, stille: { mission: M.id, squad: ['sturmfregatte', 'cobra', 'dragon'].slice(0, M.ships) } } as any, g: any = new StilleGame(cfg), c = ctx(), s = g.sim; g.resize(390, 844); g.topBar = 70; g.phase('play');
      const K = ['lever:2', 'battle', 'man:breit', 'sonde', 'en:waffe', 'scan', 'attack', 'bundle:1', 'torp', 'heavy', 'evade', 'koeder', 'use:tur', 'aim:antrieb', 'brake', 'cease', 'dist:60']; let k = n;
      for (let i = 0; i < 2600 && !s.outcome; i++) {
        g.kino.mode = 'aus'; g.speed = [1, 3, 10][Math.floor(i / 200) % 3]; g.update(0.011 + (i % 7) * 0.004); if (s.question) g.cmd('ans', '0'); if (i % 3 === 0) g.draw(c, i * 17);
        if (i % 60 === 20) { g.sel = [...s.contacts.keys()][k % Math.max(1, s.contacts.size)] ?? null; const [q, v = ''] = K[k++ % K.length].split(':'); g.cmd(q, v); } if (i % 150 === 40) { g.arm = null; g.kino.stop(); g.pointerDown(1, 120 + (i % 170), 220 + (i % 300)); g.pointerUp(1, 120 + (i % 170), 220 + (i % 300)); g.tab = null; }
      }
      const W = weiter('einzeln')!; if (s.outcome) continue; g.keep(); const V = JSON.parse(JSON.stringify(weiter('einzeln'))); expect(V.n).toBe(g.steps); expect(V.log.length).toBeGreaterThan(10); expect(W).toBeTruthy();
      const h: any = new StilleGame({ ...cfg, stille: { ...cfg.stille, weiter: V } }); h.resize(390, 844); expect(h.introHtml()).toContain('wird geladen'); for (let i = 0; i < 900 && h.load; i++) h.draw(c, i * 17); expect(h.load).toBeNull(); expect(h.lostLoad).toBe(false); expect(checksum(h.sim)).toBe(checksum(s)); expect(h.introHtml()).toContain('Weiterspielen'); expect(h.introHtml()).not.toMatch(/undefined|NaN/);
      // danach laufen beide Einsätze gleich weiter
      h.phase('play'); g.kino.mode = h.kino.mode = 'aus'; for (const q of [g, h]) { q.speed = 3; q.acc = 0; q.told = new Set(); q.cmd('lever', '3'); for (let i = 0; i < 200; i++) { q.speed = 3; q.update(1 / 30); if (q.sim.question) q.cmd('ans', '0'); } } expect(checksum(h.sim)).toBe(checksum(g.sim));
      // geänderte Regeln: Der Einsatz beginnt von vorn, statt falsch weiterzulaufen
      if (n === 1) { const x: any = new StilleGame({ ...cfg, stille: { ...cfg.stille, weiter: { ...V, sum: 'anders' } } }); for (let i = 0; i < 900 && x.load; i++) x.draw(c, i * 17); expect(x.lostLoad).toBe(true); expect(x.sim.t).toBe(0); expect(x.introHtml()).not.toContain('Weiterspielen'); }
      g.abort(); expect(weiter('einzeln')).toBeNull(); keepWeiter;
    }
  }, 60000);
  it('der Rückblick sammelt Bilder und Momente beider Seiten', async () => {
    const { Recorder } = await import('../src/minigames/stille/rueckblick'), make = () => new Sim(missionOf('versorger'), 2, 12, ['sturmfregatte', 'cobra']), s = make(), log: any[] = []; let n = 0; const O = s.own.map((u) => u.id); log.push([0, 'lever', O, 3], [0, 'course', O, 0, 0], [0, 'scan', [O[0]]]); for (const e of log) apply(s, e.slice(1)); while (s.t < 400 && !s.outcome) { if (s.question) { const o = ['ans', [], s.question.opts.length - 1]; log.push([n, ...o]); apply(s, o as any); } s.update(STEP); n++; s.events.length = 0; }
    const R = new Recorder(make(), log, n); let g = 0; while (R.run(50) < 1 && g++ < 200); expect(R.film.frames.length).toBeGreaterThan(300); expect(R.film.moments.length).toBeGreaterThan(0); expect(R.film.moments.map((m) => m.text).join(' ')).not.toMatch(/undefined|NaN/); const L = R.film.frames.at(-1)!.u; expect(L[0]).toBeCloseTo(s.units[0].x, 0);
  });
});

describe('Angriffsplan', () => {
  const plan = (cls: any[], foe: any, d: number) => { const q = duel(cls, foe, d); q.s.learn(q.F, 4, 0); return q; };
  it('Wegpunkte tragen Befehle: Fahrstufe, Gefecht, und beim Treiben genügt das Vorbeiziehen', () => {
    const { s } = plan(['cobra'], 'wachboot', 20000), u = s.own[0]; u.x = -9000; u.y = 12000; s.course([u], 5000, 12000); u.lever = 3; const n = s.mark([u], 0, 0.5), w = s.wayOf(u, n)!; expect(w.x).toBeCloseTo(-2000, -2); s.tell([u], n, 'lever', 0); expect(u.route.length).toBe(1); while (s.t < 200 && u.lever) { s.update(STEP); s.events.length = 0; } expect(u.lever).toBe(0); expect(u.x).toBeLessThan(-1000); expect(u.x).toBeGreaterThan(-3500);
    // zweiter Punkt neben der Treiblinie
    u.route = []; u.to = { x: u.x + 2500, y: u.y + 1100, n: 77, war: true }; for (let i = 0; i < 20 * 120 && !u.battle; i++) { s.update(STEP); s.events.length = 0; } expect(u.battle).toBe(true);
    s.tell([u], 77, 'war', 0); s.course([u], 0, 0); const k = s.mark([u], 0, 1); s.tell([u], k, 'war', 0); expect(s.wayOf(u, k)!.war).toBe(true); s.tell([u], k, 'war', 0); expect(s.wayOf(u, k)!.war).toBeUndefined(); s.tell([u], k, 'weg', 0); expect(s.wayOf(u, k)).toBeUndefined();
  });
  it('gemeinsam losschlagen: Der Erste wartet, dann treffen Torpedos und Geschosse fast zugleich ein', () => {
    const { s, F } = plan(['sturmfregatte', 'cobra'], 'fregatte', 9000), [a, b] = s.own; F.mood = F.role = 'liegt'; F.lever = 0; F.vx = F.vy = 0; F.battle = false; F.ready = 0; F.alerted = false; F.cls = { ...F.cls, ear: 0 }; for (const u of [a, b]) { u.battle = false; u.ready = 0; u.target = null; u.lever = 2; } a.x = F.x - 7000; a.y = F.y; b.x = F.x; b.y = F.y - 9000; a.vx = a.vy = b.vx = b.vy = 0;
    s.course([a], F.x - 4300, F.y); s.course([b], F.x, F.y - 4300); a.lever = b.lever = 2; for (const u of [a, b]) { const n = s.mark([u], 0, 1); s.tell([u], n, 'schlag', F.id); } expect(s.coming.length).toBe(2); const E: any[] = []; for (let i = 0; i < 20 * 400 && !F.beaten && !E.some((e) => e.t === 'ueberrascht'); i++) { s.update(STEP); for (const e of s.events.splice(0)) E.push({ ...e, at: s.t }); s.learn(F, 4, 0); }
    const P = E.filter((e) => e.t === 'platz'), G = E.filter((e) => e.t === 'schlag'); expect(P.map((e) => e.left)).toEqual([1, 0]); expect(G.length).toBe(1); expect(G[0].found).toBe(false); expect(E.some((e) => e.t === 'ueberrascht')).toBe(true); const hit = E.find((e) => e.t === 'treffer').at; expect(Math.abs(hit - (G[0].at + G[0].sec))).toBeLessThan(6); expect(E.some((e) => e.t === 'schuss' && e.id === a.id) || a.torps < a.cls.torps).toBe(true);
  });
  it('„Los“ zieht den Angriff vor, ein neuer Kurs nimmt ein Schiff heraus', () => {
    const { s, F } = plan(['sturmfregatte', 'cobra'], 'fregatte', 9000), [a, b] = s.own; for (const u of [a, b]) { u.x = u.id * 900 - 9000; u.y = 9000; s.course([u], u.x + 6000, u.y); s.tell([u], s.mark([u], 0, 1), 'schlag', F.id); } s.course([b], 0, 14000); expect(s.coming.map((u) => u.id)).toEqual([a.id]); expect(apply(s, ['los', []]).ok).toBe(true); expect(a.due).toBeTruthy(); expect(b.due).toBeNull(); s.brake([a]); expect(a.due).toBeNull(); expect(apply(s, ['los', []]).ok).toBe(false);
  });
  it('fällt eine Turmgruppe aus, ist ein Turm für immer weg, der letzte bleibt', () => {
    const { s, F } = plan(['klapperschlange'], 'zerstoerer', 5000); let k = 0; for (const u of s.units) for (const q of ['turmL', 'turmR'] as const) { const n = u.cls.mounts.filter((m) => m.sys === q).length; for (let i = 0; i < 9; i++) s.tear(u, q); expect(u.mounts.filter((m, i) => m.off && u.cls.mounts[i].sys === q).length).toBe(Math.max(0, n - 1)); k += n; } expect(k).toBeGreaterThan(4);
  });
});

describe('Kameramomente', () => {
  const at = (x: number) => () => ({ x, y: 0, size: 500 }), O = (id: number, prio: number, big: boolean, x = id) => ({ id, prio, big, cap: 't', shots: [{ d: 2, at: at(x) }] });
  it('das ganze Bild gibt es nur ohne Bedrohung; kommt eine dazu, schrumpft es zum Fenster', () => {
    let free = true; const k = new Kino(() => free); k.mode = 'auto'; k.step(30); expect(k.offer(O(1, 4, true))).toBe(true); expect(k.full).toBe(true); expect(k.pace).toBe(KINO.full); free = false; k.step(0.1); expect(k.full).toBe(false); expect(k.take).not.toBeNull(); k.stop(); expect(k.take).toBeNull();
    k.step(30); expect(k.offer(O(1, 4, true))).toBe(true); expect(k.full).toBe(false); expect(k.pace).toBe(1); for (let i = 0; i < 25; i++) k.step(0.1); expect(k.take).toBeNull(); expect(k.offer(O(2, 2, false))).toBe(false); k.step(KINO.gapWin); expect(k.offer(O(2, 2, false))).toBe(true); expect(k.offer(O(3, 2, false))).toBe(false); expect(k.offer(O(3, 5, false))).toBe(true);
  });
  it('„Nur Fenster“ nimmt nie das ganze Bild, „Aus“ zeigt nichts', () => { const k = new Kino(() => true); k.step(99); k.mode = 'fenster'; k.offer(O(1, 5, true)); expect(k.full).toBe(false); expect(k.take).not.toBeNull(); k.stop(); k.step(99); k.mode = 'aus'; expect(k.offer(O(1, 5, true))).toBe(false); });
});
