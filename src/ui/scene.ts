// Szenen abspielen: Comic-Seiten (Feld für Feld), Bilder mit langsamer Kamerafahrt, Dialoge mit Porträt und Antwortwahl.
// Antippen führt weiter (laufender Text erscheint zuerst ganz), „Überspringen“ beendet die Szene.
import { FIGURES, FOCUS, SCENES, storyImg, type Step } from '../data/scenes';

let root: HTMLElement | null = null;
let queue: Step[] = [];
let onTap: (() => void) | null = null;
let typing: { el: HTMLElement; text: string; i: number; timer: number } | null = null;
let backdrop = '';
let done: (() => void) | null = null;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Platzhalter, solange kein Porträt da ist: Kopfumriss (Split länglich, Mensch rund) in der Farbe der Figur */
function silhouette(kind: 'split' | 'mensch', color: string): string {
  const head = kind === 'split'
    ? '<path d="M100 18c-26 0-40 26-40 58 0 30 12 52 26 64l-6 22h40l-6-22c14-12 26-34 26-64 0-32-14-58-40-58z"/>'
    : '<circle cx="100" cy="78" r="44"/><path d="M78 118h44l6 44H72z"/>';
  return `<svg viewBox="0 0 200 260" class="sc-sil"><g fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-opacity="0.5" stroke-width="2">${head}<path d="M30 260c6-52 34-84 70-84s64 32 70 84z"/></g></svg>`;
}

function el(): HTMLElement {
  if (root) return root;
  root = document.createElement('div');
  root.id = 'scene';
  root.innerHTML = '<div class="sc-stage"></div><button class="sc-skip">Überspringen</button>';
  root.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.sc-skip')) { e.stopPropagation(); close(); return; }
    if ((e.target as HTMLElement).closest('.sc-opt')) return;
    if (typing) { finishTyping(); return; }
    onTap?.();
  });
  document.body.appendChild(root);
  return root;
}

function stage(): HTMLElement { return el().querySelector('.sc-stage')!; }

function finishTyping(): void {
  if (!typing) return;
  clearInterval(typing.timer);
  typing.el.textContent = typing.text;
  typing = null;
}

function typeText(target: HTMLElement, text: string): void {
  finishTyping();
  target.textContent = '';
  const t = { el: target, text, i: 0, timer: 0 };
  t.timer = window.setInterval(() => {
    t.i += 1;
    target.textContent = text.slice(0, t.i);
    if (t.i >= text.length) { clearInterval(t.timer); if (typing === t) typing = null; }
  }, 24);
  typing = t;
}

function next(): void {
  const s = queue.shift();
  if (!s) { close(); return; }
  show(s);
}

function show(s: Step): void {
  const st = stage();
  onTap = next;
  if (s.kind === 'image') {
    backdrop = s.img;
    const [[x0, y0, z0], [x1, y1, z1]] = s.move ?? [[0.5, 0.5, 1.15], [0.5, 0.5, 1.02]];
    st.innerHTML = `<div class="sc-img"><img src="${s.img}" alt="" style="--x0:${x0 * 100}%;--y0:${y0 * 100}%;--z0:${z0};--x1:${x1 * 100}%;--y1:${y1 * 100}%;--z1:${z1}"></div>
      ${s.title || s.text ? `<div class="sc-cap">${s.title ? `<small>${esc(s.title)}</small>` : ''}<p></p></div>` : ''}`;
    const p = st.querySelector<HTMLElement>('.sc-cap p');
    if (p && s.text) typeText(p, s.text);
    return;
  }
  if (s.kind === 'page') {
    // Comic-Seite: Felder erscheinen nacheinander
    backdrop = s.panels[s.panels.length - 1]?.img ?? backdrop;
    st.innerHTML = `<div class="sc-page">${s.title ? `<div class="sc-page-title">${esc(s.title)}</div>` : ''}<div class="sc-panels">${s.panels.map((p, i) => {
      const [x, y, w, h] = p.at, f = p.focus ?? [0.5, 0.5];
      const say = p.say ? `<div class="sc-bubble"><b style="color:${FIGURES[p.say.who]?.color ?? '#fff'}">${esc(FIGURES[p.say.who]?.name ?? '')}</b>${esc(p.say.text)}</div>` : '';
      return `<div class="sc-panel" data-i="${i}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%">
        <img src="${p.img}" alt="" style="object-position:${f[0] * 100}% ${f[1] * 100}%">${p.text ? `<div class="sc-box">${esc(p.text)}</div>` : ''}${say}</div>`;
    }).join('')}</div></div>`;
    let shown = 0;
    const reveal = () => { st.querySelector(`.sc-panel[data-i="${shown}"]`)?.classList.add('on'); shown++; };
    reveal();
    onTap = () => { if (shown < s.panels.length) reveal(); else next(); };
    return;
  }
  // Dialog (auch mit Auswahl): Porträt groß, Name in der Farbe der Figur, Text Zeile für Zeile
  const f = FIGURES[s.who];
  const name = storyImg(`${s.who}-${s.mood}`) ? `${s.who}-${s.mood}` : s.who;
  const por = storyImg(name);
  // Bild der Figur mit eigenem Hintergrund: bildfüllend mit leichter Bewegung; ohne Bild Silhouette vor dem letzten Bild
  const [fx, fy] = FOCUS[name] ?? [0.5, 0.3];
  st.innerHTML = por
    ? `<div class="sc-img sc-full"><img src="${por}" alt="" style="object-position:${fx * 100}% ${fy * 100}%;--x0:${fx * 100}%;--y0:${fy * 100}%;--x1:${fx * 100}%;--y1:${fy * 100}%;--z0:1.08;--z1:1.0"></div>`
    : `${backdrop ? `<div class="sc-img dim"><img src="${backdrop}" alt=""></div>` : ''}`;
  st.innerHTML += `
    <div class="sc-talk">
      ${por ? '' : `<div class="sc-por">${silhouette(f?.kind ?? 'mensch', f?.color ?? '#9fd')}</div>`}
      <div class="sc-box2"><div class="sc-name" style="color:${f?.color ?? '#fff'}">${esc(f?.name ?? '')}<small>${esc(f?.title ?? '')}</small></div>
        ${s.kind === 'say' ? '<p></p>' : `<div class="sc-opts">${s.options.map((o, i) => `<button class="sc-opt" data-o="${i}">${esc(o.text)}</button>`).join('')}</div>`}
      </div>
    </div>`;
  if (s.kind === 'say') { typeText(st.querySelector<HTMLElement>('.sc-box2 p')!, s.text); return; }
  onTap = null;
  st.querySelectorAll<HTMLButtonElement>('.sc-opt').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    const o = s.options[Number(b.dataset.o)];
    queue = [...o.then, ...queue];
    next();
  }));
}

function close(): void {
  finishTyping();
  queue = [];
  onTap = null;
  root?.classList.remove('on');
  const d = done;
  done = null;
  d?.();
}

export function hasScene(id: string): boolean { return !!SCENES[id]; }
export function sceneList(): { id: string; title: string }[] { return Object.values(SCENES).map((x) => ({ id: x.id, title: x.title })); }

/** Szene abspielen (onEnd: nach dem Ende oder Überspringen) */
export function playScene(id: string, onEnd?: () => void): void {
  const sc = SCENES[id];
  if (!sc) return;
  queue = [...sc.steps];
  backdrop = '';
  done = onEnd ?? null;
  el().classList.add('on');
  next();
}
