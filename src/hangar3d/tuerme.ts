// Türme auf den Sockeln eines M-Schiffs: zeigen die gewählte Turmart, versinken und kommen beim Umrüsten neu hoch,
// schwenken ruhig und machen nach dem Einbau eine kurze Funktionsprobe. Modelle aus scripts/modelle/turm_*.py.
import { Group, MathUtils, Mesh, type Object3D, type Texture, Vector3, type WebGLRenderer } from 'three';
import { ladeBild, ladeKoerper, SRGBColorSpace } from './laden';
import { bild, form, pause } from './schiff';
import { schiffsstoff } from './stoffe';

interface Vorlage { teile: { name: string; mesh: Mesh }[]; radius: number; achse: number[]; gelenke: Record<string, number[]>; hoch: number; bilder: Texture[]; weg(): void }
interface Platz { sockel: number[]; gruppe: Group; art: string | null; soll: string; turm: Object3D | null; dreh: Object3D | null; rohr: Object3D | null; lauf: Object3D | null; hoch: number; hub: number; probe: number; gier: number; nick: number; ziel: number; warte: number; laedt: boolean }
const DAUER_PROBE = 5.2, klemm = MathUtils.clamp, sanft = (t: number) => t * t * (3 - 2 * t);
/** Turmarten, die es als 3D-Modell gibt */
export const TURM_3D: ReadonlySet<string> = new Set(['puls', 'strahl', 'plasma', 'boson', 'neutron', 'tau', 'flak', 'hetzer']);

/** Modelle bleiben geladen; auf der Grafikkarte liegen nur die, die gerade auf einem Schiff stehen */
export class Turmlager {
  private da = new Map<string, Promise<Vorlage>>(); private genutzt = new Map<string, number>();
  constructor(private r: WebGLRenderer, private fein: Texture) {}

  private async lade(art: string): Promise<Vorlage> {
    const S = (n: string, farbe: boolean) => ladeBild(bild(`turm-${art}-${n}.jpg`), { drehen: false, schaerfe: 8, farbraum: farbe ? SRGBColorSpace : undefined });
    const [{ teile, kopf }, farbe, normal, orm, licht] = await Promise.all([ladeKoerper(form(`turm-${art}-form`)), S('farbe', true), S('normal', false), S('orm', false), S('licht', true)]), m = schiffsstoff(farbe, normal, orm, licht, this.fein, 2.4); let hoch = 1;
    for (const t of teile) { t.form.computeBoundingBox(); hoch = Math.max(hoch, t.form.boundingBox!.max.z); }
    return { teile: teile.map((t) => { const q = new Mesh(t.form, m); q.castShadow = q.receiveShadow = true; return { name: t.name, mesh: q }; }), radius: kopf.radius!, achse: kopf.achse!, gelenke: kopf.gelenke!, hoch: hoch + 1.4, bilder: [farbe, normal, orm, licht], weg: () => { m.dispose(); for (const b of [farbe, normal, orm, licht]) b.dispose(); for (const t of teile) t.form.dispose(); } };
  }
  /** Dateien schon einmal holen, noch nichts auf die Grafikkarte legen */
  vorab(art: string): Promise<Vorlage> { let p = this.da.get(art); if (!p) { p = this.lade(art); this.da.set(art, p); p.catch(() => this.da.delete(art)); } return p; }
  async hole(art: string): Promise<Vorlage> {
    const v = await this.vorab(art); if (!this.genutzt.get(art)) for (const b of v.bilder) { this.r.initTexture(b); await pause(); } return v;
  }
  nimm(art: string): void { this.genutzt.set(art, (this.genutzt.get(art) ?? 0) + 1); }
  async gib(art: string): Promise<void> { const n = (this.genutzt.get(art) ?? 1) - 1; this.genutzt.set(art, n); if (!n) { const v = await this.da.get(art); if (!this.genutzt.get(art)) for (const b of v?.bilder ?? []) b.dispose(); } }
  weg(): void { for (const p of this.da.values()) p.then((v) => v.weg()).catch(() => undefined); this.da.clear(); }
}

export class Tuerme {
  private plaetze: Platz[]; private z = 3;
  /** ein Turm rastet ein */
  beimEinbau: (() => void) | null = null;
  /** sockel: je Platz x, y, Oberkante und Radius; schale: Schiff, auf dem sie sitzen (z nach oben, Bug in +y) */
  constructor(private lager: Turmlager, sockel: number[][], schale: Object3D) {
    this.plaetze = sockel.map((s) => { const g = new Group(); g.position.set(s[0], s[1], s[2]); schale.add(g); return { sockel: s, gruppe: g, art: null, soll: '', turm: null, dreh: null, rohr: null, lauf: null, hoch: 1, hub: 0, probe: 0, gier: 0, nick: 0, ziel: 0, warte: 3, laedt: false }; });
  }
  /** Arten, die fertig oben stehen */
  get arten(): string[] { return this.plaetze.map((p) => (p.turm && p.hub === 1 ? p.art ?? '' : '')); }
  /** Mitte eines Turmplatzes auf dem Drehteller (x rechts, z zum Heck) */
  ort(i: number): [number, number] | null { const p = this.plaetze[i]; return p ? [p.sockel[0], -p.sockel[1]] : null; }
  /** Turm bei einer Stelle des Drehtellers (x rechts, z zum Heck), falls dort ein Sockel sitzt */
  nahe(x: number, z: number): Vector3 | null { const p = this.plaetze.map((q) => ({ q, d: Math.hypot(q.sockel[0] - x, -q.sockel[1] - z) })).sort((a, b) => a.d - b.d)[0]; return p && p.d < 2.6 ? new Vector3(p.q.sockel[0], p.q.sockel[2] + p.q.sockel[3] * 0.7, -p.q.sockel[1]) : null; }

  /** Gewünschte Turmart je Platz. gleich: ohne Fahrt (Schiff ist gerade nicht zu sehen) */
  async setze(arten: string[], gleich = false): Promise<void> {
    await Promise.all(this.plaetze.map(async (p, i) => {
      const art = TURM_3D.has(arten[i]) ? arten[i] : ''; if (p.soll === art) return; p.soll = art; if (!gleich && p.turm) return; // der alte versinkt erst, takt() holt dann den neuen
      await this.baue(p, gleich);
    }));
  }
  private async baue(p: Platz, gleich: boolean): Promise<void> {
    if (p.laedt) return; p.laedt = true;
    try {
      while (p.art !== p.soll || (!p.turm && p.soll)) {
        const art = p.soll; this.leere(p); if (!art) { p.art = ''; break; } const v = await this.lager.hole(art); if (art !== p.soll) continue;
        const k = ((p.sockel[3] * 4) / 3) / v.radius, innen = new Group(), knoten: Record<string, Group> = {}; innen.position.set(-v.achse[0], -v.achse[1], 0); innen.scale.setScalar(1);
        for (const [n, eltern] of [['dreh', ''], ['rohr', 'dreh'], ['lauf', 'rohr']] as const) if (v.gelenke[n]) { const g = (knoten[n] = new Group()); g.position.fromArray(v.gelenke[n]); (knoten[eltern] ?? innen).add(g); }
        for (const t of v.teile) { const q = t.mesh.clone(); (knoten[t.name] ?? innen).add(q); }
        const turm = new Group(); turm.scale.setScalar(k); turm.add(innen); p.gruppe.add(turm); this.lager.nimm(art); Object.assign(p, { art, turm, dreh: knoten.dreh, rohr: knoten.rohr, lauf: knoten.lauf ?? null, hoch: v.hoch * k, hub: gleich ? 1 : 0, probe: gleich ? 0 : DAUER_PROBE, gier: 0, nick: 0, ziel: 0, warte: 4 }); this.stelle(p);
      }
    } finally { p.laedt = false; }
  }
  private leere(p: Platz): void { if (p.turm) { p.turm.removeFromParent(); p.turm = null; p.dreh = p.rohr = p.lauf = null; } if (p.art) void this.lager.gib(p.art); p.art = null; }
  private stelle(p: Platz): void { if (!p.turm) return; p.turm.position.z = -p.hoch * (1 - sanft(p.hub)); p.turm.visible = p.hub > 0.02; if (p.dreh) p.dreh.rotation.z = p.gier; if (p.rohr) p.rohr.rotation.x = p.nick; }

  /** Funktionsprobe: nacheinander schwenken und heben */
  probe(): void { this.plaetze.forEach((p) => { if (p.turm && p.hub === 1 && !p.probe) p.probe = DAUER_PROBE; }); }

  takt(dt: number, ruhig: boolean): void {
    for (const p of this.plaetze) {
      if (p.art !== null && p.art !== p.soll && p.turm) { p.hub = Math.max(0, p.hub - dt / 0.55); p.gier *= Math.exp(-dt * 9); p.nick *= Math.exp(-dt * 9); if (!p.hub) { this.leere(p); this.baue(p, false).catch((e) => console.warn('3D-Halle: Turm', e)); } this.stelle(p); continue; }
      if (!p.turm) continue; if (p.hub < 1) { p.hub = Math.min(1, p.hub + dt / 0.8); if (p.hub === 1) this.beimEinbau?.(); this.stelle(p); continue; }
      const aussen = Math.sign(p.sockel[0]) || 1; let gier: number, nick: number, tempo = 0.9;
      if (p.probe > 0) { p.probe = Math.max(0, p.probe - dt); const t = 1 - p.probe / DAUER_PROBE; gier = -aussen * (t < 0.3 ? 0.9 : t < 0.62 ? -0.35 : 0); nick = t > 0.1 && t < 0.72 ? 0.3 : 0; tempo = 2.1; if (p.lauf) p.lauf.rotation.y += dt * 22 * klemm(Math.sin(t * Math.PI) * 1.6, 0, 1); p.ziel = 0; p.warte = 5; }
      else { p.warte -= dt; if (p.warte < 0 && !ruhig) { this.z = (this.z * 16807) % 2147483647; const w = this.z / 2147483647; p.ziel = w < 0.45 ? 0 : -aussen * (w - 0.45) * 0.75; p.warte = 3.5 + w * 6; } gier = p.ziel; nick = Math.abs(p.ziel) * 0.25; }
      p.gier += klemm(gier - p.gier, -tempo * dt, tempo * dt) * 0.9; p.nick += klemm(nick - p.nick, -0.6 * dt, 0.6 * dt); this.stelle(p);
    }
  }
  weg(): void { for (const p of this.plaetze) { p.soll = ''; this.leere(p); p.gruppe.removeFromParent(); } }
}
