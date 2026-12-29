// Bildpakete im Claude-Artifact (höchstens 511 Dateien je Version): Kampfbilder wie „hive-…“ oder „asteroid-…“ liegen dort
// zu wenigen Paketen zusammengefasst (scripts/artifact-pack.mjs), die Seite bringt das Verzeichnis mit: Dateiname →
// [Paket, Anfang, Länge]. Jedes Bild wird byte-genau herausgeschnitten, also unverändert gezeigt. Ohne Verzeichnis (Netlify,
// App, Tests) lädt jedes Bild wie gewohnt als eigene Datei.
import { keepBlob, partly, track } from './ladestand';

type Entry = [pack: string, at: number, len: number];
const PACKS = (globalThis as { __IMG_PACKS?: Record<string, Entry> }).__IMG_PACKS;
const TYPE: Record<string, string> = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
const packs = new Map<string, Promise<ArrayBuffer>>();
const left = new Map<string, number>();
const blobs = new Map<string, Promise<string>>();
const raw = new Map<string, Blob>();
const ready = new Map<string, string>();
if (PACKS) for (const [p] of Object.values(PACKS)) left.set(p, (left.get(p) ?? 0) + 1);

/** Größe je Paket und was davon schon da ist */
const size = new Map<string, number>(), got = new Map<string, number>();
if (PACKS) for (const [p, at, len] of Object.values(PACKS)) size.set(p, Math.max(size.get(p) ?? 0, at + len));

/** Paket lesen und dabei mitzählen, damit der Ladebalken stetig läuft */
async function read(r: Response, pack: string): Promise<ArrayBuffer> {
  const all = size.get(pack) ?? 0, rd = r.body?.getReader();
  if (!rd || !all) return r.arrayBuffer();
  const parts: Uint8Array[] = [];
  let n = 0;
  for (let q = await rd.read(); !q.done; q = await rd.read()) { parts.push(q.value); n += q.value.length; got.set(pack, Math.min(1, n / all)); }
  const out = new Uint8Array(n);
  n = 0;
  for (const p of parts) { out.set(p, n); n += p.length; }
  return out.buffer;
}

const fileOf = (url: string): string => url.split('/').pop() ?? '';

/** Bild aus dem Paket als eigene Adresse (einmal je Bild) */
function blobUrl(file: string): Promise<string> {
  let b = blobs.get(file);
  if (!b) {
    const [pack, at, len] = PACKS![file];
    let p = packs.get(pack);
    if (!p) {
      p = fetch(pack).then((r) => { if (!r.ok) throw new Error(`${pack}: ${r.status}`); return read(r, pack); });
      packs.set(pack, p);
    }
    b = p.then((all) => {
      const part = new Blob([all.slice(at, at + len)], { type: TYPE[file.split('.').pop()!] ?? 'image/webp' }), url = URL.createObjectURL(part);
      raw.set(file, part);
      ready.set(file, url);
      // alle Bilder entnommen: Paket freigeben
      const n = (left.get(pack) ?? 1) - 1;
      left.set(pack, n);
      if (n <= 0) packs.delete(pack);
      return url;
    });
    // Fehlschlag (Netz weg): beim nächsten Mal erneut versuchen
    b.catch(() => { blobs.delete(file); packs.delete(pack); });
    blobs.set(file, b);
  }
  return b;
}

/** Bild laden: aus dem Paket (Artifact) oder als eigene Datei */
export function setImgSrc(img: HTMLImageElement, url: string): void {
  track(img);
  const f = fileOf(url);
  if (!PACKS) { img.src = url; return; }
  if (!PACKS[f]) {
    // im Artifact auch einzelne Dateien selbst holen: Aus den Rohdaten lässt sich das Bild nebenher entpacken (ladestand.ts)
    fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
      .then((b) => { keepBlob(img, b); img.src = URL.createObjectURL(b); }).catch(() => { img.src = url; });
    return;
  }
  partly(img, () => got.get(PACKS[f][0]) ?? 0);
  blobUrl(f).then((u) => { const b = raw.get(f); if (b) keepBlob(img, b); img.src = u; }, () => { img.src = url; });
}

/** Adresse fürs Einsetzen in den Seitentext: aus dem Paket, sobald das Bild einmal entnommen ist, sonst die Datei */
export const packedUrl = (url: string): string => (PACKS ? ready.get(fileOf(url)) ?? url : url);

// Bilder im Seitentext (<img src>), die noch nicht entnommen sind, fragen erst die Einzeldatei an. Die gibt es im Artifact nicht:
// Dann kommt das Bild aus dem Paket. Bis dahin bleibt der Platz leer statt ein „kaputtes Bild“ zu zeigen
if (PACKS && typeof document !== 'undefined') {
  document.addEventListener('error', (e) => {
    const t = e.target, f = t instanceof HTMLImageElement ? fileOf(t.getAttribute('src') ?? '') : '';
    if (!(t instanceof HTMLImageElement) || !PACKS[f]) return;
    t.style.visibility = 'hidden';
    t.addEventListener('load', () => { t.style.visibility = ''; }, { once: true });
    // die Oberfläche kann die Seite inzwischen neu aufgebaut haben: nur ersetzen, wenn noch dasselbe Bild gemeint ist
    blobUrl(f).then((u) => { if (fileOf(t.getAttribute('src') ?? '') === f) t.src = u; }, () => undefined);
  }, true);
}
