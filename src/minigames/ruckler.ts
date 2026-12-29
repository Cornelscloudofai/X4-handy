// Ruckler-Bericht: schreibt im laufenden Spiel jedes Bild mit, das deutlich länger braucht als die übrigen, und wohin die Zeit ging
// (Logik, Zeichnen, sonst = Browser und Grafikchip). Kurze Hänger zeigen sich oft nur auf dem Handy, nicht im Testbrowser. Der Bericht
// bleibt auf dem Gerät, bis man ihn in der Pause selbst kopiert.

interface Ruckler { bei: number; ms: number; logik: number; malen: number; wo: string; warum: string }
const MAX = 80;
let liste: Ruckler[] = [], bilder = 0, mittel = 16, start = 0, melder: PerformanceObserver | null = null;
interface LangesBild extends PerformanceEntry { scripts?: { duration: number; sourceFunctionName?: string; invoker?: string; sourceURL?: string }[]; styleAndLayoutStart?: number }

/** neuer Lauf: von vorn zählen; wo der Browser es kann, die langen Skripte dazuschreiben lassen */
export function rucklerStart(now: number): void {
  liste = []; bilder = 0; start = now;
  if (melder || typeof PerformanceObserver === 'undefined' || !PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) return;
  try {
    melder = new PerformanceObserver((l) => {
      for (const e of l.getEntries() as LangesBild[]) {
        const q = liste.find((r) => !r.warum && r.bei > e.startTime - 5 && r.bei - r.ms < e.startTime + e.duration);
        if (q) q.warum = (e.scripts ?? []).filter((s) => s.duration > 4).sort((a, b) => b.duration - a.duration).slice(0, 3).map((s) => `${s.sourceFunctionName || s.invoker || '?'} ${Math.round(s.duration)}`).join(', ') || 'kein Skript';
      }
    });
    melder.observe({ type: 'long-animation-frame', buffered: false });
  } catch { melder = null; }
}
/** je Bild im laufenden Spiel: Abstand zum letzten Bild, Zeit für Logik und Zeichnen, Stelle im Spiel */
export function rucklerBild(now: number, ms: number, logik: number, malen: number, wo: () => string): void {
  bilder++;
  // nach dem Wegwischen der App oder einer Sperre ist die Lücke kein Ruckler
  if (bilder > 30 && ms > 28 && ms > mittel * 2.4 && ms < 3000) { liste.push({ bei: now, ms, logik, malen, wo: wo(), warum: '' }); if (liste.length > MAX) liste.shift(); }
  if (ms < 100) mittel += (ms - mittel) * 0.03;
}
export const rucklerZahl = (): number => liste.length;
const zeit = (ms: number): string => { const s = Math.max(0, Math.round((ms - start) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export function rucklerText(kopf: string): string {
  const v = /Chrome\/(\d+)/.exec(typeof navigator === 'undefined' ? '' : navigator.userAgent)?.[1] ?? '?';
  return [`Ruckler-Bericht · ${kopf} · Chrome ${v} · ${bilder} Bilder, im Mittel ${mittel.toFixed(1)} ms · ${liste.length} Ruckler`,
    ...liste.map((r) => `${zeit(r.bei)} · ${Math.round(r.ms)} ms (Logik ${Math.round(r.logik)}, Zeichnen ${Math.round(r.malen)}, sonst ${Math.max(0, Math.round(r.ms - r.logik - r.malen))}) · ${r.wo}${r.warum ? ` · ${r.warum}` : ''}`)].join('\n');
}
