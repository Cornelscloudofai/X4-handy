/**
 * Explosionen je Fraktion – gemeinsam für Welleneinsatz und Schweres Gefecht. Hier entstehen nur die Teilchen; Licht,
 * Erschütterung und Klang setzt der jeweilige Modus dazu.
 */
import type { Particles } from '../minigames/common';

/** Machart einer Explosion: std (eigene Schiffe, Raketen, Frachter) oder je Fraktion des zerstörten Schiffs */
export type ExplStyle = 'std' | 'pirate' | 'xenon' | 'khaak' | 'heg';
/**
 * Explosionen je Fraktion. Piraten: schmutziges Feuer, schwerer schwarzer Rauch, viel rostiger Schrott. Xenon: kühler
 * Blitz, dunkles Metall mit rotglühenden Kanten, roter Funkenschauer, kaum Rauch. Kha'ak: violettes Plasmafeuer,
 * leuchtende Kristallnadeln, Leuchtstaub statt Rauch. Hegemonie: blauweißer Blitz, bläuliches Plasmafeuer mit einzelnen orangen Bällen, Stahl mit weißblau glühenden Kanten.
 * fireN/smokeN/chunkN: Menge im Verhältnis zur Grundform; tone: Machart der Splitter (siehe Particle.tone)
 */
export const EXPL: Record<ExplStyle, { flash: string; fire: string; fire2: [string, string]; smoke: [string, string] | null; dust?: string; shard: string | null; tone: number; spark: string; extraSpark?: string; ember: [string, string]; ring: string | null; fireN: number; smokeN: number; chunkN: number }> = {
  std: { flash: '#ffd9a0', fire: '#ff8a3a', fire2: ['#ffb24a', '#ff6a2a'], smoke: ['#5e554c', '#4a4440'], shard: null, tone: 0, spark: '#fff2c8', ember: ['#ffb050', '#ff7a30'], ring: null, fireN: 1, smokeN: 1, chunkN: 1 },
  pirate: { flash: '#ffc890', fire: '#ff7020', fire2: ['#ff9a30', '#e0501a'], smoke: ['#2e2824', '#3a322c'], shard: '#8a6a52', tone: 0, spark: '#ffd8a0', ember: ['#ff9a40', '#ff6020'], ring: '#ff9a5a', fireN: 1.6, smokeN: 1.6, chunkN: 1.4 },
  xenon: { flash: '#ffe0e0', fire: '#ff4a30', fire2: ['#ff7a5a', '#d0201a'], smoke: ['#3a3a3e', '#2c2c30'], shard: '#5a5c62', tone: 2, spark: '#ffb0a8', extraSpark: '#ff3a3a', ember: ['#ff5a4a', '#ff2a2a'], ring: '#ff6a6a', fireN: 0.8, smokeN: 0.5, chunkN: 1.2 },
  khaak: { flash: '#f0dcff', fire: '#b45cff', fire2: ['#d9a6ff', '#8a3ae0'], smoke: null, dust: '#6a3aa0', shard: '#c77dff', tone: 1, spark: '#f0d8ff', ember: ['#e0b0ff', '#b45cff'], ring: '#c98cff', fireN: 1, smokeN: 1, chunkN: 1.2 },
  heg: { flash: '#dceaff', fire: '#7fb0ff', fire2: ['#a8d0ff', '#ff9a4a'], smoke: ['#4c5058', '#3c4048'], shard: '#7088a8', tone: 3, spark: '#cfe6ff', ember: ['#bfe0ff', '#ffb070'], ring: '#9fc8ff', fireN: 1, smokeN: 1, chunkN: 1.1 },
};

/** Trümmer, Funken, Feuerball, Rauch und Druckwelle. rad: Größe in Spielpunkten (etwa halbe Schiffslänge), dx/dy: Fahrt des Schiffs, die alle Teile mitnehmen */
export function explodeFx(fx: Particles, style: ExplStyle, x: number, y: number, color: string, size: number, rad: number, dx = 0, dy = 0): void {
  const first = fx.list.length;
  const sp = Math.max(220 * Math.sqrt(size), rad * 2.2), R = Math.random, st = EXPL[style], pick = (c: [string, string]) => (R() < 0.5 ? c[0] : c[1]);
  // Lichtblitz beim Zünden
  fx.add({ x, y, color: st.flash, size: rad * 2.2, kind: 'flash', max: 0.16 + Math.min(0.12, rad / 1500) });
  // Rauch zuerst (liegt hinter dem Feuer): mehrere wogende Wolken, die langsam auseinandertreiben; Kha'ak: Leuchtstaub
  if (rad > 14) for (let k = 0, n = Math.round((3 + Math.min(6, Math.floor(rad / 40))) * st.smokeN); k < n; k++) {
    const a = R() * Math.PI * 2, d = rad * (0.1 + R() * 0.5), v = rad * (0.25 + R() * 0.35);
    const base = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rad * (0.9 + R() * 0.8), kind: 'smoke' as const, drag: 0.9 };
    if (st.smoke) fx.add({ ...base, color: pick(st.smoke), solid: true, max: 1.6 + R() * 1.2 + Math.min(2, rad / 200) });
    else if (st.dust) fx.add({ ...base, color: st.dust, alpha: 0.55, tone: 1, max: 1.2 + R() * 0.9 + Math.min(1.5, rad / 250) });
  }
  // Splitter, dazu ein paar große, glühende Brocken mit Rauchspur (Kristalle ohne Rauch)
  const shard = st.shard ?? color, nc = Math.round(Math.min(40, 14 * size) * st.chunkN);
  fx.burst(x, y, shard, nc, sp, Math.max(2.4, rad * 0.06), 'chunk', 0.8 + Math.min(0.8, rad / 400));
  for (const p of fx.list.slice(-nc)) p.tone = st.tone;
  for (let k = 0, n = Math.min(6, 1 + Math.floor(rad / 30)); k < n; k++) {
    const a = R() * Math.PI * 2, v = sp * 0.5 * (0.4 + R() * 0.6);
    fx.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: shard, size: Math.max(4, rad * (0.12 + R() * 0.08)), kind: 'chunk', max: 1.4 + R() * 0.8 + Math.min(0.8, rad / 400), rot: R() * 6, vr: (R() - 0.5) * 6, drag: 0.8, trail: st.tone !== 1, tone: st.tone });
  }
  fx.burst(x, y, st.spark, Math.round(Math.min(36, 12 * size)), sp * 1.3, Math.max(1.4, rad * 0.025), 'spark', 0.35 + Math.min(0.4, rad / 600));
  if (st.extraSpark) fx.burst(x, y, st.extraSpark, Math.round(Math.min(30, 10 * size)), sp * 1.6, Math.max(1.2, rad * 0.02), 'spark', 0.5 + Math.min(0.4, rad / 500));
  // treibende Glut
  for (let k = 0, n = Math.min(30, 6 + Math.floor(rad / 8)); k < n; k++) {
    const a = R() * Math.PI * 2, v = sp * 0.25 * R();
    fx.add({ x: x + Math.cos(a) * rad * 0.3 * R(), y: y + Math.sin(a) * rad * 0.3 * R(), vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: pick(st.ember), size: Math.max(1.2, rad * 0.012) * (0.7 + R() * 0.6), kind: 'ember', max: 0.9 + R() * 1.1, drag: 1.8 });
  }
  // Feuerball (ein Hauptball, bei größeren Schiffen dazu kleinere versetzte)
  fx.add({ x, y, color: st.fire, size: rad * 1.25, kind: 'fire', max: 0.5 + Math.min(1, rad / 300) });
  for (let k = 0, n = Math.round(Math.min(5, Math.floor(rad / 35)) * st.fireN); k < n; k++) {
    const a = R() * Math.PI * 2, d = rad * (0.25 + R() * 0.5);
    fx.add({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * rad * 0.3, vy: Math.sin(a) * rad * 0.3, color: pick(st.fire2), size: rad * (0.45 + R() * 0.35), kind: 'fire', max: 0.45 + R() * 0.5 + Math.min(0.6, rad / 400) });
  }
  fx.add({ x, y, color: st.ring ?? color, size: Math.max(6 * size, rad * 0.45), kind: 'ring', max: 0.45 + Math.min(0.5, rad / 600) });
  if (dx || dy) for (const p of fx.list.slice(first)) { p.vx += dx; p.vy += dy; }
}
