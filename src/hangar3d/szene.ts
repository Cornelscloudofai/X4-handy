// 3D-Halle der Split: zeigt das gewählte Schiff an seinem Ort – S-Jäger in der Jägerbucht, M-Schiffe auf der Plattform im großen Dock,
// Waran, Klapperschlange und Raptor an ihren Liegeplätzen im Dock.
// Gebaut in scripts/modelle/hangar (Blender), Licht eingerechnet; hier laufen Kamera, Spiegelung, Schiffswechsel und der Flug
// zwischen den Orten. y nach oben.
import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, MathUtils, NoToneMapping, Raycaster, Vector2, Vector3, VSMShadowMap, WebGLRenderer, WebGLRenderTarget } from 'three';
import { anfragen, Fehlt, fortschritt, hole, holeLeise, liegtBereit, netz, vorrang } from './dateien';
import { lege, not, SRGBColorSpace, textur } from './laden';
import { Schiffslager } from './lager';
import { arbeitet, eile, luft, pause } from './ruhe';
import { DOCKWERTE, glut, leuchten, WERTE } from './stoffe';
import { baueSchiff, bild, dockname, ortFuer, rohling, schiffsdateien, type Schiff } from './schiff';
import { Kamera, sanft, type Blick } from './kamera';
import { Nachbild } from './nachbild';
import { STOFFE, tuch, type Ort, type OrtName, type Vorrat } from './ort';
import { Bucht } from './bucht';
import { Plattform } from './plattform';
import { Dock, flugbahn, RAHMEN } from './dock';
import { TURM_3D, turmdateien, Tuerme, Turmlager } from './tuerme';

export type { Blick } from './kamera';
/** gemessene Auflösung, gilt bis zum Neuladen der Seite */
let gemerkt: number | null = null;
const KACHELN = STOFFE.flatMap((n): [string, boolean][] => [[`${n}-farbe.webp`, true], [`${n}-relief.webp`, false]]);
/** Dateien schon holen, bevor es die Halle gibt (im Hintergrund): Ort und Schiff, das als Erstes zu sehen sein wird */
export async function vorab(schiff: string, weiter: () => boolean): Promise<void> {
  const leer = { r: null as unknown as WebGLRenderer, kacheln: [], licht: null as never, hitze: null as never }, wo = ortFuer(schiff), o = wo === 'dock' ? new Dock(leer) : wo === 'plattform' ? new Plattform(leer) : new Bucht(leer);
  await holeLeise([...schiffsdateien(schiff), ...KACHELN.map(([n]) => bild(n)), ...o.urls], weiter).catch(() => undefined);
}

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
  private ort!: Ort; private vorrat!: Vorrat; private lager!: Turmlager; private schiffe!: Schiffslager;
  private kam!: Kamera;
  private schiff: Schiff | null = null;
  /** Schiff, das oben stehen soll; solange ein anderes dasteht, läuft der Wechsel */
  wunsch = ''; private wechselt = false; private andersRuf: () => void = () => undefined; private anders = new Promise<void>((f) => { this.andersRuf = f; });
  /** 3D-Schiffe in der Reihenfolge der Schiffsleiste: danach richtet sich das Vorladen */
  leiste: string[] = []; private vorig = '';
  /** was bei diesem Schiff auf der Grafikkarte bleiben soll: das vorige und die beiden nebenan */
  private nachbarn(name: string): string[] { const L = this.leiste, i = L.indexOf(name), n = L.length; return [this.schiff && this.schiff.name !== name ? this.schiff.name : this.vorig, ...(i < 0 ? [] : [L[(i + 1) % n], L[(i + n - 1) % n]])].filter(Boolean); }
  private stille = false; private spaeter = 0; vorgeladen = false;
  private anfang: { urls: string[]; da: number; soll: number } | null = null; private pannen = 0; private umbau = false; private zu = false;
  /** Die Halle kommt allein nicht weiter und muss neu aufgebaut werden */
  beimBruch: (() => void) | null = null;
  private hub = { t: 0, ziel: 0, tiefe: 0 }; private unten: ((angekommen: boolean) => void) | null = null;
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

  private macht = new Map<OrtName, Ort>();
  private neuerOrt(name: OrtName): Ort { let o = this.macht.get(name); if (!o) this.macht.set(name, (o = name === 'dock' ? new Dock(this.vorrat) : name === 'plattform' ? new Plattform(this.vorrat) : new Bucht(this.vorrat))); return o; }
  /** Ort aus seinen Dateien zusammensetzen; bleibt danach fertig im Arbeitsspeicher */
  private machOrt(name: OrtName): Promise<Ort> {
    let p = this.orte.get(name); if (!p) { p = this.neuerOrt(name).lade(); this.orte.set(name, p); p.catch(() => { this.orte.delete(name); this.macht.delete(name); }); } return p;
  }
  private async baue(name: string): Promise<Schiff> {
    const [o, roh] = await Promise.all([this.machOrt(ortFuer(name)), rohling(name)]);
    return baueSchiff(name, roh, this.r, this.vorrat.kacheln[5], (teil, karte, f) => { const a = teil.split(':')[0]; if (a === 'stoff') tuch(f, 0.05, 0.05, 0.05); return o.stoff(a, karte); });
  }
  /** Gewünschtes Schiff bis auf die Grafikkarte bringen, samt Türmen; was schon da ist, wird nicht noch einmal geladen. null: inzwischen ist ein anderes gewünscht */
  private async hole(name: string): Promise<Schiff | null> {
    for (const u of schiffsdateien(name)) hole(u).catch(() => undefined); const arten = new Set(ortFuer(name) === 'bucht' ? [] : this.ruestung.filter((t) => TURM_3D.has(t))); for (const t of arten) this.lager.vorab(t).catch(() => undefined); // alles zugleich anstoßen
    const s = await this.schiffe.hole(name, () => this.wunsch === name); if (!s) return null;
    if (s.sockel.length) { if (!s.tuerme) { s.tuerme = new Tuerme(this.lager, s.sockel, s.schale, ortFuer(name) === 'dock'); s.tuerme.beimEinbau = () => this.beimHub?.('turm'); s.geruestet = s.tuerme.setze(this.ruestung, true); } await s.geruestet; } return s;
  }
  private dateien(name: string): string[] { const wo = ortFuer(name); return [...schiffsdateien(name), ...(this.orte.has(wo) && this.ortFertig.has(wo) ? [] : this.neuerOrt(wo).urls)]; }
  private ortFertig = new Set<OrtName>();

  /** Erster Aufbau. Alle Dateien werden zugleich angestoßen */
  async lade(schiff: string): Promise<void> {
    eile.an = true; eile.stoert = () => !!this.kam && (this.kam.beruehrt > 0 || this.kam.fliegt); not.eng = () => this.schiffe?.entlaste(); this.wunsch = schiff;
    const wo = ortFuer(schiff), scharf = Math.min(8, this.r.capabilities.getMaxAnisotropy()), v: Vorrat = { r: this.r, kacheln: KACHELN.map(([n, farbe]) => textur(bild(n), { kachel: true, schaerfe: scharf, farbraum: farbe ? SRGBColorSpace : undefined })), licht: leuchten(), hitze: glut() }; this.vorrat = v; this.alles.push(v.licht, v.hitze, ...v.kacheln);
    this.lager = new Turmlager(this.r, v.kacheln[5]); this.schiffe = new Schiffslager(this.r, (n) => this.baue(n)); const alle = [...KACHELN.map(([n]) => bild(n)), ...this.dateien(schiff)]; this.anfang = { urls: alle, da: 0, soll: v.kacheln.length + 8 };
    vorrang(alle); const schritt = () => { this.anfang!.da++; }, schiffDa = this.hole(schiff), ortDa = this.machOrt(wo), kacheln = lege(this.r, v.kacheln, () => !this.zu, schritt); for (const p of [schiffDa, ortDa, kacheln]) p.catch(() => undefined);
    const o = await ortDa; if (this.zu) return; this.ort = o; this.ortFertig.add(wo); o.richte(schiff); this.kam = new Kamera(o.kamera); this.kam.triff = (x, y) => this.triff(x, y); this.kam.groesse(this.messung.b || 1, this.messung.h || 1); await Promise.all([kacheln, o.wecke(schritt)]);
    let s = await schiffDa; while (!s && !this.zu) s = await this.hole(this.wunsch); if (!s || this.zu) return; if (s.name !== schiff) { o.richte(s.name); this.kam.wohin(o.kamera); }
    this.schiff = s; this.schiffe.zeigt(s.name); o.stelle(s); this.passe(s); o.umgib(s);
    // alles einmal übersetzen: Die Programme sind dann fertig auf der Grafikkarte
    this.anfang.da = this.anfang.soll - 1; await this.uebersetze(); o.zeig(); this.anfang = null; eile.an = false;
  }
  /** Noch während des ersten Aufbaus weitergeblättert: Steht das andere Schiff am selben Ort, wird gleich dieses geladen */
  umentscheiden(name: string): void {
    const a = this.anfang; if (!a || name === this.wunsch || ortFuer(name) !== ortFuer(this.wunsch)) return; this.wunsch = name; a.urls = [...KACHELN.map(([n]) => bild(n)), ...this.dateien(name)]; vorrang(a.urls); this.schiffe?.melde();
  }
  private async uebersetze(): Promise<void> { const o = this.ort; await Promise.all([this.r.compileAsync(o.szene, this.kam.k), o.name === 'dock' ? null : this.r.compileAsync(o.spiegelSzene, this.kam.k)]); }

  // ---------- Was gerade lädt ----------
  /** Worauf der Spieler wartet: anteil von 0 bis 1; fehlt: Dateien sind noch unterwegs; liegt: Das Schiff ist fertig auf der Grafikkarte; stockt: Die Verbindung setzt aus. null: Es ist alles da */
  get ladung(): { anteil: number; fehlt: boolean; liegt: boolean; stockt: boolean } | null {
    const a = this.anfang; if (a) return { anteil: 0.72 * fortschritt(a.urls) + 0.28 * Math.min(1, a.da / a.soll), fehlt: true, liegt: false, stockt: netz.stockt };
    const n = this.wunsch; if (!this.wechselt || this.schiff?.name === n) return null; const urls = this.dateien(n), fehlt = !liegtBereit(urls);
    return { anteil: 0.8 * fortschritt(urls) + 0.2 * this.schiffe.anteil(n), fehlt, liegt: this.schiffe.liegt(n), stockt: netz.stockt || this.pannen > 0 };
  }

  // ---------- Vorladen im Hintergrund ----------
  /**
   * Solange der Spieler schaut, kommen die übrigen Schiffe in den Arbeitsspeicher: zuerst die Nachbarn in der Schiffsleiste (die auch
   * gleich auf die Grafikkarte), dann immer weiter entfernte samt ihrem Ort und den gewählten Türmen. Ein neuer Wunsch hat Vorrang
   */
  async vorladen(): Promise<void> {
    if (this.stille || this.leiste.length < 2) return; this.stille = true; window.clearTimeout(this.spaeter); const weiter = () => !this.zu && !!this.lauf && !this.wechselt && !this.anfang;
    try {
      const L = this.leiste, n = L.length, i = Math.max(0, L.indexOf(this.wunsch)), ab = (k: number) => Math.min((k - i + n) % n, (i - k + n) % n), folge = L.map((name, k) => ({ name, ab: ab(k) })).filter((q) => q.ab).sort((a, b) => a.ab - b.ab); this.schiffe.nah = this.nachbarn(this.wunsch);
      for (const { name, ab: weit } of folge) {
        const wo = ortFuer(name); if (!(await holeLeise([...this.dateien(name), ...(wo === 'bucht' ? [] : this.ruestung.filter((t) => TURM_3D.has(t)).flatMap(turmdateien))], weiter))) return;
        await rohling(name); if (!weiter()) return; if (weit === 1 && wo === this.ort.name) await this.schiffe.hole(name, weiter, true); if (!weiter()) return;
      }
      for (const wo of ['bucht', 'plattform', 'dock'] as const) { await this.machOrt(wo); this.ortFertig.add(wo); await luft(); if (!weiter()) return; }
      if (!(await holeLeise([...TURM_3D].flatMap(turmdateien), weiter))) return; this.vorgeladen = true;
    } catch (e) { if (weiter()) { console.info('3D-Halle: Vorladen pausiert', e); this.spaeter = window.setTimeout(() => void this.vorladen(), 8000); } } finally { this.stille = false; }
  }

  // ---------- Schiffswechsel ----------
  private passe(s: Schiff): void { this.ankerMerk.clear(); this.kam.radius = s.radius; this.kam.hoch = s.hoch; this.kam.huelle = s.huelle; this.kam.nah = s.nah; }
  /** Scheibe hinab (1) oder hinauf (0) fahren. true: angekommen, false: unterwegs umgekehrt */
  private fahre(ziel: 0 | 1): Promise<boolean> { return new Promise((f) => { this.unten?.(false); if (ziel && !this.hub.t) this.beimHub?.('los'); this.hub.ziel = ziel; this.unten = f; if (this.hub.t === ziel) { this.unten = null; f(true); } }); }
  private umkehren(): void { const f = this.unten; this.unten = null; f?.(false); }
  private blenden(ziel: 0 | 1): Promise<void> { return new Promise((f) => { this.geblendet?.(); this.blende.ziel = ziel; this.geblendet = f; if (this.blende.t === ziel) { this.geblendet = null; f(); } }); }
  /** wartet auf p, aber nur, bis ein anderes Schiff gewünscht wird (dann undefined) */
  private bisAnders<T>(p: Promise<T>): Promise<T | undefined> { p.catch(() => undefined); return Promise.race([p, this.anders.then(() => undefined)]); }

  /**
   * Anderes Schiff heraufholen; gilt sofort, auch mitten in einem Wechsel: Wer weiterblättert, wartet nicht auf das vorige Schiff.
   * Fährt die Scheibe gerade, kehrt sie um, wenn es passt; ein Flug durchs Dock wird schneller zu Ende geflogen. Steht das neue
   * Schiff an einem anderen Ort, fliegt die Kamera hinüber. gleich: Halle ist gerade nicht zu sehen
   */
  wechsle(name: string, gleich = false): void {
    if (this.wunsch === name && (this.wechselt || this.schiff?.name === name)) return; this.wunsch = name; eile.an = true; window.clearTimeout(this.spaeter); vorrang(this.dateien(name));
    const f = this.andersRuf; this.anders = new Promise((g) => { this.andersRuf = g; }); f(); this.schiffe.nah = this.nachbarn(name); this.schiffe.melde();
    if (gleich && this.schiff?.name !== name && this.ort.name !== 'dock') this.hub.t = 1;
    if (this.wechselt) { if (this.hebt || (this.hub.ziel === 1 && this.hub.t < 1 && this.schiff?.name === name)) this.umkehren(); if (this.kam.fliegt) this.kam.eile = 2.6; return; }
    void this.wechselweise(gleich);
  }
  private async wechselweise(gleich: boolean): Promise<void> {
    this.wechselt = true; this.pannen = 0;
    try {
      do {
        while (this.wunsch !== this.schiff?.name && !this.zu) {
          try { await this.schritt(this.wunsch, gleich); this.pannen = 0; }
          catch (e) { if (this.zu) return; console.warn('3D-Halle: neuer Versuch,', e); if (++this.pannen > 6 && !(e instanceof Fehlt)) { this.beimBruch?.(); return; } await this.bisAnders(pause(Math.min(5000, 900 * this.pannen))); }
        }
        if (this.kam.fort) this.kam.zurueck(); // es sich anders überlegt, bevor das Schiff verschwunden war
        await this.fahre(0);
      } while ((this.wunsch !== this.schiff?.name || this.hub.t) && !this.zu);
    } finally { this.wechselt = false; eile.an = false; this.schiffe.ordne(); void this.vorladen(); }
  }
  /** Ein Stück des Wechsels; kehrt zurück, sobald das Schiff dasteht oder ein anderes gewünscht wird */
  private async schritt(n: string, gleich: boolean): Promise<void> {
    const wo = ortFuer(n), laedt = this.hole(n); laedt.catch(() => undefined);
    if (wo === 'dock') { if (this.ort.name === 'dock' || (await this.umzug(wo, gleich))) await this.imDock(n, laedt, gleich); return; }
    if (wo === this.ort.name) { this.kam.zurueck(); if (!(await this.fahre(1)) || n !== this.wunsch) return; this.raeume(); } else if (!(await this.umzug(wo, gleich))) return;
    const s = await this.bisAnders(laedt); if (!s || n !== this.wunsch) return;
    this.nimmAuf(s); this.ort.umgib(s); await this.uebersetze(); if (this.blende.ziel) { this.kam.herein(this.kam.ruhig ? 0.01 : wo === 'plattform' ? 3.2 : 2.4); void this.blenden(0); }
  }
  private nimmAuf(s: Schiff): void { this.schiff = s; this.schiffe.zeigt(s.name); this.ort.stelle(s); this.passe(s); s.tuerme?.setze(this.ruestung, true).catch((e) => console.warn('3D-Halle: Turm', e)); }
  /** Schiff aus dem Bild nehmen; es bleibt im Lager, der Rückweg ist frei */
  private raeume(): void { this.schiff?.raus(); if (this.schiff) this.vorig = this.schiff.name; this.schiff = null; this.schiffe.zeigt(''); this.ankerMerk.clear(); if (this.ort.name === 'dock') (this.ort as Dock).raeume(); }
  /**
   * An einen anderen Ort. Abflug sofort, unterwegs kommen die Dateien; erst im Dunst verlässt der alte Ort die Grafikkarte und der neue
   * nimmt seinen Platz ein. Aus dem Dock versinkt nichts: Das Schiff bleibt liegen, bis die Kamera fort ist. false: inzwischen anders entschieden
   */
  private async umzug(wo: OrtName, gleich: boolean): Promise<boolean> {
    const alt = this.ort, ausDock = alt.name === 'dock', unten = ausDock ? null : this.fahre(1).then((ok) => { if (ok && ortFuer(this.wunsch) !== alt.name) this.raeume(); });
    if (!gleich && !this.kam.ruhig) { if (!this.kam.fort) this.beimHub?.('flug'); this.kam.hinaus(wo === 'bucht' ? 1.6 : 1.9); }
    const da = await this.bisAnders(Promise.all([this.machOrt(wo), unten, gleich ? null : this.kam.angekommen()])); if (!da || ortFuer(this.wunsch) !== wo) return false; const o = da[0]; this.ortFertig.add(wo);
    if (gleich) this.blende.t = this.blende.ziel = 1; else await this.blenden(1); if (this.schiff) this.raeume();
    this.umbau = true; // im dichten Dunst: nichts zeichnen, was gerade von der Grafikkarte verschwindet
    try { alt.schlafe(); await o.wecke(); } catch (e) { await alt.wecke(); throw e; } finally { this.umbau = false; }
    this.ort = o; if (wo !== 'dock') { this.hub.t = this.hub.ziel = 1; this.kam.wohin(o.kamera); return true; }
    o.richte(ortFuer(this.wunsch) === 'dock' ? this.wunsch : 'klapperschlange'); this.hub = { t: 0, ziel: 0, tiefe: 0 }; this.kam.huelle = null; this.kam.wohin(o.kamera); o.umgib(null); await this.uebersetze(); this.kam.herein(this.kam.ruhig ? 0.01 : 4.2); void this.blenden(0); return true;
  }
  /** Im Dock: zum Liegeplatz fliegen, dort die leichte Fassung des Schiffs gegen die volle tauschen; die Strahler flammen dabei auf */
  private async imDock(n: string, laedt: Promise<Schiff | null>, gleich: boolean): Promise<void> {
    const d = this.ort as Dock, alt = d.rahmen, ziel = RAHMEN[dockname(n)], umschalten = () => { this.raeume(); d.richte(n); this.kam.huelle = null; this.kam.wohin(d.kamera); }; if (n !== this.wunsch) return; this.kam.zurueck();
    if (alt === ziel) { if (this.schiff) this.raeume(); } else if (gleich) umschalten();
    else {
      const k = this.kam, g = k.grundbild(d.kameraFuer(ziel.name)), a = alt.dock(k.k.position.clone()), von = alt.dock(k.ist.fokus.clone()), e = ziel.dock(g.ort); this.beimHub?.('flug');
      await k.fliege(MathUtils.clamp(3.6 + a.distanceTo(e) / 1500, 4.5, 7), flugbahn(a, e), von, ziel.dock(g.schau), (p) => { d.rahmen.welt(p); }, umschalten);
    }
    const s = await this.bisAnders(laedt); if (!s || n !== this.wunsch) return;
    this.nimmAuf(s); await this.uebersetze(); d.zeig(); if (!gleich) this.beimHub?.('da');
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

  start(): void { if (!this.lauf) { window.setTimeout(() => void this.vorladen(), 1200); this.letzt = performance.now(); const f = (t: number) => { this.lauf = requestAnimationFrame(f); this.takt(t); }; this.lauf = requestAnimationFrame(f); } }
  halt(): void { cancelAnimationFrame(this.lauf); this.lauf = 0; }

  takt(t: number): void {
    if (!this.kam) return; const dt = Math.min(0.1, (t - this.letzt) / 1000); this.letzt = t; this.uhr += dt; this.miss(dt * 1000); this.hebe(dt); this.blendeweiter(dt); this.kam.stelle(dt, this.uhr);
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
    if (h.t !== h.ziel) return; if (vor && !h.t) { this.kam.ruck(); this.beimHub?.('da'); } const f = this.unten; this.unten = null; f?.(true);
  }
  private blendeweiter(dt: number): void { const b = this.blende; b.t += MathUtils.clamp(b.ziel - b.t, -dt / 0.55, dt / 0.4); if (b.t === b.ziel) { const f = this.geblendet; this.geblendet = null; f?.(); } }

  private zeichne(): void {
    const r = this.r, o = this.ort; if (!o.szene.environment || this.umbau) { r.setRenderTarget(this.nach.haupt); r.clear(); this.nach.zeige(1.25, this.uhr, 1); return; } // neuer Ort, noch ohne Schiff: nur Dunst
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
    if (this.wechselt || arbeitet()) { this.probe.length = 0; return; } // geladen wird gerade nebenher: sagt nichts über das Gerät
    this.probe.push(ms); if (this.probe.length < 50) return; const m = [...this.probe].sort((a, b) => a - b)[25]; this.probe.length = 0; this.messung.ms = m;
    if (this.uhr < 2 || this.fest) return; const alt = this.stufe;
    if (alt && m > alt.ms * 0.93) { this.fest = true; this.dpr = alt.dpr; } else if (m > 20 && this.dpr > 1.5) { this.stufe = { ms: m, dpr: this.dpr }; this.dpr = Math.max(1.5, this.dpr * (m > 34 ? 0.72 : 0.86)); } else return;
    gemerkt = this.dpr; this.groesse(this.messung.b, this.messung.h);
  }

  /** Nur das sichtbare Schiff auf der Grafikkarte lassen: Die Seite ist gerade nicht zu sehen */
  entlaste(): void { this.schiffe?.entlaste(); }
  /** für Messungen: Schiffe auf der Grafikkarte, ihr Platz (MB), Zahl der Anfragen und was mehr als einmal geholt wurde */
  get lagerstand() { const a = [...anfragen]; return { karte: this.schiffe?.liegen ?? [], belegt: this.schiffe?.belegt ?? 0, vorgeladen: this.vorgeladen, anfragen: a.reduce((s, [, n]) => s + n, 0), doppelt: a.filter(([, n]) => n > 1).map(([u]) => u) }; }

  weg(): void { this.halt(); this.zu = true; eile.stoert = () => false; window.clearTimeout(this.spaeter); this.unten?.(false); this.andersRuf(); if (this.kam) this.kam.zu = true; this.schiffe?.weg(); this.lager?.weg(); for (const o of this.orte.values()) o.then((q) => q.weg()).catch(() => undefined); for (const a of this.alles) a.dispose(); this.nach.weg(); this.spiegelZiel.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.flaeche.remove(); }
}
