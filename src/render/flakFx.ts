/**
 * Sprengwolke einer Flakgranate – ein und derselbe Effekt für Welleneinsatz und Schweres Gefecht: gleißender Blitz,
 * Druckring, Feuerball aus mehreren Glutballen, Splitter mit Leuchtspur, dunkle Wolke mit Glutsaum. R: Wirkradius,
 * ring: Größe des Druckrings (im Schweren Gefecht kleiner, weil viele Granaten dicht beieinander zünden)
 */
import type { Particles } from '../minigames/common';

export function flakCloud(fx: Particles, x: number, y: number, R: number, ring = 0.55): void {
  fx.add({ x, y, color: '#fffaf0', size: R * 0.19, max: 0.06 });
  fx.add({ x, y, color: '#ffe2a8', size: R * 0.3, max: 0.1 });
  fx.add({ x, y, color: '#ffd28a', size: R * ring, kind: 'ring', max: 0.22 });
  fx.add({ x, y, color: '#ff9a3a', size: R * 0.5, kind: 'fire', max: 0.34 });
  for (let k = 0; k < 3; k++) {
    const a = Math.random() * Math.PI * 2, d = R * (0.15 + Math.random() * 0.2);
    fx.add({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, color: k ? '#ff7a2a' : '#ffb24a', size: R * (0.22 + Math.random() * 0.14), kind: 'fire', max: 0.28 + Math.random() * 0.12, drag: 3 });
  }
  fx.burst(x, y, '#ffe0a0', 9, 340, 1.3, 'spark', 0.32);
  fx.burst(x, y, '#ff9a4a', 5, 160, 1.6, 'chunk', 0.5);
  fx.add({ x, y, color: '#5a3520', size: R * 0.55, kind: 'smoke', solid: true, max: 0.6, drag: 1.2 });
  fx.add({ x, y, color: '#2a2420', size: R * 0.85, kind: 'smoke', solid: true, max: 1.3, drag: 0.7 });
}
