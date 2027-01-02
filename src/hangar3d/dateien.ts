// Dateien der 3D-Halle. Jede wird höchstens einmal geholt und bleibt danach gepackt im Arbeitsspeicher, auch wenn die Halle
// zwischendurch abgebaut wird. Setzt die Verbindung aus, wird weiter versucht, statt gleich aufzugeben.
import { pause } from './ruhe';

/** gepackte Bytes; nur wenn der Browser das Holen verbietet, ein fertiges Bild */
export type Quelle = Blob | HTMLImageElement;
interface Datei { da: Quelle | null; holt: Promise<Quelle> | null; halt: AbortController | null; leise: boolean; geladen: number; gross: number }

const dateien = new Map<string, Datei>();
/** so lange darf gar nichts ankommen, dann wird neu angefragt; Pausen zwischen den Versuchen */
const STILLSTAND = 12_000, PAUSEN = [400, 1200, 2500, 4000];
/** angenommene Größe, solange der Server keine nennt */
const SCHAETZUNG = 1_300_000;
/** Warten wir gerade auf eine Verbindung, die aussetzt? */
export const netz = { stockt: false };
/** Wie viele Anfragen wirklich hinausgingen (Messungen) */
export const anfragen = new Map<string, number>();

/** Der Browser lässt fetch() für Bilder nicht zu (Sicherheitsregeln der umgebenden Seite): dann über das Bildelement */
let nurElement = false;
/** Die Datei gibt es auf dem Server nicht: Warten hilft nicht */
export class Fehlt extends Error {}

const nimm = (url: string): Datei => { let d = dateien.get(url); if (!d) dateien.set(url, (d = { da: null, holt: null, halt: null, leise: true, geladen: 0, gross: 0 })); return d; };

/** Datei holen oder aus dem Speicher nehmen. leise: im Hintergrund; darf von vorrang() unterbrochen werden und gibt beim ersten Fehler auf */
export function hole(url: string, leise = false): Promise<Quelle> {
  const d = nimm(url); if (d.da) return Promise.resolve(d.da); if (!leise) d.leise = false; if (d.holt) return d.holt;
  d.leise = leise; const p: Promise<Quelle> = (d.holt = ziehe(url, d).finally(() => { if (d.holt === p) { d.holt = null; d.halt = null; } })); return p;
}

async function ziehe(url: string, d: Datei): Promise<Quelle> {
  for (let n = 0; ; n++) {
    try { const q = await einmal(url, d); d.da = q; netz.stockt = false; return q; }
    catch (e) {
      if (d.leise || (e instanceof Fehlt && n >= 2)) throw e;
      if (n) netz.stockt = true; await Promise.race([pause(PAUSEN[Math.min(n, PAUSEN.length - 1)]), wiederda()]);
    }
  }
}
/** Der Browser meldet die Verbindung zurück: sofort weiter */
const wiederda = () => new Promise<void>((f) => { if (typeof window !== 'undefined') window.addEventListener('online', () => f(), { once: true }); });

async function einmal(url: string, d: Datei): Promise<Quelle> {
  const istBild = !/\.(bin|wasm)(\?|$)/.test(url) && typeof Image !== 'undefined'; if (nurElement && istBild) return alsElement(url, d);
  const halt = (d.halt = new AbortController()); let uhr = setTimeout(() => halt.abort(), STILLSTAND); d.geladen = 0; anfragen.set(url, (anfragen.get(url) ?? 0) + 1);
  try {
    const r = await fetch(url, { signal: halt.signal, priority: d.leise ? 'low' : 'high' }); if (r.status === 404 || r.status === 410) throw new Fehlt(`Datei fehlt: ${url}`); if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
    d.gross = Number(r.headers.get('content-length')) || 0; if (d.leise) { clearTimeout(uhr); uhr = setTimeout(() => halt.abort(), STILLSTAND * 8); const b = await r.blob(); d.gross = d.geladen = b.size; return b; } // niemand sieht zu: am Stück, das stört am wenigsten
    const teile: BlobPart[] = [], leser = r.body.getReader();
    for (;;) { const { done, value } = await leser.read(); if (done) break; teile.push(value as Uint8Array<ArrayBuffer>); d.geladen += value.length; clearTimeout(uhr); uhr = setTimeout(() => halt.abort(), STILLSTAND); }
    d.gross = d.geladen; return new Blob(teile, { type: r.headers.get('content-type') ?? '' });
  } catch (e) {
    if (istBild && e instanceof TypeError && !halt.signal.aborted) { const i = await alsElement(url, d).catch(() => null); if (i) { nurElement = true; return i; } }
    throw e;
  } finally { clearTimeout(uhr); }
}

async function alsElement(url: string, d: Datei): Promise<Quelle> { const i = new Image(); i.decoding = 'async'; i.src = url; await i.decode(); d.gross = d.geladen = SCHAETZUNG; return i; }

/** Der Spieler wartet auf diese Dateien: Was sonst im Hintergrund lädt, macht ihnen die Leitung frei */
export function vorrang(urls: readonly string[]): void {
  for (const [url, d] of dateien) if (d.holt && d.leise && !urls.includes(url)) { d.holt = null; d.halt?.abort(); d.halt = null; d.geladen = 0; }
}
export const liegtBereit = (urls: readonly string[]): boolean => urls.every((u) => !!dateien.get(u)?.da);
/** Anteil von 0 bis 1, nach Größe gewichtet */
export function fortschritt(urls: readonly string[]): number {
  let ist = 0, soll = 0; for (const u of urls) { const d = dateien.get(u), g = d?.gross || Math.max(SCHAETZUNG, (d?.geladen ?? 0) * 1.1); soll += g; ist += d?.da ? g : Math.min(d?.geladen ?? 0, g); } return soll ? ist / soll : 1;
}
/** Im Hintergrund holen, zwei Dateien zugleich. false: unterbrochen */
export async function holeLeise(urls: readonly string[], weiter: () => boolean): Promise<boolean> {
  const offen = urls.filter((u) => !dateien.get(u)?.da), eins = async () => { for (let u = offen.shift(); u && weiter(); u = offen.shift()) await hole(u, true); };
  await Promise.all([eins(), eins()]); return weiter();
}
