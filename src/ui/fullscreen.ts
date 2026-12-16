// Vollbild: blendet Browserleiste, Tabs und (am PC) die Taskleiste aus. Browser erlauben das Einschalten nur nach einer
// Berührung oder Taste – ist es gewünscht, schaltet das erste Tippen nach dem Laden es ein. Das iPhone kennt kein
// Vollbild für Webseiten: dort startet das Spiel vom Home-Bildschirm aus randlos (Web-App).

const KEY = 'x4-sektorbau-vollbild';
type Doc = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type El = HTMLElement & { webkitRequestFullscreen?: (o?: FullscreenOptions) => Promise<void> };

export function fullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const d = document as Doc;
  return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled);
}

export function isFullscreen(): boolean {
  const d = document as Doc;
  return !!(d.fullscreenElement || d.webkitFullscreenElement);
}

/** Läuft als Web-App vom Home-Bildschirm (dann ohne Browserleiste) */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Vollbild gewünscht (Standard: ja) */
export function fullscreenWanted(): boolean {
  try { return localStorage.getItem(KEY) !== '0'; } catch { return true; }
}

function setWanted(on: boolean): void {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* egal */ }
}

export async function enterFullscreen(): Promise<void> {
  if (!fullscreenSupported() || isFullscreen()) return;
  const el = document.documentElement as El;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else await el.webkitRequestFullscreen?.();
  } catch { /* abgelehnt (z. B. ohne Berührung) – beim nächsten Mal */ }
}

export async function exitFullscreen(): Promise<void> {
  if (!isFullscreen()) return;
  const d = document as Doc;
  try { if (d.exitFullscreen) await d.exitFullscreen(); else await d.webkitExitFullscreen?.(); } catch { /* egal */ }
}

/** Schalter in den Einstellungen: merkt den Wunsch und schaltet sofort (der Knopfdruck zählt als Berührung) */
export function toggleFullscreen(): void {
  const on = !isFullscreen();
  setWanted(on);
  void (on ? enterFullscreen() : exitFullscreen());
}

/** Beim Start: erstes Tippen schaltet Vollbild ein, wenn gewünscht; onChange bei jedem Wechsel (Anzeige auffrischen) */
export function initFullscreen(onChange: () => void): void {
  if (!fullscreenSupported()) return;
  // automatisierte Browserprüfungen: kein Vollbild (würde die feste Fenstergröße ändern)
  const auto = navigator.webdriver;
  const first = () => {
    window.removeEventListener('pointerup', first, true);
    window.removeEventListener('keyup', first, true);
    if (fullscreenWanted() && !auto) void enterFullscreen();
  };
  window.addEventListener('pointerup', first, true);
  window.addEventListener('keyup', first, true);
  document.addEventListener('fullscreenchange', onChange);
  document.addEventListener('webkitfullscreenchange', onChange);
}
