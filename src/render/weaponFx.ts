/**
 * Mündung und Einschlag der Waffen – dieselben Effekte im Welleneinsatz und im Schweren Gefecht. k: Maßstab (1 =
 * Welleneinsatz; im Schweren Gefecht größer, weil dort eine Salve so viel wiegt wie sonst ein ganzes Magazin)
 */
import type { Particles } from '../minigames/common';

/** Farben der Entladungen auf der Effekt-Ebene */
export const ZAP_COLOR = { blitz: '#7aa8ff', stoerblitz: '#5ae6f0' } as const;

const n = (v: number, k: number) => Math.round(v * Math.min(2.2, k));

/** Einschlag nach Waffe: Grundfunken, dazu die Eigenart */
export function hitFx(fx: Particles, id: string, color: string, x: number, y: number, k = 1): void {
  const R = Math.random;
  switch (id) {
    // glühende Funken, wo die Hitze durch den Schild auf die Hülle schlägt
    case 'thermal': fx.burst(x, y, color, n(4, k), 90 * k, 1.4, 'spark', 0.3); return;
    // Lanze: weißviolette Funken am Ende des Strahls
    case 'boson': fx.burst(x, y, '#f2e6ff', n(6, k), 160 * k, 1.6, 'spark', 0.25); return;
    case 'plasma':
      // der Ball zerplatzt: Lichtblitz, Feuer in seiner Farbe, spritzende Tropfen
      fx.burst(x, y, '#bffff6', 3, 120, 1.2, 'spark', 0.2);
      fx.add({ x, y, color: '#f4ffe0', size: 16 * k, kind: 'flash', max: 0.12 });
      for (let i = 0; i < 3; i++) fx.add({ x: x + (R() - 0.5) * 10 * k, y: y + (R() - 0.5) * 10 * k, vx: (R() - 0.5) * 50 * k, vy: (R() - 0.5) * 50 * k, color, size: (11 + R() * 7) * k, kind: 'fire', max: 0.28 + R() * 0.2 });
      fx.burst(x, y, color, n(8, k), 210 * k, 1.7, 'ember', 0.5); return;
    case 'massdriver':
      fx.burst(x, y, '#bffff6', 3, 120, 1.2, 'spark', 0.2);
      fx.add({ x, y, color: '#e8f6ff', size: 8 * k, max: 0.08 });
      fx.add({ x, y, color: '#9fdcff', size: 9 * k, kind: 'ring', max: 0.22 });
      fx.burst(x, y, '#cfeeff', n(6, k), 260 * k, 1.1, 'spark', 0.22); return;
    case 'blitz': case 'stoerblitz':
      fx.burst(x, y, ZAP_COLOR[id], n(6, k), 190 * k, 1.3, 'spark', 0.28); fx.add({ x, y, color: '#eaf6ff', size: 9 * k, kind: 'flash', max: 0.1 }); return;
    default: fx.burst(x, y, '#bffff6', n(3, k), 120 * k, 1.2, 'spark', 0.2);
  }
}

/** Mündung: Mass Driver mit Blitz und kleiner Druckwelle */
export function muzzleFx(fx: Particles, id: string, _color: string, x: number, y: number, a: number, k = 1): void {
  if (id !== 'massdriver') return;
  fx.add({ x, y, color: '#dff4ff', size: 7 * k, max: 0.07 });
  fx.add({ x: x + Math.cos(a) * 6 * k, y: y + Math.sin(a) * 6 * k, color: '#9fdcff', size: 5 * k, kind: 'ring', max: 0.16 });
}
