// Schiffslager: Was einmal geladen war, bleibt. Zusammengebaute Schiffe liegen im Arbeitsspeicher, die zuletzt gezeigten und die
// Nachbarn in der Schiffsleiste auch auf der Grafikkarte. Wird es dort eng, geht zuerst, was am längsten nicht zu sehen war.
import type { WebGLRenderer } from 'three';
import { lege, nimmWeg } from './laden';
import { schiffsgewicht, type Schiff } from './schiff';

/** So viel dürfen Schiffe auf der Grafikkarte belegen (MB): drei Jäger oder der Raptor, der allein schon so viel braucht */
export const GRENZE = 620;
interface Platz { s: Schiff; /** so viele Bilder liegen schon */ zahl: number; zuletzt: number }

export class Schiffslager {
  private da = new Map<string, Promise<Schiff>>(); private fertig = new Map<string, Schiff>(); private karte = new Map<string, Platz>();
  private reihe: Promise<unknown> = Promise.resolve(); private z = 0; private ruf: () => void = () => undefined; private neu!: Promise<void>;
  /** Schiff, das gerade zu sehen ist: bleibt auf jeden Fall liegen. nah: das vorige Schiff und die Nachbarn, die möglichst bleiben */
  fest = ''; nah: readonly string[] = [];
  /** sichtbares Schiff wechseln; das alte gilt als eben erst benutzt */
  zeigt(name: string): void { for (const n of [this.fest, name]) { const p = this.karte.get(n); if (p) p.zuletzt = ++this.z; } this.fest = name; this.melde(); }

  constructor(private r: WebGLRenderer, private baue: (name: string) => Promise<Schiff>) { this.melde(); }

  /** Etwas hat sich geändert (Schiff fort, anderes gewünscht): Wartende sehen noch einmal nach */
  melde(): void { const f = this.ruf; this.neu = new Promise((g) => { this.ruf = g; }); f(); }
  /** liegt vollständig auf der Grafikkarte */
  liegt(name: string): boolean { const p = this.karte.get(name); return !!p && p.zahl === p.s.bilder.length; }
  /** Anteil der Bilder, die schon auf der Grafikkarte liegen */
  anteil(name: string): number { const p = this.karte.get(name); return p ? p.zahl / p.s.bilder.length : 0; }
  get belegt(): number { let m = 0; for (const p of this.karte.values()) m += schiffsgewicht(p.s.name); return m; }
  get liegen(): string[] { return [...this.karte.keys()].filter((n) => this.liegt(n)); }

  private bau(name: string): Promise<Schiff> { let p = this.da.get(name); if (!p) { this.da.set(name, (p = this.baue(name).then((s) => { this.fertig.set(name, s); return s; }))); p.catch(() => this.da.delete(name)); } return p; }

  /** Schiff bis auf die Grafikkarte bringen. gilt: noch gewünscht? leise: nur, wenn dafür kein Nachbar weichen muss. null: überholt oder kein Platz */
  async hole(name: string, gilt: () => boolean, leise = false): Promise<Schiff | null> {
    const s = await this.bau(name); if (!gilt()) return null; const vorher = this.reihe; let frei!: () => void; this.reihe = new Promise<void>((f) => { frei = f; }); await vorher;
    try {
      while (!this.mach(name, leise)) { if (leise || !gilt()) return null; await this.neu; } // der Raptor passt erst, wenn das vorige Schiff aus dem Bild ist
      if (!gilt()) return null; const p = this.karte.get(name) ?? { s, zahl: 0, zuletzt: 0 }; this.karte.set(name, p); p.zuletzt = ++this.z;
      await lege(this.r, s.bilder.slice(p.zahl), gilt, () => { p.zahl++; }); return this.liegt(name) && gilt() ? s : null;
    } finally { frei(); }
  }
  /** Platz schaffen; false, solange das sichtbare Schiff im Weg ist */
  private mach(name: string, leise: boolean): boolean {
    const soll = this.karte.has(name) ? 0 : schiffsgewicht(name), opfer = [...this.karte.values()].filter((p) => p.s.name !== this.fest && p.s.name !== name && !(leise && this.nah.includes(p.s.name))).sort((a, b) => +this.nah.includes(a.s.name) - +this.nah.includes(b.s.name) || a.zuletzt - b.zuletzt);
    while (this.belegt + soll > GRENZE) { const p = opfer.shift(); if (!p) return false; this.raeume(p); } return true;
  }
  private raeume(p: Platz): void { p.s.raus(); for (const t of p.s.bilder) nimmWeg(t); this.karte.delete(p.s.name); }

  /** alles außer dem sichtbaren Schiff von der Grafikkarte nehmen (Speicher knapp, Fenster im Hintergrund) */
  entlaste(): void { for (const p of [...this.karte.values()]) if (p.s.name !== this.fest) this.raeume(p); }
  /** überholte Schiffe, die schon Türme tragen, wieder abrüsten */
  ordne(): void { for (const [n, s] of this.fertig) if (n !== this.fest && s.tuerme) s.raus(); }
  weg(): void { for (const p of this.da.values()) p.then((s) => s.weg()).catch(() => undefined); this.da.clear(); this.fertig.clear(); this.karte.clear(); }
}
