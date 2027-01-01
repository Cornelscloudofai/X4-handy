// 3D-Halle der Split für S-Schiffe: Jägerbucht mit Blick ins große Dock, Schiff auf der Drehscheibe.
// Gebaut in scripts/modelle/hangar (Blender), Licht eingerechnet; hier laufen Kamera, Spiegelung, Leben in der Halle.
// Maße in Metern, y nach oben, Tor zum Dock bei z = -56, Schmiede bei z = +56.
import { BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, FogExp2, FrontSide, Group, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, MathUtils, Mesh, MeshStandardMaterial, NoToneMapping, PerspectiveCamera, PMREMGenerator, Points, Raycaster, Scene, SpotLight, Vector3, VSMShadowMap, WebGLRenderer, WebGLRenderTarget, type Material, type Object3D, type ShaderMaterial, type Texture } from 'three';
import { ladeBild, ladeFormen, SRGBColorSpace } from './laden';
import { ausblick, DUNST, gebacken, glut, kegel, leuchten, punkte, WERTE } from './stoffe';
import { Nachbild } from './nachbild';

const BILD = import.meta.glob<string>('../assets/hangar3d/*.{webp,jpg}', { eager: true, query: '?url', import: 'default' });
const FORM = import.meta.glob<string>('../assets/hangar3d/*.bin', { eager: true, query: '?url', import: 'default' });
const bild = (n: string) => BILD[`../assets/hangar3d/${n}`], form = (n: string) => FORM[`../assets/hangar3d/${n}.bin`];

export type Blick = { art: 'halle' } | { art: 'teil'; punkt: [number, number] } | { art: 'frei' };
const ZIEL = new Vector3(0, 5.4, 0), GRUND = { dreh: -3.05, seite: -0.27, hoehe: 0.24, naehe: 1 };
/** gemessene Auflösung, gilt bis zum Neuladen der Seite */
let gemerkt: number | null = null;
const pause = () => new Promise<void>((f) => { setTimeout(f, 0); });
const sanft = (t: number) => t * t * (3 - 2 * t), klemm = MathUtils.clamp;

export class Halle {
  readonly flaeche: HTMLCanvasElement;
  /** nach jedem Bild (Leitlinien nachziehen) */
  nachBild: (() => void) | null = null;
  /** mittlere Bildzeit in ms und Auflösung, für Messungen */
  messung = { ms: 0, aufl: 0, b: 0, h: 0, dreiecke: 0 };
  private r: WebGLRenderer;
  private nach: Nachbild;
  private szene = new Scene();
  private spiegelSzene = new Scene();
  private spiegelZiel = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
  private kamera = new PerspectiveCamera(66, 1, 0.3, 2400);
  private teller = [new Group(), new Group()];
  private kraene: Object3D[] = [];
  private luefter: Object3D[] = [];
  private rumpf: Mesh[] = [];
  private px: ShaderMaterial[] = [];
  private strahl = new Raycaster();
  private uhr = 0; private letzt = 0; private lauf = 0; private ruhe = 0;
  /** Bildpunkte je CSS-Punkt; __halle3dAufl senkt sie nur in Browserprüfungen, wo der Prozessor zeichnet */
  private dpr = (globalThis as { __halle3dAufl?: number }).__halle3dAufl ?? gemerkt ?? Math.min(3, window.devicePixelRatio || 1); private probe: number[] = []; private stufe: { ms: number; dpr: number } | null = null; private fest = false;
  private soll = { dreh: GRUND.dreh, seite: GRUND.seite, hoehe: GRUND.hoehe, naehe: 1, ziel: ZIEL.clone(), mitte: 0.34, weit: 66 };
  private ist = { ...this.soll, ziel: ZIEL.clone() };
  private schwung = 0; private fahrt = 0; private fahrtDauer = 0; private finger = new Map<number, { x: number; y: number }>(); private griff = 0;
  private blick: Blick = { art: 'halle' };
  private ankerMerk = new Map<string, Vector3>();
  private alles: { dispose(): void }[] = [];
  ruhig = false;

  constructor() {
    this.r = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.flaeche = this.r.domElement; this.flaeche.className = 'h3d-bild';
    this.r.toneMapping = NoToneMapping; this.r.shadowMap.enabled = true; this.r.shadowMap.type = VSMShadowMap; this.r.info.autoReset = false;
    this.nach = new Nachbild(this.r);
  }

  /** anteil: Fortschritt von 0 bis 1 */
  async lade(schiff: string, anteil: (a: number) => void = () => undefined): Promise<void> {
    let da = 0; const mit = <T>(p: Promise<T>) => p.then((w) => { anteil(0.7 * (++da / 22)); return w; });
    const scharf = Math.min(8, this.r.capabilities.getMaxAnisotropy()), K = (n: string, farbe: boolean) => mit(ladeBild(bild(n), { kachel: true, schaerfe: scharf, farbraum: farbe ? SRGBColorSpace : undefined }));
    const L = (n: string) => mit(ladeBild(bild(`licht-${n}.webp`), { stufen: false }));
    const S = (n: string, farbe: boolean) => mit(ladeBild(bild(`${schiff}-${n}.jpg`), { drehen: false, schaerfe: scharf, farbraum: farbe ? SRGBColorSpace : undefined }));
    const namen = ['wand', 'boden', 'lack', 'fels', 'metall'] as const;
    const [halle, rumpf, lg, lk, lt, fern, sf, sn, so, sl, ...kacheln] = await Promise.all([mit(ladeFormen(form('halle'))), mit(ladeFormen(form(`${schiff}-form`))), L('gross'), L('klein'), L('teller'), mit(ladeBild(bild('ausblick.webp'), { stufen: false })), S('farbe', true), S('normal', false), S('orm', false), S('licht', true), ...namen.flatMap((n) => [K(`${n}-farbe.webp`, true), K(`${n}-relief.webp`, false)])]);
    this.alles.push(lg, lk, lt, fern, sf, sn, so, sl, ...kacheln);
    // Bilder nacheinander auf die Grafikkarte legen, damit das Fenster dabei bedienbar bleibt
    const bilder = [lg, lk, lt, fern, sf, sn, so, sl, ...kacheln]; for (const [i, t] of bilder.entries()) { this.r.initTexture(t); anteil(0.7 + (0.2 * (i + 1)) / bilder.length); await pause(); }
    const karte: Record<string, Texture> = { gross: lg, klein: lk, teller: lt };
    const bau = (n: string, stoff: (typeof namen)[number], g: string, o: Partial<Parameters<typeof gebacken>[0]>) => { const i = namen.indexOf(stoff) * 2; void n; return gebacken({ farbe: kacheln[i], relief: kacheln[i + 1], karte: karte[g], metall: 0.5, ...o }); };
    const ART: Record<string, [(typeof namen)[number], Partial<Parameters<typeof gebacken>[0]>]> = {
      wand: ['wand', { metall: 0.45 }], boden: ['boden', { metall: 0.35, boden: true, rau: 0.9 }], lack: ['lack', { metall: 0.2 }], fels: ['fels', { metall: 0, tiefe: 1.3 }], metall: ['metall', { metall: 0.6 }],
      gelb: ['lack', { metall: 0.1, faerben: 4.2 }], zeichen: ['metall', { metall: 0, faerben: 5 }], xenon: ['metall', { metall: 0.7, dunkel: 0.45 }], stoff: ['metall', { metall: 0, rau: 1.4, faerben: 2.6 }],
    };
    const licht = leuchten(), hitze = glut(), wurzel = new Group(), gegen = new Group(), stoffe = new Map<string, Material>(); this.alles.push(licht, hitze);
    for (const t of halle) {
      const [s, g, teil] = t.name.split(':');
      if (!stoffe.has(`${s}:${g}`)) stoffe.set(`${s}:${g}`, s === 'licht' ? licht : s === 'glut' ? hitze : bau(t.name, ART[s][0], g, ART[s][1]));
      const m = stoffe.get(`${s}:${g}`)!; if (s === 'stoff') m.side = DoubleSide;
      if (s === 'stoff') { const c = t.form.getAttribute('color'); for (let i = 0; i < c.count; i++) c.setXYZ(i, g === 'teller' ? 0.05 : 0.30, g === 'teller' ? 0.05 : 0.022, g === 'teller' ? 0.05 : 0.016); }
      this.alles.push(t.form);
      for (const [k, w] of [wurzel, gegen].entries()) {
        if (k && s === 'boden') continue; // Böden selbst spiegeln sich nicht
        const q = new Mesh(t.form, m); q.matrixAutoUpdate = teil !== ''; if (teil === 'teller') this.teller[k].add(q); else w.add(q);
        if (teil === 'kran') this.kraene.push(q);
        if (teil === 'luefter') { q.geometry = k ? q.geometry : q.geometry.translate(0, 55, -43.5); q.position.set(0, -55, 43.5); this.luefter.push(q); }
      }
    }
    // Schiff: echte Lampen mit Schatten, Spiegelungen aus der Halle
    const lack = new MeshStandardMaterial({ map: sf, normalMap: sn, aoMap: so, roughnessMap: so, metalnessMap: so, metalness: 1, roughness: 1, emissive: new Color(1, 1, 1), emissiveMap: sl, emissiveIntensity: 2.2, side: DoubleSide });
    so.channel = 0; lack.normalScale.set(1, 1); lack.aoMapIntensity = 0.9;
    const glas = new MeshStandardMaterial({ color: new Color(0.05, 0.022, 0.01), roughness: 0.05, metalness: 0, transparent: true, opacity: 0.42, side: FrontSide }), lackS = lack.clone(); this.alles.push(lack, glas, lackS);
    for (const t of rumpf) {
      const g = t.name === 'glas', a = new Mesh(t.form, g ? glas : lack); a.castShadow = a.receiveShadow = !g; this.teller[0].add(a); this.alles.push(t.form);
      if (!g) { this.rumpf.push(a); this.teller[1].add(new Mesh(t.form, lackS)); }
    }
    for (const [k, w] of [wurzel, gegen].entries()) { w.add(this.teller[k]); w.rotation.x = -Math.PI / 2; }
    const halter = new Group(); halter.scale.y = -1; halter.position.y = 0.88; halter.add(gegen, ...this.lampen(false)); this.spiegelSzene.add(halter);
    this.szene.add(wurzel, ...this.lampen(true)); this.szene.fog = new FogExp2(DUNST.getHex(), 0.0042); this.spiegelSzene.fog = this.szene.fog;
    const aus = this.fernbild(fern); this.szene.add(aus); const aus2 = aus.clone(); halter.add(aus2);
    this.leben();
    // Rundumbild der Halle für Spiegelungen: einmal aufnehmen, Lampen mit voller Kraft
    wurzel.updateMatrixWorld(true); const pm = new PMREMGenerator(this.r), env = new Scene(), ohne = [this.teller[0]]; for (const o of ohne) o.visible = false;
    WERTE.leucht.value = 1; WERTE.spiegelnd.value = 0; const eltern = [wurzel, aus]; env.add(...eltern); env.environment = pm.fromScene(new Scene()).texture; const um = pm.fromScene(env, 0.006, 0.5, 1200, { size: 256, position: new Vector3(0, 9, 0) });
    this.szene.add(...eltern); for (const o of ohne) o.visible = true; WERTE.leucht.value = 0.3; WERTE.spiegelnd.value = 1; WERTE.spiegel.value = this.spiegelZiel.texture;
    this.szene.environment = this.spiegelSzene.environment = um.texture; this.szene.environmentIntensity = this.spiegelSzene.environmentIntensity = 1; lack.envMapIntensity = lackS.envMapIntensity = 1.25; this.alles.push(um, pm);
    wurzel.updateMatrixWorld(true); gegen.updateMatrixWorld(true);
    // alles einmal zeichnen: Programme und Bilder sind dann fertig auf der Grafikkarte
    anteil(0.94); await Promise.all([this.r.compileAsync(this.szene, this.kamera), this.r.compileAsync(this.spiegelSzene, this.kamera)]); anteil(1);
  }

  private lampen(schatten: boolean): Object3D[] {
    const haupt = new SpotLight(new Color(1, 0.84, 0.66), 13500, 0, 0.62, 0.55, 2); haupt.position.set(-15, 37, 27); haupt.target.position.set(0, 4, 0);
    if (schatten) { haupt.castShadow = true; haupt.shadow.mapSize.set(2048, 2048); haupt.shadow.camera.near = 18; haupt.shadow.camera.far = 70; haupt.shadow.bias = -0.0004; haupt.shadow.normalBias = 0.05; haupt.shadow.radius = 5; haupt.shadow.blurSamples = 12; }
    const dock = new DirectionalLight(new Color(0.42, 0.80, 1), 4.4); dock.position.set(9, 21, -60); const esse = new DirectionalLight(new Color(1, 0.36, 0.12), 1.3); esse.position.set(5, 6, 60);
    return [haupt, haupt.target, dock, esse];
  }

  /** Ausblick als gewölbte Fläche in 900 m Abstand: verschiebt sich beim Schwenken richtig gegen das Tor */
  private fernbild(t: Texture): Mesh {
    const g = new BufferGeometry(), nx = 90, ny = 44, P: number[] = [], U: number[] = [], I: number[] = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, a = MathUtils.degToRad(-60 + 135 * u), e = MathUtils.degToRad(-25 + 65 * v), R = 900; P.push(Math.sin(a) * Math.cos(e) * R, 12 + Math.sin(e) * R, -30 - Math.cos(a) * Math.cos(e) * R); U.push(u, v); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; I.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setIndex(I);
    const m = new Mesh(g, ausblick(t)); m.renderOrder = -10; m.frustumCulled = false; this.alles.push(g, m.material as Material); return m;
  }

  /** Staub, Dampf, Schweißfunken, Lichter im Dock, Lichtkegel */
  private leben(): void {
    let z = 7; const w = () => { z = (z * 16807) % 2147483647; return z / 2147483647; };
    const wolke = (art: Parameters<typeof punkte>[0], n: number, ort: () => number[], ziel?: () => number[]) => {
      const g = new BufferGeometry(), p: number[] = [], f: number[] = [], e: number[] = []; for (let i = 0; i < n; i++) { p.push(...ort()); f.push(w(), w(), w(), w()); e.push(...(ziel ? ziel() : [0, 0, 0])); }
      g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('zufall', new BufferAttribute(new Float32Array(f), 4)); g.setAttribute('ziel', new BufferAttribute(new Float32Array(e), 3));
      const m = punkte(art), q = new Points(g, m); q.frustumCulled = false; this.px.push(m); this.alles.push(g, m); this.szene.add(q);
    };
    wolke('staub', 900, () => [w() * 56 - 28, w() * 27, w() * 92 - 44]);
    let d = 0; const loch = [[-29.3, -14], [29.3, 12], [-29.3, 30], [29.3, -30]]; wolke('dampf', 56, () => { const l = loch[d++ % 4]; return [l[0], 0.1, l[1]]; });
    wolke('funken', 130, () => [-27.6, 1.15, -8.4]);
    wolke('verkehr', 26, () => [w() * 900 - 500, w() * 190 - 50, -330 - w() * 420], () => [w() * 900 - 250, w() * 220 - 60, -330 - w() * 420]);
    const g = new BufferGeometry(), P: number[] = [], N: number[] = [], U: number[] = [], k = 24;
    for (const s of [-1, 1]) for (const z0 of [38, 22, 6, -10, -26, -42]) for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2, b = ((i + 1) / k) * Math.PI * 2, e = (t: number, v: number) => { const rx = 2.1 + v * 6.5, rz = 4.0 + v * 8, x = s * (15.2 - v * 7.5), y = 38 - v * 33; return [[x + Math.cos(t) * rx, y, z0 + Math.sin(t) * rz], [Math.cos(t), 0.2, Math.sin(t)], [0, 1 - v]] as number[][]; };
      for (const [t, v] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) { const [p, n, u] = e(t, v); P.push(...p); N.push(...n); U.push(...u); }
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
    const m = kegel(), q = new Mesh(g, m); q.frustumCulled = false; this.alles.push(g, m); this.szene.add(q);
  }

  // ---------- Kamera ----------
  /** Abstand, bei dem das Schiff in die Breite passt */
  private abstand(): number {
    const b = this.messung.b || 1, h = this.messung.h || 1, t = Math.tan(MathUtils.degToRad(this.soll.weit / 2)) * Math.min(1, b / h); return klemm(18.2 / t, 24, 50);
  }

  zeige(b: Blick, mitte: number): void {
    const s = this.soll, neu = JSON.stringify(b) !== JSON.stringify(this.blick); s.mitte = mitte; if (!neu) return; this.blick = b; this.ruhe = 0; this.schwung = 0;
    if (b.art === 'teil') {
      const p = this.punktAmRumpf(b.punkt), r = Math.hypot(p.x, p.z); s.seite = GRUND.seite; s.hoehe = 0.34; s.naehe = 0.64; s.ziel.set(0, ZIEL.y, 0).lerp(new Vector3(Math.sin(s.seite) * r, p.y, Math.cos(s.seite) * r), 0.72);
      if (r > 1.5) s.dreh = this.nah(s.seite - Math.atan2(p.x, p.z) + 0.25);
    } else if (b.art === 'halle') { s.seite = GRUND.seite; s.hoehe = GRUND.hoehe; s.naehe = 1; s.ziel.copy(ZIEL); s.dreh = this.nah(GRUND.dreh); } else { s.ziel.set(0, 7, 0); s.naehe = 1; }
  }
  private nah(w: number): number { const d = this.ist.dreh; return d + Math.atan2(Math.sin(w - d), Math.cos(w - d)); }

  /** Kamerafahrt beim ersten Betreten: Blick ins Dock, dann Schwenk aufs Schiff */
  auftritt(sek: number): void { this.fahrt = this.fahrtDauer = sek; }
  get imAuftritt(): boolean { return this.fahrt > 1.2; }
  /** Kamera sofort ans Ziel (Browserprüfungen: dort rechnet der Prozessor und jedes Bild dauert) */
  amZiel(): void { this.fahrt = 0; this.schwung = 0; Object.assign(this.ist, this.soll, { ziel: this.soll.ziel.clone() }); }
  abkuerzen(): void { this.fahrt = Math.min(this.fahrt, 0.7); }

  /** Punkt auf der Oberseite des Schiffs zu einer Stelle im alten Schiffsbild (Anteile, Bug oben), in Maßen des Drehtellers */
  private punktAmRumpf([u, v]: [number, number]): Vector3 {
    const k = `${u},${v}`, da = this.ankerMerk.get(k); if (da) return da;
    const x0 = ((u - 0.5) * 32) / 0.953, z0 = ((v - 0.5) * 32) / 0.953; let best: Vector3 | null = null;
    const hin = new Vector3(), runter = new Vector3(0, -1, 0);
    for (let i = 0; i < 40 && !best; i++) { // rundherum suchen, falls die Stelle neben dem Rumpf liegt
      const a = i * 2.4, q = i * 0.16; hin.set(x0 + Math.cos(a) * q, 60, z0 + Math.sin(a) * q); this.strahl.set(hin, runter);
      const alt = this.teller[0].rotation.z; this.teller[0].rotation.z = 0; this.teller[0].updateWorldMatrix(true, true); const t = this.strahl.intersectObjects(this.rumpf, false)[0]; if (t) best = t.point.clone(); this.teller[0].rotation.z = alt; this.teller[0].updateWorldMatrix(true, true);
    }
    best ??= new Vector3(x0, 6, z0); this.ankerMerk.set(k, best); return best;
  }

  /** Bildschirmlage (CSS-Punkte, ab oberer linker Ecke der Fläche) einer Stelle am Schiff */
  lage(u: number, v: number): [number, number] | null {
    if (!this.rumpf.length) return null; const p = this.punktAmRumpf([u, v]).clone().applyAxisAngle(new Vector3(0, 1, 0), this.ist.dreh).project(this.kamera);
    return p.z > 1 ? null : [((p.x + 1) / 2) * this.messung.b, ((1 - p.y) / 2) * this.messung.h];
  }

  // ---------- Bedienung ----------
  runter(id: number, x: number, y: number): void { this.finger.set(id, { x, y }); this.griff = this.spreizung(); this.schwung = 0; this.ruhe = 0; }
  private spreizung(): number { const [a, b] = [...this.finger.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }
  zieh(id: number, x: number, y: number): void {
    const f = this.finger.get(id); if (!f) return; const dx = x - f.x, dy = y - f.y, s = this.soll; f.x = x; f.y = y; this.ruhe = 0;
    if (this.finger.size > 1) { const g = this.spreizung(); if (this.griff > 0 && g > 0) s.naehe = klemm((s.naehe * this.griff) / g, 0.42, 1.25); this.griff = g; return; }
    const k = 5.2 / Math.max(320, this.messung.b);
    if (this.blick.art === 'frei') s.seite -= dx * k * 0.8; else { s.dreh += dx * k; this.schwung = dx * k * 60; }
    s.hoehe = klemm(s.hoehe + dy * k * 0.55, 0.0, 0.72);
  }
  hoch(id: number): void { this.finger.delete(id); this.griff = this.spreizung(); }
  rad(d: number): void { this.soll.naehe = klemm(this.soll.naehe * Math.exp(d * 0.0012), 0.42, 1.25); this.ruhe = 0; }

  // ---------- Bild für Bild ----------
  groesse(b: number, h: number): void {
    if (!b || !h) return; this.messung.b = b; this.messung.h = h; this.r.setPixelRatio(this.dpr); this.r.setSize(b, h, false); const B = Math.round(b * this.dpr), H = Math.round(h * this.dpr);
    this.nach.groesse(B, H); this.spiegelZiel.setSize(B >> 1, H >> 1); this.messung.aufl = this.dpr; for (const m of this.px) m.uniforms.px.value = H / (2 * Math.tan(MathUtils.degToRad(this.ist.weit / 2)));
  }

  start(): void { if (!this.lauf) { this.letzt = performance.now(); const f = (t: number) => { this.lauf = requestAnimationFrame(f); this.takt(t); }; this.lauf = requestAnimationFrame(f); } }
  halt(): void { cancelAnimationFrame(this.lauf); this.lauf = 0; }

  takt(t: number): void {
    const dt = Math.min(0.1, (t - this.letzt) / 1000); this.letzt = t; this.uhr += dt; this.miss(dt * 1000); const s = this.soll, i = this.ist;
    if (!this.finger.size) {
      if (Math.abs(this.schwung) > 0.01) { s.dreh += this.schwung * dt; this.schwung *= Math.exp(-dt * 3.2); }
      this.ruhe += dt; if (this.ruhe > 5 && this.blick.art === 'halle' && !this.ruhig) s.dreh += dt * 0.05 * sanft(klemm((this.ruhe - 5) / 3, 0, 1)); // nach kurzer Ruhe dreht die Scheibe langsam
    }
    const g = 1 - Math.exp(-dt * (this.finger.size ? 16 : 4.2));
    i.dreh += (s.dreh - i.dreh) * g; i.seite += (s.seite - i.seite) * g; i.hoehe += (s.hoehe - i.hoehe) * g; i.naehe += (s.naehe - i.naehe) * g; i.mitte += (s.mitte - i.mitte) * g; i.ziel.lerp(s.ziel, g);
    this.stelleKamera(dt);
    for (const q of this.teller) q.rotation.z = i.dreh;
    const ky = Math.sin(this.uhr * 0.045) * 13 - 5; for (const k of this.kraene) k.position.y = ky; for (const l of this.luefter) l.rotation.y = this.uhr * 0.9;
    WERTE.zeit.value = this.uhr; this.zeichne();
    this.nachBild?.();
  }

  private stelleKamera(dt: number): void {
    const i = this.ist, k = this.kamera, D = this.abstand() * i.naehe, e = i.hoehe, sx = Math.sin(i.seite) * Math.cos(e), sz = Math.cos(i.seite) * Math.cos(e);
    const frei = Math.min(D, 31 / Math.max(0.001, Math.abs(sx)), (sz > 0 ? 50 : 47) / Math.max(0.001, Math.abs(sz))); // in der Halle bleiben
    k.position.set(i.ziel.x + sx * frei, klemm(i.ziel.y + Math.sin(e) * frei + 0.6, 1.3, 36), i.ziel.z + sz * frei); const schau = i.ziel.clone(); let mitte = i.mitte, weit = this.soll.weit;
    if (this.fahrt > 0) { const t = sanft(1 - this.fahrt / this.fahrtDauer), a = sanft(klemm((t - 0.18) / 0.82, 0, 1)); this.fahrt = Math.max(0, this.fahrt - dt); k.position.lerpVectors(new Vector3(-7 - t * 3, 15.5, -14 + t * 5), k.position, a); schau.lerpVectors(new Vector3(10, 19, -70), schau, a); mitte = MathUtils.lerp(0.5, mitte, a); weit = MathUtils.lerp(74, weit, a); }
    k.position.x += Math.sin(this.uhr * 0.23) * 0.10; k.position.y += Math.sin(this.uhr * 0.31) * 0.07; // die Hand hält nie ganz still
    const { b, h } = this.messung; k.aspect = b / h; k.fov = weit; k.setViewOffset(b, h, 0, (0.5 - mitte) * h, b, h); k.lookAt(schau); k.updateMatrixWorld();
  }

  private zeichne(): void {
    const r = this.r; r.info.reset(); const auf = WERTE.aufl.value;
    WERTE.spiegelnd.value = 0; WERTE.spiegel.value = null; r.setRenderTarget(this.spiegelZiel); r.shadowMap.autoUpdate = false; r.clear(); r.render(this.spiegelSzene, this.kamera);
    WERTE.spiegelnd.value = 1; WERTE.spiegel.value = this.spiegelZiel.texture; auf.set(this.nach.haupt.width, this.nach.haupt.height); r.shadowMap.autoUpdate = true; r.setRenderTarget(this.nach.haupt); r.clear(); r.render(this.szene, this.kamera);
    this.messung.dreiecke = r.info.render.triangles; this.nach.zeige(1.25, this.uhr, 0);
  }

  /**
   * Läuft es auf diesem Gerät nicht flüssig, sinkt nur die Auflösung in kleinen Schritten – gemessen, nicht geraten.
   * Bringt ein Schritt nichts (z. B. Energiesparen mit 30 Bildern je Sekunde), geht es zurück auf die schärfere Stufe.
   */
  private miss(ms: number): void {
    this.probe.push(ms); if (this.probe.length < 50) return; const m = [...this.probe].sort((a, b) => a - b)[25]; this.probe.length = 0; this.messung.ms = m;
    if (this.uhr < 2 || this.fest) return; const alt = this.stufe;
    if (alt && m > alt.ms * 0.93) { this.fest = true; this.dpr = alt.dpr; } else if (m > 20 && this.dpr > 1.5) { this.stufe = { ms: m, dpr: this.dpr }; this.dpr = Math.max(1.5, this.dpr * (m > 34 ? 0.72 : 0.86)); } else return;
    gemerkt = this.dpr; this.groesse(this.messung.b, this.messung.h);
  }

  weg(): void { this.halt(); for (const a of this.alles) a.dispose(); this.nach.weg(); this.spiegelZiel.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.flaeche.remove(); }
}
