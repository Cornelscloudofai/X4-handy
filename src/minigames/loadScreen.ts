// Ladebild vor dem Start eines Spiels: dunkler Grund, Titel, Balken. Es bleibt stehen, bis alle Bilder da sind, die man gleich
// sieht (render/ladestand.ts), damit niemand mit Platzhaltern anfängt.
import { esc } from '../ui/dom';

export interface LoadInfo { title: string; sub: string; /** spielbarer Anfang: erzählt nebenbei, was vor dem Abflug geschieht */ night?: boolean }

/** was in der Werft geschieht, während der Balken läuft (ab diesem Anteil) */
const NIGHT: [number, string][] = [
  [0, 'Dein Jäger wird noch betankt.'],
  [0.25, 'Die Lampe geht, der Funk auch.'],
  [0.5, 'Dren ist schon draußen am Tor.'],
  [0.78, 'Die Schleuse geht auf.'],
];

export function loadScreen(root: HTMLElement, info: LoadInfo): { set(done: number, all: number): void; close(): void } {
  const el = document.createElement('div');
  el.className = 'mg-lade';
  el.innerHTML = `<div class="mg-lade-box"><small>${esc(info.sub)}</small><h2>${esc(info.title)}</h2>
    <div class="mg-lade-bar" role="progressbar" aria-label="Laden" aria-valuemin="0" aria-valuemax="100"><i></i></div>
    <p><span>${info.night ? NIGHT[0][1] : 'Schiffe und Umgebung werden geladen.'}</span><b class="num">0 %</b></p>
    <button class="btn ghost" data-mg="nowait" hidden>Nicht länger warten</button></div>`;
  root.appendChild(el);
  const bar = el.querySelector<HTMLElement>('i')!, box = el.querySelector<HTMLElement>('.mg-lade-bar')!, num = el.querySelector('b')!, line = el.querySelector('span')!, skip = el.querySelector('button')!;
  const t0 = performance.now();
  let shown = 0;
  return {
    set(done, all) {
      // der Balken läuft nie zurück, auch wenn unterwegs noch Bilder dazukommen
      shown = Math.max(shown, all ? done / all : 0);
      const p = Math.round(shown * 100);
      bar.style.transform = `scaleX(${shown})`; box.setAttribute('aria-valuenow', String(p)); num.textContent = `${p} %`;
      if (info.night) { const t = [...NIGHT].reverse().find((n) => shown >= n[0])![1]; if (line.textContent !== t) line.textContent = t; }
      if (skip.hidden && performance.now() - t0 > 15000) skip.hidden = false;
    },
    close() { el.classList.add('weg'); setTimeout(() => el.remove(), 450); },
  };
}
