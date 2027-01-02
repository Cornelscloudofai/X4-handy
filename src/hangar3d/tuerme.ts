// Türme auf den Sockeln der Schiffe ab Größe M: zeigen die gewählte Turmart, versinken und kommen beim Umrüsten neu hoch,
// schwenken ruhig und machen nach dem Einbau eine kurze Funktionsprobe. Modelle aus scripts/modelle/turm_*.py.
// Große Schiffe tragen bis zu 122 Türme, auch in der Bordwand und am Bauch: Aus der Ferne zeichnet jede Turmart alle ihre Türme
// in einem Zug mit einer leichten Form, aus der Nähe tritt das volle Modell an ihre Stelle.
import { Group, InstancedMesh, MathUtils, Matrix4, Mesh, type BufferGeometry, type Material, type Object3D, type Texture, Vector3, type WebGLRenderer } from 'three';
import { ladeKoerper, lege, nimmWeg, SRGBColorSpace, textur } from './laden';
import { bild, form } from './schiff';
import { schiffsstoff } from './stoffe';
import { pause } from './ruhe';
import type { Stelle } from './kamera';

interface Vorlage { teile: { name: string; mesh: Mesh }[]; /** leichte Formen für die Ferne */ fern: { name: string; form: BufferGeometry }[] | null; stoff: Material; radius: number; achse: number[]; gelenke: Record<string, number[]>; hoch: number; bilder: Texture[]; weg(): void }
interface Platz { sockel: number[]; gruppe: Group; art: string | null; soll: string; turm: Group | null; innen: Group | null; knoten: Record<string, Group>; dreh: Object3D | null; rohr: Object3D | null; lauf: Object3D | null; hoch: number; hub: number; probe: number; gier: number; nick: number; ziel: number; warte: number; folge: number; laedt: boolean }
const DAUER_PROBE = 5.2, GRAD = Math.PI / 180, klemm = MathUtils.clamp, sanft = (t: number) => t * t * (3 - 2 * t);
/** Turmarten, die es als 3D-Modell gibt; l-…: schwere Türme. Der Raketen-Vierling steht als kleines Silo da, bis er ein eigenes Modell hat */
const MODELL: Record<string, string> = { rakete: 'l-silo' };
export const TURM_3D: ReadonlySet<string> = new Set(['puls', 'strahl', 'plasma', 'boson', 'neutron', 'tau', 'flak', 'hetzer', 'rakete', 'l-plasma', 'l-tau', 'l-boson', 'l-neutron', 'l-silo', 'l-schlaechter']);
const FERN: ReadonlySet<string> = new Set(['puls', 'strahl', 'plasma', 'boson', 'neutron', 'tau', 'flak', 'hetzer']);
/** Näher als so viele Halbmesser: volles Modell */
const NAHE = 42;
/** So lange (ms) bleiben unbenutzte Türme noch auf der Grafikkarte: Meist trägt das nächste Schiff dieselben */
const RUHEZEIT = 8000;

const BILDER = ['farbe', 'normal', 'orm', 'licht'] as const, turmbild = (n: string, w: string): string => bild(`turm-${n}-${w}.jpg`) ?? bild(`turm-${n}-${w}.webp`);
/** alle Dateien einer Turmart */
export const turmdateien = (art: string): string[] => { const n = MODELL[art] ?? art; return [form(`turm-${n}-form`), ...(FERN.has(art) ? [form(`turm-${n}-fern-form`)] : []), ...BILDER.map((w) => turmbild(n, w))]; };

/** Modelle bleiben geladen; auf der Grafikkarte liegen nur die, die gerade auf einem Schiff stehen */
export class Turmlager {
  private da = new Map<string, Promise<Vorlage>>(); private genutzt = new Map<string, number>(); private liegt = new Map<string, Promise<unknown>>();
  constructor(private r: WebGLRenderer, private fein: Texture) {}

  private async lade(art: string): Promise<Vorlage> {
    const n = MODELL[art] ?? art, [{ teile, kopf }, fern] = await Promise.all([ladeKoerper(form(`turm-${n}-form`)), FERN.has(art) ? ladeKoerper(form(`turm-${n}-fern-form`)) : null]);
    const [farbe, normal, orm, licht] = BILDER.map((w) => textur(turmbild(n, w), { drehen: false, schaerfe: 8, farbraum: w === 'farbe' || w === 'licht' ? SRGBColorSpace : undefined, zwei: w === 'normal' })), m = schiffsstoff(farbe, normal, orm, licht, this.fein, 2.4, false); let hoch = 1;
    for (const t of teile) { t.form.computeBoundingBox(); hoch = Math.max(hoch, t.form.boundingBox!.max.z); }
    return { teile: teile.map((t) => { const q = new Mesh(t.form, m); q.castShadow = q.receiveShadow = true; return { name: t.name, mesh: q }; }), fern: fern?.teile ?? null, stoff: m, radius: kopf.radius!, achse: kopf.achse!, gelenke: kopf.gelenke!, hoch: hoch + 1.4, bilder: [farbe, normal, orm, licht], weg: () => { m.dispose(); for (const b of [farbe, normal, orm, licht]) b.dispose(); for (const t of [...teile, ...(fern?.teile ?? [])]) t.form.dispose(); } };
  }
  /** Modell auspacken und zusammensetzen, noch nichts auf die Grafikkarte legen */
  vorab(art: string): Promise<Vorlage> { let p = this.da.get(art); if (!p) { p = this.lade(art); this.da.set(art, p); p.catch(() => this.da.delete(art)); } return p; }
  /** Modell samt Bildern auf der Grafikkarte; wer es bekommt, meldet es mit nimm() an */
  async hole(art: string): Promise<Vorlage> {
    this.nimm(art); // schon beim Laden vorgemerkt, damit es nicht gleichzeitig jemand freigibt
    try { const v = await this.vorab(art); let p = this.liegt.get(art); if (!p) { p = lege(this.r, v.bilder); this.liegt.set(art, p); p.catch(() => this.frei(art, v)); } await p; return v; } finally { setTimeout(() => void this.gib(art), 0); }
  }
  nimm(art: string): void { this.genutzt.set(art, (this.genutzt.get(art) ?? 0) + 1); }
  async gib(art: string): Promise<void> { const n = (this.genutzt.get(art) ?? 1) - 1; this.genutzt.set(art, n); if (n) return; const v = await this.da.get(art); await pause(RUHEZEIT); if (v && !this.genutzt.get(art)) this.frei(art, v); }
  private frei(art: string, v: Vorlage): void { this.liegt.delete(art); for (const b of v.bilder) nimmWeg(b); }
  weg(): void { for (const p of this.da.values()) p.then((v) => v.weg()).catch(() => undefined); this.da.clear(); }
}

/** Alle Türme einer Art in einem Zug: je Teil (fest, dreh, rohr, lauf) ein Netz mit einer Lage je Turm */
interface Schar { netze: { knoten: string; netz: InstancedMesh }[]; zahl: number }

export class Tuerme {
  private plaetze: Platz[]; private z = 3; private scharen = new Map<string, Schar>(); private still = 0;
  /** ein Turm rastet ein */
  beimEinbau: (() => void) | null = null;
  /** sockel: je Platz x, y, Oberkante, Radius und Kippwinkel; schale: Schiff, auf dem sie sitzen (z nach oben, Bug in +y); viele: leichte Formen für die Ferne nutzen */
  constructor(private lager: Turmlager, sockel: number[][], private schale: Object3D, private viele = false) {
    this.plaetze = sockel.map((s) => { const g = new Group(); g.position.set(s[0], s[1], s[2]); g.rotation.y = -(s[4] ?? 0) * GRAD; schale.add(g); return { sockel: s, gruppe: g, art: null, soll: '', turm: null, innen: null, knoten: {}, dreh: null, rohr: null, lauf: null, hoch: 1, hub: 0, probe: 0, gier: 0, nick: 0, ziel: 0, warte: 3, folge: 0, laedt: false }; });
  }
  /** Arten, die fertig oben stehen */
  get arten(): string[] { return this.plaetze.map((p) => (p.turm && p.hub === 1 ? p.art ?? '' : '')); }
  /** Turmplatz i für die Kamera: Stelle am Schiff (x rechts, y hoch, z zum Heck), Halbmesser und Kippwinkel */
  stelle(i: number): Stelle | null { const s = this.plaetze[i]?.sockel; if (!s) return null; const w = (s[4] ?? 0) * GRAD, h = s[3] * 0.7; return { p: new Vector3(s[0] - Math.sin(w) * h, s[2] + Math.cos(w) * h, -s[1]), r: s[3], kipp: s[4] ?? 0 }; }
  /** Turm bei einer Stelle des Drehtellers (x rechts, z zum Heck), falls dort oben auf dem Rumpf ein Sockel sitzt */
  nahe(x: number, z: number): Vector3 | null { const p = this.plaetze.map((q) => ({ q, d: Math.hypot(q.sockel[0] - x, -q.sockel[1] - z) })).filter(({ q }) => Math.abs(q.sockel[4] ?? 0) < 45).sort((a, b) => a.d - b.d)[0]; return p && p.d < (this.viele ? p.q.sockel[3] * 2.5 : 2.6) ? new Vector3(p.q.sockel[0], p.q.sockel[2] + p.q.sockel[3] * 0.7, -p.q.sockel[1]) : null; }

  /** Gewünschte Turmart je Platz. gleich: ohne Fahrt (Schiff ist gerade nicht zu sehen). Eine ganze Gruppe tauscht wie eine Welle, nicht auf einen Schlag */
  async setze(arten: string[], gleich = false): Promise<void> {
    let nr = 0; await Promise.all(this.plaetze.map(async (p, i) => {
      const art = TURM_3D.has(arten[i]) ? arten[i] : ''; if (p.soll === art) return; p.soll = art; p.folge = gleich ? 0 : Math.min(1.8, nr++ * 0.09); if (!gleich && p.turm) return; // der alte versinkt erst, takt() holt dann den neuen
      await this.baue(p, gleich);
    }));
  }
  private async baue(p: Platz, gleich: boolean): Promise<void> {
    if (p.laedt) return; p.laedt = true;
    try {
      while (p.art !== p.soll || (!p.turm && p.soll)) {
        const art = p.soll; this.leere(p); if (!art) { p.art = ''; break; } const v = await this.lager.hole(art); if (art !== p.soll) continue;
        const k = ((p.sockel[3] * 4) / 3) / v.radius, innen = new Group(), knoten: Record<string, Group> = {}; innen.position.set(-v.achse[0], -v.achse[1], 0);
        for (const [n, eltern] of [['dreh', ''], ['rohr', 'dreh'], ['lauf', 'rohr']] as const) if (v.gelenke[n]) { const g = (knoten[n] = new Group()); g.position.fromArray(v.gelenke[n]); (knoten[eltern] ?? innen).add(g); }
        for (const t of v.teile) { const q = t.mesh.clone(); (knoten[t.name] ?? innen).add(q); }
        const turm = new Group(); turm.scale.setScalar(k); turm.add(innen); p.gruppe.add(turm); this.lager.nimm(art); if (this.viele) this.schar(art, v);
        Object.assign(p, { art, turm, innen, knoten, dreh: knoten.dreh ?? null, rohr: knoten.rohr ?? null, lauf: knoten.lauf ?? null, hoch: v.hoch * k, hub: gleich ? 1 : 0, probe: gleich ? 0 : DAUER_PROBE, gier: 0, nick: 0, ziel: 0, warte: 4 }); this.richte(p);
      }
    } finally { p.laedt = false; }
  }
  private schar(art: string, v: Vorlage): void {
    if (!v.fern || this.scharen.has(art)) return; const netze = v.fern.map((t) => { const netz = new InstancedMesh(t.form, v.stoff, this.plaetze.length); netz.count = 0; netz.frustumCulled = false; netz.castShadow = netz.receiveShadow = true; this.schale.add(netz); return { knoten: t.name, netz }; }); this.scharen.set(art, { netze, zahl: 0 });
  }
  private leere(p: Platz): void { if (p.turm) { p.turm.removeFromParent(); p.turm = p.innen = null; p.knoten = {}; p.dreh = p.rohr = p.lauf = null; } if (p.art) void this.lager.gib(p.art); p.art = null; }
  private richte(p: Platz): void { if (!p.turm) return; p.turm.position.z = -p.hoch * (1 - sanft(p.hub)); p.turm.visible = p.hub > 0.02; if (p.dreh) p.dreh.rotation.z = p.gier; if (p.rohr) p.rohr.rotation.x = p.nick; }

  /** Funktionsprobe: nacheinander schwenken und heben */
  probe(): void { this.plaetze.forEach((p, i) => { if (p.turm && p.hub === 1 && !p.probe) p.probe = DAUER_PROBE + (this.viele ? ((i * 7) % 12) * 0.08 : 0); }); }

  takt(dt: number, ruhig: boolean): void {
    this.still += dt;
    for (const p of this.plaetze) {
      if (p.art !== null && p.art !== p.soll && p.turm) { if (p.folge > 0) { p.folge -= dt; continue; } p.hub = Math.max(0, p.hub - dt / 0.55); p.gier *= Math.exp(-dt * 9); p.nick *= Math.exp(-dt * 9); if (!p.hub) { this.leere(p); this.baue(p, false).catch((e) => console.warn('3D-Halle: Turm', e)); } this.richte(p); continue; }
      if (!p.turm) continue; if (p.hub < 1) { p.hub = Math.min(1, p.hub + dt / 0.8); if (p.hub === 1 && this.still > 0.3) { this.still = 0; this.beimEinbau?.(); } this.richte(p); continue; }
      const aussen = Math.sign(p.sockel[0] * Math.cos((p.sockel[4] ?? 0) * GRAD)) || 1; let gier: number, nick: number, tempo = 0.9; // am Bauch ist links und rechts vertauscht
      if (p.probe > 0) { p.probe = Math.max(0, p.probe - dt); const t = Math.max(0, 1 - p.probe / DAUER_PROBE); gier = -aussen * (t > 0 && t < 0.3 ? 0.9 : t > 0 && t < 0.62 ? -0.35 : 0); nick = t > 0.1 && t < 0.72 ? 0.3 : 0; tempo = 2.1; if (p.lauf) p.lauf.rotation.y += dt * 22 * klemm(Math.sin(t * Math.PI) * 1.6, 0, 1); p.ziel = 0; p.warte = 5; }
      else { p.warte -= dt; if (p.warte < 0 && !ruhig) { this.z = (this.z * 16807) % 2147483647; const w = this.z / 2147483647; p.ziel = w < 0.45 ? 0 : -aussen * (w - 0.45) * 0.75; p.warte = 3.5 + w * 6; } gier = p.ziel; nick = Math.abs(p.ziel) * 0.25; }
      p.gier += klemm(gier - p.gier, -tempo * dt, tempo * dt) * 0.9; p.nick += klemm(nick - p.nick, -0.6 * dt, 0.6 * dt); this.richte(p);
    }
  }
  /** Leichte und volle Türme aufteilen; kamera: Ort der Kamera in der Szene */
  teile(kamera: Vector3): void {
    if (!this.viele || !this.scharen.size) return; for (const s of this.scharen.values()) s.zahl = 0; const ort = new Vector3(), zurueck = new Matrix4().copy(this.schale.matrixWorld).invert(), m = new Matrix4();
    for (const p of this.plaetze) {
      const s = p.art ? this.scharen.get(p.art) : undefined; if (!s || !p.turm || p.hub <= 0.02) continue; if (ort.setFromMatrixPosition(p.gruppe.matrixWorld).distanceTo(kamera) < p.sockel[3] * NAHE) { p.turm.visible = true; continue; }
      p.turm.visible = false; p.gruppe.updateWorldMatrix(false, true); for (const { knoten, netz } of s.netze) netz.setMatrixAt(s.zahl, m.multiplyMatrices(zurueck, (p.knoten[knoten] ?? p.innen!).matrixWorld)); s.zahl++;
    }
    for (const s of this.scharen.values()) for (const { netz } of s.netze) { netz.count = s.zahl; netz.visible = s.zahl > 0; netz.instanceMatrix.needsUpdate = true; }
  }
  weg(): void { for (const p of this.plaetze) { p.soll = ''; this.leere(p); p.gruppe.removeFromParent(); } for (const s of this.scharen.values()) for (const { netz } of s.netze) { netz.removeFromParent(); netz.dispose(); } this.scharen.clear(); }
}
