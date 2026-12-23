/**
 * Verdiente Fähigkeiten des Schweren Gefechts (Aufgaben siehe duelQuests.ts): zwei je Schiff, zusätzlich zur
 * Grundfähigkeit in duelShip.ts. Hier steht, was sie im Gefecht tun; duelSim.ts ruft diese Funktionen an festen Stellen auf.
 */
import { PLAIN, type Mod } from './duelGear';
import { DUEL_M, type Special } from './duelShip';
import { coverHit } from './cover';
import { facing, toWorld, wrap, type DBolt, type DuelShip, type DuelSim, type OwnFish, type Side } from './duelSim';
import type { Part } from './duelParts';

export interface Tricks {
  /** Trugbild der Mamba */ ghost: DuelShip | null;
  /** Auffangen: gesammelter Schaden für die nächste Salve; läuft gerade */ bank: number; held: boolean;
  /** Brandladung: Salve, die zündet; Brandstellen (Schiffsbild 0 … 1), Rest (s) und Schaden je Sekunde */ brandV: number; fires: { u: number; v: number }[]; burnT: number; burnD: number;
  /** Punktfeuer: das Ziel aller Türme */ spot: Part | null;
  /** Sperrfeuer: Zeit bis zum nächsten Schuss je Turm */ guard: number; guardI: number;
  /** Abpraller: Zeitpunkt des letzten */ bounce: number;
  /** Druckwelle: Mitte und Alter */ wave: { x: number; y: number; r: number; t: number } | null;
  /** Bugstrahl: Lage in diesem Bild, Zeit bis zum nächsten Schaden */ lance: { x: number; y: number; x2: number; y2: number; hit: boolean } | null; lanceT: number;
}
export const newTricks = (): Tricks => ({ ghost: null, bank: 0, held: false, brandV: -1, fires: [], burnT: 0, burnD: 0, spot: null, guard: 0, guardI: 0, bounce: -9, wave: null, lance: null, lanceT: 0 });

/** Torpedo der Dragon und seine beiden Abwandlungen */
export const isTorp = (id: Special): boolean => id === 'torpedo' || id === 'bohrer' || id === 'streu';
/** Reichweite des Fanghakens und der Druckwelle ab Rumpfmitte */
export const HOOK_R = 700;
export const waveR = (s: DuelSim): number => 430 + s.p.hl;
const LANCE = { range: 1500, tick: 0.1 };

/** noch lebendes Teil des Gegners: das angesagte, sonst das nächste, Türme zuerst */
export function pickSpot(s: DuelSim): Part | null {
  if (s.focusPart && s.focusPart.hp > 0) return s.focusPart;
  const at = (q: Part) => { const [x, y] = toWorld(s.e, (0.5 - q.v) * s.e.size, (q.u - 0.5) * s.e.size); return Math.hypot(x - s.p.x, y - s.p.y) + (q.tur < 0 ? 400 : 0); };
  return s.e.sys.flatMap((k) => k.parts).filter((q) => q.hp > 0).sort((a, b) => at(a) - at(b))[0] ?? null;
}
/** Geht es gerade? Der Haken braucht das Schiff in Reichweite, Punktfeuer ein Ziel */
export function ready(s: DuelSim, id: Special): boolean {
  if (id === 'haken') return Math.hypot(s.e.x - s.p.x, s.e.y - s.p.y) < HOOK_R + s.e.hl;
  if (id === 'punkt') return !!pickSpot(s);
  return true;
}
/** Auslösen */
export function start(s: DuelSim, id: Special): void {
  const T = s.tr, { p, e } = s, c = Math.cos(p.ang), n = Math.sin(p.ang);
  if (id === 'trugbild') T.ghost = { ...p, vx: p.vx * 0.4 + c * p.vmax * 0.75, vy: p.vy * 0.4 + n * p.vmax * 0.75, shield: [...p.shield], shT: [...p.shT], down: [...p.down], wear: [...p.wear] };
  else if (id === 'sporn') s.burst(p, c, n, 560);
  // wer gerade zielt, hat plötzlich nichts mehr im Visier
  else if (id === 'stille') s.loseSight();
  else if (id === 'fang') { T.bank = 0; T.held = true; }
  else if (id === 'punkt') T.spot = pickSpot(s);
  else if (id === 'welle') {
    const R = waveR(s); T.wave = { x: p.x, y: p.y, r: R, t: 0 };
    const near = (q: { x: number; y: number }, m = 0) => Math.hypot(q.x - p.x, q.y - p.y) < R + m;
    for (const q of s.torps) if (near(q)) q.hp = 0;
    s.bolts = s.bolts.filter((b) => b.from !== 'e' || !near(b));
    for (const w of s.wings) if (near(w)) { const d = Math.hypot(w.x - p.x, w.y - p.y) || 1, k = w.W.m > 80 ? 0.35 : 1; w.vx += ((w.x - p.x) / d) * 420 * k; w.vy += ((w.y - p.y) / d) * 420 * k; s.strike(w, 130); }
    for (const m of s.mines) if (near(m)) s.strike(m, 200);
    if (near(e, e.hl * 0.8)) {
      const d = Math.hypot(e.x - p.x, e.y - p.y) || 1, k = 150 / Math.max(1, Math.sqrt(e.mass));
      e.vx += ((e.x - p.x) / d) * k; e.vy += ((e.y - p.y) / d) * k;
      for (let i = 0; i < 4; i++) if (e.shield[i] > 1) { e.shield[i] = Math.max(1, e.shield[i] - e.shMax * 0.45); e.shT[i] = 0; }
      if (s.act && !s.act.run) s.stagger();
    }
  }
}
/** je Bild, nach dem Flug */
export function tick(s: DuelSim, dt: number): void {
  const T = s.tr, { p, e } = s, on = (id: Special) => s.on(id);
  const g = T.ghost;
  if (g) {
    if (!on('trugbild') || s.over) T.ghost = null;
    else {
      // fliegt einen Bogen um den Gegner, als säße jemand am Steuer
      const a = Math.atan2(g.y - e.y, g.x - e.x), d = Math.hypot(g.x - e.x, g.y - e.y), sd = wrap(g.ang - a) >= 0 ? 1 : -1, want = a + sd * (d < 320 + e.hl ? 1.1 : 1.8);
      g.ang = wrap(g.ang + Math.max(-1.6 * dt, Math.min(1.6 * dt, wrap(want - g.ang)))); const v = g.vmax * 0.8;
      g.vx += (Math.cos(g.ang) * v - g.vx) * Math.min(1, dt * 2); g.vy += (Math.sin(g.ang) * v - g.vy) * Math.min(1, dt * 2); g.x += g.vx * dt; g.y += g.vy * dt; g.push = 1;
    }
  }
  if (T.wave && (T.wave.t += dt) > 0.9) T.wave = null;
  if (on('haken') && s.mode !== 'tot' && !s.over) {
    // das Seil zieht heran und bremst; je schwerer der Gegner im Vergleich, desto mehr zieht es das eigene Schiff
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, gap = d - (p.hw + e.hw + 190), pull = Math.max(0, Math.min(1, gap / 200)) * 150 * dt, ke = p.mass / (p.mass + e.mass);
    e.vx += (dx / d) * pull * ke; e.vy += (dy / d) * pull * ke; p.vx -= (dx / d) * pull * (1 - ke) * 0.3; p.vy -= (dy / d) * pull * (1 - ke) * 0.3;
    e.vx *= 1 - Math.min(1, 1.1 * dt); e.vy *= 1 - Math.min(1, 1.1 * dt); e.spin *= 1 - Math.min(1, 3 * dt);
  }
  // Auffangen zu Ende: die gesammelte Wucht steckt fertig geladen in den Rohren
  if (T.held && !on('fang')) { T.held = false; if (!s.over && T.bank > 0) { s.charge = 1; s.reload = 0; } }
  if (on('punkt') && (!T.spot || T.spot.hp <= 0)) T.spot = pickSpot(s); else if (!on('punkt')) T.spot = null;
  if (on('sperrfeuer') && !s.over) {
    const live = s.tur.map((_, i) => i).filter((i) => s.gunUp(i));
    T.guard -= dt;
    while (live.length && T.guard <= 0) {
      T.guard += 0.3 / live.length;
      const R = 210 + p.hl, q = s.bolts.filter((b) => b.from === 'e' && Math.hypot(b.x - p.x, b.y - p.y) < R && (p.x - b.x) * b.vx + (p.y - b.y) * b.vy > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] ?? null, k = q ? null : s.torps.find((z) => z.hp > 0 && Math.hypot(z.x - p.x, z.y - p.y) < R + 90);
      const hit = q ?? k; if (!hit) { T.guard = Math.max(T.guard, 0.05); break; }
      const i = live[T.guardI++ % live.length], M = s.me.tur[i], [x, y] = toWorld(p, -M.v * p.size, M.u * p.size);
      s.tur[i].ang = Math.atan2(hit.y - y, hit.x - x);
      s.events.push({ t: 'guard', x, y, x2: hit.x, y2: hit.y });
      if (q) s.bolts.splice(s.bolts.indexOf(q), 1); else k!.hp -= 40;
    }
  }
  if (T.burnT > 0) {
    if (s.over || s.mode === 'ergeben') { T.burnT = 0; T.fires = []; }
    else { T.burnT -= dt; const q = T.burnD * dt; e.hull -= q; s.stats.dealt += q; s.count('Brandladung', q, 0, 0); if (T.burnT <= 0) T.fires = []; if (e.hull <= 0) s.kill(e); }
  }
  lance(s, dt);
}
/** Bugstrahl: vier Rohre, ein Strahl, fest in Bugrichtung */
function lance(s: DuelSim, dt: number): void {
  const T = s.tr; T.lance = null;
  if (!s.on('strahl') || s.over || s.board || s.mode === 'ergeben') return;
  const { p, e } = s, a = p.ang, c = Math.cos(a), n = Math.sin(a), [x, y] = toWorld(p, p.hl * 0.98, 0), x2 = x + c * LANCE.range, y2 = y + n * LANCE.range;
  const cv = coverHit(s.cover, x, y, x2, y2), h = s.mode === 'tot' ? null : s.shipHit(e, x, y, x2, y2), w = s.inWay(x, y, x2, y2), k = Math.min(cv ?? 1, h ?? 1), hit = h != null && h <= (cv ?? 1);
  T.lance = { x, y, x2: x + (x2 - x) * k, y2: y + (y2 - y) * k, hit };
  T.lanceT -= dt; if (T.lanceT > 0) return; T.lanceT = LANCE.tick;
  if (!s.open) { s.open = true; s.openAt = s.t; }
  // Jäger im Strahl halten ihn nicht auf
  if (w && w.k <= k) s.strike(w.hit, 60);
  const dmg = 27 * s.me.dmg * LANCE.tick * s.k('dmg') * 3.7;
  if (hit) { s.count('Bugstrahl', dmg, 1, 0); s.hurt(e, T.lance.x2, T.lance.y2, dmg, 'salve', false, LANCE_MOD, '#ffb46b'); } else if (cv != null) s.shove(T.lance.x2, T.lance.y2, c, n, dmg, 0.4);
}
const LANCE_MOD: Mod = { ...PLAIN, sh: 1.05, hu: 1.05, sys: 0.8 };

/** Treffer auf das eigene Schiff: was davon übrig bleibt (0 = nichts) */
export function guard(s: DuelSim, dmg: number, side: Side, kind: string): number {
  if (s.on('fang')) { s.tr.bank += dmg; return 0; }
  if (side === 0 && s.on('sporn')) return dmg * 0.3;
  if (side === 0 && s.on('spiegel') && kind !== 'rammen') return dmg * 0.25;
  return dmg;
}
/** Verstärkung der nächsten Salve aus aufgefangenem Schaden (1 … 2,6) */
export const bankK = (s: DuelSim): number => 1 + Math.min(1.6, s.tr.bank / 45);

/** Abpraller: Geschoss auf den Bug fliegt zurück; true, wenn es das tat */
export function bounce(s: DuelSim, b: DBolt, x: number, y: number): boolean {
  const { p, e } = s;
  if (b.from !== 'e' || !s.on('spiegel') || facing(p, x, y) !== 0) return false;
  const a = Math.atan2(e.y - y, e.x - x) + (s.rnd() - 0.5) * 0.24, v = Math.max(420, Math.hypot(b.vx, b.vy));
  s.tr.bounce = s.t; s.events.push({ t: 'bounce', x, y });
  s.count('Abpraller', 0, 0, 1);
  s.bolts.push({ x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dmg: b.dmg * 1.5, from: 'p', kind: 'salve', life: 900 / v, l0: 900 / v, seed: b.seed, volley: -1, gun: 'plasma', mod: PLAIN, col: '#bfe8ff', src: 'Abpraller' });
  return true;
}
/** Rammsporn: harter Einschlag, das Sechsfache eines gewöhnlichen Stoßes */
export function gore(s: DuelSim, x: number, y: number): void {
  s.spec.t = 0; s.freeze = Math.max(s.freeze, 0.14); s.events.push({ t: 'gore', x, y });
  s.count('Rammsporn', 210, 1, 1);
  s.hurt(s.e, x, y, 210 * s.k('dmg'), 'rammen', true, { ...PLAIN, sh: 1.1, sys: 1.5 });
  if (s.act && !s.act.run) s.stagger();
}
/** Einschlag eines abgewandelten Torpedos */
export const BOHR: Partial<Mod> = { pierce: 1, hu: 0.66, sys: 1.3 };
/** Streutorpedo: kurz vor dem Ziel sechs Köpfe, jeder auf ein anderes Teil */
export function scatter(s: DuelSim, q: OwnFish): OwnFish[] {
  const parts = s.e.sys.flatMap((k) => k.parts).filter((k) => k.hp > 0).sort((a, b) => (a.tur < 0 ? 1 : 0) - (b.tur < 0 ? 1 : 0) || a.hp / a.max - b.hp / b.max);
  if (!parts.length) return [q];
  s.events.push({ t: 'scatter', x: q.x, y: q.y });
  return Array.from({ length: 6 }, (_, i) => ({ x: q.x, y: q.y, ang: q.ang + (i - 2.5) * 0.32, v: 260, hp: 1, t: 0.05 - i * 0.03, kind: 'schwarm' as const, side: i < 3 ? -1 : 1, part: parts[i % parts.length] }));
}
export const partAt = (s: DuelSim, q: Part): [number, number] => toWorld(s.e, (0.5 - q.v) * s.e.size, (q.u - 0.5) * s.e.size);
/** Maßstab fürs Bild: Meter in Spielpunkte */ export const M = DUEL_M;
