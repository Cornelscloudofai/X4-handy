// @ts-nocheck – spielt ganze Einsätze, zeichnet dabei laufend und prüft jede Form: keine negativen Radien (die lassen den Browser
// abstürzen), keine ungültigen Zahlen, keine Lücken im Text, keine Tasten außerhalb des Bilds
import { expect, it } from 'vitest';
import { rush, sneak } from './stealthBot';
const bad = new Set<string>(); let at = '';
const RAD = { arc: [2], createRadialGradient: [2, 5], roundRect: [], ellipse: [2, 3] };
function surface() {
  const c: any = { width: 390, height: 844, style: {}, dataset: {}, parentElement: null }, m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const g: any = new Proxy({ canvas: c, globalAlpha: 1, font: '12px x' }, {
    get: (t, k) => k in t ? t[k] : (...a: any[]) => {
      if (k === 'getTransform') return m; if (k === 'measureText') return { width: String(a[0]).length * 6.4 };
      if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad.add(`${String(k)} ungültige Zahl (${at})`);
      for (const i of RAD[k as string] ?? []) if (a[i] < 0) bad.add(`${String(k)} negativer Radius (${at})`);
      if (k === 'fillText' && /undefined|NaN|\[object/.test(String(a[0]))) bad.add(`Text „${a[0]}“ (${at})`);
      if (String(k).startsWith('create')) return { addColorStop: (q: number) => { if (!(q >= 0 && q <= 1)) bad.add(`Farbverlauf ${q} (${at})`); } };
    }, set: (t, k, v) => { t[k] = v; return true; },
  });
  c.getContext = () => g; return g;
}
it('Stille Fahrt zeichnet jede Lage fehlerfrei, mit Sonden in jeder Ecke, hochkant und quer', async () => {
  globalThis.window ??= Object.assign(globalThis, { addEventListener() {} }) as any; globalThis.window.setInterval ??= () => 0;
  globalThis.document ??= { createElement: () => surface().canvas, documentElement: { classList: { contains: () => false } }, addEventListener() {} } as any;
  const store: any = {}; Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, configurable: true });
  const { StealthGame } = await import('../src/minigames/stealth'), ctx = surface(), ends = new Set<string>();
  const ships = ['dragon', 'cobra', 'sturmfregatte', 'klapperschlange'];
  for (let n = 0; n < 12; n++) {
    store['x4-sektorbau-stille-schiff'] = ships[n % 4]; const g: any = new StealthGame({ level: (n % 5) + 1, seed: 30 + n * 17 } as any), s = g.sim, q = n % 2 === 1, st = { next: 0 }; g.resize(q ? 844 : 390, q ? 390 : 844); g.topBar = 70;
    // Sonden in alle Ecken: dort sind Koordinaten negativ
    for (const [x, y] of [[-24000, -24000], [24000, -24000], [-24000, 24000]]) s.probes.push({ x, y, vx: x > 0 ? -120 : 90, vy: -40, t: 0 });
    for (let i = 0; i < 9000 && !g.result(); i++) {
      if (!s.outcome) (n % 3 === 2 ? rush : sneak)(s, st); g.speed = 10; g.update(1 / 30); at = `Runde ${n}, ${Math.round(s.t)} s`;
      if (i % 6 === 0) { if (i % 180 === 0) { g.zGo = g.z = [g.zMin, 0.02, 0.09, 0.5][(i / 180) % 4]; g.sel = [...s.contacts.keys()][(i / 180) % Math.max(1, s.contacts.size)] ?? null; g.follow = i % 360 === 0; if (!g.follow) { g.cx = 0; g.cy = 0; } } g.draw(ctx, i * 33); for (const b of g.btns) if (b.x < -8 || b.x + b.w > g.w + 8 || b.y < 0 || b.y + b.h > g.h + 6) bad.add(`Taste außerhalb ${Math.round(b.x)},${Math.round(b.y)} ${q ? 'quer' : 'hoch'}`); }
    }
    const r = g.result() ?? g.abort(); ends.add(s.outcome ?? 'abbruch'); expect(r.headline.length).toBeGreaterThan(5); expect(JSON.stringify(r)).not.toMatch(/undefined|NaN/);
  }
  expect([...bad]).toEqual([]); expect(ends.has('ueberfall') && ends.has('gestellt')).toBe(true);
}, 90000);
