// 3D-Halle der Split: zeigt das gewählte Schiff an seinem Ort – S-Jäger in der Jägerbucht, M-Schiffe auf der Plattform im großen Dock,
// Waran, Klapperschlange und Raptor an ihren Liegeplätzen im Dock.
// Gebaut in scripts/modelle/hangar (Blender), Licht eingerechnet; hier laufen Kamera, Spiegelung, Schiffswechsel und der Flug
// zwischen den Orten. y nach oben.
import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, MathUtils, NoToneMapping, Raycaster, Vector2, Vector3, VSMShadowMap, WebGLRenderer, WebGLRenderTarget } from 'three';
import { ladeBild, SRGBColorSpace } from './laden';
import { DOCKWERTE, glut, leuchten, WERTE } from './stoffe';
import { bild, dockname, ladeGross, ladeSchiff, ortFuer, pause, schiffsDateien, type Schiff } from './schiff';
import { Kamera, sanft, type Blick } from './kamera';
import { Nachbild } from './nachbild';
import { STOFFE, tuch, type Ort, type OrtName, type Vorrat } from './ort';
import { Bucht } from './bucht';
import { Plattform } from './plattform';
import { Dock, flugbahn, RAHMEN } from './dock';
import { TURM_3D, Turmlager } from './tuerme';

export type { Blick } from './kamera';
/** gemessene Auflösung, gilt bis zum Neuladen der Seite */
let gemerkt: number | null = null;

export class Halle {
  readonly flaeche: HTMLCanvasElement;
  /** nach jedem Bild (Leitlinien nachziehen) */
  nachBild: (() => void) | null = null;
  /** mittlere Bildzeit in ms und Auflösung, für Messungen */
  messung = { ms: 0, aufl: 0, b: 0, h: 0, dreiecke: 0 };
  private r: WebGLRenderer;
  private nach: Nachbild;
  private spiegelZiel = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
  private orte = new Map<OrtName, Promise<Ort>>();
  private ort!: Ort; private vorrat!: Vorrat; private lager!: Turmlager;
  private kam!: Kamera;
  private schiff: Schiff | null = null;
  /** Schiff, das oben stehen soll; solange ein anderes dasteht, läuft der Wechsel */
  wunsch = ''; private wechselt = false;
  private hub = { t: 0, ziel: 0, tiefe: 0 }; private unten: (() => void) | null = null;
  /** Abblenden zwischen den Orten: 0 klar, 1 nur noch Dunst */
  private blende = { t: 0, ziel: 0 }; private geblendet: (() => void) | null = null;
  /** Turmart je Turmplatz, wie im Menü gewählt */
  private ruestung: string[] = [];
  /** Klänge: 'los' die Scheibe sinkt, 'da' sie rastet oben ein, 'flug' Abflug zum anderen Ort, 'turm' ein Turm rastet ein */
  beimHub: ((was: 'los' | 'da' | 'flug' | 'turm') => void) | null = null;
  /** Länge des Schiffs im alten Schiffsbild (Anteil der Bildhöhe), für die Lage der Bauteile */
  anteil = 0.953;
  private strahl = new Raycaster();
  private uhr = 0; private letzt = 0; private lauf = 0; private bilder = 0;
  /** Bildpunkte je CSS-Punkt; __halle3dAufl senkt sie nur in Browserprüfungen, wo der Prozessor zeichnet */
  private dpr = (globalThis as { __halle3dAufl?: number }).__halle3dAufl ?? gemerkt ?? Math.min(3, window.devicePixelRatio || 1); private probe: number[] = []; private stufe: { ms: number; dpr: number } | null = null; private fest = false;
  private ankerMerk = new Map<string, Vector3>();
  private alles: { dispose(): void }[] = [];

  constructor() {
    this.r = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.flaeche = this.r.domElement; this.flaeche.className = 'h3d-bild';
    this.r.toneMapping = NoToneMapping; this.r.shadowMap.enabled = true; this.r.shadowMap.type = VSMShadowMap; this.r.info.autoReset = false;
    this.nach = new Nachbild(this.r);
  }

  private async machOrt(name: OrtName, mit: <T>(p: Promise<T>) => Promise<T> = (p) => p): Promise<Ort> {
    let p = this.orte.get(name); if (!p) { const o = name === 'dock' ? new Dock(this.vorrat) : name === 'plattform' ? new Plattform(this.vorrat) : new Bucht(this.vorrat); p = o.lade(mit); this.orte.set(name, p); p.catch(() => this.orte.delete(name)); } return p;
  }
  /** Schiff mit Scheibe laden; was auf die Grafikkarte geht, wartet auf platz */
  private async bau(ort: Ort | OrtName, name: string, platz?: Promise<void>, mit?: <T>(p: Promise<T>) => Promise<T>): Promise<Schiff> {
    if (ortFuer(name) !== 'bucht') for (const t of new Set(this.ruestung)) if (TURM_3D.has(t)) void this.lager.vorab(t); // Türme zugleich mit dem Schiff holen
    const o = typeof ort === 'string' ? await this.machOrt(ort) : ort;
    const s = o.name === 'dock' ? await ladeGross(name, this.r, this.vorrat.kacheln[5], mit ?? ((p) => p), platz ?? Promise.resolve(), this.lager) : await ladeSchiff(name, this.r, this.vorrat.kacheln[5], (teil, karte, f) => { const a = teil.split(':')[0]; if (a === 'stoff') tuch(f, 0.05, 0.05, 0.05); return o.stoff(a, karte); }, mit, platz, this.lager);
    if (s.tuerme) { s.tuerme.beimEinbau = () => this.beimHub?.('turm'); await s.tuerme.setze(this.ruestung, true); } return s;
  }

  /** anteil: Fortschritt von 0 bis 1 */
  async lade(schiff: string, anteil: (a: number) => void = () => undefined): Promise<void> {
    const wo = ortFuer(schiff); let da = 0; const zahl = 10 + { bucht: 4, plattform: 7, dock: 6 }[wo] + schiffsDateien(schiff), mit = <T>(p: Promise<T>) => p.then((w) => { anteil(0.7 * (++da / zahl)); return w; });
    const scharf = Math.min(8, this.r.capabilities.getMaxAnisotropy()), K = (n: string, farbe: boolean) => mit(ladeBild(bild(n), { kachel: true, schaerfe: scharf, farbraum: farbe ? SRGBColorSpace : undefined }));
    const v: Vorrat = { r: this.r, kacheln: [], licht: leuchten(), hitze: glut() }; this.vorrat = v; this.alles.push(v.licht, v.hitze);
    // Der Ort braucht die Kacheln schon beim Aufbau: erst alle Dateien anstoßen, dann zusammensetzen
    const kacheln = Promise.all(STOFFE.flatMap((n) => [K(`${n}-farbe.webp`, true), K(`${n}-relief.webp`, false)])); kacheln.catch(() => undefined); v.kacheln = await kacheln; this.alles.push(...v.kacheln); this.lager = new Turmlager(this.r, v.kacheln[5]);
    let frei!: () => void; const platz = new Promise<void>((f) => { frei = f; }), ortDa = this.machOrt(wo, mit), schiffDa = this.bau(wo, schiff, platz, mit); schiffDa.catch(() => undefined);
    this.ort = await ortDa; this.ort.richte(schiff); this.kam = new Kamera(this.ort.kamera); this.kam.triff = (x, y) => this.triff(x, y); this.kam.groesse(this.messung.b || 1, this.messung.h || 1);
    for (const [i, t] of v.kacheln.entries()) { this.r.initTexture(t); await pause(); anteil(0.7 + (0.05 * (i + 1)) / v.kacheln.length); } await this.ort.wecke((a) => anteil(0.75 + 0.05 * a)); frei();
    const s = this.schiff = await schiffDa; this.wunsch = schiff; this.ort.stelle(s); this.passe(s); this.ort.umgib(s);
    // alles einmal zeichnen: Programme und Bilder sind dann fertig auf der Grafikkarte
    anteil(0.94); await this.uebersetze(); this.ort.zeig(); anteil(1);
  }
  private async uebersetze(): Promise<void> { const o = this.ort; await Promise.all([this.r.compileAsync(o.szene, this.kam.k), o.name === 'dock' ? null : this.r.compileAsync(o.spiegelSzene, this.kam.k)]); }

  // ---------- Schiffswechsel ----------
  private passe(s: Schiff): void { this.ankerMerk.clear(); this.kam.radius = s.radius; this.kam.hoch = s.hoch; this.kam.huelle = s.huelle; this.kam.nah = s.nah; }
  /** Scheibe hinab (1) oder hinauf (0) fahren, fertig, wenn sie angekommen ist */
  private fahre(ziel: 0 | 1): Promise<void> { return new Promise((f) => { if (ziel && !this.hub.t) this.beimHub?.('los'); this.hub.ziel = ziel; this.unten = f; if (this.hub.t === ziel) { this.unten = null; f(); } }); }
  private blenden(ziel: 0 | 1): Promise<void> { return new Promise((f) => { this.geblendet?.(); this.blende.ziel = ziel; this.geblendet = f; if (this.blende.t === ziel) { this.geblendet = null; f(); } }); }
  /**
   * Anderes Schiff heraufholen. Wer schnell weiterblättert, bekommt nur das zuletzt gewählte; fährt die Scheibe gerade schon herauf,
   * kehrt sie um. Steht das neue Schiff woanders (S oder M), fliegt die Kamera hinüber. gleich: Halle ist gerade nicht zu sehen
   */
  async wechsle(name: string, gleich = false): Promise<void> {
    this.wunsch = name; if (gleich && this.schiff?.name !== name && this.ort.name !== 'dock') this.hub.t = 1;
    if (this.wechselt) { if (this.hebt) { const f = this.unten; this.unten = null; f?.(); } return; } this.wechselt = true;
    try {
      do {
        while (this.wunsch !== this.schiff?.name) {
          const n = this.wunsch, wo = ortFuer(n); if (wo === 'dock') { if (this.ort.name === 'dock' || (await this.zumDock(gleich))) await this.imDock(n, gleich); continue; }
          // Im Dock versinkt nichts: Das Schiff bleibt liegen, bis die Kamera fort ist
          const fern = wo !== this.ort.name, alt = this.ort, ausDock = alt.name === 'dock', unten = ausDock ? Promise.resolve() : this.fahre(1).then(() => this.raeume());
          if (!fern) this.kam.zurueck(); else if (!gleich && !this.kam.ruhig) { if (!this.kam.fort) this.beimHub?.('flug'); this.kam.hinaus(wo === 'plattform' ? 1.9 : 1.6); }
          // Bei weitem Wechsel: Dateien holen, abblenden, den alten Ort von der Grafikkarte nehmen, dann erst den neuen hinlegen
          let platz = unten, drueben = false; if (fern) platz = Promise.all([this.machOrt(wo), unten, gleich ? null : this.kam.angekommen()]).then(async ([o]) => { if (n !== this.wunsch) return; drueben = true; if (gleich) this.blende.t = this.blende.ziel = 1; else await this.blenden(1); if (ausDock) { this.raeume(); this.hub.t = this.hub.ziel = 1; } alt.schlafe(); await o.wecke(); this.ort = o; this.kam.wohin(o.kamera); });
          const s = await this.bau(wo, n, platz); if (n !== this.wunsch) { s.weg(); if (drueben) void this.blenden(0); continue; }
          this.schiff = s; this.ort.stelle(s); this.passe(s); this.ort.umgib(s); await this.uebersetze();
          if (fern) { this.kam.herein(this.kam.ruhig ? 0.01 : wo === 'plattform' ? 3.2 : 2.4); void this.blenden(0); }
        }
        if (this.kam.fort) this.kam.zurueck(); // es sich anders überlegt, bevor das Schiff im Dock verschwunden war
        await this.fahre(0);
      } while (this.wunsch !== this.schiff?.name || this.hub.t);
    } finally { this.wechselt = false; }
  }
  private raeume(): void { this.schiff?.weg(); this.schiff = null; this.ankerMerk.clear(); if (this.ort.name === 'dock') (this.ort as Dock).raeume(); }
  /** Von der Bucht oder der Plattform ins Dock. Dort liegen schon alle Schiffe; das gewählte wird danach in voller Güte geladen. false: inzwischen anders entschieden */
  private async zumDock(gleich: boolean): Promise<boolean> {
    const alt = this.ort, unten = this.fahre(1).then(() => this.raeume()); if (!gleich && !this.kam.ruhig) { if (!this.kam.fort) this.beimHub?.('flug'); this.kam.hinaus(1.9); }
    const [o] = await Promise.all([this.machOrt('dock'), unten, gleich ? null : this.kam.angekommen()]); if (ortFuer(this.wunsch) !== 'dock') return false;
    if (gleich) this.blende.t = this.blende.ziel = 1; else await this.blenden(1);
    alt.schlafe(); await o.wecke(); const n = ortFuer(this.wunsch) === 'dock' ? this.wunsch : 'klapperschlange'; o.richte(n); this.ort = o; this.hub = { t: 0, ziel: 0, tiefe: 0 }; this.kam.huelle = null; this.kam.wohin(o.kamera); o.umgib(null); await this.uebersetze();
    this.kam.herein(this.kam.ruhig ? 0.01 : 4.2); void this.blenden(0); return true;
  }
  /** Im Dock: zum Liegeplatz fliegen, dort die leichte Fassung des Schiffs gegen die volle tauschen; die Strahler flammen dabei auf */
  private async imDock(n: string, gleich: boolean): Promise<void> {
    const d = this.ort as Dock, alt = d.rahmen, ziel = RAHMEN[dockname(n)]; let da!: () => void; const platz = new Promise<void>((f) => { da = f; }), laedt = this.bau(d, n, platz); laedt.catch(() => undefined);
    const umschalten = () => { this.raeume(); d.richte(n); this.kam.huelle = null; this.kam.wohin(d.kamera); };
    if (alt === ziel) { if (this.schiff) this.raeume(); } else if (gleich) umschalten();
    else {
      const k = this.kam, g = k.grundbild(d.kameraFuer(ziel.name)), a = alt.dock(k.k.position.clone()), von = alt.dock(k.ist.fokus.clone()), e = ziel.dock(g.ort); this.beimHub?.('flug');
      await k.fliege(MathUtils.clamp(3.6 + a.distanceTo(e) / 1500, 4.5, 7), flugbahn(a, e), von, ziel.dock(g.schau), (p) => { d.rahmen.welt(p); }, umschalten);
    }
    da(); const s = await laedt; if (n !== this.wunsch) { s.weg(); return; }
    this.schiff = s; d.stelle(s); this.passe(s); await this.uebersetze(); d.zeig(); if (!gleich) this.beimHub?.('da');
  }
  /** Die Scheibe ist unten und wartet auf ein Schiff, das noch geladen wird */
  get wartet(): boolean { return this.hub.t === 1 || (this.wechselt && this.ort.name === 'dock' && ortFuer(this.wunsch) === 'dock' && !this.kam.fliegt && !this.schiff); }
  /** Was gerade geschieht, als kurzer Hinweis */
  get ansage(): string { const wo = ortFuer(this.wunsch); return this.wechselt && wo !== this.ort.name ? { bucht: 'Zurück in die Jägerbucht', plattform: 'Flug zur großen Plattform im Dock', dock: 'Flug ins große Dock' }[wo] : wo === 'dock' ? 'Das Schiff wird noch geladen' : 'Das Schiff kommt herauf'; }
  /** Die Scheibe fährt gerade mit dem neuen Schiff herauf */
  get hebt(): boolean { return this.wechselt && !this.hub.ziel && this.hub.t > 0; }
  /** Name des Schiffs, das fertig oben steht */
  get steht(): string { return this.hub.t === 0 && !this.wechselt ? (this.schiff?.name ?? '') : ''; }
  get wo(): OrtName { return this.ort.name; }

  /** Gewählte Turmarten, in der Reihenfolge der Turmplätze. Steht das Schiff schon da, werden sie sichtbar getauscht. Gibt den ersten geänderten Platz zurück oder -1 */
  tuerme(arten: string[]): number { const i = arten.findIndex((a, k) => a !== this.ruestung[k]); if (arten.join() === this.ruestung.join()) return -1; this.ruestung = arten; if (this.schiff?.name === this.wunsch) this.schiff.tuerme?.setze(arten).catch((e) => console.warn('3D-Halle: Turm', e)); return i; }
  /** Platz eines Turms als Stelle im alten Schiffsbild (Blickpunkt der Kamera) */
  turmort(i: number): [number, number] | null { const s = this.schiff, o = s?.name === this.wunsch ? s.tuerme?.stelle(i) : null; return s && o ? [0.5 + (o.p.x * this.anteil) / s.lang, 0.5 + (o.p.z * this.anteil) / s.lang] : null; }
  get turmarten(): string[] { return this.schiff?.tuerme?.arten ?? []; }
  /** kurze Funktionsprobe der Türme */
  turmprobe(): void { this.schiff?.tuerme?.probe(); }

  // ---------- Kamera ----------
  set ruhig(r: boolean) { this.kam.ruhig = r; }
  zeige(b: Blick, mitte: number, immer = false): void {
    const s = this.schiff, da = b.art === 'teil' && s?.name === this.wunsch; this.kam.zeige(b, mitte, !da ? null : (b.turm != null && this.ort.name === 'dock' ? s.tuerme?.stelle(b.turm) : null) ?? { p: this.punktAmRumpf(b.punkt) }, immer);
  }
  auftritt(sek: number): void { this.kam.herein(sek); }
  get imAuftritt(): boolean { return this.kam.rest > 1.2 || this.blende.ziel === 1; }
  abkuerzen(): void { this.kam.abkuerzen(); }
  /** wie weit herangezoomt: 1 ganzes Schiff, kleiner näher, größer weiter weg */
  get naehe(): number { return this.kam.soll.naehe; }
  /** Kamera und Scheibe sofort ans Ziel (Browserprüfungen: dort rechnet der Prozessor und jedes Bild dauert) */
  amZiel(): void { this.kam.amZiel(); this.hub.t = this.hub.ziel; this.blende.t = this.blende.ziel; }

  /** Punkt auf der Oberseite des Schiffs zu einer Stelle im alten Schiffsbild (Anteile, Bug oben), in Maßen des Drehtellers */
  private punktAmRumpf([u, v]: [number, number]): Vector3 {
    const k = `${u},${v}`, da = this.ankerMerk.get(k); if (da) return da;
    const s = this.schiff!, lang = s.lang / this.anteil, x0 = (u - 0.5) * lang, z0 = (v - 0.5) * lang, turm = s.tuerme?.nahe(x0, z0); if (turm) { this.ankerMerk.set(k, turm); return turm; }
    const hin = new Vector3(), runter = new Vector3(0, -1, 0); let best: Vector3 | null = null;
    this.gerade(() => { for (let i = 0; i < 40 && !best; i++) { const a = i * 2.4, q = i * 0.16; hin.set(x0 + Math.cos(a) * q, 60, z0 + Math.sin(a) * q); this.strahl.set(hin, runter); best = this.strahl.intersectObjects(s.rumpf, false)[0]?.point.clone() ?? null; } }); // rundherum suchen, falls die Stelle neben dem Rumpf liegt
    best ??= new Vector3(x0, 6, z0); this.ankerMerk.set(k, best); return best;
  }
  /** etwas ausmessen, als stünde die Scheibe oben und ungedreht */
  private gerade(tu: () => void): void { const t = this.ort.teller[0], r = t.rotation.z, z = t.position.z; t.rotation.z = 0; t.position.z = 0; t.updateWorldMatrix(true, true); tu(); t.rotation.z = r; t.position.z = z; t.updateWorldMatrix(true, true); }

  /** Stelle am Rumpf unter einem Punkt der Zeichenfläche (Fensterkoordinaten), fest am Schiff */
  private triff(x: number, y: number): Vector3 | null {
    const s = this.schiff; if (!s || this.hub.t) return null; const r = this.flaeche.getBoundingClientRect(); this.strahl.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.kam.k);
    return this.strahl.intersectObjects(s.rumpf, false)[0]?.point.clone().applyAxisAngle(new Vector3(0, 1, 0), -this.kam.teller) ?? null;
  }

  /** Bildschirmlage (CSS-Punkte, ab oberer linker Ecke der Fläche) einer Stelle am Schiff; null, solange es nicht oben steht */
  lage(u: number, v: number): [number, number] | null {
    if (!this.steht || this.kam.fliegt) return null; const p = this.punktAmRumpf([u, v]).clone().applyAxisAngle(new Vector3(0, 1, 0), this.kam.teller).project(this.kam.k);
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
    if (!b || !h) return; this.messung.b = b; this.messung.h = h; this.kam?.groesse(b, h); this.r.setPixelRatio(this.dpr); this.r.setSize(b, h, false); const B = Math.round(b * this.dpr), H = Math.round(h * this.dpr);
    this.nach.groesse(B, H); this.spiegelZiel.setSize(B >> 1, H >> 1); this.messung.aufl = this.dpr;
  }

  start(): void { if (!this.lauf) { this.letzt = performance.now(); const f = (t: number) => { this.lauf = requestAnimationFrame(f); this.takt(t); }; this.lauf = requestAnimationFrame(f); } }
  halt(): void { cancelAnimationFrame(this.lauf); this.lauf = 0; }

  takt(t: number): void {
    const dt = Math.min(0.1, (t - this.letzt) / 1000); this.letzt = t; this.uhr += dt; this.miss(dt * 1000); this.hebe(dt); this.blendeweiter(dt); this.kam.stelle(dt, this.uhr);
    const o = this.ort; for (const q of o.teller) q.rotation.z = this.kam.teller; DOCKWERTE.loese.value = o.name === 'dock' ? 0.28 * this.kam.weg : 0;
    const px = (this.messung.h * this.dpr) / (2 * Math.tan(MathUtils.degToRad(this.kam.k.fov / 2))); for (const m of o.px) m.uniforms.px.value = px;
    o.takt(this.uhr, dt); o.begleite(this.kam.k, this.kam.weg); const tuerme = this.schiff?.tuerme; tuerme?.takt(dt, this.kam.ruhig); tuerme?.teile(this.kam.k.position);
    WERTE.zeit.value = this.uhr; this.zeichne();
    this.nachBild?.();
  }

  /** Drehscheibe im Schacht: schwer anfahren, schwer bremsen */
  private hebe(dt: number): void {
    const h = this.hub, m = this.ort.hub, vor = h.t; if (h.t < h.ziel) h.t = Math.min(h.ziel, h.t + dt / m.hinab); else if (h.t > h.ziel) h.t = Math.max(h.ziel, h.t - dt / m.hinauf);
    h.tiefe = m.tiefe * sanft(h.t); this.ort.teller[0].position.z = -h.tiefe; this.ort.teller[1].visible = h.tiefe < 0.25;
    if (h.t !== h.ziel) return; if (vor && !h.t) { this.kam.ruck(); this.beimHub?.('da'); } const f = this.unten; this.unten = null; f?.();
  }
  private blendeweiter(dt: number): void { const b = this.blende; b.t += MathUtils.clamp(b.ziel - b.t, -dt / 0.55, dt / 0.4); if (b.t === b.ziel) { const f = this.geblendet; this.geblendet = null; f?.(); } }

  private zeichne(): void {
    const r = this.r, o = this.ort; if (!o.szene.environment) { r.setRenderTarget(this.nach.haupt); r.clear(); this.nach.zeige(1.25, this.uhr, 1); return; } // neuer Ort, noch ohne Schiff: nur Dunst
    r.info.reset(); const auf = WERTE.aufl.value;
    if (o.name !== 'dock') { WERTE.spiegelnd.value = 0; WERTE.spiegel.value = null; r.setRenderTarget(this.spiegelZiel); r.shadowMap.autoUpdate = false; r.clear(); r.render(o.spiegelSzene, this.kam.k); } // im Dock spiegelt kein Boden
    WERTE.spiegelnd.value = 1; WERTE.spiegel.value = this.spiegelZiel.texture; auf.set(this.nach.haupt.width, this.nach.haupt.height); r.shadowMap.autoUpdate = o.name !== 'dock'; if (o.name === 'dock' && !(this.bilder++ & 3)) r.shadowMap.needsUpdate = true; // im Dock steht das Schiff still: Schatten nur jedes vierte Bild neu, es bewegen sich ja nur die Türme
    r.setRenderTarget(this.nach.haupt); r.clear(); r.render(o.szene, this.kam.k);
    this.messung.dreiecke = r.info.render.triangles; this.nach.zeige(1.25, this.uhr, sanft(this.blende.t));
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

  weg(): void { this.halt(); if (this.kam) this.kam.zu = true; this.schiff?.weg(); this.lager?.weg(); for (const o of this.orte.values()) o.then((q) => q.weg()).catch(() => undefined); for (const a of this.alles) a.dispose(); this.nach.weg(); this.spiegelZiel.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.flaeche.remove(); }
}
