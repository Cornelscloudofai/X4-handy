// Bildpakete im Claude-Artifact (höchstens 511 Dateien je Version): Kampfbilder wie „hive-…“ oder „asteroid-…“ liegen dort
// zu wenigen Paketen zusammengefasst (scripts/artifact-pack.mjs), die Seite bringt das Verzeichnis mit: Dateiname →
// [Paket, Anfang, Länge]. Jedes Bild wird byte-genau herausgeschnitten, also unverändert gezeigt. Ohne Verzeichnis (Netlify,
// App, Tests) lädt jedes Bild wie gewohnt als eigene Datei.
type Entry = [pack: string, at: number, len: number];
const PACKS = (globalThis as { __IMG_PACKS?: Record<string, Entry> }).__IMG_PACKS;
const TYPE: Record<string, string> = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
const packs = new Map<string, Promise<ArrayBuffer>>();
const left = new Map<string, number>();
const blobs = new Map<string, Promise<string>>();
if (PACKS) for (const [p] of Object.values(PACKS)) left.set(p, (left.get(p) ?? 0) + 1);

const fileOf = (url: string): string => url.split('/').pop() ?? '';

/** Bild aus dem Paket als eigene Adresse (einmal je Bild) */
function blobUrl(file: string): Promise<string> {
  let b = blobs.get(file);
  if (!b) {
    const [pack, at, len] = PACKS![file];
    let p = packs.get(pack);
    if (!p) {
      p = fetch(pack).then((r) => { if (!r.ok) throw new Error(`${pack}: ${r.status}`); return r.arrayBuffer(); });
      packs.set(pack, p);
    }
    b = p.then((all) => {
      const url = URL.createObjectURL(new Blob([all.slice(at, at + len)], { type: TYPE[file.split('.').pop()!] ?? 'image/webp' }));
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
  const f = fileOf(url);
  if (!PACKS?.[f]) { img.src = url; return; }
  blobUrl(f).then((u) => { img.src = u; }, () => { img.src = url; });
}

// Bilder im Seitentext (<img src>) kennen das Paket nicht: Schlägt eines fehl, das im Paket liegt, bekommt es seine Adresse
if (PACKS && typeof document !== 'undefined') {
  document.addEventListener('error', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLImageElement) || t.dataset.pack) return;
    if (!PACKS[fileOf(t.getAttribute('src') ?? '')]) return;
    t.dataset.pack = '1';
    setImgSrc(t, t.getAttribute('src')!);
  }, true);
}
