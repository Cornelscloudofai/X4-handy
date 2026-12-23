/**
 * Funksprüche während des Schweren Gefechts: wie viel davon im Bild steht. Klein ist die Voreinstellung (eine schmale Zeile am
 * Rand, die durchsichtiger wird, sobald etwas darunter fliegt); nachlesen lässt sich alles im Pausenmenü.
 */
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export type FunkMode = 'gross' | 'klein' | 'wichtig';
export const FUNK: Record<FunkMode, { name: string; text: string }> = {
  gross: { name: 'Groß', text: 'mit Porträt, wie im Vorspann' },
  klein: { name: 'Klein', text: 'schmale Zeile am Rand, weicht dem Gefecht aus' },
  wichtig: { name: 'Nur Wichtiges', text: 'Warnungen und der Gegner, der Rest steht hier' },
};
const KEY = 'x4-sektorbau-funk';
export function funkMode(): FunkMode { try { const q = globalThis.localStorage?.getItem(KEY); return q && q in FUNK ? (q as FunkMode) : 'klein'; } catch { return 'klein'; } }
export function setFunkMode(m: FunkMode): void { try { globalThis.localStorage?.setItem(KEY, m); } catch { /* Speicher nicht verfügbar */ } }

export interface FunkLine { who: string; text: string; color: string }
/** Abschnitt im Pausenmenü: Einstellung und die letzten Meldungen */
export function funkPanel(log: FunkLine[]): string {
  const cur = funkMode();
  return `<div class="mg-funk"><small class="eyebrow">Funk im Gefecht</small><div class="segment">${(Object.keys(FUNK) as FunkMode[]).map((m) => `<button class="${m === cur ? 'on' : ''}" data-mg="funk" data-m="${m}" aria-pressed="${m === cur}">${FUNK[m].name}</button>`).join('')}</div><p class="small muted">${FUNK[cur].text}</p>
    ${log.length ? `<div class="mg-funklog">${log.slice(-6).reverse().map((l) => `<p><b style="color:${l.color}">${esc(l.who)}</b> ${esc(l.text)}</p>`).join('')}</div>` : ''}</div>`;
}
