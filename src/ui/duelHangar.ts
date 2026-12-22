// Gefechtshangar des Schweren Gefechts: die Dragon auf der Plattform, an ihr sichtbar, was eingebaut ist – glühende
// Rohrpaare in der Farbe ihrer Waffe, echte Türme auf den Sockeln, der Schild als Hülle. Die Bugpaare feuern der Reihe
// nach zur Probe. Plaketten führen zu den Plätzen, antippen öffnet die Schublade mit Karten (Aufbau und Stil wie der
// Hangar des Welleneinsatzes, siehe loadoutView.ts)
import { FISH, GUNS, GUNS_P, GUNS_V, GUN_IDS, MIS_IDS, SHIELD_K, TURRETS_P, TURS, TUR_IDS, duelGear, twin, type DuelGear, type DuelShield, type GearSlot, type Gun, type GunId, type TurId } from '../minigames/duelGear';
import { spriteUrl, turretSprite } from '../render/shipArt';
import hall from '../assets/hangar/hangar-deck-2.jpg';
import { esc } from './dom';
import { icon } from './icons';
import { hallZoom, hullCqh } from './loadoutView';

export interface DuelHangarModal { level: 1 | 2 | 3 | 4 | 5; slot?: GearSlot; /** Werte vor dem letzten Einbau */ prev?: DuelStats; /** aus der Jagd geöffnet: dorthin zurück */ jagd?: boolean }
const act = (a: string, data: Record<string, string | number> = {}) => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');

/** Bild einer Waffe; ohne eigenes Bild das der nächstverwandten */
const gunImg = (id: GunId): string | undefined => spriteUrl(`waffe-${id === 'stoerblitz' ? 'blitz' : id === 'massdriver' ? 'boson' : id}-ki`);
const turImg = (id: TurId): string | undefined => turretSprite(id, 'split-dragon')?.img.src;
const misImg = (): string | undefined => spriteUrl('split-rakete-ki');
const shieldSvg = (heavy: boolean): string => `<svg class="dh-shieldpic" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M32 5l21 8v17c0 14-9 24-21 29C20 54 11 44 11 30V13z" stroke-width="${heavy ? 4.5 : 2}"/><path d="M32 14l13 5v12c0 9-5.5 15-13 19-7.5-4-13-10-13-19V19z" stroke-width="${heavy ? 2.5 : 1}" opacity=".55"/></svg>`;

// ---------- Werte ----------

/** volle Salve in Spielpunkten je Wirkung, bezogen auf die Zeit aus Laden und Nachladen (Pulslaser = 1) */
const pace = (g: Gun): number => 3.9 / (1.8 * g.charge + 2.1 * g.reload);
/** Schaden je Sekunde eines Turms gegen das Schiff */
const turRate = (q: (typeof TURS)[TurId]): number => (q.n * q.dmg) / (q.cd + (q.n - 1) * q.gap);
export interface DuelStats { schild: number; rumpf: number; system: number; abwehr: number; halten: number }
export function duelStats(g: DuelGear): DuelStats {
  const best = (f: (q: Gun) => number) => Math.max(...g.guns.map((id) => 165 * GUNS[id].tot * twin(g, id) * f(GUNS[id]) * pace(GUNS[id])));
  return {
    schild: best((q) => q.sh * (1 - q.pierce)), rumpf: best((q) => q.hu), system: best((q) => (q.ion ? 1.7 : q.hu * q.sys)),
    abwehr: g.tur.reduce((a, t) => a + TURS[t].guard / 2, 0), halten: 150 * SHIELD_K[g.shield].cap,
  };
}
const STAT: [keyof DuelStats, string, number, (v: number) => string][] = [
  ['schild', 'Gegen Schild', 300, (v) => `${Math.round(v)}`], ['rumpf', 'Gegen Rumpf', 300, (v) => `${Math.round(v)}`], ['system', 'Gegen Systeme', 360, (v) => `${Math.round(v)}`],
  ['abwehr', 'Torpedoabwehr', 100, (v) => `${Math.round(v)} %`], ['halten', 'Eigener Schild', 260, (v) => `4 × ${Math.round(v)}`],
];
function gauges(cur: DuelStats, prev?: DuelStats): string {
  return STAT.map(([k, label, max, fmt]) => {
    const f = (v: number) => Math.max(3, Math.min(100, (v / max) * 100)), a = cur[k], b = prev ? prev[k] : a, up = a > b * 1.001, down = a < b * 0.999, lo = Math.min(f(a), f(b)), hi = Math.max(f(a), f(b));
    return `<div class="hgr-g ${up ? 'up' : down ? 'down' : ''}"><span>${label}</span><div class="hgr-bar"><b style="width:${lo.toFixed(1)}%"></b><u style="left:${lo.toFixed(1)}%;width:${(hi - lo).toFixed(1)}%"></u></div><em>${fmt(a)}</em></div>`;
  }).join('');
}

// ---------- Schiff mit eingebauter Bewaffnung ----------

const pct = (v: number) => `${(v * 100).toFixed(2)}%`;
/** Probeschuss: je nach Art der Waffe ein anderer Umriss, beide Rohre des Paars */
function shots(id: GunId, i: number, solo: boolean): string {
  const g = GUNS[id], off = GUNS_P[i], n = g.look === 'strahl' ? 1 : Math.min(3, Math.ceil(g.n / 2));
  // reihum: jedes Paar hat ein Drittel der Runde; in der Schublade feuert nur das gewählte
  const span = solo ? 2.4 : 6, start = solo ? 0.3 : 0.6 + i * 2;
  return [-1, 1].map((d) => Array.from({ length: n }, (_, k) => `<i class="dh-shot ${g.look}" style="left:${pct(0.5 + d * off)};top:${pct(GUNS_V[i])};--c:${g.color};--n:${d * (k + 1)};animation-duration:${span}s;animation-delay:${(start + k * 0.13 + (d > 0 ? 0.05 : 0)).toFixed(2)}s"></i>`).join('')).join('');
}
function rig(g: DuelGear, slot?: GearSlot): string {
  const guns = g.guns.map((id, i) => {
    const solo = slot === `g${i}`, quiet = !!slot && !solo;
    return [-1, 1].map((d) => `<i class="dh-mount ${solo ? 'on' : ''}" style="left:${pct(0.5 + d * GUNS_P[i])};top:${pct(GUNS_V[i])};--c:${GUNS[id].color}"></i>`).join('') + (quiet ? '' : shots(id, i, solo));
  }).join('');
  const turs = g.tur.map((id, i) => {
    const t = turretSprite(id, 'split-dragon'), [u, v] = TURRETS_P[i];
    if (!t) return '';
    const w = 0.075 / t.d;
    // Drehpunkt des Turms liegt auf dem Sockel, das Bild hängt darum herum
    return `<img class="dh-tur ${slot === `t${i}` ? 'on' : ''}" src="${t.img.src}" alt="" style="left:${pct(0.5 + u - t.px * w)};top:${pct(0.5 + v - t.py * w)};width:${pct(w)};transform-origin:${pct(t.px)} ${pct(t.py)};animation-delay:${i * -2.3}s">`;
  }).join('');
  return `<div class="dh-rig"><i class="dh-hull ${g.shield} ${slot === 'shield' ? 'on' : ''}"></i>${turs}${guns}${slot === 'missile' ? `<i class="dh-mount on" style="left:50%;top:27%;--c:${FISH[g.missile].color}"></i>` : ''}</div>`;
}

// ---------- Plätze und Karten ----------

const ROLE: Record<Gun['icon'], [string, string]> = { schild: ['Schild', '#7ffff0'], huelle: ['Rumpf', '#ffb46b'], system: ['Systeme', '#b98cff'], lanze: ['Präzision', '#d9c8ff'], streu: ['Nahkampf', '#ffc070'] };
const GUN_PLACE = ['Bugpaar außen', 'Bugpaar Mitte', 'Bugpaar innen'], TUR_PLACE = ['Turm Backbord', 'Turm Steuerbord'];
const bar = (label: string, v: number, max: number) => `<span class="dh-bar"><small>${label}</small><u><b style="width:${Math.max(4, Math.min(100, (v / max) * 100)).toFixed(0)}%"></b></u></span>`;
function card(o: { slot: GearSlot; id: string; on: boolean; name: string; text: string; color: string; img?: string; svg?: string; role?: [string, string]; bars: string; cls?: string }): string {
  return `<button class="hgr-card dh-card ${o.on ? 'on' : ''}" style="--c:${o.color}" ${act('duel-gear', { slot: o.slot, id: o.id })} aria-pressed="${o.on}">
    ${o.role ? `<span class="hgr-role" style="--r:${o.role[1]}">${o.role[0]}</span>` : ''}${o.on ? '<span class="hgr-badge">Eingebaut</span>' : ''}
    <span class="hgr-art ${o.cls ?? ''}">${o.img ? `<img src="${o.img}" alt="" class="item">` : o.svg ?? ''}</span>
    <span class="hgr-nm">${esc(o.name)}</span><span class="dh-text">${esc(o.text)}</span><span class="dh-bars">${o.bars}</span></button>`;
}
function drawer(slot: GearSlot, g: DuelGear): { title: string; sub: string; body: string } {
  const cards = (list: string[]) => `<div class="hgr-cards" data-key="cards-${slot}">${list.join('')}</div>`, note = (b: string, t: string) => `<div class="hgr-desc"><b>${esc(b)}:</b> ${t}</div>`;
  if (slot[0] === 'g') {
    const i = Number(slot[1]), cur = g.guns[i], W = GUNS[cur], sec = (v: number) => `${v.toLocaleString('de-DE', { maximumFractionDigits: 1 })} s`;
    return {
      title: GUN_PLACE[i], sub: 'Zwei Rohre, eine geladene Salve. Antippen baut ein und feuert zur Probe',
      body: cards(GUN_IDS.map((id) => { const q = GUNS[id], k = 165 * q.tot * pace(q); return card({ slot, id, on: id === cur, name: q.name, text: q.text, color: q.color, img: gunImg(id), role: ROLE[q.icon], bars: bar('Schild', k * q.sh * (1 - q.pierce), 260) + bar('Rumpf', k * q.hu, 260) + bar('System', q.ion ? 320 : k * q.hu * q.sys, 320) }); }))
        + note(W.name, `lädt ${sec(1.8 * W.charge)}, danach ${sec(2.1 * W.reload)} Pause. ${W.pierce ? `${Math.round(W.pierce * 100)} % gehen am Schild vorbei. ` : ''}${W.gimbal != null ? 'Trifft sofort. ' : `Geschosse mit ${Math.round(W.v)} m/s. `}Reichweite ${Math.round(W.range)} m.${new Set(g.guns).size < 3 ? '<small>Gleiche Paare feuern gemeinsam, die Salve wird etwas stärker.</small>' : ''}`),
    };
  }
  if (slot[0] === 't') {
    const i = Number(slot[1]), cur = g.tur[i];
    return {
      title: TUR_PLACE[i], sub: 'Schießt von selbst nach deinem Auftrag, auf seiner Seite schneller',
      body: cards(TUR_IDS.map((id) => { const q = TURS[id]; return card({ slot, id, on: id === cur, name: q.name, text: q.text, color: q.color, img: turImg(id), cls: 'dh-tall', bars: bar('Abwehr', q.guard, 100) + bar('Schild', turRate(q) * q.sh, 9) + bar('System', turRate(q) * q.hu * q.sys, 13) }); }))
        + note(TURS[cur].name, 'Aufträge im Gefecht: <b>Abwehr</b> schießt Torpedos ab, <b>Niederhalten</b> lässt ihre Schildseite nicht nachladen, <b>Systeme</b> zerlegt Bauteile durch die offene Seite.'),
    };
  }
  if (slot === 'missile') return {
    title: 'Raketenwerfer', sub: 'Startet sofort, ohne Aufladen. Der Torpedo ist immer an Bord',
    body: cards(MIS_IDS.map((id) => { const q = FISH[id]; return card({ slot, id, on: id === g.missile, name: q.name, text: q.text, color: q.color, img: misImg(), cls: `dh-mis n${q.n}`, role: [`${q.n * q.stock} Stück`, q.color], bars: bar('Schild', q.n * q.dmg * q.sh, 125) + bar('Rumpf', q.n * q.dmg * q.hu, 125) + bar('Takt', 1 / q.cd, 1 / 7) }); }))
      + note('Torpedo', `${FISH.torpedo.text}. ${FISH.torpedo.stock} an Bord, alle ${FISH.torpedo.cd} Sekunden einer. Ihre Türme können ihn abschießen.`),
  };
  return {
    title: 'Schild', sub: 'Gilt für alle vier Seiten',
    body: cards((['leicht', 'schwer'] as DuelShield[]).map((id) => { const q = SHIELD_K[id]; return card({ slot, id, on: id === g.shield, name: q.name, text: q.text, color: '#6fe0d0', svg: shieldSvg(id === 'schwer'), bars: bar('Kraft', q.cap, 1.6) + bar('Laden', q.regen, 1.1) + bar('Beginn', 1 / q.wait, 1.1) }); }))
      + note(SHIELD_K[g.shield].name, `je Seite ${Math.round(150 * SHIELD_K[g.shield].cap)} Punkte, lädt nach ${(4.8 * SHIELD_K[g.shield].wait).toLocaleString('de-DE', { maximumFractionDigits: 1 })} s ohne Treffer nach.`),
  };
}

export function duelHangarView(m: DuelHangarModal): string {
  const g = duelGear(), open = !!m.slot, st = duelStats(g), ship = spriteUrl('split-dragon-ki');
  const hots: { slot: GearSlot; at: [number, number]; place: string; name: string; color: string; img?: string; svg?: string; cls?: string }[] = [
    ...g.guns.map((id, i) => ({ slot: `g${i}` as GearSlot, at: [0.5 + (i === 1 ? 1 : -1) * GUNS_P[i], GUNS_V[i]] as [number, number], place: GUN_PLACE[i], name: GUNS[id].name, color: GUNS[id].color, img: gunImg(id) })),
    { slot: 'missile', at: [0.5, 0.27], place: 'Werfer · Torpedos', name: FISH[g.missile].name, color: FISH[g.missile].color, img: misImg(), cls: 'dh-mis' },
    ...g.tur.map((id, i) => ({ slot: `t${i}` as GearSlot, at: [0.5 + TURRETS_P[i][0], 0.5 + TURRETS_P[i][1]] as [number, number], place: TUR_PLACE[i], name: TURS[id].name, color: TURS[id].color, img: turImg(id), cls: 'dh-tall' })),
    { slot: 'shield', at: [0.5, 0.72], place: 'Schild', name: SHIELD_K[g.shield].name, color: '#6fe0d0', svg: shieldSvg(g.shield === 'schwer'), cls: 'dh-wide' },
  ];
  const hotHtml = hots.map((h) => `<button class="hgr-hot dh-hot ${h.cls === 'dh-wide' ? 'dh-wide' : ''}" style="--c:${h.color}" data-anchor="${h.at.join(',')}" ${act('duel-slot', { slot: h.slot })}><i class="${h.cls ?? ''}">${h.img ? `<img src="${h.img}" alt="">` : h.svg ?? ''}</i><span><small>${esc(h.place)}</small><b>${esc(h.name)}</b></span></button>`).join('');
  const d = m.slot ? drawer(m.slot, g) : { title: '', sub: '', body: '' };
  return `<div class="modal full hgr dh ${open ? 'open' : ''} bay-m" role="dialog" aria-modal="true" aria-label="Gefechtshangar" style="--hgr-bg:url('${hall}');--dz:${hallZoom('dragon').toFixed(4)};--dmid:32cqh;--sy:32cqh;--k:${(hullCqh('dragon') / 30 / 0.858).toFixed(4)};--hf:0.858">
    <div class="hgr-bgl"></div><div class="dh-light"></div>
    <div class="hgr-top">
      <button class="hgr-back" ${act(open ? 'duel-slot' : 'duel-back')} aria-label="Zurück">${icon('back', 20)}</button>
      <div class="hgr-crumbs"><small>Schweres Gefecht · Gefechtshangar</small><b>Dragon</b></div>
    </div>
    <div class="hgr-stage">
      <div class="hgr-ship dh-ship">${ship ? `<img src="${ship}" alt="Dragon">` : ''}${rig(g, m.slot)}</div>
      <svg class="hgr-lines" aria-hidden="true"></svg>
      <div class="hgr-hots">${hotHtml}</div>
    </div>
    <div class="hgr-stats">${gauges(st, m.prev)}</div>
    <div class="hgr-foot"><button class="btn" ${act('duel-back')}>Zurück</button>${m.jagd ? '' : `<button class="btn primary" ${act('duel-launch')}>${icon('play', 16)}Ins Gefecht · Stufe ${m.level}</button>`}</div>
    <div class="hgr-drawer" aria-hidden="${open ? 'false' : 'true'}">
      <div class="hgr-grip"></div>
      <div class="hgr-dhead"><div><b>${esc(d.title)}</b><small>${esc(d.sub)}</small></div><button class="btn small" ${act('duel-slot')}>Fertig</button></div>
      <div class="hgr-dstats">${gauges(st, m.prev)}</div>
      <div class="hgr-dbody">${d.body}</div>
    </div>
  </div>`;
}

/** Einstieg auf der Spielseite: großes Bild der bewaffneten Dragon mit den drei Waffen */
export function duelTeaser(): string {
  const g = duelGear(), ship = spriteUrl('split-dragon-ki');
  return `<button class="dh-teaser" style="background-image:url('${hall}')" ${act('duel-hangar')}>
    <span class="dh-tship">${ship ? `<img src="${ship}" alt="">` : ''}</span>
    <span class="dh-ttxt"><small>Gefechtshangar</small><b>Dragon bewaffnen</b><span class="dh-tguns">${g.guns.map((id) => `<i style="--c:${GUNS[id].color}">${gunImg(id) ? `<img src="${gunImg(id)}" alt="">` : ''}</i>`).join('')}</span><em>${g.guns.map((id) => GUNS[id].short).join(' · ')}</em></span>${icon('chev', 22, 'chev')}</button>`;
}
