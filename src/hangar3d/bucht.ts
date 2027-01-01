// Jägerbucht der Split für S-Schiffe: Felshalle mit Blick durchs Tor ins große Dock.
// Maße in Metern, y nach oben, Tor zum Dock bei z = -56, Schmiede bei z = +56.
import { BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, MathUtils, Mesh, SpotLight, Vector3, type Material, type Object3D, type Texture } from 'three';
import { ausblick, DUNST } from './stoffe';
import { Ort } from './ort';
import type { KameraOrt } from './kamera';

const klemm = MathUtils.clamp;

export class Bucht extends Ort {
  readonly name = 'bucht';
  protected readonly dateien = { form: 'halle', licht: 'licht', fern: ['ausblick.webp'] };
  readonly hub = { tiefe: 17, hinab: 1.15, hinauf: 1.75 };
  protected readonly spiegelHoehe = 0.44;
  protected readonly nebel: [Color, number] = [DUNST, 0.0042];
  readonly kamera: KameraOrt = {
    grund: { dreh: -3.05, seite: -0.27, hoehe: 0.24 }, weit: 1.9, tief: -0.12, rund: false,
    wand: (schau, r) => Math.min((31 * Math.sign(r.x || 1) - schau.x) / (r.x || 1e-4), ((r.z > 0 ? 50 : -47) - schau.z) / (r.z || 1e-4), r.y > 0.01 ? (36.5 - schau.y) / r.y : 1e3),
    grenze: (p) => { p.y = klemm(p.y, 1, 36.5); },
    herein: (t, ort, schau) => { ort.set(-7 - t * 3, 15.5, -14 + t * 5); schau.set(10, 19, -70); return 74; },
    hinaus: (t, ort, schau) => { ort.set(1 + t * 1.5, 17, -40 - t * 11); schau.set(16, 20, -130); return 78; }, // über das Schiff hinweg bis ans Tor
  };
  private kraene: Object3D[] = []; private luefter: Object3D[] = [];

  protected beweglich(teil: string, q: Mesh, spiegel: boolean): void {
    if (teil === 'kran') this.kraene.push(q);
    if (teil === 'luefter') { if (!spiegel) q.geometry.translate(0, 55, -43.5); q.position.set(0, -55, 43.5); this.luefter.push(q); }
  }
  takt(uhr: number): void { const ky = Math.sin(uhr * 0.045) * 13 - 5; for (const k of this.kraene) k.position.y = ky; for (const l of this.luefter) l.rotation.y = uhr * 0.9; }

  protected lampen(schatten: boolean): Object3D[] {
    const haupt = new SpotLight(new Color(1, 0.84, 0.66), 13500, 0, 0.62, 0.55, 2); haupt.position.set(-15, 37, 27); haupt.target.position.set(0, 4, 0);
    if (schatten) { haupt.castShadow = true; haupt.shadow.mapSize.set(2048, 2048); haupt.shadow.camera.near = 18; haupt.shadow.camera.far = 70; haupt.shadow.bias = -0.0004; haupt.shadow.normalBias = 0.05; haupt.shadow.radius = 5; haupt.shadow.blurSamples = 12; }
    const dock = new DirectionalLight(new Color(0.42, 0.80, 1), 4.4); dock.position.set(9, 21, -60); const esse = new DirectionalLight(new Color(1, 0.36, 0.12), 1.3); esse.position.set(5, 6, 60);
    return [haupt, haupt.target, dock, esse];
  }

  /** Ausblick als gewölbte Fläche in 900 m Abstand: verschiebt sich beim Schwenken richtig gegen das Tor */
  protected ausblick([t]: Texture[]): Group {
    const g = new BufferGeometry(), nx = 90, ny = 44, P: number[] = [], U: number[] = [], I: number[] = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, a = MathUtils.degToRad(-60 + 135 * u), e = MathUtils.degToRad(-25 + 65 * v), R = 900; P.push(Math.sin(a) * Math.cos(e) * R, 12 + Math.sin(e) * R, -30 - Math.cos(a) * Math.cos(e) * R); U.push(u, v); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; I.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setIndex(I);
    const m = new Mesh(g, ausblick(t)); m.renderOrder = -10; m.frustumCulled = false; this.alles.push(g, m.material as Material); return new Group().add(m);
  }

  /** Staub, Dampf, Schweißfunken, Lichter im Dock, Lichtkegel */
  protected leben(): void {
    const w = () => this.zufall();
    this.wolke('staub', 900, () => [w() * 56 - 28, w() * 27, w() * 92 - 44]);
    let d = 0; const loch = [[-29.3, -14], [29.3, 12], [-29.3, 30], [29.3, -30]]; this.wolke('dampf', 56, () => { const l = loch[d++ % 4]; return [l[0], 0.1, l[1]]; });
    this.wolke('funken', 130, () => [-27.6, 1.15, -8.4]);
    this.wolke('verkehr', 26, () => [w() * 900 - 500, w() * 190 - 50, -330 - w() * 420], () => [w() * 900 - 250, w() * 220 - 60, -330 - w() * 420]);
    this.lichtkegel([-1, 1].flatMap((s) => [38, 22, 6, -10, -26, -42].map((z0) => (t: number, v: number): [Vector3, Vector3] => [new Vector3(s * (15.2 - v * 7.5) + Math.cos(t) * (2.1 + v * 6.5), 38 - v * 33, z0 + Math.sin(t) * (4.0 + v * 8)), new Vector3(Math.cos(t), 0.2, Math.sin(t))])));
  }
}
