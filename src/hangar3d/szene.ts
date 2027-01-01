// 3D-Halle der Split für S-Schiffe: Jägerbucht mit Blick ins große Dock, Schiff auf der Drehscheibe.
// Gebaut in scripts/modelle/hangar (Blender), Licht eingerechnet; hier laufen Kamera, Spiegelung, Leben in der Halle.
// Maße in Metern, y nach oben, Tor zum Dock bei z = -56, Schmiede bei z = +56.
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, FogExp2, Group, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, MathUtils, Mesh, NoToneMapping, PMREMGenerator, Points, Raycaster, Scene, SpotLight, Vector2, Vector3, VSMShadowMap, WebGLRenderer, WebGLRenderTarget, type Material, type Object3D, type ShaderMaterial, type Texture } from 'three';
import { ladeBild, ladeFormen, SRGBColorSpace } from './laden';
import { ausblick, DUNST, gebacken, glut, kegel, leuchten, punkte, schachtwand, WERTE } from './stoffe';
import { bild, form, ladeSchiff, pause, SCHIFF_DATEIEN, type Schiff } from './schiff';
import { Kamera, type Blick } from './kamera';
import { Nachbild } from './nachbild';

export type { Blick } from './kamera';
/** gemessene Auflösung, gilt bis zum Neuladen der Seite */
let gemerkt: number | null = null;
/** So tief fährt die Drehscheibe zum Wechseln hinab (m); Dauer hinab und hinauf (s) */
const TIEFE = 17, HINAB = 1.15, HINAUF = 1.75;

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
  private kam = new Kamera();
  private teller = [new Group(), new Group()];
  private kraene: Object3D[] = [];
  private luefter: Object3D[] = [];
  private schiff: Schiff | null = null;
  /** Schiff, das oben stehen soll; solange ein anderes dasteht, läuft der Wechsel */
  wunsch = ''; private wechselt = false; private bau: (name: string, platz?: Promise<void>) => Promise<Schiff> = () => Promise.reject(new Error('Halle nicht geladen'));
  private hub = { t: 0, ziel: 0, tiefe: 0 }; private unten: (() => void) | null = null;
  /** Klänge und Anzeige: 'los' die Scheibe sinkt, 'da' sie rastet oben ein */
  beimHub: ((was: 'los' | 'da') => void) | null = null;
  /** Länge des Schiffs im alten Schiffsbild (Anteil der Bildhöhe), für die Lage der Bauteile */
  anteil = 0.953;
  private px: ShaderMaterial[] = [];
  private strahl = new Raycaster();
  private uhr = 0; private letzt = 0; private lauf = 0;
  /** Bildpunkte je CSS-Punkt; __halle3dAufl senkt sie nur in Browserprüfungen, wo der Prozessor zeichnet */
  private dpr = (globalThis as { __halle3dAufl?: number }).__halle3dAufl ?? gemerkt ?? Math.min(3, window.devicePixelRatio || 1); private probe: number[] = []; private stufe: { ms: number; dpr: number } | null = null; private fest = false;
  private ankerMerk = new Map<string, Vector3>();
  private alles: { dispose(): void }[] = [];

  constructor() {
    this.r = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.flaeche = this.r.domElement; this.flaeche.className = 'h3d-bild';
    this.r.toneMapping = NoToneMapping; this.r.shadowMap.enabled = true; this.r.shadowMap.type = VSMShadowMap; this.r.info.autoReset = false;
    this.nach = new Nachbild(this.r); this.kam.triff = (x, y) => this.triff(x, y);
  }

  /** anteil: Fortschritt von 0 bis 1 */
  async lade(schiff: string, anteil: (a: number) => void = () => undefined): Promise<void> {
    let da = 0; const mit = <T>(p: Promise<T>) => p.then((w) => { anteil(0.7 * (++da / (13 + SCHIFF_DATEIEN))); return w; });
    const scharf = Math.min(8, this.r.capabilities.getMaxAnisotropy()), K = (n: string, farbe: boolean) => mit(ladeBild(bild(n), { kachel: true, schaerfe: scharf, farbraum: farbe ? SRGBColorSpace : undefined }));
    const L = (n: string) => mit(ladeBild(bild(`licht-${n}.webp`), { stufen: false }));
    const namen = ['wand', 'boden', 'lack', 'fels', 'metall'] as const;
    let schiffDa!: (s: Schiff) => void, schiffFehlt!: (e: unknown) => void; const erstes = new Promise<Schiff>((f, g) => { schiffDa = f; schiffFehlt = g; }); erstes.catch(() => undefined);
    const [halle, lg, lk, fern, ...kacheln] = await Promise.all([mit(ladeFormen(form('halle'))), L('gross'), L('klein'), mit(ladeBild(bild('ausblick.webp'), { stufen: false })), ...namen.flatMap((n) => [K(`${n}-farbe.webp`, true), K(`${n}-relief.webp`, false)])]);
    this.alles.push(lg, lk, fern, ...kacheln);
    // Bilder nacheinander auf die Grafikkarte legen, damit das Fenster dabei bedienbar bleibt
    const bilder = [lg, lk, fern, ...kacheln]; for (const [i, t] of bilder.entries()) { this.r.initTexture(t); await pause(); anteil(0.7 * (da / (13 + SCHIFF_DATEIEN)) + (0.1 * (i + 1)) / bilder.length); }
    const karten: Record<string, Texture> = { gross: lg, klein: lk };
    const bau = (stoff: (typeof namen)[number], karte: Texture, o: Partial<Parameters<typeof gebacken>[0]>) => { const i = namen.indexOf(stoff) * 2; return gebacken({ farbe: kacheln[i], relief: kacheln[i + 1], karte, metall: 0.5, ...o }); };
    const ART: Record<string, [(typeof namen)[number], Partial<Parameters<typeof gebacken>[0]>]> = {
      wand: ['wand', { metall: 0.45 }], boden: ['boden', { metall: 0.35, boden: true, rau: 0.9 }], lack: ['lack', { metall: 0.2 }], fels: ['fels', { metall: 0, tiefe: 1.3 }], metall: ['metall', { metall: 0.6 }],
      gelb: ['lack', { metall: 0.1, faerben: 4.2 }], zeichen: ['metall', { metall: 0, faerben: 5 }], xenon: ['metall', { metall: 0.7, dunkel: 0.45 }], stoff: ['metall', { metall: 0, rau: 1.4, faerben: 2.6 }],
    };
    const licht = leuchten(), hitze = glut(), wurzel = new Group(), gegen = new Group(), stoffe = new Map<string, Material>(); this.alles.push(licht, hitze);
    const tuch = (g: BufferGeometry, r: number, k: number, b: number) => { const c = g.getAttribute('color'); for (let i = 0; i < c.count; i++) c.setXYZ(i, r, k, b); };
    this.bau = (name, platz) => ladeSchiff(name, this.r, kacheln[5], (teil, karte, f) => { const s = teil.split(':')[0]; if (s === 'licht') return licht; if (s === 'stoff') tuch(f, 0.05, 0.05, 0.05); const m = bau(ART[s][0], karte, ART[s][1]); if (s === 'stoff') m.side = DoubleSide; return m; }, this.schiff ? undefined : mit, platz);
    this.bau(schiff).then(schiffDa, schiffFehlt);
    for (const t of halle) {
      const [s, g, teil] = t.name.split(':');
      if (!stoffe.has(`${s}:${g}`)) stoffe.set(`${s}:${g}`, s === 'licht' ? licht : s === 'glut' ? hitze : bau(ART[s][0], karten[g], ART[s][1]));
      const m = stoffe.get(`${s}:${g}`)!; if (s === 'stoff') m.side = DoubleSide;
      if (s === 'stoff') tuch(t.form, 0.30, 0.022, 0.016);
      this.alles.push(t.form);
      for (const [k, w] of [wurzel, gegen].entries()) {
        if (k && s === 'boden') continue; // Böden selbst spiegeln sich nicht
        const q = new Mesh(t.form, m); q.matrixAutoUpdate = teil !== ''; w.add(q);
        if (teil === 'kran') this.kraene.push(q);
        if (teil === 'luefter') { q.geometry = k ? q.geometry : q.geometry.translate(0, 55, -43.5); q.position.set(0, -55, 43.5); this.luefter.push(q); }
      }
    }
    const rohr = new CylinderGeometry(19.1, 19.1, TIEFE + 1, 96, 1, true).rotateX(Math.PI / 2).translate(0, 0, -(TIEFE + 1) / 2), wand = schachtwand(); wurzel.add(new Mesh(rohr, wand)); this.alles.push(rohr, wand);
    const s = this.schiff = await erstes; this.wunsch = schiff; this.teller[0].add(s.echt); this.teller[1].add(s.gespiegelt); this.passe(s);
    for (const [k, w] of [wurzel, gegen].entries()) { w.add(this.teller[k]); w.rotation.x = -Math.PI / 2; }
    const halter = new Group(); halter.scale.y = -1; halter.position.y = 0.88; halter.add(gegen, ...this.lampen(false)); this.spiegelSzene.add(halter);
    this.szene.add(wurzel, ...this.lampen(true)); this.szene.fog = new FogExp2(DUNST.getHex(), 0.0042); this.spiegelSzene.fog = this.szene.fog;
    const aus = this.fernbild(fern); this.szene.add(aus); const aus2 = aus.clone(); halter.add(aus2);
    this.leben();
    // Rundumbild der Halle für Spiegelungen: einmal aufnehmen, Lampen mit voller Kraft
    wurzel.updateMatrixWorld(true); const pm = new PMREMGenerator(this.r), env = new Scene(); s.schale.visible = false;
    WERTE.leucht.value = 1; WERTE.spiegelnd.value = 0; const eltern = [wurzel, aus]; env.add(...eltern); env.environment = pm.fromScene(new Scene()).texture; const um = pm.fromScene(env, 0.006, 0.5, 1200, { size: 256, position: new Vector3(0, 9, 0) });
    this.szene.add(...eltern); s.schale.visible = true; WERTE.leucht.value = 0.3; WERTE.spiegelnd.value = 1; WERTE.spiegel.value = this.spiegelZiel.texture;
    this.szene.environment = this.spiegelSzene.environment = um.texture; this.szene.environmentIntensity = this.spiegelSzene.environmentIntensity = 1; this.alles.push(um, pm);
    wurzel.updateMatrixWorld(true); gegen.updateMatrixWorld(true);
    // alles einmal zeichnen: Programme und Bilder sind dann fertig auf der Grafikkarte
    anteil(0.94); await Promise.all([this.r.compileAsync(this.szene, this.kam.k), this.r.compileAsync(this.spiegelSzene, this.kam.k)]); anteil(1);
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

  // ---------- Schiffswechsel ----------
  private passe(s: Schiff): void { this.ankerMerk.clear(); this.kam.radius = s.radius; this.kam.hoch = s.hoch; this.kam.huelle = s.huelle; }
  /** Scheibe hinab (1) oder hinauf (0) fahren, fertig, wenn sie angekommen ist */
  private fahre(ziel: 0 | 1): Promise<void> { return new Promise((f) => { if (ziel && !this.hub.t) this.beimHub?.('los'); this.hub.ziel = ziel; this.unten = f; if (this.hub.t === ziel) { this.unten = null; f(); } }); }
  /**
   * Anderes Schiff heraufholen. Wer schnell weiterblättert, bekommt nur das zuletzt gewählte; fährt die Scheibe gerade schon herauf,
   * kehrt sie um. gleich: Halle ist gerade nicht zu sehen
   */
  async wechsle(name: string, gleich = false): Promise<void> {
    this.wunsch = name; if (gleich && this.schiff?.name !== name) this.hub.t = 1;
    if (this.wechselt) { if (this.hebt) { const f = this.unten; this.unten = null; f?.(); } return; } this.wechselt = true;
    try {
      do {
        while (this.wunsch !== this.schiff?.name) {
          const n = this.wunsch, unten = this.fahre(1).then(() => { this.schiff?.weg(); this.schiff = null; }), s = await this.bau(n, unten); if (n !== this.wunsch) { s.weg(); continue; }
          this.schiff = s; this.teller[0].add(s.echt); this.teller[1].add(s.gespiegelt); this.passe(s); await Promise.all([this.r.compileAsync(this.szene, this.kam.k), this.r.compileAsync(this.spiegelSzene, this.kam.k)]);
        }
        await this.fahre(0);
      } while (this.wunsch !== this.schiff?.name || this.hub.t);
    } finally { this.wechselt = false; }
  }
  /** Die Scheibe ist unten und wartet auf ein Schiff, das noch geladen wird */
  get wartet(): boolean { return this.hub.t === 1; }
  /** Die Scheibe fährt gerade mit dem neuen Schiff herauf */
  get hebt(): boolean { return this.wechselt && !this.hub.ziel && this.hub.t > 0; }
  /** Name des Schiffs, das fertig oben steht */
  get steht(): string { return this.hub.t === 0 && !this.wechselt ? (this.schiff?.name ?? '') : ''; }

  // ---------- Kamera ----------
  set ruhig(r: boolean) { this.kam.ruhig = r; }
  zeige(b: Blick, mitte: number, immer = false): void { this.kam.zeige(b, mitte, b.art === 'teil' && this.schiff?.name === this.wunsch ? this.punktAmRumpf(b.punkt) : null, immer); }
  auftritt(sek: number): void { this.kam.auftritt(sek); }
  get imAuftritt(): boolean { return this.kam.rest > 1.2; }
  abkuerzen(): void { this.kam.abkuerzen(); }
  /** wie weit herangezoomt: 1 ganzes Schiff, kleiner näher, größer weiter weg */
  get naehe(): number { return this.kam.soll.naehe; }
  /** Kamera und Scheibe sofort ans Ziel (Browserprüfungen: dort rechnet der Prozessor und jedes Bild dauert) */
  amZiel(): void { this.kam.amZiel(); this.hub.t = this.hub.ziel; }

  /** Punkt auf der Oberseite des Schiffs zu einer Stelle im alten Schiffsbild (Anteile, Bug oben), in Maßen des Drehtellers */
  private punktAmRumpf([u, v]: [number, number]): Vector3 {
    const k = `${u},${v}`, da = this.ankerMerk.get(k); if (da) return da;
    const s = this.schiff!, lang = s.lang / this.anteil, x0 = (u - 0.5) * lang, z0 = (v - 0.5) * lang, hin = new Vector3(), runter = new Vector3(0, -1, 0); let best: Vector3 | null = null;
    this.gerade(() => { for (let i = 0; i < 40 && !best; i++) { const a = i * 2.4, q = i * 0.16; hin.set(x0 + Math.cos(a) * q, 60, z0 + Math.sin(a) * q); this.strahl.set(hin, runter); best = this.strahl.intersectObjects(s.rumpf, false)[0]?.point.clone() ?? null; } }); // rundherum suchen, falls die Stelle neben dem Rumpf liegt
    best ??= new Vector3(x0, 6, z0); this.ankerMerk.set(k, best); return best;
  }
  /** etwas ausmessen, als stünde die Scheibe oben und ungedreht */
  private gerade(tu: () => void): void { const t = this.teller[0], r = t.rotation.z, z = t.position.z; t.rotation.z = 0; t.position.z = 0; t.updateWorldMatrix(true, true); tu(); t.rotation.z = r; t.position.z = z; t.updateWorldMatrix(true, true); }

  /** Stelle am Rumpf unter einem Punkt der Zeichenfläche (Fensterkoordinaten), fest am Schiff */
  private triff(x: number, y: number): Vector3 | null {
    const s = this.schiff; if (!s || this.hub.t) return null; const r = this.flaeche.getBoundingClientRect(); this.strahl.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.kam.k);
    return this.strahl.intersectObjects(s.rumpf, false)[0]?.point.clone().applyAxisAngle(new Vector3(0, 1, 0), -this.kam.ist.dreh) ?? null;
  }

  /** Bildschirmlage (CSS-Punkte, ab oberer linker Ecke der Fläche) einer Stelle am Schiff; null, solange es nicht oben steht */
  lage(u: number, v: number): [number, number] | null {
    if (!this.steht) return null; const p = this.punktAmRumpf([u, v]).clone().applyAxisAngle(new Vector3(0, 1, 0), this.kam.ist.dreh).project(this.kam.k);
    return p.z > 1 ? null : [((p.x + 1) / 2) * this.messung.b, ((1 - p.y) / 2) * this.messung.h];
  }

  // ---------- Bedienung ----------
  runter(id: number, x: number, y: number): void { this.kam.runter(id, x, y); }
  zieh(id: number, x: number, y: number): void { this.kam.zieh(id, x, y); }
  hoch(id: number): void { this.kam.hebe(id); }
  rad(d: number, x: number, y: number): void { this.kam.rad(d, x, y); }
  doppelt(x: number, y: number): void { this.kam.doppelt(x, y); }

  // ---------- Bild für Bild ----------
  groesse(b: number, h: number): void {
    if (!b || !h) return; this.messung.b = b; this.messung.h = h; this.kam.groesse(b, h); this.r.setPixelRatio(this.dpr); this.r.setSize(b, h, false); const B = Math.round(b * this.dpr), H = Math.round(h * this.dpr);
    this.nach.groesse(B, H); this.spiegelZiel.setSize(B >> 1, H >> 1); this.messung.aufl = this.dpr;
  }

  start(): void { if (!this.lauf) { this.letzt = performance.now(); const f = (t: number) => { this.lauf = requestAnimationFrame(f); this.takt(t); }; this.lauf = requestAnimationFrame(f); } }
  halt(): void { cancelAnimationFrame(this.lauf); this.lauf = 0; }

  takt(t: number): void {
    const dt = Math.min(0.1, (t - this.letzt) / 1000); this.letzt = t; this.uhr += dt; this.miss(dt * 1000); this.hebe(dt); this.kam.stelle(dt, this.uhr);
    for (const q of this.teller) q.rotation.z = this.kam.ist.dreh;
    const px = (this.messung.h * this.dpr) / (2 * Math.tan(MathUtils.degToRad(this.kam.k.fov / 2))); for (const m of this.px) m.uniforms.px.value = px;
    const ky = Math.sin(this.uhr * 0.045) * 13 - 5; for (const k of this.kraene) k.position.y = ky; for (const l of this.luefter) l.rotation.y = this.uhr * 0.9;
    WERTE.zeit.value = this.uhr; this.zeichne();
    this.nachBild?.();
  }

  /** Drehscheibe im Schacht: schwer anfahren, schwer bremsen */
  private hebe(dt: number): void {
    const h = this.hub, vor = h.t; if (h.t < h.ziel) h.t = Math.min(h.ziel, h.t + dt / HINAB); else if (h.t > h.ziel) h.t = Math.max(h.ziel, h.t - dt / HINAUF);
    h.tiefe = TIEFE * h.t * h.t * (3 - 2 * h.t); this.teller[0].position.z = -h.tiefe; this.teller[1].visible = h.tiefe < 0.25;
    if (h.t !== h.ziel) return; if (vor && !h.t) { this.kam.ruck(); this.beimHub?.('da'); } const f = this.unten; this.unten = null; f?.();
  }

  private zeichne(): void {
    const r = this.r; r.info.reset(); const auf = WERTE.aufl.value;
    WERTE.spiegelnd.value = 0; WERTE.spiegel.value = null; r.setRenderTarget(this.spiegelZiel); r.shadowMap.autoUpdate = false; r.clear(); r.render(this.spiegelSzene, this.kam.k);
    WERTE.spiegelnd.value = 1; WERTE.spiegel.value = this.spiegelZiel.texture; auf.set(this.nach.haupt.width, this.nach.haupt.height); r.shadowMap.autoUpdate = true; r.setRenderTarget(this.nach.haupt); r.clear(); r.render(this.szene, this.kam.k);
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

  weg(): void { this.halt(); this.schiff?.weg(); for (const a of this.alles) a.dispose(); this.nach.weg(); this.spiegelZiel.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.flaeche.remove(); }
}
