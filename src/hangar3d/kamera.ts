// Kameraführung in der Halle: drehen, heben, zoomen von einer Handbreit vor dem Rumpf bis zur ganzen Halle.
// Der Blickpunkt (fokus) sitzt am Schiff und dreht sich mit ihm; Maße wie in der Halle, y nach oben.
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { Huelle } from './huelle';

export type Blick = { art: 'halle' } | { art: 'teil'; punkt: [number, number]; /** kleines Bauteil: nah heran und mehr von oben */ nah?: boolean; /** Nummer des Turmplatzes */ turm?: number } | { art: 'frei' };
/** Stelle am Schiff; r und kipp bei Türmen: Halbmesser und Lage (0 oben, 90 linke Bordwand, 180 Bauch) */
export interface Stelle { p: Vector3; r?: number; kipp?: number }
const klemm = MathUtils.clamp, OBEN = new Vector3(0, 1, 0);
export const sanft = (t: number) => t * t * (3 - 2 * t);
const ZIEL = new Vector3(0, 5.4, 0);

/** Fahrt durch den Raum: setzt Kameraort und Blickpunkt zum Zeitpunkt t (0 bis 1), gibt den Bildwinkel zurück */
export type Bahn = (t: number, ort: Vector3, schau: Vector3) => number;
/** Was der Ort der Kamera erlaubt. Die Jägerbucht hat Wände, die Plattform ist offen */
export interface KameraOrt {
  readonly grund: { dreh: number; seite: number; hoehe: number };
  /** Die Kamera kreist um das Schiff, statt dass sich eine Scheibe dreht */
  kreist?: boolean;
  /** halbe Breite, in der das Schiff in der Grundansicht erscheint (Längeneinheiten); ohne Angabe nach seinem Halbmesser */
  halb?: number;
  /** tiefster Blick auf das Schiff (Bogenmaß); ohne Angabe knapp unter der Waagerechten */
  unter?: number;
  /** Zoom hinaus bis zum Ganzen */
  weit: number;
  /** beim Umsehen: so weit darf der Blick unter die Waagerechte (Bogenmaß, negativ) */
  tief: number;
  /** offener Ort: beim Umsehen zieht die Kamera nach kurzer Ruhe selbst ihre Runde */
  rund: boolean;
  /** Strecke vom Blickpunkt in Richtung r bis zur Wand */
  wand(schau: Vector3, r: Vector3): number;
  /** Kameraort in die Grenzen rücken */
  grenze(ort: Vector3): void;
  /** Ankunft an diesem Ort und Abflug zum anderen */
  herein: Bahn; hinaus: Bahn;
}

export class Kamera {
  readonly k = new PerspectiveCamera(66, 1, 0.25, 2400);
  soll = { dreh: -3.05, seite: -0.27, hoehe: 0.24, naehe: 1, fokus: ZIEL.clone(), mitte: 0.355 };
  ist = { ...this.soll, fokus: ZIEL.clone() };
  /** Halbmesser und Hülle des Schiffs auf der Scheibe */
  radius = 16; hoch = 9; huelle: Huelle | null = null;
  blick: Blick = { art: 'halle' };
  ruhig = false;
  /** so nah darf die Kamera an den Rumpf; große Schiffe haben winzige Türme, dort geht es näher heran */
  nah = 3.2;
  /** sucht die Stelle am Rumpf unter einem Bildschirmpunkt (Blickpunkt am Schiff) */
  triff: (x: number, y: number) => Vector3 | null = () => null;
  private b = 1; private h = 1; private sperre = 0; private ruhe = 0; private schwung = 0; private mitte = 0.355;
  private finger = new Map<number, { x: number; y: number }>(); private griff = 0; private mx = 0; private my = 0; private punkt: Vector3 | null = null;
  private reise: { hinaus: boolean; t: number; dauer: number } | null = null; private stoss = 9;

  constructor(private o: KameraOrt) { Object.assign(this.soll, o.grund); Object.assign(this.ist, o.grund); }
  /** an einen anderen Ort wechseln: Grundansicht dort, ohne Fahrt dorthin */
  wohin(o: KameraOrt): void { this.o = o; this.reise = null; this.blick = { art: 'halle' }; this.ruhe = this.schwung = this.sperre = 0; Object.assign(this.soll, o.grund, { naehe: 1, mitte: this.mitte }); this.soll.fokus.copy(ZIEL); Object.assign(this.ist, this.soll, { fokus: ZIEL.clone() }); }

  groesse(b: number, h: number): void { this.b = b; this.h = h; }
  /** Abstand, aus dem das ganze Schiff in die Breite passt; kleine Jäger wirken etwas kleiner als große */
  private abstand(o = this.o): number { const t = Math.tan(MathUtils.degToRad(33)) * Math.min(1, this.b / this.h); if (o.halb) return klemm(o.halb / t + 6, 24, 50); return klemm((18.2 / t) * (0.3 + (0.7 * this.radius) / 16), 22, 50); }
  get naechste(): number { return this.nah / this.abstand(); }
  /** Drehung der Scheibe unter der Kamera */
  get teller(): number { return this.o.kreist ? 0 : this.ist.dreh; }
  /** Abstand der Kamera vom Blickpunkt im letzten Bild; 0 auf dem Flug */
  weg = 30;

  /** Ansicht wählen. punkt: Stelle am Schiff für die Nahansicht eines Bauteils */
  zeige(b: Blick, mitte: number, stelle: Stelle | null, immer = false): void {
    const punkt = stelle?.p ?? null;
    const s = this.soll, g = this.o.grund, neu = immer || JSON.stringify(b) !== JSON.stringify(this.blick); this.mitte = mitte; if (!neu) return; this.blick = b; this.ruhe = 0; this.schwung = 0;
    if (b.art === 'teil' && punkt) {
      const r = Math.hypot(punkt.x, punkt.z); s.seite = this.o.grund.seite; s.hoehe = b.nah ? 0.5 : 0.34; s.naehe = b.nah ? 0.24 : 0.64; s.fokus.copy(ZIEL).lerp(punkt, b.nah ? 0.96 : 0.72); if (r > 1.5) s.dreh = this.naechster(s.seite - Math.atan2(punkt.x, punkt.z) + 0.25);
      if (stelle?.r && this.o.kreist) { // Turm am großen Schiff: so nah, dass man ihn erkennt, und von der Seite, auf der er sitzt
        const w = stelle.kipp ?? 0, zu = (az: number) => { s.dreh = this.naechster(s.seite - az); }, aussen = Math.sign(punkt.x) || 1; s.fokus.copy(punkt); s.naehe = Math.max(this.naechste, (stelle.r * 14) / this.abstand());
        if (Math.abs(w) > 110) { s.hoehe = -0.5; zu(Math.PI - aussen * 0.9); } else if (Math.abs(w) > 45) { s.hoehe = 0.1; zu(Math.PI - aussen * 1.15); } else { s.hoehe = 0.46; zu(Math.PI - aussen * 0.75); }
      }
    } else if (b.art === 'halle') { Object.assign(s, { hoehe: g.hoehe, dreh: this.naechster(g.dreh), seite: this.ist.seite + Math.atan2(Math.sin(g.seite - this.ist.seite), Math.cos(g.seite - this.ist.seite)), naehe: 1 }); s.fokus.copy(ZIEL); }
  }
  private naechster(w: number): number { const d = this.ist.dreh; return d + Math.atan2(Math.sin(w - d), Math.cos(w - d)); }

  private flug: { t: number; dauer: number; a: Vector3; b: Vector3; c: Vector3; d: Vector3; von: Vector3; nach: Vector3; mitte: number; welt(p: Vector3): void; halb: (() => void) | null; da: () => void } | null = null;
  get fliegt(): boolean { return !!this.flug; }
  /** Tempo des laufenden Flugs: schneller, wenn der Spieler inzwischen woandershin will */
  eile = 1;
  /**
   * Flug durchs Dock zu einem anderen Liegeplatz. Alle Punkte in Dockmaßen: bahn mit Start und Ziel der Kamera und zwei Stützpunkten,
   * von und nach sind die Blickpunkte; welt() rechnet nach dem gerade geltenden Maßstab um. halb: auf halbem Weg, da: angekommen
   */
  fliege(dauer: number, bahn: [Vector3, Vector3, Vector3, Vector3], von: Vector3, nach: Vector3, welt: (p: Vector3) => void, halb: () => void): Promise<void> {
    return new Promise((da) => { const [a, b, c, d] = bahn; this.flug = { t: 0, dauer: this.ruhig ? 0.02 : dauer, a, b, c, d, von, nach, mitte: this.ist.mitte, welt, halb, da }; });
  }
  /** Kameraort und Blickpunkt der Grundansicht an einem Ort, ohne hinzufahren */
  grundbild(o: KameraOrt): { ort: Vector3; schau: Vector3 } {
    const g = o.grund, az = g.seite - g.dreh, r = new Vector3(Math.sin(az) * Math.cos(g.hoehe), Math.sin(g.hoehe), Math.cos(az) * Math.cos(g.hoehe)), D = Math.min(this.abstand(o), o.wand(ZIEL, r)); return { ort: r.multiplyScalar(D).add(ZIEL), schau: ZIEL.clone() };
  }

  /** Kamerafahrt beim Betreten: erst der Blick in die Weite, dann aufs Schiff */
  herein(sek: number): void { this.reise = { hinaus: false, t: 0, dauer: sek }; }
  /** Abflug zum anderen Ort; die Kamera bleibt draußen, bis wohin() oder zurueck() kommt */
  hinaus(sek: number): void { if (!this.reise?.hinaus) this.reise = { hinaus: true, t: 0, dauer: sek }; }
  /** doch nicht weg: vom Abflug wieder zum Schiff */
  zurueck(): void { const q = this.reise; if (q?.hinaus) this.reise = { hinaus: true, t: q.t, dauer: -Math.abs(q.dauer) }; }
  /** Halle wird abgebaut */
  zu = false;
  get fort(): boolean { return !!this.reise?.hinaus && this.reise.dauer > 0; }
  /** fertig, sobald die Kamera draußen angekommen ist (oder gar nicht wegfliegt) */
  async angekommen(): Promise<void> { while (!this.zu && this.fort && this.reise!.t < this.reise!.dauer) await new Promise((f) => setTimeout(f, 30)); }
  get rest(): number { const q = this.reise, f = this.flug; return f ? f.dauer - f.t : !q ? 0 : q.dauer < 0 ? q.t : q.hinaus ? 9 : q.dauer - q.t; }
  abkuerzen(): void { const q = this.reise, f = this.flug; if (f) f.t = Math.max(f.t, f.dauer * 0.72); if (q && !q.hinaus) q.t = Math.max(q.t, q.dauer - 0.7); }
  /** die Scheibe rastet ein: ein kurzer, schwerer Ruck */
  ruck(): void { if (!this.ruhig) this.stoss = 0; }
  amZiel(): void { const f = this.flug; if (f) f.t = f.dauer; if (this.reise?.hinaus && this.reise.dauer > 0) this.reise.t = this.reise.dauer; else this.reise = null; this.schwung = 0; this.soll.mitte = this.mitte; Object.assign(this.ist, this.soll, { fokus: this.soll.fokus.clone() }); }

  // ---------- Finger ----------
  private fassen(): void {
    const [a, b] = [...this.finger.values()]; this.griff = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; if (!a || !b) return;
    this.mx = (a.x + b.x) / 2; this.my = (a.y + b.y) / 2; this.punkt = this.triff(this.mx, this.my);
  }
  runter(id: number, x: number, y: number): void { this.finger.set(id, { x, y }); this.schwung = 0; this.ruhe = 0; this.fassen(); }
  hebe(id: number): void { if (this.finger.delete(id)) this.fassen(); }
  get beruehrt(): number { return this.finger.size; }

  zieh(id: number, x: number, y: number): void {
    const f = this.finger.get(id); if (!f) return; const dx = x - f.x, dy = y - f.y, s = this.soll; f.x = x; f.y = y; this.ruhe = 0;
    if (this.finger.size > 1) {
      const [a, b] = [...this.finger.values()], g = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (this.griff > 8 && g > 8) this.zoom(this.griff / g);
      this.schieben(mx - this.mx, my - this.my); this.griff = g; this.mx = mx; this.my = my; return;
    }
    const k = (5.2 / Math.max(320, this.b)) * (0.3 + 0.7 * Math.min(1, s.naehe)); // aus der Nähe feiner
    if (this.blick.art === 'frei') s.seite -= dx * k * 0.8; else { s.dreh += dx * k; this.schwung = dx * k * 60; }
    s.hoehe = klemm(s.hoehe + dy * k * 0.55, this.blick.art === 'frei' ? this.o.tief : this.o.unter ?? -0.12, 1.2);
  }

  /** q < 1: näher. Der Blickpunkt wandert zur Stelle unter den Fingern und beim Hinausfahren zurück zur Schiffsmitte */
  private zoom(q: number): void {
    const s = this.soll, neu = klemm(s.naehe * q, this.naechste, this.o.weit), e = neu / s.naehe; s.naehe = neu;
    if (e < 1 && this.punkt) s.fokus.lerp(this.punkt, 1 - e); else if (e > 1) s.fokus.lerp(ZIEL, neu >= 1 ? 1 : klemm((neu - 0.3) * (e - 1) * 4, 0, 1));
  }
  /** zwei Finger verschieben den Ausschnitt */
  private schieben(dx: number, dy: number): void {
    const s = this.soll; if (s.naehe > 0.95) return; const w = (2 * this.abstand() * s.naehe * Math.tan(MathUtils.degToRad(this.k.fov / 2))) / this.h, e = this.k.matrixWorld.elements;
    const v = new Vector3(e[0], e[1], e[2]).multiplyScalar(-dx * w).add(new Vector3(e[4], e[5], e[6]).multiplyScalar(dy * w)).applyAxisAngle(OBEN, -this.teller), r = this.radius;
    s.fokus.add(v); s.fokus.set(klemm(s.fokus.x, -r, r), klemm(s.fokus.y, 1, this.hoch), klemm(s.fokus.z, -r, r));
  }
  rad(d: number, x: number, y: number): void { this.ruhe = 0; if (d < 0) this.punkt = this.triff(x, y); this.zoom(Math.exp(d * 0.0012)); }
  /** zweimal tippen: an die Stelle heran, noch einmal: zurück. Gibt zurück, ob es heranging */
  doppelt(x: number, y: number): boolean {
    const s = this.soll; this.ruhe = 0; if (s.naehe < 0.8) { s.naehe = 1; s.fokus.copy(ZIEL); return false; }
    const p = this.triff(x, y); if (!p) return false; s.fokus.lerp(p, 0.9); s.naehe = 0.27; return true;
  }

  // ---------- je Bild ----------
  stelle(dt: number, uhr: number): void {
    const s = this.soll, i = this.ist, k = this.k, fest = this.finger.size > 0;
    if (!fest) {
      s.mitte = this.mitte; if (Math.abs(this.schwung) > 0.01) { s.dreh += this.schwung * dt; this.schwung *= Math.exp(-dt * 3.2); }
      this.ruhe += dt; const an = this.ruhe > 5 && !this.ruhig ? dt * 0.05 * sanft(klemm((this.ruhe - 5) / 3, 0, 1)) : 0; if (an && this.blick.art === 'halle' && s.naehe > 0.85) s.dreh += an; else if (an && this.o.rund && this.blick.art === 'frei') s.seite -= an * 1.2; // nach kurzer Ruhe dreht sich die Scheibe langsam, beim Umsehen im Freien zieht die Kamera ihre Runde
    }
    const g = 1 - Math.exp(-dt * (fest ? 16 : 4.2)); i.dreh += (s.dreh - i.dreh) * g; i.seite += (s.seite - i.seite) * g; i.hoehe += (s.hoehe - i.hoehe) * g; i.mitte += (s.mitte - i.mitte) * g; i.naehe *= Math.pow(s.naehe / i.naehe, g); i.fokus.lerp(s.fokus, g);
    const e = i.hoehe, kreist = !!this.o.kreist, az = i.seite - (kreist ? i.dreh : 0), r = new Vector3(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)), schau = i.fokus.clone().applyAxisAngle(OBEN, this.teller);
    // vor dem Rumpf bleiben, auch wenn sich das Schiff darunter dreht
    let D = this.abstand() * i.naehe, sp = 0; if (D < 30 && this.huelle) { sp = this.huelle.sperre(i.fokus, r.clone().applyAxisAngle(OBEN, -this.teller)); if (sp) sp += this.nah * 0.6; }
    this.sperre += (sp - this.sperre) * (1 - Math.exp(-dt * (sp > this.sperre ? 14 : 3))); D = Math.max(D, this.sperre, this.nah);
    // in der Halle bleiben; was an Abstand fehlt, gleicht beim Hinauszoomen ein weiterer Bildwinkel aus
    const frei = Math.min(D, this.o.wand(schau, r)), mehr = i.naehe > 1 || kreist ? klemm(D / frei, 1, kreist ? Math.max(1.4, i.naehe) : i.naehe) : 1;
    let weit = MathUtils.lerp(66, 50, sanft(klemm((0.55 - i.naehe) / 0.4, 0, 1))); weit = Math.min(102, MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(weit / 2)) * mehr)));
    this.weg = frei; k.position.copy(r).multiplyScalar(frei).add(schau); k.position.y += 0.6 * Math.min(1, frei / 30); this.o.grenze(k.position); schau.y += Math.max(0, i.naehe - 1) * 7; let mitte = i.mitte;
    const f = this.flug;
    if (f) { // von Liegeplatz zu Liegeplatz, gerechnet in Dockmaßen: So bleibt das Bild gleich, wenn unterwegs der Maßstab wechselt
      f.t = Math.min(f.t + dt * this.eile, f.dauer); const t = f.t / f.dauer; if (t >= 0.5 && f.halb) { const h = f.halb; f.halb = null; h(); } // erst umschalten, dann umrechnen
      const u = sanft(t) * 0.45 + t * t * t * (t * (t * 6 - 15) + 10) * 0.55, v = 1 - u, zu = sanft(klemm((t - 0.72) / 0.28, 0, 1)), ort = new Vector3().addScaledVector(f.a, v * v * v).addScaledVector(f.b, 3 * v * v * u).addScaledVector(f.c, 3 * v * u * u).addScaledVector(f.d, u * u * u), blick = f.von.clone().lerp(f.nach, sanft(klemm(t * 1.25 - 0.08, 0, 1)));
      f.welt(ort); f.welt(blick); k.position.lerpVectors(ort, k.position, zu); schau.lerpVectors(blick, schau, zu); mitte = MathUtils.lerp(0.5, MathUtils.lerp(f.mitte, mitte, sanft(t)), Math.abs(2 * t - 1) ** 1.5); weit = MathUtils.lerp(66, weit, Math.abs(2 * t - 1)); this.weg = 0;
      if (t >= 1) { this.flug = null; this.eile = 1; f.da(); }
    }
    const q = this.reise;
    if (q) {
      q.t = klemm(q.t + (q.dauer < 0 ? -dt * 1.3 : dt), 0, Math.abs(q.dauer)); const t = q.t / Math.abs(q.dauer), ort = new Vector3(), blick = new Vector3(), w = (q.hinaus ? this.o.hinaus : this.o.herein)(q.hinaus ? t : sanft(t), ort, blick), a = q.hinaus ? sanft(t) : 1 - sanft(klemm((sanft(t) - 0.18) / 0.82, 0, 1));
      k.position.lerp(ort, a); schau.lerp(blick, a); mitte = MathUtils.lerp(mitte, 0.5, a); weit = MathUtils.lerp(weit, w, a); if (q.dauer < 0 ? !q.t : !q.hinaus && t >= 1) this.reise = null;
    }
    const hand = f ? 0 : Math.min(1, frei / 40); k.position.x += Math.sin(uhr * 0.23) * 0.1 * hand; k.position.y += Math.sin(uhr * 0.31) * 0.07 * hand; // die Hand hält nie ganz still
    this.stoss += dt; if (this.stoss < 1) k.position.y += Math.sin(this.stoss * 38) * 0.11 * Math.exp(-this.stoss * 6);
    k.aspect = this.b / this.h; k.fov = weit; k.setViewOffset(this.b, this.h, 0, (0.5 - mitte) * this.h, this.b, this.h); k.lookAt(schau); k.updateMatrixWorld();
  }
}
