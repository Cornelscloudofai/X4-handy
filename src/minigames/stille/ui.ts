/**
 * „Stille Fahrt“: Bedienfeld aus HTML über dem Bild. Baut sich einmal auf und ändert danach nur, was sich geändert hat (sonst
 * gehen Berührungen verloren). Jeder Knopf trägt data-sf="befehl:wert"; das Spiel (game.ts) führt den Befehl aus.
 */
import { esc } from '../../ui/dom';
import type { SysId } from '../duelSim';
import { IC, SYS4, km, same, wheelHtml, wheelOf, type Tab } from './rad';
import { CLASSES, reachOf } from './ships';
import { DASH, SEC, armed, dist, speedOf, wrap, type Sim, type Unit, type Who } from './sim';
import { picOf } from './stage';
import { fmtTime } from '../common';
import { cardWide, knowsChief, setCardWide } from './pick';
import { WHO, portrait, storyPic, voice } from './who';
import { HABITS, chiefOf } from './kommandanten';
export { WHO, portrait, storyPic };

export { IC, km, SYS4 };
export type { Tab };
/** Kreisbogen einer Schildseite im Schiffsinstrument, Bug oben */
const arc = (i: number, r: number): string => { const a = -Math.PI / 2 + (i * Math.PI) / 2, h = 0.66, p = (b: number): string => `${(Math.cos(b) * r).toFixed(2)} ${(Math.sin(b) * r).toFixed(2)}`; return `M${p(a - h)}A${r} ${r} 0 0 1 ${p(a + h)}`; };
/** Schiffsinstrument: Schildseiten zum Antippen, Geschwindigkeit, Treibrichtung, Gegner ringsum */
const DIAL = `<div class="sf-dial" data-p="dial"><svg viewBox="-50 -50 100 100"><circle class="bg" r="47"/>${[0, 1, 2, 3].map((i) => `<path class="tr" d="${arc(i, 41)}"/><path class="sec" data-i="${i}" d="${arc(i, 41)}" pathLength="100"/>`).join('')}<g class="foes">${[0, 1, 2, 3, 4].map(() => '<path d="M0-49.500 3.600-43.500H-3.600Z" visibility="hidden"/>').join('')}</g><g class="hull"><path d="M0-25 6-9 9 14 4 20H-4L-9 14-6-9Z"/></g><g class="drift"><path d="M0-36.500 3.800-30H-3.800Z"/></g>${[0, 1, 2, 3].map((i) => `<path class="hit" data-sf="bundle:${i}" d="${arc(i, 40)}"><title>Schild auf diese Seite bündeln: ${SEC[i]}</title></path>`).join('')}</svg><button class="mid" data-sf="tab:fahrt" data-rad="1" aria-label="Geschwindigkeit. Antippen: Fahrstufe wählen"><b data-p="speed">0</b><i>m/s</i><small data-p="state"></small></button></div>`;
export interface UiState { s: Sim; pick: Unit[]; all: boolean; sel: number | null; tab: Tab; speed: number; arm: 'sonde' | 'koeder' | 'route' | null; radio: { who: Who; text: string; hot: boolean; from?: string } | null; log: { who: string; text: string; color: string }[]; guide: string | null; follow: boolean; paused: boolean; /** Wegpunkt im Auswahlrad, Gegner für den geplanten Schlag */ wp: number | null; prey: Unit | null; /** laufender Kameramoment */ kino: { full: boolean; cap: string } | null }
const sys = (k: Exclude<Tab, null>, ic: string, t: string): string => `<button data-sf="tab:${k}" data-rad="1" data-k="${k}"><i>${ic}</i><span>${t}</span></button>`;

/**
 * Aufteilung: oben Nachrichten (links Auftrag und Funk, rechts das Ziel), unten Bedienung (Instrument, Schiffe, Zeit, Systeme), die
 * Mitte bleibt frei. Alles Weitere klappt erst auf Tippen auf: Auswahlrad, große Zielkarte, alle Ziele, letzte Funksprüche.
 */
export class StilleUI {
  readonly el: HTMLElement; private readonly $: Record<string, HTMLElement> = {}; private readonly last = new Map<string, string>(); private shipKey = ''; private wide = cardWide(); private goals = true; private book = false; private bornT = -1;
  private hover: string | null = null; private hold: { x: number; y: number; id: number; moved: boolean; k: string } | null = null; private done = -1e9; private note: { text: string; at: number } | null = null; private readonly noted = new Set<string>(); private tab: Tab = null; private wheelAt = 0;
  constructor(root: HTMLElement, private readonly go: (cmd: string, v: string) => void) {
    const el = (this.el = document.createElement('div')); el.className = 'sf';
    el.innerHTML = `<div class="sf-info"><button class="sf-goal" data-ui="goals" data-p="goal" aria-label="Auftrag"></button><button class="btn small primary sf-won" data-sf="won" data-p="won" hidden>Einsatz beenden</button><button class="sf-radio" data-ui="book" data-p="radio" aria-label="Funk. Antippen: letzte Meldungen" hidden></button></div>
      <div class="sf-target" data-p="target" hidden><button class="sf-x" data-sf="untarget" aria-label="Ziel abwählen">×</button><button class="sf-scope" data-ui="card" data-p="scope" aria-label="Zielkarte auf- oder zuklappen"><i></i><b data-p="tname"></b><em data-p="tdist"></em></button><div class="sf-tbars" data-p="tbars"></div><div class="sf-tinfo" data-p="tinfo"></div><div class="sf-tact" data-p="tact"></div></div>
      <button class="sf-kino" data-sf="kino:gross" data-p="kino" aria-label="Kameramoment. Antippen: groß ansehen" hidden><span data-p="kinocap"></span></button><div class="sf-balken" data-p="balken" hidden><span data-p="balkencap"></span></div>
      <div class="sf-ask" data-p="ask" hidden></div>
      <div class="sf-low"><div class="sf-hint" data-p="hint" hidden></div><div class="sf-quick"><button data-sf="cam" data-p="cam" aria-label="Kamera folgt wieder deinen Schiffen" hidden>${IC.cam}</button><button data-sf="los" data-p="los" class="los" hidden>${IC.schlag}<span data-p="losn">Losschlagen</span></button><button data-sf="evade" data-p="evade" hidden>${IC.weg}<span>Ausweichen</span></button><button data-sf="heavy" data-p="heavy" hidden>${IC.salve}<span>Salve</span></button></div>
      <div class="sf-band" data-p="band">${DIAL}<div class="sf-rb"><div class="sf-up"><div class="sf-ships" data-p="ships"></div><div class="sf-time" data-p="time"><button data-sf="pause" data-p="pause" aria-label="Anhalten oder weiter. Befehle bleiben möglich"></button><button data-sf="zeit" data-p="zeit" aria-label="Zeitraffer umschalten"></button></div></div>
      <div class="sf-sys" data-p="main"><button data-sf="battle" data-p="battle"></button>${sys('haltung', IC.bug, 'Haltung')}${sys('waffen', IC.waffen, 'Waffen')}${sys('technik', IC.technik, 'Technik')}${sys('signal', IC.signal, 'Signale')}</div></div></div>
      <div class="sf-wheel" data-p="wheel" hidden></div></div>
      <div class="sf-film" data-p="film" hidden></div>`;
    for (const q of el.querySelectorAll<HTMLElement>('[data-p]')) this.$[q.dataset.p!] = q;
    const top = root.querySelector('.mg-top'); if (top) root.insertBefore(el, top); else root.appendChild(el);
    root.addEventListener('click', (e) => { const t = e.target as HTMLElement, l = t.closest<HTMLElement>('[data-ui]'); if (l) { this.fold(l.dataset.ui!); if (l.dataset.ui === 'goals') root.querySelector('.mg-title')?.dispatchEvent(new Event('pointerdown')); return; } const b = t.closest<HTMLElement>('[data-sf]'); if (!b || (b as HTMLButtonElement).disabled || (performance.now() - this.done < 450 && (b.dataset.rad || b.closest('.sf-wheel')))) return; this.press(b); });
    el.addEventListener('pointerdown', (e) => this.down(e)); el.addEventListener('pointermove', (e) => this.move(e)); el.addEventListener('pointerup', (e) => this.up(e)); el.addEventListener('pointercancel', () => { this.hold = null; this.hover = null; });
  }
  /** Teile auf- und zuklappen */
  private fold(k: string): void { if (k === 'card') { this.wide = !this.wide; setCardWide(this.wide); } else if (k === 'goals') { this.goals = !this.goals; this.bornT = 1e9; } else if (k === 'book') this.book = !this.book; this.last.delete(k === 'book' ? 'radio' : 'goal'); }
  private press(b: HTMLElement | SVGElement): void { const [c, v = ''] = b.dataset.sf!.split(':'), w = b.closest('.sf-wheel'); if (w && c !== 'tab') this.explain(b.dataset.sf!); this.go(c, v); if (w && !b.dataset.stay) this.go('tab', ''); this.hover = null; }
  /** kurzer Satz zur Wahl, je Befehl nur beim ersten Mal */
  private explain(cmd: string): void { if (this.noted.has(cmd) || !this.sayOf) return; const t = this.sayOf(cmd); this.noted.add(cmd); if (t) this.note = { text: t, at: performance.now() }; }
  private sayOf: ((cmd: string) => string | undefined) | null = null;

  // ---------- Finger: antippen oder vom Knopf aufs Feld ziehen ----------

  private under(e: PointerEvent): HTMLElement | null { const q = document.elementFromPoint?.(e.clientX, e.clientY) as HTMLElement | null; return q?.closest<HTMLElement>('.sf-wheel [data-sf]') ?? null; }
  private down(e: PointerEvent): void {
    const t = e.target as HTMLElement, b = t.closest<HTMLElement>('[data-rad]'), w = t.closest<HTMLElement>('.sf-wheel [data-sf]'); if (b && !(b as HTMLButtonElement).disabled) { this.hold = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, k: b.dataset.sf! }; this.done = performance.now(); this.press(b); } else if (w) { this.hold = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: true, k: '' }; this.hover = w.dataset.sf!; }
  }
  private move(e: PointerEvent): void { const h = this.hold; if (!h || h.id !== e.pointerId) return; if (!h.moved && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 16) h.moved = true; if (h.moved) this.hover = this.under(e)?.dataset.sf ?? null; }
  private up(e: PointerEvent): void { const h = this.hold; this.hold = null; this.hover = null; if (!h || h.id !== e.pointerId) return; this.done = performance.now(); if (!h.moved) return; const q = this.under(e); if (q) this.press(q); }

  private html(k: string, v: string, end = false): void { if (this.last.get(k) === v) return; this.last.set(k, v); const e = this.$[k]; if (e) { e.innerHTML = v; if (end) e.scrollTop = 1e5; } }
  private show(k: string, on: boolean): void { const e = this.$[k]; if (e && e.hidden === on) e.hidden = !on; }
  /** Rechteck des Fernrohrs in ungedrehten Seitenmaßen, null: gerade nicht zu sehen */
  scopeRect(root: HTMLElement): { x: number; y: number; w: number; h: number } | null { return this.$.target.hidden ? null : this.rect(root, this.$.scope); }
  /** Fenster eines Kameramoments */
  kinoRect(root: HTMLElement): { x: number; y: number; w: number; h: number } | null { return this.$.kino.hidden ? null : this.rect(root, this.$.kino); }
  private rect(root: HTMLElement, q: HTMLElement): { x: number; y: number; w: number; h: number } | null { if (this.el.hidden || !q.offsetWidth) return null; let x = 0, y = 0; for (let e: HTMLElement | null = q; e && e !== root; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft + (e === q ? 0 : e.clientLeft); y += e.offsetTop + (e === q ? 0 : e.clientTop); } return { x, y, w: q.offsetWidth, h: q.offsetHeight }; }
  /** linke und untere Kante der Zielkarte (Seitenmaße), solange sie zu sehen ist */
  get card(): { x: number; y: number } | null { const q = this.$.target; return q.hidden || !q.offsetWidth ? null : { x: q.offsetLeft, y: q.offsetTop + q.offsetHeight }; }
  /** Höhe des Bedienfelds (Seitenmaße) */
  get low(): number { return this.$.band?.offsetHeight ?? 110; }

  update(u: UiState): void {
    const { s, pick } = u, live = s.own; if (this.bornT < 0) this.bornT = s.t; if (this.goals && s.t - this.bornT > 14 && this.bornT >= 0) { this.goals = false; this.bornT = 1e9; }
    // Auftrag: zugeklappt nur das nächste offene Ziel
    const W = s.regie.work, open = s.goals.filter((g) => !g.done), G = this.goals ? s.goals : [open[0] ?? s.goals[s.goals.length - 1]].filter(Boolean), more = s.goals.length - G.length;
    this.html('goal', `${G.map((g, i) => `<div class="${g.done ? 'ok' : ''}"><i></i><span>${esc(g.text)}${more && !i ? `<em>+${more}</em>` : ''}</span></div>`).join('')}${W ? `<div class="tun ${W.far ? 'far' : ''}"><i></i><span>${esc(W.text)}: ${W.far ? 'zu weit weg' : `noch ${Math.ceil(W.max - W.t)} s`}</span></div>` : ''}${s.storm > 0 ? `<div class="tun sturm"><i></i><span>Sonnensturm: noch ${Math.ceil(s.storm)} s</span></div>` : s.regie.stormAt ? `<div class="tun sturm"><i></i><span>Sonnensturm in ${Math.max(1, Math.ceil(s.regie.stormAt - s.t))} s</span></div>` : ''}`); this.show('won', !!s.flags.won);
    // Funk: eine kleine Zeile, aufgeklappt die letzten Meldungen
    const M = u.radio; this.show('radio', (!!M || this.book) && !s.question); this.$.radio.classList.toggle('auf', this.book); this.$.radio.classList.toggle('hot', !!M?.hot && !this.book); if (this.book) this.html('radio', u.log.slice(-7).map((l) => `<p><b style="color:${l.color}">${esc(l.who)}</b> ${esc(l.text)}</p>`).join('') || '<p>Noch keine Meldungen.</p>', true); else if (M) this.html('radio', `${portrait(M.who, undefined, '', M.from)}<p><b style="color:${voice(M.who, M.from).color}">${esc(voice(M.who, M.from).name)}</b> ${esc(M.text)}</p>`);
    // Schiffe: nur bei einer Gruppe; Aufbau nur bei Änderung, danach nur Werte
    const key = live.map((q) => q.id).join() + live.length, many = live.length > 1; if (key !== this.shipKey) { this.shipKey = key; this.$.ships.innerHTML = many ? '<button class="sf-all" data-sf="all">Alle</button>' + live.map((q) => `<button class="sf-ship" data-sf="ship:${q.id}" data-id="${q.id}" aria-label="${esc(q.name)}"><span class="pic"><img src="${picOf(q.cls)?.img.src ?? ''}" alt=""><i class="s0"></i><i class="s1"></i><i class="s2"></i><i class="s3"></i></span><b>${esc(q.name)}</b><em></em></button>`).join('') : ''; this.last.delete('ships'); }
    if (many) for (const b of this.$.ships.querySelectorAll<HTMLElement>('.sf-ship')) { const q = s.get(+b.dataset.id!)!, sh = q.shield.map((v) => (q.shMax ? v / q.shMax : 0)), h = q.hull / q.hullMax, out = (Object.keys(q.sys) as SysId[]).some((k) => q.sys[k]!.out), k = `${sh.map((v) => v.toFixed(2)).join()}|${h.toFixed(3)}|${out}${q.fires}|${pick.includes(q)}|${q.battle}`; if (this.last.get('ship' + q.id) === k) continue; this.last.set('ship' + q.id, k); b.classList.toggle('on', pick.includes(q)); b.classList.toggle('krieg', q.battle); b.classList.toggle('bad', h < 0.35 || q.fires > 1); b.classList.toggle('warn', out || !!q.fires); sh.forEach((v, i) => b.style.setProperty(`--s${i}`, v.toFixed(2))); b.style.setProperty('--h', `${(h * 100).toFixed(1)}%`); b.style.setProperty('--hc', h > 0.6 ? '#3fe0c5' : h > 0.3 ? '#ffb547' : '#ff5c6c'); }
    this.$.ships.querySelector('.sf-all')?.classList.toggle('on', u.all);
    // Zeit, Kamera
    this.html('pause', u.speed ? IC.pause : IC.los); this.$.pause.classList.toggle('on', !u.speed); this.html('zeit', `<b>${u.speed ? `${u.speed}×` : 'Halt'}</b><small>${fmtTime(s.t)}</small>`); this.$.zeit.classList.toggle('on', u.speed > 1); this.show('cam', !u.follow && !u.tab);
    // Systeme: Das Bild zeigt, was gerade gilt
    const A = pick.filter(armed), bt = same(A, (q) => q.battle), rd = A.length ? Math.min(...A.map((q) => (q.battle ? q.ready : 1 - q.ready))) : 1; this.html('battle', bt ? `<i>${IC.gefecht}</i><span>${rd < 1 ? 'Macht klar' : 'Gefecht'}</span>` : `<i>${IC.tarn}</i><span>Tarnfahrt</span>`); this.$.battle.classList.toggle('hot', !!bt); this.$.battle.style.setProperty('--p', `${Math.round(rd * 100)}%`); (this.$.battle as HTMLButtonElement).disabled = !A.length;
    const m = same(A, (q) => q.man), e = same(A, (q) => q.energy), now: Record<string, string> = { haltung: m ? IC[m] : IC.kurs, waffen: same(A, (q) => q.fire) === false ? IC.halten : IC.waffen, technik: e && e !== 'gleich' ? IC[e === 'waffe' ? 'waffen' : e] : IC.technik, signal: IC.signal }; for (const b of this.$.main.querySelectorAll<HTMLElement>('[data-k]')) { const k = b.dataset.k!; if (this.last.get('sys' + k) !== now[k]) { this.last.set('sys' + k, now[k]); b.querySelector('i')!.innerHTML = now[k]; } }
    const K = u.kino; this.show('kino', !!K && !K.full); this.show('balken', !!K?.full); this.el.classList.toggle('kino', !!K && !K.full); this.el.classList.toggle('voll', !!K?.full); if (K) this.html(K.full ? 'balkencap' : 'kinocap', esc(K.cap));
    const wait = s.posted.length, all = wait + s.coming.length; this.show('los', all > 0 && !u.tab && !s.question); if (all) { this.html('losn', all > 1 ? `Los ${wait}/${all}` : 'Los'); this.$.los.classList.toggle('hot', wait > 0); }
    this.dial(u); this.wheel(u); this.target(u);
    const N = this.note && performance.now() - this.note.at < 3200 ? this.note.text : null, hint = u.tab ? null : u.arm === 'route' ? 'Zeichne die Route mit dem Finger' : u.arm ? `Tippe auf die Karte: ${u.arm === 'sonde' ? 'Dorthin fliegt die Sonde' : 'In diese Richtung fährt der Täuschkörper'}` : u.guide ?? N; this.show('hint', !!hint && !s.question); if (hint) this.html('hint', esc(hint)); this.$.hint.classList.toggle('arm', !!u.arm);
    const Q = s.question; this.show('ask', !!Q); if (Q) this.html('ask', `${portrait(Q.who, undefined, 'big')}<div><b style="color:${WHO[Q.who].color}">${WHO[Q.who].name}</b><p>${esc(Q.text)}</p>${Q.opts.map((o, i) => `<button class="btn" data-sf="ans:${i}"><span>${esc(o.label)}</span>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</button>`).join('')}</div>`);
  }
  /** Auswahlrad: höchstens viermal je Sekunde neu, sofort bei neuer Wahl */
  private wheel(u: UiState): void {
    const T = u.s.question ? null : u.tab, t = performance.now(); this.show('wheel', !!T); this.$.band.classList.toggle('weg', !!T || !!u.s.question); this.el.classList.toggle('rad', !!T); if (!T) { this.tab = null; return; } const k = `${T}|${this.hover}`; if (this.tab === T && this.last.get('wk') === k && t - this.wheelAt < 240) return; this.last.set('wk', k); this.wheelAt = t; const w = wheelOf(T, u.s, u.pick, u.sel, u.arm, u.wp, u.prey), h = wheelHtml(w, this.hover); this.sayOf = (cmd) => { const o = [...w.outer, ...w.inner].find((q) => q.cmd === cmd); return o?.say ? `${o.t}: ${o.say}` : undefined; }; if (this.tab !== T) { this.tab = T; this.last.delete('wheel'); this.$.wheel.classList.remove('neu'); void this.$.wheel.offsetWidth; this.$.wheel.classList.add('neu'); } this.html('wheel', h);
  }
  private dialKey = '';
  /** Schiffsinstrument des ersten gewählten Schiffs */
  private dial(u: UiState): void {
    const { s } = u, q = u.pick[0]; if (!q) return; const D = this.$.dial, v = speedOf(q), drift = v > 3 && q.lever === 0 && q.dash <= 0, dir = v > 3 ? wrap(Math.atan2(q.vy, q.vx) - q.ang) : 0, up = q.battle || q.ready > 0, T = s.foes.filter((f) => armed(f) && (s.contacts.get(f.id)?.k ?? 0) >= 1).map((f) => ({ f, c: s.contacts.get(f.id)! })).filter(({ c }) => dist(q, c) < 14000).sort((a, b) => dist(q, a.c) - dist(q, b.c)).slice(0, 4).map(({ f, c }) => ({ a: wrap(Math.atan2(c.y - q.y, c.x - q.x) - q.ang), hot: f.charge?.at && f.target === q.id ? 2 : f.mood === 'kampf' ? 1 : 0 })), K = s.torps.filter((k) => k.side === 'heg' && k.seen && k.tgt === q.id).slice(0, 1).map((k) => ({ a: wrap(Math.atan2(k.y - q.y, k.x - q.x) - q.ang), hot: 2 })), M = [...K, ...T];
    const Z = q.lever === 0 ? s.zoneAt(q) : null, st = q.dash > 0 ? 'weicht aus' : v < 2 ? 'steht' : Z && Math.hypot(q.vx - Z.vx, q.vy - Z.vy) < 3 ? 'treibt mit' : drift ? 'treibt' : q.man === 'kurs' && !q.to && q.lever ? 'bremst' : ['', 'schleicht', 'halbe Fahrt', 'volle Fahrt'][q.lever];
    const key = `${q.id}|${Math.round(v)}|${st}|${dir.toFixed(2)}|${q.shield.map((x) => Math.round((x / Math.max(1, q.shMax)) * 40)).join()}|${q.foc}${q.focT.toFixed(1)}${Math.ceil(q.over)}|${up}|${M.map((m) => m.a.toFixed(1) + m.hot).join()}`; if (key !== this.dialKey) {
      this.dialKey = key; D.classList.toggle('up', up); D.classList.toggle('drift', drift); D.classList.toggle('over', q.over > 0); D.classList.toggle('foc', q.foc != null); this.html('speed', String(Math.round(v))); this.html('state', q.over > 0 ? `Schild ${Math.ceil(q.over)} s` : st);
      const all = q.shield.reduce((a, b) => a + b, 0) / Math.max(1, q.shMax * 4); for (const p of D.querySelectorAll<SVGPathElement>('.sec')) { const i = +p.dataset.i!, f = q.foc == null ? q.shield[i] / Math.max(1, q.shMax) : i === q.foc ? all : 0; p.style.strokeDasharray = `${(f * 100).toFixed(1)} 200`; p.style.strokeDashoffset = `${(-(1 - f) * 50).toFixed(1)}`; p.classList.toggle('on', q.foc === i); p.classList.toggle('low', f < 0.3); p.style.opacity = f > 0.005 ? '1' : '0'; }
      const dr = D.querySelector<SVGGElement>('.drift')!; dr.setAttribute('transform', `rotate(${((dir * 180) / Math.PI).toFixed(1)})`); dr.style.opacity = v > 3 ? '1' : '0';
      D.querySelectorAll<SVGPathElement>('.foes path').forEach((p, i) => { const m = M[i]; p.setAttribute('visibility', m ? 'visible' : 'hidden'); if (m) { p.setAttribute('transform', `rotate(${((m.a * 180) / Math.PI).toFixed(1)})`); p.setAttribute('class', ['calm', '', 'hot'][m.hot]); } });
    }
    const P = u.pick.filter(armed), on = P.some((o) => o.battle) && !s.question, B = P.filter((o) => o.cls.bow && !o.sys.bug?.out), C = B.find((o) => o.charge), can = B.some((o) => s.canLoad(o)), L = P.map((o) => s.aimed(o)).find((o) => o?.charge?.at); this.show('evade', on && (!u.tab || !!L)); this.show('heavy', on && !u.tab && (can || !!C)); if (!on) return; const ev = P.filter((o) => o.dashCd <= 0 && !o.sys.antrieb?.out), E = this.$.evade as HTMLButtonElement, H = this.$.heavy as HTMLButtonElement, cd = Math.min(...P.map((o) => o.dashCd)); E.disabled = !ev.length; E.classList.toggle('hot', !!L && !!ev.length); E.style.setProperty('--p', `${Math.round((1 - cd / DASH.cd) * 100)}%`);
    H.disabled = !can; H.classList.toggle('load', !!C); H.style.setProperty('--p', C ? `${Math.round(Math.min(1, C.charge!.t / C.charge!.max) * 100)}%` : '0%'); this.html('heavy', `${IC.salve}<span>${C ? (C.charge!.t < C.charge!.max ? `${Math.ceil(C.charge!.max - C.charge!.t)} s` : 'bereit') : 'Salve'}</span>`);
  }
  private target(u: UiState): void {
    const { s, pick } = u, q = s.get(u.sel), c = u.sel == null ? null : s.contacts.get(u.sel), on = !!q && !!c && !q.gone; this.show('target', on && !this.book); this.$.target.classList.toggle('gross', this.wide); if (!on || !q || !c) return; const P = pick.filter(armed), d = pick.length ? Math.min(...pick.map((o) => dist(o, c))) : 0, foe = q.side === 'heg', known = c.k >= 3;
    const fd = s.regie.findOf(q.id); this.html('tname', known ? esc(q.name) : fd ? 'Schwaches Signal' : c.k >= 2 ? ((q.guise ? CLASSES[q.guise] : q.cls).L > 600 ? 'Großes Schiff' : 'Kleines Schiff') : 'Unbekanntes Signal'); this.html('tdist', `${c.err > 500 ? 'etwa ' : ''}${km(d)}`); this.$.target.classList.toggle('foe', foe && known); this.$.target.classList.toggle('lost', !c.now);
    const age = Math.round(s.t - c.at), st = q.dead ? 'zerstört' : q.beaten === 'ergeben' ? 'hat aufgegeben' : !c.now ? `seit ${age} s nicht mehr bemerkt` : !known ? 'näher heran, um mehr zu erkennen' : !foe ? q.cls.text : ({ kampf: 'greift an', sucht: 'sucht nach uns', flucht: 'flieht', horcht: 'ist aufmerksam geworden', tankt: 'wird betankt', dock: 'liegt im Dock, Schilde unten', runde: 'auf Rundfahrt', wache: 'liegt still', folgt: 'fährt Geleitschutz', faehrt: 'auf der Durchfahrt', anflug: 'greift an', zurueck: 'kehrt um', liegt: q.cls.text, ergeben: '' } as Record<string, string>)[q.mood] ?? '';
    const full = c.k >= 4 && known && foe, out = full ? (Object.keys(q.sys) as SysId[]).filter((k) => q.sys[k]!.out).map((k) => SYS4[k]) : []; const K = full && !q.beaten && !q.dead ? chiefOf(q.name) : undefined; this.html('tinfo', `<span>${esc(st)}</span>${K && q.habit ? `<span class="kom">${esc(`${K.rank} ${K.last}`)}${q.known || knowsChief(K.ship) ? `: ${HABITS[q.habit].short}` : ''}</span>` : ''}${out.length ? `<span class="out">Ausgefallen: ${out.join(', ')}</span>` : ''}${full && q.fires && !q.dead ? '<span class="out">Feuer an Bord</span>' : ''}${full && !q.beaten && q.over > 0 ? `<span class="gut">Schild zusammengebrochen: ${Math.ceil(q.over)} s</span>` : full && !q.beaten && q.foc != null ? `<span>Schild gebündelt: ${SEC[q.foc]}</span>` : ''}${foe && known && !q.beaten && s.naive(q.id) && c.now ? '<span class="gut">ahnungslos</span>' : ''}`);
    this.html('tbars', full && !q.dead && !q.beaten ? `<i class="h" style="--v:${((q.hull / q.hullMax) * 100).toFixed(0)}%"></i>${q.shMax ? `<div class="${q.foc != null ? 'foc' : ''}">${[3, 0, 2, 1].map((i) => `<i title="${SEC[i]}" class="${q.foc === i ? 'on' : ''}" style="--v:${(q.foc == null ? (q.shield[i] / q.shMax) * 100 : q.foc === i ? (q.shield.reduce((a, b) => a + b, 0) / q.shMax) * 25 : 0).toFixed(0)}%"></i>`).join('')}</div>` : ''}` : '');
    const inR = P.filter((o) => dist(o, c) < reachOf(o.cls)), att = P.length > 0 && P.every((o) => o.target === q.id && o.battle), odds = att || inR.length ? Math.max(0, ...P.map((o) => s.odds(o, q.id))) : 0, reach = P.length ? Math.max(...P.map((o) => reachOf(o.cls))) : 0;
    const w = this.wide, tag = !w && foe && !q.beaten && !q.dead ? (q.over > 0 && full ? `Schild weg: ${Math.ceil(q.over)} s` : known && s.naive(q.id) && c.now ? 'ahnungslos' : full && out.length ? `${out[0]} aus` : '') : '';
    this.html('tact', `${tag ? `<small class="gut">${tag}</small>` : ''}${fd && fd.state === 'offen' ? `<small>${w ? `${!fd.checked && s.probesLeft ? 'Eine Sonde zeigt, ob es eine Falle ist. ' : ''}Zum Bergen langsam auf 1,5 km heran` : 'bis auf 1,5 km heran'}</small>` : !foe || q.dead || q.beaten || !P.length ? '' : c.k < 2 ? (w ? '<small>Noch zu ungenau zum Zielen</small>' : '') : `<button class="btn small ${att ? '' : 'primary'}" data-sf="${att ? 'cease' : 'attack'}">${att ? 'Abbrechen' : 'Angreifen'}</button>${w ? `<small>${att ? (inR.length ? `Trefferaussicht ${odds > 0.66 ? 'gut' : odds > 0.4 ? 'mittel' : 'schlecht'}` : `noch ${km(Math.max(0, d - reach))} bis zur Reichweite`) : inR.length ? 'in Reichweite' : `Reichweite ${km(reach)}`}</small>` : ''}`}`);
  }
  /** ganzflächige Szene: Besprechung oder Nachspiel, eine Zeile nach der anderen */
  film(html: string | null): void { this.show('film', !!html); if (html) this.html('film', html); this.el.classList.toggle('filming', !!html); }
  get filming(): boolean { return !this.$.film.hidden; }
  destroy(): void { this.el.remove(); }
}
