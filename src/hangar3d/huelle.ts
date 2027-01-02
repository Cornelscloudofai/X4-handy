// Grobe Hülle eines Schiffs als Würfelraster: Damit bleibt die Kamera beim Heranfahren immer vor dem Rumpf, auch wenn sich
// das Schiff darunter wegdreht. Ein Strahl durch das Raster kostet fast nichts, einer durch 100.000 Dreiecke schon.
import type { BufferGeometry, Vector3 } from 'three';
import { luft, voll } from './ruhe';

const ZELLE = 0.4, B = 96, H = 32;

export class Huelle {
  private voll = new Uint8Array(B * B * H);

  /** Formen in Hallenmaßen (x rechts, y zum Bug, z nach oben); unten: alles darunter zählt nicht (Boden der Drehscheibe). Rechnet in kleinen Stücken */
  async fuelle(formen: BufferGeometry[], unten: number): Promise<void> {
    for (const f of formen) {
      const p = f.getAttribute('position').array, e = f.index!.array;
      for (let i = 0; i < e.length; i += 3) {
        if (i % 3000 === 0 && voll()) await luft();
        const a = e[i] * 3, b = e[i + 1] * 3, c = e[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
        const n = 1 + Math.floor(Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 0.1);
        for (let k = 0; k < n; k++) { let s = (0.33 + k * 0.7548777) % 1, t = (0.33 + k * 0.5698403) % 1; if (s + t > 1) { s = 1 - s; t = 1 - t; } const z = p[a + 2] + uz * s + vz * t; if (z > unten) this.setze(p[a] + ux * s + vx * t, z, -(p[a + 1] + uy * s + vy * t)); }
      }
    }
  }

  private platz(x: number, y: number, z: number): number { const i = Math.floor(x / ZELLE) + B / 2, j = Math.floor(z / ZELLE) + B / 2, k = Math.floor(y / ZELLE); return i < 0 || j < 0 || k < 0 || i >= B || j >= B || k >= H ? -1 : (k * B + j) * B + i; }
  private setze(x: number, y: number, z: number): void { const q = this.platz(x, y, z); if (q >= 0) this.voll[q] = 1; }

  /** Wie weit draußen liegt das letzte Stück Rumpf auf dem Weg von p in Richtung r? 0: freier Blick */
  sperre(p: Vector3, r: Vector3): number {
    for (let t = 30; t > 0; t -= ZELLE * 0.6) { const q = this.platz(p.x + r.x * t, p.y + r.y * t, p.z + r.z * t); if (q >= 0 && this.voll[q]) return t; }
    return 0;
  }
}
