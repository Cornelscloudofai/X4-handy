// Ladestand der Bilder: Ein Spiel beginnt erst, wenn alles da ist, was man gleich sieht. Der Host (minigames/host.ts) eröffnet
// vor dem Start einen Lauf; jedes Bild, das ein Spiel darin anfordert und das noch fehlt, zählt für den Ladebalken. Alles
// Übrige (Bilder für spätere Kämpfe) kommt in eine Warteschlange und lädt erst danach, wenige zugleich.
// Vorher forderte jeder Kampf alle 212 Schiffsbilder (57 MB) auf einmal an, und die zehn nötigen standen mitten in der Schlange.

const state = new WeakMap<HTMLImageElement, 'laden' | 'da' | 'fehlt'>();
const waiting = new WeakMap<HTMLImageElement, (() => void)[]>();
/** Anteil eines Bildes, das gerade ankommt (Bildpakete im Artifact: sonst stünde der Balken still und spränge dann) */
const share = new WeakMap<HTMLImageElement, () => number>();
export function partly(img: HTMLImageElement, f: () => number): void { share.set(img, f); }
let run: Set<HTMLImageElement> | null = null;
/** Bilder, die erst mitten im Spiel zum ersten Mal gebraucht wurden (für Prüfungen: soll leer bleiben) */
export const late: string[] = [];

function settle(img: HTMLImageElement, s: 'da' | 'fehlt'): void {
  state.set(img, s);
  const w = waiting.get(img) ?? [];
  waiting.delete(img);
  for (const f of w) f();
}

// ---- Entpackte Fassungen ----
// Der Browser entpackt ein Bild erst, wenn es gezeichnet wird (20 ms und mehr je Schiff, auf dem Handy deutlich länger), und
// wirft das Ergebnis wieder weg, sobald sein kleiner Zwischenspeicher voll ist oder das Bild in anderer Größe erscheint. Im
// Spiel war das jedes Mal ein kurzer Hänger: beim Gesicht eines Funkspruchs, beim ersten Schiff einer Art, bei einer
// Kamerafahrt. Solange ein Spiel läuft, halten wir seine Bilder deshalb selbst entpackt bereit (volle Auflösung); der
// Ladebalken wartet darauf, und drawImage nimmt die entpackte Fassung.
const fest = new Map<HTMLImageElement, ImageBitmap | null>();
/** in diesem Start gebraucht: der Rest wird danach frei */
const used = new Set<HTMLImageElement>();
const rohe = new WeakMap<HTMLImageElement, Blob>();
/** Rohdaten des Bildes sind schon da (Claude-Artifact): Dann muss es zum Entpacken niemand noch einmal holen */
export function keepBlob(img: HTMLImageElement, b: Blob): void { rohe.set(img, b); }
/** Bilder, die mitten im Spiel unentpackt gezeichnet wurden: je ein kurzer Hänger (für Prüfungen, soll leer bleiben) */
export const cold: string[] = [];
const seen = new WeakSet<HTMLImageElement>();
/** läuft gerade ein Spiel? */
let live = false;
let drop: ReturnType<typeof setTimeout> | undefined;

/** Aus den Rohdaten entpackt der Browser nebenher; direkt aus dem Bild stünde so lange alles still (daher nur als Ersatz) */
async function unpack(img: HTMLImageElement): Promise<ImageBitmap> {
  if (img.src.startsWith('data:')) return createImageBitmap(img);
  try {
    return await createImageBitmap(rohe.get(img) ?? await fetch(img.src, { cache: 'force-cache' }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }));
  } catch { return createImageBitmap(img); }
}
function hold(img: HTMLImageElement): void {
  if (fest.has(img)) return;
  if (typeof createImageBitmap === 'undefined') { settle(img, 'da'); return; }
  fest.set(img, null);
  if (run) { state.set(img, 'laden'); run.add(img); share.set(img, () => 0.9); }
  unpack(img).then((b) => { if (fest.has(img)) fest.set(img, b); else b.close(); }, () => undefined).finally(() => settle(img, 'da'));
}
function free(keep?: Set<HTMLImageElement>): void {
  for (const [i, b] of fest) if (!keep?.has(i)) { b?.close(); fest.delete(i); }
}
/** Bild fertig zum Zeichnen? Wenn nicht, wird es ab jetzt gebraucht (und der Ladebalken wartet darauf) */
export function ready(img: HTMLImageElement): boolean {
  if (!img.complete || !img.naturalWidth) { want(img); return false; }
  if (!live) return true;
  if (run) used.add(img);
  hold(img);
  return !run || state.get(img) !== 'laden';
}
if (typeof CanvasRenderingContext2D !== 'undefined') {
  const P = CanvasRenderingContext2D.prototype, draw = P.drawImage;
  P.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]): void {
    if (live && a[0] instanceof HTMLImageElement) {
      const i = a[0], b = fest.get(i);
      if (b) a[0] = b;
      else if (!run && !seen.has(i) && i.naturalWidth > 256) { seen.add(i); if (cold.length < 100) cold.push(i.currentSrc || i.src); }
    }
    draw.apply(this, a as Parameters<typeof draw>);
  } as typeof draw;
}

/** Neues Bild anmelden, bevor seine Adresse gesetzt wird */
export function track(img: HTMLImageElement): HTMLImageElement {
  state.set(img, 'laden');
  img.addEventListener('load', () => { if (run?.has(img)) { used.add(img); hold(img); } else settle(img, 'da'); });
  img.addEventListener('error', () => settle(img, 'fehlt'));
  return img;
}

/** Dieses Bild wird jetzt gebraucht und ist noch nicht da */
export function want(img: HTMLImageElement): void {
  if (state.get(img) !== 'laden') return;
  if (run) run.add(img); else if (late.length < 200 && !late.includes(img.currentSrc || img.src)) late.push(img.currentSrc || img.src);
}

export function begin(): void { clearTimeout(drop); run = new Set(); used.clear(); late.length = cold.length = 0; live = true; }
export function finish(): void { run = null; free(used); pump(); }
/** Spiel zu: entpackte Bilder nach einer Weile freigeben (wer gleich noch einmal fliegt, wartet nicht noch einmal) */
export function release(): void { run = null; live = still = false; clearTimeout(drop); drop = setTimeout(() => free(), 20000); pump(); }
export const loading = (): boolean => !!run;
/** fertige und angeforderte Bilder des laufenden Starts (done auch mit Bruchteilen, ein Bild zählt erst fertig als ganzes) */
export function progress(): { done: number; all: number } {
  let done = 0;
  for (const i of run ?? []) done += state.get(i) !== 'laden' ? 1 : Math.min(0.9, share.get(i)?.() ?? 0);
  return { done, all: run?.size ?? 0 };
}

const queue: (() => HTMLImageElement | null)[] = [];
let busy = 0, still = false;
/** Bis das Spiel zu ist, nichts mehr nebenher laden (der Anfang des Spiels braucht sonst keine Bilder) */
export function hush(): void { still = true; }
/** Später laden: höchstens vier zugleich, und nie, solange ein Spiel auf seine Bilder wartet; first: vor allem, was schon wartet */
export function later(jobs: (() => HTMLImageElement | null)[], first = false): void { if (first) queue.unshift(...jobs); else queue.push(...jobs); pump(); }
function pump(): void {
  while (!run && !still && busy < 4 && queue.length) {
    const img = queue.shift()!();
    if (!img || state.get(img) !== 'laden') continue;
    busy++;
    waiting.set(img, [...(waiting.get(img) ?? []), () => { busy--; pump(); }]);
  }
}
