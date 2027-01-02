// Großes Dock im 3D-Hangar: Turmplätze der Modelle passen zu denen im Spiel, alle Dateien sind da, die Kamera fliegt durch kein Schiff und keine Wand.
// @ts-expect-error – Node-Typen sind im Projekt nicht eingebunden
import { existsSync, readFileSync } from 'node:fs';
// @ts-expect-error – siehe oben
import { gunzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { GROSS, type GrossId } from '../src/data/turmplaetze';
import { Dock, flugbahn, RAHMEN } from '../src/hangar3d/dock';
import { DOCK } from '../src/hangar3d/dockdaten';
import { Kamera } from '../src/hangar3d/kamera';
import type { Vorrat } from '../src/hangar3d/ort';
import { TURM_3D } from '../src/hangar3d/tuerme';
import { SHIPS, TURRET_IDS, LTURRET_IDS } from '../src/minigames/loadout';

const ORDNER = new URL('../src/assets/hangar3d/', import.meta.url).pathname, NAMEN: GrossId[] = ['waran', 'klapperschlange', 'raptor'];
interface Feld { min: number[]; spanne: number[] }
const kopf = (n: string) => { const b = gunzipSync(readFileSync(`${ORDNER}${n}-form.bin`)), l = b.readUInt32LE(0); return JSON.parse(b.subarray(4, 4 + l).toString()) as { sockel: number[][]; teile: { name: string; felder: Record<string, Feld> }[] }; };
/** halbe Ausdehnung des Schiffs in Metern (quer, längs, hoch) */
const halb = (n: GrossId) => { const k = kopf(n), m = [0, 0, 0]; for (const t of k.teile) { const { min, spanne } = t.felder.lage; for (const i of [0, 1, 2]) { const mitte = i === 2 ? 5.4 : 0; m[i] = Math.max(m[i], Math.abs(min[i] - mitte), Math.abs(min[i] + spanne[i] - mitte)); } } return m.map((x) => x * RAHMEN[n].g); };

describe('großes Dock', () => {
  it('Turmplätze der 3D-Modelle stimmen in Zahl, Reihenfolge, Lage und Kippwinkel mit dem Spiel überein', () => {
    for (const n of NAMEN) {
      const s = kopf(n).sockel, p = GROSS[n].plaetze; expect(s.length, n).toBe(p.length); const schwer = Math.max(...p.map((q) => q[2])), gross = Math.max(...s.map((q) => q[3]));
      p.forEach((q, i) => { expect(Math.hypot(q[0] - s[i][0] / 32, -q[1] - s[i][1] / 32), `${n} ${i}`).toBeLessThan(0.03); expect(Math.abs(Math.abs(q[3]) - Math.abs(s[i][4] ?? 0))).toBeLessThan(1); expect(q[2] === schwer, `${n} ${i} schwer`).toBe(s[i][3] === gross); });
    }
    expect(Object.values(SHIPS).filter((s) => s.modell).map((s) => s.modell).sort()).toEqual([...NAMEN].sort());
  });
  it('für jede wählbare Turmart gibt es ein Modell samt Bildern', () => {
    for (const art of [...TURRET_IDS, ...LTURRET_IDS.map((t) => `l-${t}`)]) {
      expect(TURM_3D.has(art), art).toBe(true); const n = art === 'rakete' ? 'l-silo' : art; expect(existsSync(`${ORDNER}turm-${n}-form.bin`), n).toBe(true);
      for (const b of ['farbe', 'normal', 'orm', 'licht']) expect(['jpg', 'webp'].some((e) => existsSync(`${ORDNER}turm-${n}-${b}.${e}`)), `${n}-${b}`).toBe(true);
    }
  });
  it('Flüge von Liegeplatz zu Liegeplatz gehen durch kein Schiff und durch keine Wand, hochkant wie quer', () => {
    const d = new Dock({} as Vorrat), box = Object.fromEntries(NAMEN.map((n) => [n, halb(n)]));
    for (const [b, h] of [[412, 890], [1180, 800]]) for (const von of NAMEN) for (const nach of NAMEN) {
      if (von === nach) continue; const k = new Kamera(d.kameraFuer(von)); k.groesse(b, h); const ort = (n: string) => RAHMEN[n].dock(k.grundbild(d.kameraFuer(n)).ort), [p0, p1, p2, p3] = flugbahn(ort(von), ort(nach));
      for (let i = 0; i <= 60; i++) {
        const u = i / 60, v = 1 - u, p = new Vector3().addScaledVector(p0, v ** 3).addScaledVector(p1, 3 * v * v * u).addScaledVector(p2, 3 * v * u * u).addScaledVector(p3, u ** 3), wo = `${von} → ${nach} bei ${Math.round(u * 100)} % (${p.toArray().map(Math.round).join(', ')})`;
        expect(Math.abs(p.x), `Wand: ${wo}`).toBeLessThan(DOCK.wand[Math.min(DOCK.wand.length - 1, Math.floor(p.z / 100))] - 60); expect(p.y, `Ausfahrt: ${wo}`).toBeLessThan(DOCK.laenge[1]); expect(p.z).toBeGreaterThan(150);
        for (const n of NAMEN) { const q = p.clone().sub(RAHMEN[n].o), [x, y, z] = box[n]; expect(Math.abs(q.x) < x + 25 && Math.abs(q.y) < y + 25 && Math.abs(q.z) < z + 25, `${n} im Weg: ${wo}`).toBe(false); }
      }
    }
  });
});
