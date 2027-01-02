// Das große Dock der Split als ganzer Raum: Waran und Klapperschlange hängen an Krallenbügeln vor der rechten Wand, der Raptor ruht in
// der Mitte auf drei Tragkrallen. Gebaut in scripts/modelle/hangar/dock.py und liegeplatz.py, Lagen in dockdaten.ts.
//
// Das gewählte Schiff ist immer 32 Längeneinheiten lang und steht im Ursprung; verkleinert wird der Raum darum herum. So passen
// Kamera, Schatten und Bedienung für 400 m wie für 3.191 m. Die übrigen Schiffe liegen als leichte Fassung an ihren Plätzen.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DirectionalLight, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Object3D, PMREMGenerator, Points, Scene, SpotLight, Vector3, type Material, type Texture } from 'three';
import { ladeBild, ladeFormen } from './laden';
import { dockhimmel, dockleuchten, DOCKWERTE, dockschiff, gluehen, WERTE } from './stoffe';
import { Ort, tuch } from './ort';
import { bild, dockname, form, type Schiff } from './schiff';
import { DOCK } from './dockdaten';
import { sanft, type KameraOrt } from './kamera';

const GRAD = Math.PI / 180, klemm = MathUtils.clamp, MITTE = 5.4;
const AUF = new Vector3(0, 0, 1);
/** Grundansicht je Liegeplatz: Winkel ab Bug (nach links positiv) und Höhe in Grad, halbe Breite des Schiffs aus dieser Richtung */
const SICHT: Record<string, [number, number, number]> = { waran: [22, 15, 10.5], klapperschlange: [26, 14, 11], raptor: [-20, 12, 9] };

/** Abstand der Dockwand von der Mitte in der Höhe z (m) */
const wand = (z: number): number => { const k = z / 100, i = Math.floor(k), W = DOCK.wand; return i < 0 ? W[0] : i >= W.length - 1 ? 0 : W[i] + (W[i + 1] - W[i]) * (k - i); };

/** Maßstab und Lage eines Liegeplatzes: rechnet zwischen Dockmaßen (m, z hoch) und Szene (Längeneinheiten, y hoch) um */
export class Rahmen {
  readonly o: Vector3; readonly g: number;
  constructor(readonly name: string) { const p = DOCK.plaetze[name]; this.o = new Vector3().fromArray(p.ort); this.g = p.g; }
  welt(p: Vector3): Vector3 { const { o, g } = this; return p.set((p.x - o.x) / g, (p.z - o.z) / g + MITTE, -(p.y - o.y) / g); }
  dock(p: Vector3): Vector3 { const { o, g } = this; return p.set(p.x * g + o.x, o.y - p.z * g, (p.y - MITTE) * g + o.z); }
}
export const RAHMEN: Record<string, Rahmen> = Object.fromEntries(Object.keys(DOCK.plaetze).map((n) => [n, new Rahmen(n)]));

/** Flug zwischen zwei Kameraorten (Dockmaße): über die freie Gasse zwischen dem Raptor und den Schiffen an der Wand, hoch genug über allen */
export function flugbahn(a: Vector3, e: Vector3): [Vector3, Vector3, Vector3, Vector3] {
  const y = e.y - a.y, gasse = 360; return [a, new Vector3(MathUtils.lerp(a.x, gasse, 0.8), a.y + y * 0.22, Math.max(a.z, 1380)), new Vector3(MathUtils.lerp(e.x, gasse, 0.55), a.y + y * 0.74, Math.max(e.z, 1380)), e];
}

export class Dock extends Ort {
  readonly name = 'dock';
  readonly offen = true;
  protected readonly dateien = { form: 'dock', licht: 'dock', fern: [] };
  readonly hub = { tiefe: 0, hinab: 0.01, hinauf: 0.01 };
  protected readonly spiegelHoehe = 0;
  protected readonly nebel: [Color, number] = [new Color(0.020, 0.062, 0.076), 0];
  rahmen = RAHMEN.waran;
  /** alles in Dockmaßen; wird für das gewählte Schiff verkleinert und verschoben */
  private raum = new Group(); private ferne = new Map<string, Mesh>(); private eigen = new Map<string, Group>(); private spots: SpotLight[] = []; private umgebungen = new Map<string, Texture>();
  private staffel: Staffel | null = null; private handlampe = new DirectionalLight(new Color(1, 0.90, 0.78), 0); private bereit = new Map<string, Mesh[]>();
  /** Sekunden, seit das Schiff fertig dasteht: In diesem Augenblick flammen die Strahler auf */
  private hell = 9; private da: string | null = null; private neu: Schiff | null = null;

  get urls(): string[] { return [form('dock'), form('dock-schiffe'), ...['dock-weit.webp', 'dock-platz.webp', 'dock-fern.webp', 'dock-himmel.webp'].map(bild)]; }

  // ---------- Kamera ----------
  private frei(p: Vector3, rand: number): boolean { return p.z > 45 + rand * 0.25 && Math.abs(p.x) < wand(p.z) - 70 - rand && p.y > DOCK.laenge[0] + 260 + rand && p.y < DOCK.laenge[1] - 40; }
  kameraFuer(name: string): KameraOrt {
    const R = RAHMEN[name], [winkel, hoehe, halb] = SICHT[name], seite = -0.27, rand = Math.min(110, R.g * 1.4), q = new Vector3(), dir = new Vector3(), von = new Vector3(DOCK.ring[0] - 300, DOCK.ring[1] - 80, DOCK.ring[2] + 190);
    return {
      grund: { seite, dreh: seite - Math.PI - winkel * GRAD, hoehe: hoehe * GRAD }, weit: 1.9, tief: -0.9, unter: -1.15, rund: true, kreist: true, halb,
      wand: (schau, r) => { // vom Blickpunkt aus vortasten, bis Wand, Boden oder Ausfahrt kommt
        const s = R.dock(schau.clone()); dir.set(r.x, -r.z, r.y); let a = 0, b = 0; const ende = 100 * R.g, schritt = Math.max(60, R.g * 1.6); while (b < ende && this.frei(q.copy(s).addScaledVector(dir, b), rand)) { a = b; b += schritt; }
        for (let i = 0; i < 7 && b < ende; i++) { const m = (a + b) / 2; if (this.frei(q.copy(s).addScaledVector(dir, m), rand)) a = m; else b = m; } return Math.max(4, a / R.g);
      },
      grenze: () => undefined,
      // vom Ring der M-Schiffe herüber, beim Abflug dorthin zurück
      herein: (t, p, schau) => { R.welt(p.copy(von)).lerp(schau.set(0, MITTE + 6, 0), t * 0.3); schau.set(0, MITTE, 0); return 62; },
      hinaus: (t, p, schau) => { R.welt(p.copy(von)).y += (1 - t) * 4; schau.set(0, MITTE, 0).lerp(R.welt(new Vector3().fromArray(DOCK.ring)), t * 0.6); return 62; },
    };
  }
  get kamera(): KameraOrt { return this.kameraFuer(this.rahmen.name); }

  // ---------- Aufbau ----------
  async lade(): Promise<this> {
    const L = (n: string) => ladeBild(bild(n), { stufen: false });
    const [teile, leicht, weit, platz, schiffe, himmel] = await Promise.all([ladeFormen(form('dock')), ladeFormen(form('dock-schiffe')), L('dock-weit.webp'), L('dock-platz.webp'), L('dock-fern.webp'), L('dock-himmel.webp')]);
    this.bilder = [weit, platz, schiffe, himmel]; const wurzel = new Group(); wurzel.rotation.x = -Math.PI / 2; wurzel.add(this.raum, this.teller[0]); this.szene.add(wurzel);
    const stoffe = new Map<string, Material>(), licht = dockleuchten(), ferne = dockschiff(schiffe); this.alles.push(licht, ferne);
    for (const t of teile) {
      const [s, g, teil] = t.name.split(':'), k = `${s}:${g}`; let m = stoffe.get(k); if (!m) { m = s === 'licht' ? licht : this.stoff(s, g === 'weit' ? weit : platz); stoffe.set(k, m); if (s !== 'licht') this.alles.push(m); }
      if (s === 'stoff') tuch(t.form, 0.30, 0.022, 0.016); const q = new Mesh(t.form, m); this.raum.add(q); this.formen.push(t.form); if (teil !== 'weit') { if (s !== 'licht') this.bereit.set(teil, [...(this.bereit.get(teil) ?? []), q]); } else q.frustumCulled = false;
    }
    for (const t of leicht) { const q = new Mesh(t.form, ferne); this.ferne.set(t.name, q); this.raum.add(q); this.formen.push(t.form); }
    this.raum.add(this.himmel(himmel)); this.szene.add(...this.lampen()); this.leben(); this.platz(this.rahmen.name); this.alles.push(...this.bilder, ...this.formen); return this;
  }
  protected ausblick(): Group { return new Group(); }
  /** Stück einer Kugel vor der Ausfahrt, darauf das Bild von Himmel und Planet */
  private himmel(t: Texture): Mesh {
    const [l, r, u, o] = DOCK.himmel, R = 20000, f = new BufferGeometry(), P: number[] = [], U: number[] = [], I: number[] = [], nx = 48, ny = 32;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = (l + ((r - l) * i) / nx) * GRAD, e = (u + ((o - u) * j) / ny) * GRAD; P.push(Math.sin(a) * Math.cos(e) * R, DOCK.laenge[1] + Math.cos(a) * Math.cos(e) * R, 1000 + Math.sin(e) * R); U.push(i / nx, j / ny); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = j * (nx + 1) + i; I.push(e, e + 1, e + nx + 2, e, e + nx + 2, e + nx + 1); }
    f.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); f.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); f.setIndex(I); const m = new Mesh(f, dockhimmel(t)); m.renderOrder = -10; m.frustumCulled = false; this.alles.push(f, m.material as Material); return m;
  }
  protected lampen(): Object3D[] {
    this.spots = [0, 1, 2].map((i) => { const s = new SpotLight(0xffffff, 0, 0, 0.5, 0.6, 2); if (!i) { s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.camera.near = 12; s.shadow.camera.far = 70; s.shadow.bias = -0.0004; s.shadow.normalBias = 0.05; s.shadow.radius = 4; s.shadow.blurSamples = 12; } return s; });
    const ausfahrt = new DirectionalLight(new Color(0.42, 0.80, 1), 1.5); ausfahrt.position.set(-8, 14, -50); const ofen = new DirectionalLight(new Color(1, 0.45, 0.16), 0.9); ofen.position.set(10, -3, 50);
    const stadt = new DirectionalLight(new Color(1, 0.72, 0.46), 0.7); stadt.position.set(3, -20, 6); // Widerschein der Werkstadt von unten
    return [...this.spots.flatMap((s) => [s, s.target]), ausfahrt, ofen, stadt, this.handlampe, this.handlampe.target];
  }

  // ---------- Liegeplatz ----------
  /** Maßstab und Lampen auf den Liegeplatz dieses Schiffs stellen; dort liegt zunächst die leichte Fassung */
  platz(name: string): void {
    const R = this.rahmen = RAHMEN[name], { o, g } = R; this.raum.scale.setScalar(1 / g); this.raum.position.set(-o.x / g, -o.y / g, MITTE - o.z / g); this.raum.updateMatrixWorld(true); DOCKWERTE.dockG.value = g; DOCKWERTE.dockH.value = o.z; DOCKWERTE.sonne.value.set(DOCK.sonne[0], DOCK.sonne[2], -DOCK.sonne[1]);
    for (const [n, q] of this.eigen) q.visible = n === name; for (const [n, q] of this.bereit) for (const m of q) m.castShadow = n === name; this.weg_();
    const L = DOCK.plaetze[name].lampen; this.spots.forEach((s, i) => { const l = L[i]; s.visible = true; if (!l) { s.userData.kraft = 0; return; } const [p, z, f, e, w] = l; s.position.set(p[0], p[2] + MITTE, -p[1]); s.target.position.set(z[0], z[2] + MITTE, -z[1]); s.color.setRGB(f[0], f[1], f[2]); s.angle = w * GRAD; s.userData.kraft = e * s.position.distanceToSquared(s.target.position); s.updateMatrixWorld(); s.target.updateMatrixWorld(); });
    const u = this.umgebungen.get(name); if (u) this.szene.environment = u;
  }
  /** das gewählte Schiff ist fort: an seinem Platz liegt wieder die leichte Fassung */
  private weg_(): void { this.da = null; this.hell = 0; for (const q of this.ferne.values()) q.visible = true; }
  raeume(): void { this.weg_(); }
  richte(schiff: string): void { this.platz(dockname(schiff)); }
  /** aufstellen, aber noch verborgen: erst wenn alles auf der Grafikkarte liegt, tauscht zeig() die leichte Fassung aus */
  stelle(s: Schiff): void { s.echt.visible = false; this.teller[0].add(s.echt); this.neu = s; }
  zeig(): void { const s = this.neu; if (!s) return; s.echt.visible = true; this.neu = null; this.da = dockname(s.name); const q = this.ferne.get(this.da); if (q) q.visible = false; }

  /** Rundumbild für Spiegelungen, je Liegeplatz einmal */
  umgib(): void {
    if (this.umgebungen.size) return; const pm = new PMREMGenerator(this.v.r), jetzt = this.rahmen.name, da = this.da, teller = this.teller[0]; teller.visible = false; WERTE.leucht.value = 1; WERTE.spiegelnd.value = 0; DOCKWERTE.loese.value = 0; const leer = pm.fromScene(new Scene()).texture;
    for (const n of Object.keys(RAHMEN)) {
      this.platz(n); this.szene.environment = leer; const q = this.ferne.get(n)!, eigen = this.bereit.get(n) ?? []; q.visible = false; for (const m of eigen) m.visible = false; this.szene.updateMatrixWorld(true);
      const um = pm.fromScene(this.szene, 0.006, 1, 2400, { size: 256, position: new Vector3(0, MITTE, 0) }); this.umgebungen.set(n, um.texture); this.alles.push(um); q.visible = true; for (const m of eigen) m.visible = true;
    }
    this.alles.push(pm); WERTE.leucht.value = 0.3; WERTE.spiegelnd.value = 1; teller.visible = true; this.platz(jetzt); if (da) { this.da = da; this.hell = 9; this.ferne.get(da)!.visible = false; } this.szene.updateMatrixWorld(true);
  }

  // ---------- Leben im Dock ----------
  protected leben(): void {
    const w = () => this.zufall(), frei = (x: number, z: number) => Math.abs(x) < wand(z) - 330 && Object.values(DOCK.plaetze).every((p) => Math.abs(x - p.ort[0]) > (p.g > 90 ? 620 : p.g > 20 ? 430 : 300) || Math.abs(z - p.ort[2]) > (p.g > 90 ? 480 : 330));
    // Schiffe auf festen Bahnen durchs Dock und zur Ausfahrt hinaus, Lastwagen auf den Straßen am Boden
    let bahn = [0, 0], hin = 1; this.wolke('verkehr', 90, () => { do bahn = [w() * 3900 - 1950, 260 + w() * 2000]; while (!frei(bahn[0], bahn[1])); hin = bahn[0] > 0 ? 1 : -1; return [bahn[0], hin > 0 ? -4300 : 7200, bahn[1]]; }, () => [bahn[0] * (0.9 + w() * 0.2), hin > 0 ? 7200 : -4300, bahn[1]], 7, this.raum);
    const strassen = [-1800, -1480, -1180, -620, -60, 240, 540, 840, 1140, 1440, 1750]; let s = 0, r = 1; this.wolke('strasse', 190, () => { s = strassen[Math.floor(w() * strassen.length)]; r = w() < 0.5 ? 1 : -1; return [s + r * 5, -3900 * r, 4]; }, () => [s + r * 5, 4000 * r, 4], 15, this.raum);
    for (const [n, p] of Object.entries(DOCK.plaetze)) {
      const g = new Group(), R = RAHMEN[n], xl = p.g > 90, k = xl ? 0.22 : p.g > 20 ? 0.42 : 0.7; this.eigen.set(n, g); this.szene.add(g);
      // geschweißt wird an zwei Griffstellen, Dampf steigt an den anderen auf; Drohnen ziehen ihre Runden um den Rumpf
      const griff = p.griffe.map((q) => R.welt(new Vector3(q[0], q[1], q[2])).toArray()), breit = xl ? 4.6 : p.g > 20 ? 7.6 : 7; for (const i of [0, Math.min(4, griff.length - 1)]) this.wolke('funken', 110, () => griff[i], undefined, k, g);
      let d = 0; this.wolke('dampf', 36, () => griff[(1 + 2 * d++) % griff.length], undefined, k * 0.8, g);
      this.wolke('drohne', xl ? 26 : 12, () => [0, MITTE + (w() - 0.3) * (xl ? 4 : 5), 0], () => [breit + w() * 2.5, 0.4 + w(), 12 + w() * 7], k * (xl ? 0.7 : 0.8), g); this.wolke('staub', 420, () => [w() * 56 - 28, w() * 27, w() * 92 - 44], undefined, 0.7, g);
      // Lichtkegel der Strahlerbänke unter den Krallen
      this.lichtkegel(p.strahler.map(([x, y, z, a, b, c, h]) => { const von = new Vector3(x, y, z), zug = new Vector3(a, b, c), q = new Vector3(0, 1, 0), e = zug.clone().cross(q).normalize(), lang = h * (xl ? 7 : 11); return (t: number, v: number): [Vector3, Vector3] => { const m = q.clone().multiplyScalar(Math.cos(t)).addScaledVector(e, Math.sin(t)); return [von.clone().addScaledVector(zug, v * lang).addScaledVector(m, h * (0.7 + v * 3.2)), m]; }; }), this.raum);
    }
    const mamba = this.ferne.get('mamba-g'); if (mamba) { this.staffel = new Staffel(mamba, this.raum); this.px.push(this.staffel.glut); this.alles.push(this.staffel); }
  }
  /** Wer dicht herangeht, bringt Licht mit: Sonst liegen Bauch und Nischen im Dunkeln */
  begleite(k: Object3D, weg: number): void { const l = this.handlampe; l.intensity = weg ? 2.2 * (1 - sanft(klemm((weg - 5) / 14, 0, 1))) : 0; l.position.set(-0.6, 0.8, 0.4).applyQuaternion(k.quaternion).add(k.position); l.target.position.set(0, 0, -1).applyQuaternion(k.quaternion).add(k.position); }
  takt(uhr: number, dt: number): void { if (this.da) this.hell += dt; const k = 1 + 0.8 * Math.exp(-this.hell * 3); for (const s of this.spots) s.intensity = s.userData.kraft * k; this.staffel?.takt(uhr); }
}

/** Drei Mambas: starten aus dem Hangar des Raptors, fliegen an der Klapperschlange vorbei zur Ausfahrt hinaus und kommen später zurück. Formen in Dockmaßen */
class Staffel {
  readonly glut = gluehen(); private netz: InstancedMesh; private feuer: Points; private ort = new Float32Array(18); private form: BufferGeometry; private feuerform = new BufferGeometry(); private q = new Object3D(); private m = new Matrix4();
  private hin = new CatmullRomCurve3([[-330, -420, 1035], [-120, -330, 1040], [90, 120, 1090], [420, 900, 1180], [690, 1750, 1130], [620, 2900, 1200], [350, 4300, 1400], [200, 9000, 2100]].map((p) => new Vector3().fromArray(p)), false, 'centripetal');
  private her = new CatmullRomCurve3([[-700, 9000, 2400], [-1050, 4300, 1750], [-1250, 2400, 1500], [-900, 1300, 1420], [-150, 700, 1330], [120, 0, 1180], [-60, -330, 1060], [-330, -420, 1035]].map((p) => new Vector3().fromArray(p)), false, 'centripetal');
  constructor(vorbild: Mesh, raum: Object3D) {
    this.form = vorbild.geometry.clone(); this.form.computeBoundingBox(); const c = this.form.boundingBox!.getCenter(new Vector3()); this.form.translate(-c.x, -c.y, -c.z); this.netz = new InstancedMesh(this.form, vorbild.material, 3); this.netz.frustumCulled = false; raum.add(this.netz);
    const f = this.feuerform; f.setAttribute('position', new BufferAttribute(this.ort, 3)); this.feuer = new Points(f, this.glut); this.feuer.frustumCulled = false; raum.add(this.feuer);
  }
  takt(uhr: number): void {
    const t = (uhr + 30) % 96, hin = t < 40, k = hin ? t / 40 : (t - 54) / 34, da = hin || (t > 54 && t < 88); this.netz.visible = this.feuer.visible = da; if (!da) return;
    for (let i = 0; i < 3; i++) {
      const v = klemm(k * 1.08 - i * 0.022, 0, 1), u = hin ? v ** 1.9 : 1 - (1 - v) ** 1.7, b = hin ? this.hin : this.her, p = b.getPointAt(u), z = b.getTangentAt(klemm(u, 0.002, 0.998)), quer = new Vector3().crossVectors(z, AUF).normalize(), vorn = b.getTangentAt(klemm(u + 0.02, 0.002, 0.998)), neig = klemm(vorn.sub(z).dot(quer) * 9, -0.8, 0.8), hoch = new Vector3().crossVectors(quer, z); // in Kurven legen sie sich schräg
      hoch.multiplyScalar(Math.cos(neig)).addScaledVector(quer, Math.sin(neig)); quer.crossVectors(z, hoch); p.addScaledVector(quer, (i - 1) * 38 * sanft(klemm(Math.min(u, 1 - u) * 9, 0, 1))).addScaledVector(z, i === 1 ? 26 : 0);
      this.m.makeBasis(quer, z, hoch).setPosition(p); this.netz.setMatrixAt(i, this.m); for (const s of [0, 1]) { const o = (i * 2 + s) * 3; this.q.position.set(s ? 2.9 : -2.9, -14.4, 0.2).applyMatrix4(this.m).toArray(this.ort, o); }
    }
    this.netz.instanceMatrix.needsUpdate = true; this.feuerform.getAttribute('position').needsUpdate = true;
  }
  dispose(): void { this.netz.dispose(); this.form.dispose(); this.feuerform.dispose(); this.glut.dispose(); }
}
