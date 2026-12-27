// Trailer im Simulator: bewegte Titelbilder (kurze stumme Schleife über dem Standbild), der Filmspieler im Vollbild und
// die Filmliste. Von selbst startet kein Film mit Ton. Die ganzen Filme liegen in public/filme (neue Fassung = neuer
// Name), werden erst beim Antippen geladen und bleiben danach im Zwischenspeicher der App (sw.js). Eingebettet, also
// im Claude-Artifact, gibt es nur die bewegten Titelbilder.
import { liveContext, settings } from '../audio/engine';
import { esc } from './dom';
import { enterFullscreen, exitFullscreen, fullscreenSupported, isFullscreen, isStandalone } from './fullscreen';
import { icon } from './icons';

export type FilmId = 'wellen' | 'gefecht' | 'jagd' | 'stille' | 'start';
interface Film { name: string; text: string; file: string; /** Länge in Sekunden */ sec: number; /** Größe, falls der Server sie nicht nennt */ mb: number; /** Hochkant gedreht: dreht sich auf dem Handy nicht */ hoch?: boolean; /** schwarze Kinobalken im Bild: der Spieler lässt sie wegfallen, soweit der Bildschirm breit genug ist */ balken?: boolean }
export const FILMS: Record<FilmId, Film> = {
  wellen: { name: 'Welle um Welle', text: 'Endloses Überleben, von Welle 1 bis zum letzten Treffer', file: './filme/wellen-1.mp4', sec: 115, mb: 74 },
  gefecht: { name: 'Fünf Gegner', text: 'Schweres Gefecht: Eis, Schrott, Kristall, Sturm und ein rotes Auge', file: './filme/gefecht-1.mp4', sec: 104, mb: 62 },
  jagd: { name: 'Die Richtmaß', text: 'Schweres Gefecht: der Auftakt zur Jagd', file: './filme/jagd-1.mp4', sec: 102, mb: 44, balken: true },
  stille: { name: 'Stille Fahrt', text: 'Suchen, anschleichen, zuschlagen', file: './filme/stille-1.mp4', sec: 91, mb: 47, balken: true },
  start: { name: 'Aus Trümmern ein Imperium', text: 'Der Trailer vom Spielstart', file: './intro/trailer-1.mp4', sec: 54, mb: 24, hoch: true },
};
const PIC = import.meta.glob('../assets/filme/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const LOOP = import.meta.glob('../assets/filme/*.mp4', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const filmPic = (id: FilmId): string => PIC[`../assets/filme/${id}.webp`] ?? '';
const act = (a: string, data: Record<string, string | number> = {}): string => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(String(v))}"`).join('');
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Ganze Filme gibt es nur unter eigener Adresse, nicht eingebettet */
export function filmsHere(): boolean {
  try { return typeof window !== 'undefined' && window.top === window && /^https?:$/.test(location.protocol); } catch { return false; }
}

// ---------- Bewegte Titelbilder ----------

/** geladene Schleifen: Adresse im Speicher des Geräts, und welche schon ein Bild gezeigt haben */
const src = new Map<FilmId, string>(), shown = new Set<FilmId>(), busy = new Set<FilmId>();

/** Titelbild einer Spielseite: Standbild, darüber die Schleife, unten Name, Satz und der Knopf zum Film */
export function filmHero(id: FilmId, title: string, sub: string, label = 'Trailer ansehen'): string {
  const u = src.get(id);
  return `<div class="film-hero" data-key="film-${id}"><img src="${filmPic(id)}" alt=""><video class="film-loop ${shown.has(id) ? 'on' : ''}" data-loop="${id}" muted loop playsinline disablepictureinpicture tabindex="-1" aria-hidden="true"${u ? ` src="${u}"` : ''}></video>
    <div class="film-txt"><div><b>${esc(title)}</b><span>${esc(sub)}</span></div>${filmBtn(id, label)}</div></div>`;
}
/** Knopf zum ganzen Film, leer, wo es ihn nicht gibt */
export const filmBtn = (id: FilmId, label: string): string => (filmsHere() ? `<button class="film-play" ${act('film', { id })}>${icon('play', 16)}<span>${esc(label)}<small>${clock(FILMS[id].sec)} Minuten</small></span></button>` : '');

/** nach jedem Aufbau der Seite: Schleifen laden und laufen lassen; während eines Spiels oder Films stehen sie still */
export function bindLoops(root: HTMLElement, still: boolean): void {
  const hold = still || !!document.getElementById('minigame') || !!document.getElementById('film');
  for (const v of root.querySelectorAll<HTMLVideoElement>('video.film-loop')) {
    if (hold) { v.pause(); continue; }
    const id = v.dataset.loop as FilmId, run = (): void => { v.muted = true; if (v.paused) v.play().catch(() => { /* Stromsparmodus: das Standbild bleibt */ }); };
    v.onplaying = () => { shown.add(id); v.classList.add('on'); };
    if (v.getAttribute('src')) { run(); continue; }
    const url = LOOP[`../assets/filme/${id}.mp4`];
    if (!url || busy.has(id)) continue;
    busy.add(id);
    // ganz laden statt abspielen vom Netz: Safari verlangt sonst Teilstücke, die der Zwischenspeicher nicht liefert
    void fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => URL.createObjectURL(b.type === 'video/mp4' ? b : new Blob([b], { type: 'video/mp4' }))).catch(() => url)
      .then((u) => { src.set(id, u); busy.delete(id); const w = document.querySelector<HTMLVideoElement>(`video[data-loop="${id}"]`); if (w && !w.getAttribute('src')) { w.src = u; bindLoops(root, still); } });
  }
}
export const pauseLoops = (): void => document.querySelectorAll<HTMLVideoElement>('video.film-loop').forEach((v) => v.pause());

// ---------- Filmliste ----------

export function filmList(): string {
  if (!filmsHere()) return '';
  return `<div class="section"><h3>Filme</h3><div class="film-list">${(Object.keys(FILMS) as FilmId[]).map((id) => { const f = FILMS[id]; return `<button ${act('film', { id })}><img src="${filmPic(id)}" alt="" loading="lazy"><i>${icon('play', 18)}</i><b>${esc(f.name)}</b><small>${esc(f.text)}${f.sec ? ` · ${clock(f.sec)}` : ''}</small></button>`; }).join('')}</div></div>`;
}

// ---------- Filmspieler ----------

let close: ((ended: boolean) => void) | null = null;
/** Zurück-Taste und Escape schließen zuerst den Film */
export function filmBack(): boolean { if (!close) return false; close(false); return true; }

/** Film im Vollbild mit Ton. Tippen hält an, „Schließen“ geht jederzeit. done(true): bis zum Ende gesehen.
 *  Hält man das Handy hochkant, liegen Querfilme samt Bedienung um 90 Grad gedreht und füllen so den ganzen Bildschirm;
 *  dreht sich der Bildschirm beim Kippen selbst mit, stehen sie wieder normal. */
export function playFilm(id: FilmId, done: (ended: boolean) => void): void {
  if (close) return;
  const F = FILMS[id], root = document.createElement('div'); root.id = 'film'; root.className = `film${F.balken ? ' balken' : ''}`; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', `Film: ${F.name}`);
  root.innerHTML = `<div class="film-stage"><div class="film-bg" style="background-image:url('${filmPic(id)}')"></div><video playsinline></video>
    <div class="film-wait"><b>${esc(F.name)}</b><div class="film-bar"><i></i></div><span>Der Film wird geladen …</span></div>
    <div class="film-ctl"><button class="film-pp" aria-label="Anhalten">${icon('pause', 22)}</button><div class="film-seek"><input type="range" min="0" max="1000" value="0" aria-label="Stelle im Film"></div><span>0:00</span></div>
    <button class="film-x">${icon('close', 18)}Schließen</button></div>`;
  (document.getElementById('app') ?? document.body).appendChild(root);
  const v = root.querySelector('video')!, bar = root.querySelector<HTMLElement>('.film-bar i')!, say = root.querySelector<HTMLElement>('.film-wait span')!, pp = root.querySelector<HTMLButtonElement>('.film-pp')!, seek = root.querySelector('input')!, time = root.querySelector<HTMLElement>('.film-ctl span')!, stop = new AbortController();
  let url = '', hide = 0, seite = 1; pauseLoops();
  // gedreht nur auf Geräten mit Fingerbedienung; seite 1: Oberkante des Films rechts, −1: links
  const upright = window.matchMedia('(orientation: portrait) and (pointer: coarse)'), dreh = (): number => (!F.hoch && upright.matches ? seite : 0);
  const lay = (): void => { const d = dreh(); root.classList.toggle('gedreht', d !== 0); root.classList.toggle('links', d < 0); };
  // Bleibt der Bildschirm beim Kippen hochkant (Drehsperre, installierte App), sagt die Lage des Geräts, zu welcher Seite gekippt wurde.
  // iPhones melden sie nur nach einer Rückfrage, die hier stören würde: Dort gilt immer die übliche Seite
  const tilt = (e: DeviceMotionEvent): void => { const g = e.accelerationIncludingGravity, x = g?.x ?? 0; if (Math.abs(x) < 6 || Math.abs(x) < Math.abs(g?.y ?? 0) * 1.5) return; const n = x > 0 ? 1 : -1; if (n !== seite) { seite = n; lay(); } };
  upright.addEventListener('change', lay); window.addEventListener('devicemotion', tilt); lay();
  // Browserleiste ausblenden, solange der Film läuft
  const full = fullscreenSupported() && !isFullscreen() && !isStandalone() && !navigator.webdriver; if (full) void enterFullscreen();
  // die Klangwelt des Spiels schweigt; jede Berührung würde sie sonst wieder wecken
  const hush = (): void => { setTimeout(() => { if (close) void liveContext()?.suspend(); }, 0); };
  const awake = (): void => { root.classList.add('show'); clearTimeout(hide); hide = window.setTimeout(() => { if (!v.paused) root.classList.remove('show'); }, 2600); };
  const key = (e: KeyboardEvent): void => { if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(); } };
  const end = (ended: boolean): void => {
    if (!close) return; close = null; clearTimeout(hide); stop.abort(); v.pause(); window.removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', away); upright.removeEventListener('change', lay); window.removeEventListener('devicemotion', tilt); if (full) void exitFullscreen(); if (settings.on) void liveContext()?.resume();
    root.classList.add('out'); setTimeout(() => { root.remove(); if (url) URL.revokeObjectURL(url); }, 700); done(ended);
  };
  const toggle = (): void => { if (!url) return; if (v.paused) void v.play().catch(() => undefined); else v.pause(); awake(); };
  const away = (): void => { if (document.hidden) v.pause(); };
  close = end; window.addEventListener('keydown', key, true); document.addEventListener('visibilitychange', away); hush();
  root.addEventListener('click', (e) => { e.stopPropagation(); hush(); const t = e.target as HTMLElement; if (t.closest('.film-x')) end(false); else if (t.closest('.film-pp')) toggle(); else if (t.closest('.film-ctl')) awake(); else if (v.paused || root.classList.contains('show')) toggle(); else awake(); });
  // Ziehen am Regler selbst rechnen: Im gedrehten Film läuft er auf dem Bildschirm von oben nach unten
  const rail = root.querySelector<HTMLElement>('.film-seek')!, drag = (e: PointerEvent): void => { const b = seek.getBoundingClientRect(), d = dreh(), p = d === 0 ? (e.clientX - b.left) / b.width : d > 0 ? (e.clientY - b.top) / b.height : (b.bottom - e.clientY) / b.height; seek.value = String(Math.max(0, Math.min(1, p)) * 1000); seek.dispatchEvent(new Event('input')); };
  rail.addEventListener('pointerdown', (e) => { rail.setPointerCapture(e.pointerId); drag(e); }); rail.addEventListener('pointermove', (e) => { if (rail.hasPointerCapture(e.pointerId)) drag(e); });
  seek.addEventListener('input', () => { if (v.duration) v.currentTime = (Number(seek.value) / 1000) * v.duration; awake(); });
  v.addEventListener('timeupdate', () => { if (v.duration) { seek.value = String((v.currentTime / v.duration) * 1000); time.textContent = `${clock(v.currentTime)} / ${clock(v.duration)}`; } });
  v.addEventListener('play', () => { pp.innerHTML = icon('pause', 22); pp.setAttribute('aria-label', 'Anhalten'); });
  v.addEventListener('pause', () => { pp.innerHTML = icon('play', 22); pp.setAttribute('aria-label', 'Weiter'); root.classList.add('show'); });
  v.addEventListener('ended', () => end(true));
  const fail = (): void => { if (close !== end) return; root.classList.add('fail'); say.textContent = 'Der Film lässt sich gerade nicht laden. Prüfe die Verbindung und versuche es noch einmal.'; };
  v.addEventListener('error', () => { if (url) fail(); });
  void (async () => {
    try {
      const res = await fetch(F.file, { signal: stop.signal }); if (!res.ok || !res.body) { fail(); return; }
      const total = Number(res.headers.get('content-length')) || F.mb * 1e6, rd = res.body.getReader(), parts: Uint8Array[] = []; let got = 0;
      for (;;) { const { done: fin, value } = await rd.read(); if (fin) break; parts.push(value); got += value.length; bar.style.width = `${Math.min(100, (got / total) * 100)}%`; say.textContent = `Der Film wird geladen: ${Math.round(got / 1e6)} von ${Math.round(total / 1e6)} MB. Danach bleibt er auf diesem Gerät.`; }
      if (close !== end) return;
      url = URL.createObjectURL(new Blob(parts as BlobPart[], { type: 'video/mp4' })); v.src = url; v.volume = settings.on ? Math.min(1, settings.master * 1.1) : 0; v.muted = !settings.on;
      root.classList.add('ready');
      // nach langem Laden verlangt der Browser ein neues Tippen, bevor Ton laufen darf
      try { await v.play(); root.classList.add('playing'); awake(); } catch { if (close === end) { root.classList.add('playing', 'show'); v.pause(); pp.innerHTML = icon('play', 22); } }
    } catch { fail(); }
  })();
}
