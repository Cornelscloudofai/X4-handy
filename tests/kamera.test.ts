import { describe, expect, it } from 'vitest';
import { Camera } from '../src/render/camera';

describe('Kamera der Sektorkarte', () => {
  it('kommt auch an, wenn das Ziel hinter dem Rand der Karte liegt', () => {
    const c = new Camera();
    c.zoom = 1.28;
    // Lage aus dem hängenden geführten Anfang (quer, 29.12.2026): Ziel 226,7 vom Mittelpunkt, Grenze 220
    c.flyTo(216.1, -68.7, 1.28);
    for (let i = 0; i < 300 && c.fliegt; i++) c.update(1 / 60, 220);
    expect(c.fliegt).toBe(false);
    expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(220.01);
    expect(Math.hypot(c.x, c.z)).toBeGreaterThan(219);
  });
});
