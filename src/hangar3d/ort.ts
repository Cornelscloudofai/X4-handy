// Ein Ort, an dem Schiffe stehen: die Jägerbucht (S-Schiffe), die Plattform im großen Dock (M-Schiffe) oder das Dock selbst (L und XL, dock.ts).
// Gemeinsam sind Drehscheibe, Spiegelbild im Boden, eingerechnetes Licht und das Rundumbild für Spiegelungen. Welche Formen, Lampen,
// Aussicht und welches Leben dazukommen, sagt der jeweilige Ort. Längen sind überall gleich groß im Bild; auf der Plattform steht
// eine Einheit für 4,7 m, so bleibt die Kameraführung dieselbe.
import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, FogExp2, Group, Mesh, PMREMGenerator, Points, Scene, Vector3, type Color, type Material, type Object3D, type ShaderMaterial, type Texture, type WebGLRenderer } from 'three';
import { ladeBild, ladeFormen, lege, nimmWeg, type Teil } from './laden';
import { gebacken, kegel, punkte, schachtwand, WERTE } from './stoffe';
import { bild, form, type Schiff } from './schiff';
import type { KameraOrt } from './kamera';

export type OrtName = 'bucht' | 'plattform' | 'dock';
export const STOFFE = ['wand', 'boden', 'lack', 'fels', 'metall'] as const;
/** Was sich alle Orte teilen: Kacheln (je Stoff Farbe und Relief) und Leuchtstoffe */
export interface Vorrat { r: WebGLRenderer; kacheln: Texture[]; licht: Material; hitze: Material }
type Stoffart = Parameters<typeof gebacken>[0];

const ART: Record<string, [(typeof STOFFE)[number], Partial<Stoffart>]> = {
  wand: ['wand', { metall: 0.45 }], boden: ['boden', { metall: 0.35, boden: true, rau: 0.9 }], lack: ['lack', { metall: 0.2 }], fels: ['fels', { metall: 0, tiefe: 1.3 }], metall: ['metall', { metall: 0.6 }],
  gelb: ['lack', { metall: 0.1, faerben: 4.2 }], zeichen: ['metall', { metall: 0, faerben: 5 }], xenon: ['metall', { metall: 0.7, dunkel: 0.45 }], stoff: ['metall', { metall: 0, rau: 1.4, faerben: 2.6 }],
};
/** Halbmesser des Schachts unter der Drehscheibe */
const SCHACHT_R = 19.1;

export abstract class Ort {
  abstract readonly name: OrtName;
  /** Dateien mit Formen und Licht, Bilder der Aussicht */
  protected abstract readonly dateien: { form: string; licht: string; fern: string[] };
  abstract readonly kamera: KameraOrt;
  /** So tief fährt die Scheibe zum Wechseln hinab; Dauer hinab und hinauf (s) */
  abstract readonly hub: { tiefe: number; hinab: number; hinauf: number };
  /** Höhe der Spiegelebene im Boden */
  protected abstract readonly spiegelHoehe: number;
  protected abstract readonly nebel: [Color, number];
  readonly offen: boolean = false;
  readonly szene = new Scene();
  readonly spiegelSzene = new Scene();
  readonly teller = [new Group(), new Group()];
  /** Teilchen, deren Größe vom Bildwinkel abhängt */
  readonly px: ShaderMaterial[] = [];
  protected alles: { dispose(): void }[] = [];
  protected bilder: Texture[] = []; protected formen: BufferGeometry[] = []; private umgebung: Object3D[] = []; private wach = false;
  private z = 7;

  constructor(protected v: Vorrat) {}
  /** alle Dateien, die der Ort braucht */
  get urls(): string[] { const d = this.dateien; return [form(d.form), ...[`${d.licht}-gross.webp`, `${d.licht}-klein.webp`, ...d.fern].map(bild)]; }

  protected abstract lampen(schatten: boolean): Object3D[];
  /** Aussicht; kopie: dieselbe noch einmal für das Spiegelbild */
  protected abstract ausblick(bilder: Texture[]): Group;
  protected abstract leben(): void;
  /** bewegliche Teile der gebackenen Formen (Kran, Lüfter) */
  protected beweglich(_teil: string, _q: Mesh, _spiegel: boolean): void { /* nichts */ }
  takt(_uhr: number, _dt: number): void { /* nichts */ }
  /** je Bild nach der Kamera: ihr Ort und ihr Abstand vom Blickpunkt */
  begleite(_kamera: Object3D, _weg: number): void { /* nichts */ }

  stoff(art: string, karte: Texture): Material {
    if (art === 'licht') return this.v.licht; if (art === 'glut') return this.v.hitze;
    const [k, o] = ART[art], i = STOFFE.indexOf(k) * 2, m = gebacken({ farbe: this.v.kacheln[i], relief: this.v.kacheln[i + 1], karte, metall: 0.5, offen: this.offen, ...o, ...(this.name === 'dock' ? { dock: true, boden: false } : {}) }); if (art === 'stoff') m.side = DoubleSide; return m;
  }

  /** Bilder auf die Grafikkarte legen, eines nach dem anderen, damit das Fenster dabei bedienbar bleibt */
  async wecke(nach: (anteil: number) => void = () => undefined): Promise<void> {
    if (this.wach) return; this.wach = true; let n = 0; await lege(this.v.r, this.bilder, () => this.wach, () => nach(++n / this.bilder.length)).catch((e) => { this.schlafe(); throw e; });
  }
  /** Speicher der Grafikkarte freigeben; die Dateien bleiben da, wecke() holt alles schnell zurück */
  schlafe(): void { if (!this.wach) return; this.wach = false; for (const t of this.bilder) nimmWeg(t); for (const f of this.formen) f.dispose(); }

  /** Dateien holen und die Szene aufbauen; auf die Grafikkarte kommt noch nichts */
  async lade(): Promise<this> {
    const d = this.dateien, L = (n: string) => ladeBild(bild(n), { stufen: false });
    const [teile, lg, lk, ...fern] = await Promise.all([ladeFormen(form(d.form)), L(`${d.licht}-gross.webp`), L(`${d.licht}-klein.webp`), ...d.fern.map(L)]);
    this.bilder = [lg, lk, ...fern]; const wurzel = new Group(), gegen = new Group(); this.baue(teile, { gross: lg, klein: lk }, wurzel, gegen);
    const { tiefe } = this.hub, rohr = new CylinderGeometry(SCHACHT_R, SCHACHT_R, tiefe + 1, 96, 1, true).rotateX(Math.PI / 2).translate(0, 0, -(tiefe + 1) / 2), wand = schachtwand(); wurzel.add(new Mesh(rohr, wand)); this.alles.push(rohr, wand);
    for (const [k, w] of [wurzel, gegen].entries()) { w.add(this.teller[k]); w.rotation.x = -Math.PI / 2; }
    const halter = new Group(); halter.scale.y = -1; halter.position.y = this.spiegelHoehe * 2; halter.add(gegen, ...this.lampen(false)); this.spiegelSzene.add(halter);
    this.szene.add(wurzel, ...this.lampen(true)); this.szene.fog = this.spiegelSzene.fog = new FogExp2(this.nebel[0].getHex(), this.nebel[1]);
    const aus = this.ausblick(fern); this.szene.add(aus); halter.add(aus.clone()); this.umgebung = [wurzel, aus];
    this.leben(); this.alles.push(...this.bilder, ...this.formen); return this;
  }

  private baue(teile: Teil[], karten: Record<string, Texture>, wurzel: Group, gegen: Group): void {
    const stoffe = new Map<string, Material>();
    for (const t of teile) {
      const [s, g, teil] = t.name.split(':'), k0 = `${s}:${g}`; let m = stoffe.get(k0); if (!m) { stoffe.set(k0, (m = this.stoff(s, karten[g]))); if (s !== 'licht' && s !== 'glut') this.alles.push(m); }
      if (s === 'stoff') tuch(t.form, 0.30, 0.022, 0.016); this.formen.push(t.form);
      for (const [k, w] of [wurzel, gegen].entries()) {
        if (k && (s === 'boden' || teil === 'unten')) continue; // Böden selbst spiegeln sich nicht, und was unter dem Deck liegt, auch nicht
        const q = new Mesh(t.form, m); q.matrixAutoUpdate = teil !== ''; w.add(q); this.beweglich(teil, q, !!k);
      }
    }
  }

  /** Platz für dieses Schiff herrichten, bevor es da ist (Dock: Liegeplatz wählen) */
  richte(_schiff: string): void { /* nichts */ }
  /** das aufgestellte Schiff ist fertig und darf zu sehen sein */
  zeig(): void { /* nichts */ }
  /** Schiff samt Scheibe aufstellen */
  stelle(s: Schiff): void { this.teller[0].add(s.echt); this.teller[1].add(s.gespiegelt); }

  /** Rundumbild des Orts für Spiegelungen: einmal aufnehmen, Lampen mit voller Kraft, ohne das Schiff selbst */
  umgib(s: Schiff | null): void {
    if (this.szene.environment || !s) return; const pm = new PMREMGenerator(this.v.r), env = new Scene(), spiegel = WERTE.spiegel.value; this.szene.updateMatrixWorld(true); s.schale.visible = false;
    WERTE.leucht.value = 1; WERTE.spiegelnd.value = 0; WERTE.spiegel.value = null; env.add(...this.umgebung); env.environment = pm.fromScene(new Scene()).texture; const um = pm.fromScene(env, 0.006, 0.5, 1200, { size: 256, position: new Vector3(0, 9, 0) });
    this.szene.add(...this.umgebung); s.schale.visible = true; WERTE.leucht.value = 0.3; WERTE.spiegelnd.value = 1; WERTE.spiegel.value = spiegel;
    this.szene.environment = this.spiegelSzene.environment = um.texture; this.alles.push(um, pm); this.szene.updateMatrixWorld(true); this.spiegelSzene.updateMatrixWorld(true);
  }

  // ---------- Bausteine für das Leben am Ort ----------
  protected zufall(): number { this.z = (this.z * 16807) % 2147483647; return this.z / 2147483647; }
  protected wolke(art: Parameters<typeof punkte>[0], n: number, ort: () => number[], ziel?: () => number[], gr = 1, wohin: Object3D = this.szene): void {
    const w = () => this.zufall(), g = new BufferGeometry(), p: number[] = [], f: number[] = [], e: number[] = []; for (let i = 0; i < n; i++) { p.push(...ort()); f.push(w(), w(), w(), w()); e.push(...(ziel ? ziel() : [0, 0, 0])); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('zufall', new BufferAttribute(new Float32Array(f), 4)); g.setAttribute('ziel', new BufferAttribute(new Float32Array(e), 3));
    const m = punkte(art, gr), q = new Points(g, m); q.frustumCulled = false; this.px.push(m); this.alles.push(g, m); wohin.add(q);
  }
  /** Lichtkegel: stelle(Winkel, 0 an der Lampe bis 1 am Ende) gibt Ort und Richtung nach außen */
  protected lichtkegel(liste: ((winkel: number, v: number) => [Vector3, Vector3])[], wohin: Object3D = this.szene): void {
    const P: number[] = [], N: number[] = [], U: number[] = [], k = 24;
    for (const e of liste) for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2, b = ((i + 1) / k) * Math.PI * 2;
      for (const [t, v] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) { const [p, n] = e(t, v); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(0, 1 - v); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
    const m = kegel(), q = new Mesh(g, m); q.frustumCulled = false; this.alles.push(g, m); wohin.add(q);
  }

  weg(): void { for (const a of this.alles) a.dispose(); }
}

export function tuch(g: BufferGeometry, r: number, k: number, b: number): void { const c = g.getAttribute('color'); for (let i = 0; i < c.count; i++) c.setXYZ(i, r, k, b); }
