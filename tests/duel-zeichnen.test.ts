// @ts-nocheck – Attrappe der Zeichenfläche: spielt Duelle durch, zeichnet dabei jede neue Lage und sucht Lücken im Text,
// ungültige Zahlen, Tasten außerhalb des Bilds und Tasten, die sich überlappen (hochkant und quer, alle Waffen und Türme)
import { expect, it } from 'vitest';
import { bot } from './duelBot';
import { DEFAULT_GEAR, GUN_IDS, MIS_IDS, TUR_IDS, gunsFor, setDuelGear, tursFor } from '../src/minigames/duelGear';
import { afterFight, choices, decide, goalOf, newHunt, onward, saveHunt, travel } from '../src/minigames/duelHunt';
const texts = []; let cur = '';
import { PART_IDS } from '../src/minigames/duelLoot';
const mk = () => { const c: any = { width: 390, height: 844, style: {}, dataset: {}, parentElement: null }; const m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const g: any = new Proxy({ canvas: c, globalAlpha: 1, globalCompositeOperation: 'source-over', font: '' }, { get: (t, k) => k in t ? t[k] : k === 'getTransform' ? () => m : k === 'measureText' ? (s: string) => ({ width: s.length * 0.52 * (parseFloat(String(t.font).match(/([\d.]+)px/)?.[1] ?? '13')) }) : k === 'fillText' ? (s) => { if (String(s).match(/undefined|NaN/)) texts.push(s); } : k === 'getImageData' || k === 'createImageData' ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray((w * h * 4) || 4) }) : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : (...a) => { if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) texts.push('NaN in ' + String(k) + ' ' + cur); }, set: (t, k, v) => { t[k] = v; return true; } });
  c.getContext = (k: string) => (k === '2d' ? g : null); return [c, g]; };
it('Schweres Gefecht zeichnet jede Lage fehlerfrei', async () => {
  globalThis.document = { createElement: () => mk()[0], documentElement: { classList: { contains: () => false } }, addEventListener() {} } as any;
  const store: any = {}; Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } }, configurable: true });
  const { DuelGame } = await import('../src/minigames/duel');
  const [, ctx] = mk(), seen = new Set<string>(), over = new Set(); let bad = 0;
  for (let n = 0; n < 21; n++) {
    store['x4-sektorbau-duell-waffen'] = JSON.stringify({ guns: [GUN_IDS[(2 * n) % 12], GUN_IDS[(2 * n + 1) % 12], GUN_IDS[(2 * n + 4) % 12]], tur: [TUR_IDS[n % 8], TUR_IDS[(n + 4) % 8]], missile: MIS_IDS[n % 4], shield: n % 2 ? 'schwer' : 'leicht' });
    store['x4-sektorbau-duell-gegner'] = n > 15 ? ['urmeter', 'reissbrett', 'urmeter', 'richtmass', 'reissbrett'][n - 16] : n > 13 ? 'khaak' : n > 11 ? 'senkblei' : n > 5 ? 'richtmass' : ['richtmass', 'rate', 'xenon'][n % 3]; store['x4-sektorbau-duell-geleit'] = String([0, 2, 9][n % 3]); store['x4-sektorbau-duell-lage'] = ['ruhe', 'falle', 'tor'][n - 6] ?? 'offen'; store['x4-sektorbau-duell-schiff'] = (['mamba', 'cobra', 'sturmfregatte'][n - 9] ?? ['klapperschlange', 'klapperschlange', 'dragon', 'balaur', 'chimera'][n - 16]) ?? 'dragon';
    store['x4-sektorbau-duell-verband'] = JSON.stringify(n % 4 === 3 ? { ships: [], sail: null, captain: 'steuer', debts: ['richtmass', 'rate'], lost: 0 } : n % 2 ? { ships: [{ id: ['rate', 'richtmass', 'senkblei'][n % 3], hull: 0.7, xp: 1 }], sail: ['rate', 'richtmass', 'senkblei'][n % 3], captain: ['geschuetz', 'maschine', 'steuer', 'funk'][n % 4], debts: [], lost: 0 } : { ships: [], sail: null, captain: 'steuer', debts: [], lost: 0 });
    const g: any = new DuelGame({ level: (n % 5) + 1, seed: 40 + n } as any); const q = n % 2 === 1; g.resize(q ? 844 : 390, q ? 390 : 844); g.auto = bot(40 + n, 0.5, true);
    for (let i = 0; i < 60 * 420 && !g.result(); i++) { if (n % 2 && i % 1000 === 999) g.sim.switchBridge(); if (g.sim.bridge === 'a' && i % 300 === 0) g.sim.special(); g.update(1 / 60); const a = g.sim.act; const key = [g.sim.bridge, g.sim.wreck, a?.kind, a?.locked, g.sim.ask?.id, g.sim.outcome, g.sim.gun, g.sim.order, g.sim.canBoard, !!g.sim.broken, q, g.rails.length > 0, g.sim.fish.length].join(); cur = key; if (!seen.has(key) || i % 90 === 0) { seen.add(key); g.draw(ctx, i * 16);
      const b = g.bolts(); for (let z = 0; z < b.n * 12; z++) if (!Number.isFinite(b.data[z])) bad++;
      const B0 = g.btns; for (let x = 0; x < B0.length; x++) { if (B0[x].x < -2 || B0[x].x + B0[x].w > g.w + 2 || B0[x].y < 0 || B0[x].y + B0[x].h > g.h + 2) over.add('Rand ' + key); for (let y = x + 1; y < B0.length; y++) { const A = B0[x], B = B0[y], w = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x), h = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y); if (w > 4 && h > 4) over.add(`${q ? 'quer' : 'hoch'} ${x}/${y} ${w | 0}x${h | 0} ask=${g.sim.ask?.id}`); } } } }
    expect(g.result().report.length).toBeGreaterThan(1);
  }
  expect([...new Set(texts)]).toEqual([]);
  expect(bad).toBe(0);
  expect([...over]).toEqual([]);
  expect(seen.size).toBeGreaterThan(100);
}, 120000);

it('Befehle zeichnen: Finger im Feld, über die Karte und mit der Maus, die Sticks bleiben frei', async () => {
  const { DuelGame } = await import('../src/minigames/duel'), [, ctx] = mk();
  for (const quer of [false, true]) for (const mitPrise of [true, false]) {
    localStorage.setItem('x4-sektorbau-duell-schiff', 'dragon'); localStorage.setItem('x4-sektorbau-duell-gegner', 'senkblei'); localStorage.setItem('x4-sektorbau-duell-geleit', '0'); localStorage.setItem('x4-sektorbau-duell-lage', 'offen'); localStorage.setItem('x4-sektorbau-duell-film', 'aus');
    localStorage.setItem('x4-sektorbau-duell-verband', JSON.stringify({ ships: mitPrise ? [{ id: 'richtmass', hull: 1, xp: 0 }] : [], sail: mitPrise ? 'richtmass' : null, captain: 'steuer', debts: [], lost: 0 }));
    const g: any = new DuelGame({ level: 1, seed: 7 } as any), s = g.sim; g.resize(quer ? 844 : 390, quer ? 390 : 844);
    const step = (n: number) => { for (let i = 0; i < n; i++) { if (s.ask) s.answer(0); s.p.hull = s.p.hullMax; g.update(1 / 60); } g.draw(ctx, g.t * 1000); };
    for (let i = 0; i < 60 && !s.open; i++) step(60); step(200); expect(s.open).toBe(true);
    const stroke = (id: number, p: [number, number][]) => { g.pointerDown(id, ...p[0]); for (let i = 1; i < p.length; i++) for (let k = 1; k <= 8; k++) { g.pointerMove(id, p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / 8, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / 8); if (k === 4) step(1); } g.pointerUp(id); };
    // feste Lage, damit der Strich wirklich im freien Feld liegt und nicht auf einem Schiff endet
    s.cover = []; s.torps = []; Object.assign(s.p, { x: 0, y: 330, vx: 0, vy: 0, ang: -1.57 }); Object.assign(s.e, { x: 60, y: -120, vx: 0, vy: 0, ang: 0 }); if (s.ally) Object.assign(s.ally.s, { x: -130, y: 330, vx: 0, vy: 0 }); g.camInit = false; step(1);
    const [cx, cy] = g.toScreen(quer ? -60 : -150, 20), ring: [number, number][] = [...Array(20).keys()].map((i) => { const [x, y] = g.toScreen(s.e.x, s.e.y); return [x + Math.cos(i / 3.1) * 90, y + Math.sin(i / 3.1) * 90]; });
    // freies Feld: ein Strich öffnet den Zeichenmodus und verlangsamt die Zeit, der linke Stick bleibt dabei nutzbar
    g.pointerDown(1, 60, g.h - 90); expect(g.L).toBeTruthy(); g.pointerMove(1, 60, g.h - 120);
    expect(g.freeAt(cx, cy)).toBe(true); const t0 = s.t; stroke(2, [[cx, cy], [cx + 30, cy + 10], [cx + 50, cy + 4]]); expect(g.cmd).toBeTruthy(); step(12); if (mitPrise) expect(s.t - t0).toBeLessThan(0.12); step(40); expect(g.cmd).toBeNull(); expect(g.L).toBeTruthy(); g.pointerUp(1);
    if (mitPrise) expect(s.ally.man.kind).toBe('bahn'); else { const at: [number, number] = g.toScreen(quer ? -60 : -150, 10); step(2); expect(s.helm).toBeNull(); stroke(2, [at, [at[0] + 30, at[1] + 10], [at[0] + 50, at[1] + 4]]); step(4); expect(s.helm.kind).toBe('kurs'); }
    // über die Karte: erst der Merkzettel, dann ein Kreis um den Gegner
    if (mitPrise) { expect(g.card).toBeTruthy(); const c = g.card; g.pointerDown(3, c.x + 20, c.y + 20); g.pointerUp(3); step(2); expect(g.cmd.full).toBe(true); g.pointerDown(3, c.x + 20, c.y + 20); g.pointerUp(3); expect(g.cmd).toBeNull(); }
    // Maus: Taste G, zeichnen statt feuern
    g.key('KeyG', true, false); expect(g.cmd.full).toBe(true); step(2); s.setAllyOrder('ziel'); g.mouse('down', ...ring[0], 0); for (const q of ring) g.mouse('move', ...q, 0); g.mouse('up', ...ring.at(-1)!, 0); expect(g.mouseDown).toBe(false); step(4);
    expect(g.cmd).toBeNull(); if (mitPrise) expect(s.ally.order).toBe('flanke'); else expect(s.helm.kind).toBe('bogen');
    expect([...new Set(texts)]).toEqual([]);
  }
}, 60000);

it('Gefechtshangar: jeder Platz öffnet Karten für alles, was dort hineinpasst, Einbau verändert Schiff und Werte', async () => {
  globalThis.window ??= { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) } as any;
  globalThis.Image ??= class { set src(v: string) { this.s = v; } get src() { return this.s; } s = ''; addEventListener() {} } as any;
  const { duelHangarView, duelStats, duelTeaser } = await import('../src/ui/duelHangar');
  localStorage.setItem('x4-sektorbau-duell-waffen', JSON.stringify(DEFAULT_GEAR)); localStorage.setItem('x4-sektorbau-duell-schiff', 'dragon');
  const home = duelHangarView({ level: 3 });
  expect(home.match(/data-act="duel-slot" data-slot=/g)).toHaveLength(9);
  for (const [slot, n] of [['g0', gunsFor('dragon').length], ['g2', gunsFor('dragon').length], ['t1', tursFor('dragon', 1).length], ['beute', PART_IDS.length], ['missile', MIS_IDS.length], ['shield', 2]] as const) {
    const html = duelHangarView({ level: 3, slot });
    expect(html.match(/class="hgr-card[ "]/g), slot).toHaveLength(n);
    if (slot !== 'beute') expect(html.match(/hgr-badge/g), slot).toHaveLength(1);
    expect(html).not.toMatch(/undefined|NaN|\[object/);
  }
  for (const [ship, hots] of [['mamba', 6], ['cobra', 8], ['sturmfregatte', 9], ['balaur', 5], ['chimera', 6], ['klapperschlange', 9], ['dragon', 9]] as const) {
    localStorage.setItem('x4-sektorbau-duell-schiff', ship);
    for (const slot of [undefined, 'g0', 'g1', 'shield'] as const) { const h = duelHangarView({ level: 3, slot }); expect(h, ship).not.toMatch(/undefined|NaN|\[object|src=""/); if (!slot) expect(h.match(/data-act="duel-slot" data-slot=/g), ship).toHaveLength(hots); }
  }
  const a = duelStats(DEFAULT_GEAR), b = duelStats(setDuelGear('g1', 'boson'));
  expect(b.rumpf).toBeLessThan(a.rumpf);
  expect(duelHangarView({ level: 3, prev: a })).toContain('hgr-g down');
  expect(duelTeaser()).toContain('Lanze');
});

it('Die Jagd: jede Ansicht einer ganzen Jagd ohne Lücken, Halte liegen im Bild und verdecken sich nicht', async () => {
  const { duelHuntView, foeSetup } = await import('../src/ui/duelHuntView'), { foeCards, huntCards } = await import('../src/ui/battleView');
  const seen = new Set<string>();
  for (let seed = 1; seed <= 36; seed++) {
    let h = newHunt(3, seed, (['dragon', 'mamba', 'cobra', 'sturmfregatte'] as const)[seed % 4], (['richtmass', 'senkblei', 'nest'] as const)[seed % 3]);
    const look = (pick?: number) => {
      saveHunt(h); const html = duelHuntView({ pick }) + huntCards(goalOf(h)) + foeCards() + foeSetup(); seen.add(h.phase);
      expect(html).not.toMatch(/undefined|NaN|\[object|src=""/);
      const at = [...html.matchAll(/jd-node [^"]*" style="left:([\d.]+)%;top:([\d.]+)%/g)].map((q) => [Number(q[1]) * 3.7, Number(q[2]) * 3.4]);
      for (const [x, y] of at) { expect(x).toBeGreaterThan(50); expect(x).toBeLessThan(320); expect(y).toBeGreaterThan(20); }
      at.forEach((a, i) => at.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `${seed} ${h.phase}`).toBeGreaterThan(54)));
    };
    for (let i = 0; i < 40 && h.phase !== 'ende'; i++) {
      look();
      if (h.phase === 'karte') { const k = (seed + i) % h.cols[h.route.length].length; look(k); h = travel(h, k); }
      else if (h.phase === 'folge') h = onward(h);
      else { const k = (seed + i) % choices(h).length, c = choices(h)[k]; h = c.fight ? afterFight(h, { how: seed % 2 ? 'zerstoert' : 'entkommen', carry: { ...h.ship, hull: 0.4, sys: { ...h.ship.sys, bug: 0 } }, foe: { hull: 0.2, scars: ['bug'], torps: 1 }, loot: false }) : c.no ? decide(h, choices(h).length - 1) : decide(h, k); }
    }
    look();
  }
  saveHunt(null);
  expect([...seen].sort()).toEqual(['ende', 'ereignis', 'folge', 'halt', 'karte']);
});

it('Verband im Dock: leer, belegt, mit Schulden, Rückfrage vor dem Zerlegen', async () => {
  const { fleetHtml, fleetLine } = await import('../src/ui/duelFleetView'), { saveFleet, fleet } = await import('../src/minigames/duelFleet'), was = fleet();
  saveFleet({ ships: [], sail: null, captain: 'steuer', debts: ['rate'], lost: 2 }); expect(fleetHtml()).toContain('Das Dock ist leer'); expect(fleetHtml()).toContain('Kantor'); expect(fleetLine()).toBe('');
  saveFleet({ ships: [{ id: 'rate', hull: 0.5, xp: 1 }, { id: 'senkblei', hull: 0.2, xp: 0 }, { id: 'richtmass', hull: 1, xp: 3 }], sail: 'senkblei', captain: 'maschine', debts: [], lost: 0 });
  const html = fleetHtml('rate'); expect(html).not.toMatch(/undefined|NaN|\[object|src=""/); expect(html.match(/fl-card /g)).toHaveLength(3); expect(html).toContain('Wirklich zerlegen?'); expect(html).toContain('Schwerenot'); expect(fleetLine()).toContain('20 %'); saveFleet(was);
});

it('verdiente Fähigkeiten zeichnen: alle vierzehn, solange sie wirken und danach', async () => {
  globalThis.Path2D ??= class {} as any; if (globalThis.window && !globalThis.window.setInterval) globalThis.window.setInterval = () => 0;
  const { DuelGame } = await import('../src/minigames/duel'), { QUESTS, resetQuests } = await import('../src/minigames/duelQuests'), [, ctx] = mk(); resetQuests(QUESTS.map((q) => q.id)); texts.length = 0;
  localStorage.setItem('x4-sektorbau-duell-lage', 'offen'); localStorage.setItem('x4-sektorbau-duell-geleit', '2'); localStorage.setItem('x4-sektorbau-duell-verband', 'null');
  for (const [n, q] of QUESTS.entries()) {
    localStorage.setItem('x4-sektorbau-duell-schiff', q.ship); localStorage.setItem('x4-sektorbau-duell-gegner', q.foe); setDuelGear('special', q.gives, q.ship);
    const g: any = new DuelGame({ level: 3, seed: 60 + n } as any); let used = 0; expect(g.sim.spc).toBe(q.gives); g.resize(n % 2 ? 844 : 390, n % 2 ? 390 : 844); g.auto = bot(60 + n, 0.7);
    // der Testspieler löst sie auch selbst aus: gezählt wird jedes Mal, wenn die Abklingzeit neu beginnt
    for (let i = 0, cd = 0; i < 60 * 150 && !g.result() && used < 3; i++) { if (g.sim.open && i % 40 === 0) g.sim.special(); const now = Math.max(g.sim.spec.cd, g.sim.torp.cd); if (now > cd + 1) used++; cd = now; g.update(1 / 60); if (i % 9 === 0) g.draw(ctx, i * 16); const b = g.bolts(); for (let z = 0; z < b.n * 12; z++) if (!Number.isFinite(b.data[z])) throw new Error(q.gives); }
    expect(used, q.gives).toBeGreaterThan(0); expect(Number.isFinite(g.sim.p.x + g.sim.e.x + g.sim.e.hull), q.gives).toBe(true);
  }
  expect(texts).toEqual([]); resetQuests();
}, 120000);
