// Bedienfeld „Kamera und Lenkung“: dieselben Regler in den Einstellungen und im Pause-Menü des Einsatzes. Alles wirkt
// sofort (das Spiel liest die Werte in jedem Bild) und wird gemerkt.
import { camSettings, setCamSettings, type CamSettings } from './camSettings';

type Ctrl = 'eins' | 'zwei' | 'lenk';

const pct = (v: number) => `${Math.round(v * 100)} %`;

function slider(key: keyof CamSettings, title: string, sub: string, min: number, max: number, left: string, right: string, show: (v: number) => string): string {
  const v = camSettings()[key] as number;
  return `<div class="row cam-row"><div class="grow"><div class="title" style="font-weight:500">${title} <span class="num muted" data-cam-val="${key}">${show(v)}</span></div>
    <div class="sub">${sub}</div>
    <div class="range-row"><span class="small muted">${left}</span><input type="range" min="${min * 100}" max="${max * 100}" step="1" value="${Math.round(v * 100)}" data-cam="${key}" aria-label="${title}"><span class="small muted">${right}</span></div></div></div>`;
}

function toggle(key: keyof CamSettings, title: string, sub: string): string {
  const on = !!camSettings()[key];
  return `<div class="row cam-row"><div class="grow"><div class="title" style="font-weight:500">${title}</div><div class="sub wrap">${sub}</div></div>
    <div class="toggle"><button class="plain ${on ? 'on' : ''}" data-cam-toggle="${key}">${on ? 'An' : 'Aus'}</button></div></div>`;
}

/** Bedienfeld für die gewählte Steuerung (Lenkrad: alles; sonst nur „Blick nach vorn“) */
export function camPanelHtml(ctrl: Ctrl): string {
  const c = camSettings(), lenk = ctrl === 'lenk', rot = lenk && c.rotate;
  const rows: string[] = [];
  if (lenk) {
    rows.push(toggle('rotate', 'Kamera dreht mit', 'Dein Schiff zeigt immer nach oben, die Welt dreht sich beim Lenken um dich (Radar ebenso). Nicht im Hive.'));
    if (rot) {
      rows.push(slider('lag', 'Nachlauf der Drehung', 'Wie weich die Welt der Lenkung hinterherzieht', 0, 1, 'straff', 'weich', pct));
      rows.push(toggle('vignette', 'Komfort-Abdunkelung', 'Bei schnellen Drehungen wird der Bildrand kurz dunkler – weniger Bewegung im Augenwinkel, hilft gegen Übelkeit'));
    }
    rows.push(slider('lenkDead', 'Ruhezone in der Mitte', 'So weit lässt sich der Daumen aus der Mitte bewegen, ohne dass das Schiff dreht', 0.03, 0.35, 'klein', 'groß', pct));
    rows.push(slider('lenkCurve', 'Feinfühligkeit in der Mitte', 'Hoch: kleine Ausschläge drehen nur sanft, voll erst ganz außen. Niedrig: gleichmäßig', 1, 3, 'gleichmäßig', 'sanfte Mitte', (v) => v.toFixed(1)));
  }
  rows.push(slider(rot ? 'ahead' : 'aheadFixed', 'Blick nach vorn', rot ? 'Dein Schiff sitzt tiefer im Bild – vor dir ist mehr zu sehen als hinter dir' : 'Die Kamera schaut in Flugrichtung voraus (0 % = Schiff in der Mitte)', 0, 0.35, 'Mitte', 'weit voraus', pct));
  rows.push(slider('glow', 'Leuchtkraft', 'Schein um Geschosse und Schilde, Licht auf den Schiffen und im Nebel', 0, 1.5, 'nüchtern', 'kräftig', pct));
  return `<div class="cam-panel box rows" data-ctrl="${ctrl}">${rows.join('')}</div>`;
}

let bound = false;
/** Einmal aufrufen: Regler und Schalter jedes Bedienfelds im Dokument wirken lassen */
export function initCamPanel(): void {
  if (bound || typeof document === 'undefined') return;
  bound = true;
  document.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    const key = el.dataset?.cam as keyof CamSettings | undefined;
    if (!key) return;
    const v = Number(el.value) / 100;
    setCamSettings({ [key]: v } as Partial<CamSettings>);
    const lab = el.closest('.cam-row')?.querySelector(`[data-cam-val="${key}"]`);
    if (lab) lab.textContent = key === 'lenkCurve' ? v.toFixed(1) : pct(v);
  });
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest?.('[data-cam-toggle]') as HTMLElement | null;
    if (!b) return;
    e.stopPropagation();
    const key = b.dataset.camToggle as keyof CamSettings;
    setCamSettings({ [key]: !camSettings()[key] } as Partial<CamSettings>);
    // Feld neu aufbauen (abhängige Regler ein- oder ausblenden)
    const panel = b.closest('.cam-panel') as HTMLElement | null;
    if (panel) panel.outerHTML = camPanelHtml((panel.dataset.ctrl as Ctrl) ?? 'lenk');
  }, true);
}
