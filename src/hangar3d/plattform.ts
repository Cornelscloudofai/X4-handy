// Plattform für M-Schiffe: schwerer Ring mit drei Krallen mitten im großen Dock, durch einen Gitterarm mit der Wand verbunden.
// Gebaut in scripts/modelle/hangar/plattform.py. Eine Einheit sind 4,7 m; y nach oben, -z ist die Blickrichtung des Rundumbilds.
// Richtungen in Grad ab -z nach rechts: Tor des Docks 25, Dockwand mit den Jägerbuchten 115.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DirectionalLight, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, SpotLight, Vector3, type Material, type Object3D, type Texture } from 'three';
import { ladeBild, ladeFormen, SRGBColorSpace } from './laden';
import { rundblick } from './stoffe';
import { Ort } from './ort';
import { bild, form } from './schiff';
import { sanft, type KameraOrt } from './kamera';

const G = 4.7, GRAD = Math.PI / 180, klemm = MathUtils.clamp;
/** Punkt nach Halbmesser und Höhe in Metern und Richtung in Grad */
const ort = (r: number, az: number, hoch: number) => new Vector3((r / G) * Math.sin(az * GRAD), hoch / G, (-r / G) * Math.cos(az * GRAD));
/** Standorte der Krallen wie in plattform.py */
const KRALLEN = [-47, 62, -125];
/** Streifen der scharfen Aussicht (Grad unter und über der Waagerechten) */
const UNTEN = -65, OBEN = 45;
/** Lage der Plattform im Dock: Röhre mit 2.255 m Halbmesser, Mitte der Plattform 1.600 m rechts und 892 m über der Achse */
const DOCK = { r: 2255, x: 1600, z: 892 };

export class Plattform extends Ort {
  readonly name = 'plattform';
  readonly offen = true;
  protected readonly dateien = { form: 'plattform', licht: 'plattform', fern: ['dock-rund.webp', 'dock-links.webp', 'dock-mitte.webp', 'dock-rechts.webp'] };
  readonly hub = { tiefe: 17, hinab: 1.7, hinauf: 2.5 };
  protected readonly spiegelHoehe = 0.32;
  protected readonly nebel: [Color, number] = [new Color(0.020, 0.062, 0.076), 0.0030];
  readonly kamera: KameraOrt = {
    grund: { dreh: -3.05, seite: -0.27, hoehe: 0.27 }, weit: 1.9, tief: -0.5, rund: true,
    wand: (schau, r) => { const w = ort(G, 115, 0), nach = r.dot(w); return Math.min(98, nach > 0.02 ? (80 - schau.dot(w)) / nach : 1e3); },
    grenze: (p) => { p.y = Math.max(p.y, MathUtils.lerp(1.2, -26, sanft(klemm((Math.hypot(p.x, p.z) - 29) / 8, 0, 1)))); }, // neben dem Ring geht es in die Tiefe
    // von den Jägerbuchten in der Wand im Bogen heran
    herein: (t, p, schau) => { const a = 115 - 8 + t * 40; p.copy(ort(G * (84 - t * 26), a, G * (33 - t * 8 + Math.sin(t * Math.PI) * 5))); schau.set(0, 3, 0); return 62; },
    hinaus: (t, p, schau) => { p.copy(ort(G * (50 + t * 28), 138 - t * 16, G * (20 + t * 12))); schau.set(0, 4 + t * 3, 0); return 62; },
  };
  private gast: Gast | null = null;

  async lade(mit?: <T>(p: Promise<T>) => Promise<T>): Promise<this> {
    await super.lade(mit); this.gast = new Gast(); this.szene.add(this.gast.gruppe); this.alles.push(this.gast); return this;
  }
  takt(uhr: number): void { this.gast?.takt(uhr); }

  protected lampen(schatten: boolean): Object3D[] {
    const haupt = new SpotLight(new Color(1, 0.84, 0.66), 10500, 0, 0.62, 0.55, 2); haupt.position.set(-23, 33, 21); haupt.target.position.set(0, 4, 0);
    if (schatten) { haupt.castShadow = true; haupt.shadow.mapSize.set(2048, 2048); haupt.shadow.camera.near = 18; haupt.shadow.camera.far = 72; haupt.shadow.bias = -0.0004; haupt.shadow.normalBias = 0.05; haupt.shadow.radius = 5; haupt.shadow.blurSamples = 12; }
    const sonne = new DirectionalLight(new Color(1, 0.86, 0.70), 1.9); sonne.position.set(30, 25, -46); const dock = new DirectionalLight(new Color(0.42, 0.80, 1), 2.2); dock.position.set(-20, 14, -50);
    return [haupt, haupt.target, sonne, dock];
  }

  /** Strecke von der Plattform bis zur Wand des Docks: darauf liegt das Rundumbild, so bleibt der Gitterarm an der Wand, wenn sich die Kamera bewegt */
  private static weite(az: number, el: number): number {
    const a = (az - 25) * GRAD, x = Math.sin(a) * Math.cos(el), z = Math.sin(el), q = x * x + z * z, b = x * DOCK.x + z * DOCK.z, c = DOCK.x ** 2 + DOCK.z ** 2 - DOCK.r ** 2;
    return klemm((-b + Math.sqrt(b * b - q * c)) / Math.max(q, 1e-5), 380, 3600) / G;
  }
  protected ausblick([rund, ...drittel]: Texture[]): Group {
    const g = new Group(), nx = 48, ny = 72;
    drittel.forEach((t, k) => {
      const f = new BufferGeometry(), P: number[] = [], U: number[] = [], R: number[] = [], H: number[] = [], I: number[] = [], az0 = k * 120 - 180;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const az = az0 + (120 * i) / nx, hoch = -90 + (180 * j) / ny, el = hoch * GRAD, w = Plattform.weite(az, el); P.push(Math.sin(az * GRAD) * Math.cos(el) * w, 24 / G + Math.sin(el) * w, -Math.cos(az * GRAD) * Math.cos(el) * w);
        U.push(i / nx, (hoch - UNTEN) / (OBEN - UNTEN)); R.push((az + 180) / 360, j / ny); H.push(hoch);
      }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = j * (nx + 1) + i; I.push(e, e + 1, e + nx + 2, e, e + nx + 2, e + nx + 1); }
      f.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); f.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); f.setAttribute('uv1', new BufferAttribute(new Float32Array(R), 2)); f.setAttribute('hoehe', new BufferAttribute(new Float32Array(H), 1)); f.setIndex(I);
      const m = new Mesh(f, rundblick(t, rund, UNTEN, OBEN)); m.renderOrder = -10; m.frustumCulled = false; this.alles.push(f, m.material as Material); g.add(m);
    });
    return g;
  }

  protected leben(): void {
    const w = () => this.zufall(), P = (r: number, az: number, h: number) => ort(r, az, h).toArray();
    this.wolke('staub', 900, () => [w() * 56 - 28, w() * 27, w() * 92 - 44]);
    let d = 0; const loch = [P(117, -62, 0), P(117, 80, 0), P(117, -110, 0), P(117, 150, 0), P(117, 5, 0)]; this.wolke('dampf', 60, () => loch[d++ % loch.length]);
    this.wolke('funken', 130, () => P(108, -34, 1.5));
    // Lastwagen auf dem Gitterarm, Schiffe im Dock
    const spur = (s: number, r: number) => { const a = ort(r, 115, 2), q = ort(G, 205, 0); return a.addScaledVector(q, (s * 5.5) / G).toArray(); };
    let n = 0, k = 0; this.wolke('strasse', 26, () => (n++ % 2 ? spur(1, 126) : spur(-1, 535)), () => (k++ % 2 ? spur(1, 535) : spur(-1, 126)));
    // im Bogen um die Plattform: Start und Ziel liegen auf derselben Seite, so fliegt nichts quer durch das Schiff
    let az = 0, weit = 0; this.wolke('verkehr', 44, () => { az = w() * 360; weit = 620 + w() * 1700; return ort(weit, az, w() * 900 - 420).toArray(); }, () => ort(weit * (0.9 + w() * 0.5), az + (w() < 0.5 ? -1 : 1) * (35 + w() * 50), w() * 900 - 420).toArray());
    // Strahler unter den Krallenspitzen, auf das Schiff gerichtet
    this.lichtkegel(KRALLEN.map((az) => { const von = ort(99, az, 101), nach = ort(22, az, 10), zug = nach.clone().sub(von), q = new Vector3(0, 1, 0).cross(zug).normalize(), h = zug.clone().cross(q).normalize(); return (t: number, v: number): [Vector3, Vector3] => { const n = q.clone().multiplyScalar(Math.cos(t)).addScaledVector(h, Math.sin(t)); return [von.clone().addScaledVector(zug, v).addScaledVector(n, 0.5 + v * 7.5), n]; }; }));
  }
}

/**
 * Ein Jäger (Mamba), der auf dem Vorsprung der Plattform steht, abhebt, durchs Dock davonfliegt und von den Buchten zurückkommt.
 * Neben ihm sieht man, wie groß ein M-Schiff ist. Seine Dateien sind die der Jägerbucht; fürs kleine Bild genügen Farbe und Lichter.
 */
class Gast {
  readonly gruppe = new Group();
  private feuer: Mesh[] = []; private glut = new MeshBasicMaterial({ color: new Color(0, 0, 0), toneMapped: false }); private weg_: { dispose(): void }[] = [this.glut];
  private platz = ort(138, 26, 1.92); private los = ort(138, 26, 20); private heim = new Quaternion();
  private hin = new CatmullRomCurve3([this.los, ort(215, 25, 34), ort(430, 24, 70), ort(2400, 25, 160)], false, 'centripetal');
  private her = new CatmullRomCurve3([ort(450, 108, 60), ort(330, 84, 58), ort(215, 50, 42), this.los], false, 'centripetal');

  constructor() {
    this.heim.copy(this.blick(ort(1, 26, 0))); this.gruppe.visible = false; this.lade().catch((e) => console.warn('3D-Halle: Jäger', e));
  }
  private async lade(): Promise<void> {
    const klein = async (n: string, farbe: boolean) => { const t = await ladeBild(bild(n), { drehen: false, schaerfe: 4, farbraum: farbe ? SRGBColorSpace : undefined }), b = await createImageBitmap(t.image as HTMLImageElement, { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' }); t.image = b; t.needsUpdate = true; return t; };
    const [teile, farbe, licht] = await Promise.all([ladeFormen(form('mamba-form')), klein('mamba-farbe.jpg', true), klein('mamba-licht.jpg', true)]);
    const lack = new MeshStandardMaterial({ map: farbe, emissiveMap: licht, emissive: new Color(1, 1, 1), emissiveIntensity: 2, metalness: 0.45, roughness: 0.55 }), glas = new MeshStandardMaterial({ color: new Color(0.04, 0.02, 0.01), roughness: 0.06 }), rumpf = new Group(); rumpf.rotation.x = -Math.PI / 2; rumpf.scale.setScalar(1 / G); rumpf.position.y = -2.9 / G;
    for (const t of teile) rumpf.add(new Mesh(t.form, t.name === 'glas' ? glas : lack)); const kugel = new SphereGeometry(0.2, 14, 10); for (const s of [-1, 1]) { const f = new Mesh(kugel, this.glut); f.position.set(s * 0.62, 0.5, 3.15); f.scale.set(1, 0.8, 1.6); this.feuer.push(f); }
    this.weg_.push(farbe, licht, lack, glas, kugel, ...teile.map((t) => t.form)); this.gruppe.add(rumpf, ...this.feuer); this.gruppe.visible = true;
  }
  /** Lage mit dem Bug in Richtung r */
  private blick(r: Vector3): Quaternion { return new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), r, new Vector3(0, 1, 0))); }

  takt(uhr: number): void {
    const g = this.gruppe, t = (uhr + 14) % 74; let schub = 0; g.quaternion.copy(this.heim);
    if (t < 26) g.position.copy(this.platz);
    else if (t < 31) { const k = (t - 26) / 5; g.position.lerpVectors(this.platz, this.los, sanft(k)); schub = 0.35 * sanft(Math.min(1, k * 3)); }
    else if (t < 43) { const k = (t - 31) / 12, u = k ** 2.1; this.hin.getPointAt(u, g.position); g.quaternion.slerp(this.blick(this.hin.getTangentAt(Math.max(u, 0.01))), sanft(Math.min(1, k * 2.4))); schub = 0.4 + 0.9 * Math.min(1, k * 3); }
    else if (t < 54) { g.position.set(0, -900, 0); }
    else if (t < 67) { const k = (t - 54) / 13, u = 1 - (1 - k) ** 1.9; this.her.getPointAt(u, g.position); g.quaternion.slerp(this.blick(this.her.getTangentAt(Math.min(u, 0.99))), 1 - sanft(klemm((k - 0.5) / 0.5, 0, 1))); schub = 0.75 - 0.4 * k; }
    else { const k = (t - 67) / 7; g.position.lerpVectors(this.los, this.platz, sanft(k)); schub = 0.35 * (1 - k); }
    this.glut.color.setRGB(7 * schub, 2.3 * schub, 0.55 * schub); for (const f of this.feuer) { f.visible = schub > 0.01; f.scale.z = 1 + 2.4 * schub; }
  }
  dispose(): void { for (const w of this.weg_) w.dispose(); }
}
