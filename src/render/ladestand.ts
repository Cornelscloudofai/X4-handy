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
  for (const f of waiting.get(img) ?? []) f();
  waiting.delete(img);
}

/** Neues Bild anmelden, bevor seine Adresse gesetzt wird */
export function track(img: HTMLImageElement): HTMLImageElement {
  state.set(img, 'laden');
  // im Lauf gleich entschlüsseln: sonst ruckt das erste Zeichnen
  img.addEventListener('load', () => { if (run?.has(img) && img.decode) img.decode().then(() => settle(img, 'da'), () => settle(img, 'da')); else settle(img, 'da'); });
  img.addEventListener('error', () => settle(img, 'fehlt'));
  return img;
}

/** Dieses Bild wird jetzt gebraucht und ist noch nicht da */
export function want(img: HTMLImageElement): void {
  if (state.get(img) !== 'laden') return;
  if (run) run.add(img); else if (late.length < 200 && !late.includes(img.currentSrc || img.src)) late.push(img.currentSrc || img.src);
}

export function begin(): void { run = new Set(); late.length = 0; }
export function finish(): void { run = null; pump(); }
export const loading = (): boolean => !!run;
/** fertige und angeforderte Bilder des laufenden Starts (done auch mit Bruchteilen, ein Bild zählt erst fertig als ganzes) */
export function progress(): { done: number; all: number } {
  let done = 0;
  for (const i of run ?? []) done += state.get(i) !== 'laden' ? 1 : Math.min(0.9, share.get(i)?.() ?? 0);
  return { done, all: run?.size ?? 0 };
}

const queue: (() => HTMLImageElement | null)[] = [];
let busy = 0;
/** Später laden: höchstens vier zugleich, und nie, solange ein Spiel auf seine Bilder wartet; first: vor allem, was schon wartet */
export function later(jobs: (() => HTMLImageElement | null)[], first = false): void { if (first) queue.unshift(...jobs); else queue.push(...jobs); pump(); }
function pump(): void {
  while (!run && busy < 4 && queue.length) {
    const img = queue.shift()!();
    if (!img || state.get(img) !== 'laden') continue;
    busy++;
    waiting.set(img, [...(waiting.get(img) ?? []), () => { busy--; pump(); }]);
  }
}
