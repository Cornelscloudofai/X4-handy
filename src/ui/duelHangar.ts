// Gefechtshangar des Schweren Gefechts: die Dragon auf der Plattform, an ihr sichtbar, was eingebaut ist – glühende
// Rohrpaare in der Farbe ihrer Waffe, echte Türme auf den Sockeln, der Schild als Hülle. Die Bugpaare feuern der Reihe
// nach zur Probe. Plaketten führen zu den Plätzen, antippen öffnet die Schublade mit Karten (Aufbau und Stil wie der
// Hangar des Welleneinsatzes, siehe loadoutView.ts)
import { DUEL_SHIPS, DUEL_SHIP_IDS, ROHR, SPECIAL, type DuelShipDef, type DuelShipId } from '../minigames/duelShip';
import { hunt, huntShip } from '../minigames/duelHunt';
import { fmtStat, modStats, type ModStat } from '../minigames/mods';
import { FOES } from '../minigames/duelFoe';
import { GRADE, PARTS, PART_IDS, duelMods, fitted, loot, lootSlots, partFits, partStats } from '../minigames/duelLoot';
import { FISH, GUNS, MIS_IDS, SHIELD_K, TURS, duelGear, duelShip, gunsFor, homeK, turName, wingGroup, tursFor, twin, type DuelGear, type DuelShield, type GearSlot, type Gun, type GunId, type TurId } from '../minigames/duelGear';
import { spriteUrl, turretSprite } from '../render/shipArt';
import hall from '../assets/hangar/hangar-deck-2.jpg';
import { trickSvg } from '../minigames/duelTrickView';
import { specialCards } from './duelQuestView';
import { esc } from './dom';
import { LTURRETS } from '../minigames/loadout';
import { icon } from './icons';
import { HULL_FRAC, hallZoom, hullCqh } from './loadoutView';

export interface DuelHangarModal { level: 1 | 2 | 3 | 4 | 5; slot?: GearSlot; /** Werte vor dem letzten Einbau */ prev?: DuelStats; /** aus der Jagd geöffnet: dorthin zurück */ jagd?: boolean; /** vom Lagebild eines Großschiffs geöffnet */ big?: number; /** Reiter der Spielseite, aus dem geöffnet wurde */ from?: import('./battleView').DuelView }
const act = (a: string, data: Record<string, string | number> = {}) => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');

/** Bild einer Waffe; ohne eigenes Bild das der nächstverwandten */
const VERWANDT: Partial<Record<GunId, string>> = { stoerblitz: 'blitz', massdriver: 'boson', reisszahn: 'plasmasalve' };
const gunImg = (id: GunId): string | undefined => spriteUrl(`waffe-${id}-ki`) ?? (VERWANDT[id] ? spriteUrl(`waffe-${VERWANDT[id]}-ki`) : undefined);
/** Rohr eines Turms in der Bordwand (nur das Rohr ist zu sehen) */
const rohrImg = (id: TurId): string | undefined => (id in LTURRETS ? spriteUrl(LTURRETS[id as keyof typeof LTURRETS].barrel) : undefined);
const turImg = (id: TurId, art = 'split-dragon'): string | undefined => turretSprite(id, art)?.img.src;
const misImg = (): string | undefined => spriteUrl('split-rakete-ki');
const shieldSvg = (heavy: boolean): string => `<svg class="dh-shieldpic" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M32 5l21 8v17c0 14-9 24-21 29C20 54 11 44 11 30V13z" stroke-width="${heavy ? 4.5 : 2}"/><path d="M32 14l13 5v12c0 9-5.5 15-13 19-7.5-4-13-10-13-19V19z" stroke-width="${heavy ? 2.5 : 1}" opacity=".55"/></svg>`;

// ---------- Werte ----------

/** volle Salve in Spielpunkten je Wirkung, bezogen auf die Zeit aus Laden und Nachladen (Pulslaser = 1) */
const pace = (g: Gun): number => 3.9 / (1.8 * g.charge + 2.1 * g.reload);
/** Schaden je Sekunde eines Turms gegen das Schiff */
const turRate = (q: (typeof TURS)[TurId]): number => (q.n * q.dmg) / (q.cd + (q.n - 1) * q.gap);
export interface DuelStats { schild: number; rumpf: number; system: number; abwehr: number; halten: number }
export function duelStats(g: DuelGear): DuelStats {
  const D = DUEL_SHIPS[g.ship ?? 'dragon'], M = duelMods(D.id), k = (id: ModStat) => 1 + (M[id] ?? 0);
  const speed = (3.9 / (1.8 * D.charge + 2.1 * D.reload)) * k('rate') * D.dmg * k('dmg'), n = D.tur.length;
  const best = (f: (q: Gun) => number) => Math.max(...g.guns.map((id) => speed * 165 * GUNS[id].tot * twin(g, id) * homeK(D.id, id) * f(GUNS[id]) * pace(GUNS[id])));
  return {
    schild: best((q) => q.sh * (1 - q.pierce)), rumpf: best((q) => q.hu), system: best((q) => (q.ion ? 1.7 : q.hu * q.sys)),
    abwehr: n ? Math.min(97, D.tur.reduce((a, t) => a + TURS[g.tur[t.g]].guard / n, 0) * (n > 2 ? 1.1 : 1)) : 0, halten: D.body.shMax * SHIELD_K[g.shield].cap * k('shield'),
  };
}
const STAT: [keyof DuelStats, string, number, (v: number) => string][] = [
  ['schild', 'Gegen Schild', 520, (v) => `${Math.round(v)}`], ['rumpf', 'Gegen Rumpf', 640, (v) => `${Math.round(v)}`], ['system', 'Gegen Systeme', 860, (v) => `${Math.round(v)}`],
  ['abwehr', 'Torpedoabwehr', 100, (v) => `${Math.round(v)} %`], ['halten', 'Eigener Schild', 440, (v) => `4 × ${Math.round(v)}`],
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
function shots(D: DuelShipDef, id: GunId, i: number, solo: boolean): string {
  const g = GUNS[id], n = g.look === 'strahl' ? 1 : Math.min(3, Math.ceil(g.n / 2));
  // reihum: jedes Paar hat ein Drittel der Runde; in der Schublade feuert nur das gewählte
  const span = solo ? 2.4 : 6, start = solo ? 0.3 : 0.6 + i * 2;
  return D.slots[i].us.map((u, z) => { const d = u < 0 || (!u && z) ? -1 : 1; return Array.from({ length: n }, (_, k) => `<i class="dh-shot ${g.look}" style="left:${pct(0.5 + u)};top:${pct(D.slots[i].v)};--c:${g.color};--n:${d * (k + 1)};animation-duration:${span}s;animation-delay:${(start + k * 0.13 + (d > 0 ? 0.05 : 0)).toFixed(2)}s"></i>`).join(''); }).join('');
}
function rig(g: DuelGear, slot?: GearSlot): string {
  const D = DUEL_SHIPS[g.ship ?? 'dragon'];
  const guns = g.guns.map((id, i) => {
    const solo = slot === `g${i}`, quiet = !!slot && !solo;
    return D.slots[i].us.map((u) => `<i class="dh-mount ${solo ? 'on' : ''}" style="left:${pct(0.5 + u)};top:${pct(D.slots[i].v)};--c:${GUNS[id].color}"></i>`).join('') + (quiet ? '' : shots(D, id, i, solo));
  }).join('');
  // Türme in der Bordwand: erst die Rohre, darüber noch einmal der Rumpf bis zur Kante
  const wings = D.tur.flatMap((q, i) => (q.wing ? [{ q, i, wing: q.wing }] : []));
  const rohre = wings.map(({ q, i }) => { const on = slot === `t${q.g}`, sd = q.u < 0 ? -1 : 1; return `<img class="dh-rohr ${on ? 'on' : ''}" src="${rohrImg(g.tur[q.g]) ?? ''}" alt="" style="left:${pct(0.5 + q.u)};top:${pct(0.5 + q.v - ROHR.len * (1 - ROHR.root))};height:${pct(ROHR.len)};transform-origin:50% ${pct(1 - ROHR.root)};--a:${sd * 8}deg;--b:${sd * 62}deg;animation-delay:${i * -1.7}s">`; }).join('')
    + wings.map(({ wing }) => `<img class="dh-platte" src="${spriteUrl(`${D.art}-ki`) ?? ''}" alt="" style="clip-path:polygon(${wing.cover.map(([x, y]) => `${pct(0.5 + x)} ${pct(0.5 + y)}`).join(',')})">`).join('');
  const turs = rohre + D.tur.map(({ u, v, g: grp, big, wing, belly }, i) => {
    if (wing) return '';
    // Bauchtürme liegen unter dem Rumpf: nur ein gestrichelter Kreis, solange ihr Platz gewählt ist
    if (belly) return slot === `t${grp}` ? `<i class="dh-bauch" style="left:${pct(0.5 + u)};top:${pct(0.5 + v)};width:${pct(D.turD * 1.3)}"></i>` : '';
    const id = g.tur[grp], t = turretSprite(id, D.art);
    if (!t) return '';
    const w = (D.turD * (big ? 1.75 : 1)) / t.d;
    // Drehpunkt des Turms liegt auf dem Sockel, das Bild hängt darum herum
    return `<img class="dh-tur ${slot === `t${grp}` ? 'on' : ''}" src="${t.img.src}" alt="" style="left:${pct(0.5 + u - t.px * w)};top:${pct(0.5 + v - t.py * w)};width:${pct(w)};transform-origin:${pct(t.px)} ${pct(t.py)};animation-delay:${i * -2.3}s">`;
  }).join('');
  return `<div class="dh-rig"><i class="dh-hull ${g.shield} ${slot === 'shield' ? 'on' : ''}"></i>${turs}${guns}${slot === 'missile' ? `<i class="dh-mount on" style="left:50%;top:27%;--c:${FISH[g.missile].color}"></i>` : ''}</div>`;
}

// ---------- Plätze und Karten ----------

const ROLE: Record<Gun['icon'], [string, string]> = { schild: ['Schild', '#7ffff0'], huelle: ['Rumpf', '#ffb46b'], system: ['Systeme', '#b98cff'], lanze: ['Präzision', '#d9c8ff'], streu: ['Nahkampf', '#ffc070'] };
const bar = (label: string, v: number, max: number) => `<span class="dh-bar"><small>${label}</small><u><b style="width:${Math.max(4, Math.min(100, (v / max) * 100)).toFixed(0)}%"></b></u></span>`;
function card(o: { slot: GearSlot; id: string; on: boolean; name: string; text: string; color: string; img?: string; svg?: string; role?: [string, string]; bars: string; cls?: string; native?: boolean }): string {
  return `<button class="hgr-card dh-card ${o.on ? 'on' : ''} ${o.native ? 'native' : ''}" style="--c:${o.color}" ${act('duel-gear', { slot: o.slot, id: o.id })} aria-pressed="${o.on}">
    ${o.role ? `<span class="hgr-role" style="--r:${o.role[1]}">${o.role[0]}</span>` : ''}${o.on ? '<span class="hgr-badge">Eingebaut</span>' : ''}
    <span class="hgr-art ${o.cls ?? ''}">${o.img ? `<img src="${o.img}" alt="" class="item">` : o.svg ?? ''}</span>
    <span class="hgr-nm">${esc(o.name)}</span><span class="dh-text">${esc(o.text)}</span><span class="dh-bars">${o.bars}</span></button>`;
}
function drawer(slot: GearSlot, g: DuelGear): { title: string; sub: string; body: string } {
  const D = DUEL_SHIPS[g.ship ?? 'dragon'];
  const cards = (list: string[]) => `<div class="hgr-cards" data-key="cards-${slot}">${list.join('')}</div>`, note = (b: string, t: string) => `<div class="hgr-desc"><b>${esc(b)}:</b> ${t}</div>`;
  if (slot === 'special') return { title: 'Fähigkeit', sub: 'Eine davon nimmst du mit ins Gefecht. Neue bekommst du für Aufgaben', body: specialCards(D.id) };
  if (slot[0] === 'g') {
    const i = Number(slot[1]), cur = g.guns[i], W = GUNS[cur], sec = (v: number) => `${v.toLocaleString('de-DE', { maximumFractionDigits: 1 })} s`;
    return {
      title: D.slots[i].name, sub: `${D.slots[i].us.length > 1 ? 'Zwei Rohre' : 'Ein Rohr'}, eine geladene Salve. Antippen baut ein und feuert zur Probe`,
      body: cards(gunsFor(D.id).map((id) => { const q = GUNS[id], k = 165 * q.tot * pace(q); return card({ slot, id, on: id === cur, name: q.name, text: `${homeK(D.id, id) > 1 ? 'Werftwaffe, +15 %: ' : ''}${q.text}`, color: q.color, img: gunImg(id), native: homeK(D.id, id) > 1, role: ROLE[q.icon], bars: bar('Schild', k * q.sh * (1 - q.pierce), 260) + bar('Rumpf', k * q.hu, 260) + bar('System', q.ion ? 320 : k * q.hu * q.sys, 320) }); }))
        + note(W.name, `lädt ${sec(1.8 * W.charge * D.charge)}, danach ${sec(2.1 * W.reload * D.reload)} Pause. ${W.pierce ? `${Math.round(W.pierce * 100)} % gehen am Schild vorbei. ` : ''}${W.gimbal != null ? 'Trifft sofort. ' : `Geschosse mit ${Math.round(W.v)} m/s. `}Reichweite ${Math.round(W.range)} m.${new Set(g.guns).size < 3 ? '<small>Gleiche Paare feuern gemeinsam, die Salve wird etwas stärker.</small>' : ''}`),
    };
  }
  if (slot[0] === 't') {
    const i = Number(slot[1]), cur = g.tur[i];
    return {
      title: D.groups[i], sub: 'Schießt von selbst nach deinem Auftrag, auf seiner Seite schneller',
      body: cards(tursFor(D.id, i).map((id) => { const q = TURS[id]; return card({ slot, id, on: id === cur, name: turName(D.id, i, id), text: `${homeK(D.id, id) > 1 ? 'Werftwaffe, +15 %: ' : ''}${q.text}`, color: q.color, img: wingGroup(D.id, i) ? rohrImg(id) : turImg(id, D.art), cls: 'dh-tall', native: homeK(D.id, id) > 1, bars: bar('Abwehr', q.guard, 100) + bar('Schild', turRate(q) * q.sh, 9) + bar('System', turRate(q) * q.hu * q.sys, 13) }); }))
        + note(turName(D.id, i, cur), 'Aufträge im Gefecht: <b>Abwehr</b> schießt Torpedos ab, <b>Niederhalten</b> lässt ihre Schildseite nicht nachladen, <b>Systeme</b> zerlegt Bauteile durch die offene Seite.'),
    };
  }
  if (slot === 'beute') {
    const L = loot(), on = fitted(D.id), n = lootSlots(D.id);
    return {
      title: 'Beute', sub: `${n === 1 ? 'Ein Platz' : `${n} Plätze`} auf ${D.name === 'Waran' ? 'dem' : 'der'} ${D.name}. Jedes Teil bringt etwas und kostet etwas`,
      body: cards([...PART_IDS].sort((a, b) => Number(!!L.have[b]) - Number(!!L.have[a])).map((id) => {
        const P = PARTS[id], g0 = L.have[id] ?? 0, fits = partFits(id, D.id), is = on.includes(id);
        if (!g0) return `<div class="hgr-card dh-card dh-part none"><span class="hgr-nm">Noch nicht gefunden</span><span class="dh-text">Steckt in: ${esc(FOES[P.from].name)}</span></div>`;
        return `<button class="hgr-card dh-card dh-part ${is ? 'on' : ''}" ${fits ? act('duel-part', { id }) : 'disabled'} aria-pressed="${is}"><small>${is ? '<b>Eingebaut</b> · ' : ''}${GRADE[g0 - 1].name}</small><span class="hgr-nm">${esc(P.name)}</span><span class="dh-text">${esc(P.text)}</span><span class="dh-pm">${partStats(id, g0).map(([s, v]) => `<i class="${v > 0 ? 'plus' : 'minus'}">${fmtStat(s, v)}</i>`).join('')}${fits ? '' : `<i class="minus">passt nicht auf ${D.name === 'Waran' ? 'den' : 'die'} ${D.name}</i>`}</span></button>`;
      })) + note('Woher', 'Ergibt sich ein Gegner, ist ein Teil sicher. Aus einem Wrack lässt sich jedes zweite Mal etwas bergen. Ein doppelter Fund verbessert das vorhandene Stück, höchstens zweimal.'),
    };
  }
  if (slot === 'missile') return {
    title: 'Raketenwerfer', sub: 'Startet sofort, ohne Aufladen',
    body: cards(MIS_IDS.map((id) => { const q = FISH[id]; return card({ slot, id, on: id === g.missile, name: q.name, text: q.text, color: q.color, img: misImg(), cls: `dh-mis n${q.n}`, role: [`${q.n * q.stock} Stück`, q.color], bars: bar('Schild', q.n * q.dmg * q.sh, 125) + bar('Rumpf', q.n * q.dmg * q.hu, 125) + bar('Takt', 1 / q.cd, 1 / 7) }); }))
      + (D.torps ? note('Torpedo', `${FISH.torpedo.text}. ${FISH.torpedo.stock} an Bord, alle ${FISH.torpedo.cd} Sekunden einer. Ihre Türme können ihn abschießen.`) : ''),
  };
  return {
    title: 'Schild', sub: 'Gilt für alle vier Seiten',
    body: cards((['leicht', 'schwer'] as DuelShield[]).map((id) => { const q = SHIELD_K[id]; return card({ slot, id, on: id === g.shield, name: q.name, text: q.text, color: '#6fe0d0', svg: shieldSvg(id === 'schwer'), bars: bar('Kraft', q.cap, 1.6) + bar('Laden', q.regen, 1.1) + bar('Beginn', 1 / q.wait, 1.1) }); }))
      + note(SHIELD_K[g.shield].name, `je Seite ${Math.round(D.body.shMax * SHIELD_K[g.shield].cap)} Punkte, lädt nach ${(4.8 * SHIELD_K[g.shield].wait).toLocaleString('de-DE', { maximumFractionDigits: 1 })} s ohne Treffer nach.`),
  };
}

/** Schiff im Hangar: in der Jagd das, mit dem sie begann */
export const hangarShip = (m: DuelHangarModal): DuelShipId => { const h = m.jagd ? hunt() : null; return h ? huntShip(h).id : duelShip(); };
const turAt = (D: DuelShipDef, g: number): [number, number] => { const t = D.tur.filter((q) => q.g === g), q = t[g === 1 && t.length > 1 ? 1 : 0]; return [0.5 + q.u, 0.5 + q.v]; };
/** Mods, die hier nichts bewirken (Staffel, Erfassung) */
const IDLE: ModStat[] = ['launch', 'wrepair', 'whull', 'wdmg', 'lock'];
function modLine(id: DuelShipId): string {
  const list = (Object.entries(modStats(id)) as [ModStat, number][]).filter(([k, v]) => !IDLE.includes(k) && Math.abs(v) > 0.004);
  return `<p class="dh-mods">${list.length ? `<b>Werkstatt:</b> ${list.map(([k, v]) => fmtStat(k, v)).join(', ')}` : 'Keine Modifikationen eingebaut (Werkstatt im Hangar)'}</p>`;
}

export function duelHangarView(m: DuelHangarModal): string {
  const id = hangarShip(m), D = DUEL_SHIPS[id], g = duelGear(id), open = !!m.slot, st = duelStats(g), ship = spriteUrl(`${D.art}-ki`), spc = g.special ?? D.special, X = SPECIAL[spc];
  const hots: { slot: GearSlot; at: [number, number]; place: string; name: string; color: string; img?: string; svg?: string; cls?: string }[] = [
    ...g.guns.map((id, i) => ({ slot: `g${i}` as GearSlot, at: [0.5 + D.slots[i].us[i === 1 ? D.slots[i].us.length - 1 : 0], D.slots[i].v] as [number, number], place: D.slots[i].name, name: GUNS[id].name, color: GUNS[id].color, img: gunImg(id) })),
    ...(D.missiles ? [{ slot: 'missile' as const, at: [0.5, 0.27] as [number, number], place: D.torps ? 'Werfer · Torpedos' : 'Werfer', name: FISH[g.missile].name, color: FISH[g.missile].color, img: misImg(), cls: 'dh-mis' }] : []),
    ...g.tur.map((id, i) => ({ slot: `t${i}` as GearSlot, at: turAt(D, i), place: D.groups[i], name: turName(D.id, i, id), color: TURS[id].color, img: wingGroup(D.id, i) ? rohrImg(id) : (wingGroup(D.id, i) ? rohrImg(id) : turImg(id, D.art)), cls: 'dh-tall' })),
    { slot: 'special' as const, at: [0.5, 0.42], place: 'Fähigkeit', name: X.name, color: X.color, svg: trickSvg(spc) },
    { slot: 'beute' as const, at: [0.5, 0.6], place: 'Beute', name: fitted(id).map((q) => PARTS[q].name).join(', ') || (Object.keys(loot().have).length ? 'nichts eingebaut' : 'noch keine'), color: '#ffd27a', svg: '<svg class="dh-shieldpic" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" aria-hidden="true"><path d="M10 24l22-12 22 12v20L32 56 10 44z"/><path d="M10 24l22 12 22-12M32 36v20"/></svg>' },
    { slot: 'shield', at: [0.5, 0.72], place: 'Schild', name: SHIELD_K[g.shield].name, color: '#6fe0d0', svg: shieldSvg(g.shield === 'schwer'), cls: 'dh-wide' },
  ];
  // füllt der Schild die letzte Lücke, bleibt er so schmal wie die übrigen
  if (hots.length % 2 === 0) hots[hots.length - 1].cls = '';
  const hotHtml = hots.map((h) => `<button class="hgr-hot dh-hot ${h.cls === 'dh-wide' ? 'dh-wide' : ''}" style="--c:${h.color}" data-anchor="${h.at.join(',')}" ${act('duel-slot', { slot: h.slot })}><i class="${h.cls ?? ''}">${h.img ? `<img src="${h.img}" alt="">` : h.svg ?? ''}</i><span><small>${esc(h.place)}</small><b>${esc(h.name)}</b></span></button>`).join('');
  const d = m.slot ? drawer(m.slot, g) : { title: '', sub: '', body: '' };
  return `<div class="modal full hgr dh ${open ? 'open' : ''} bay-m" role="dialog" aria-modal="true" aria-label="Gefechtshangar" style="--hgr-bg:url('${hall}');--dz:${hallZoom('dragon').toFixed(4)};--dmid:25.5cqh;--sy:25.5cqh;--k:${((hullCqh('dragon') * (id === 'sturmfregatte' ? 0.94 : 0.86)) / 30 / HULL_FRAC[id]).toFixed(4)};--hf:${HULL_FRAC[id]}">
    <div class="hgr-bgl"></div><div class="dh-light"></div>
    <div class="hgr-top">
      <button class="hgr-back" ${act(open ? 'duel-slot' : 'duel-back')} aria-label="Zurück">${icon('back', 20)}</button>
      <div class="hgr-crumbs"><small>${esc(D.text)}</small><b>${D.name} <em>${D.role}</em></b></div>
    </div>
    ${m.jagd || m.big ? '' : `<div class="dh-ships">${DUEL_SHIP_IDS.map((q) => `<button class="${q === id ? 'on' : ''}" ${act('duel-ship', { id: q })} aria-pressed="${q === id}"><img src="${spriteUrl(`${DUEL_SHIPS[q].art}-ki`) ?? ''}" alt=""><b>${DUEL_SHIPS[q].name}</b></button>`).join('')}</div>`}
    <div class="hgr-stage">
      <div class="hgr-ship dh-ship">${ship ? `<img src="${ship}" alt="${D.name}">` : ''}${rig(g, m.slot)}</div>
      <svg class="hgr-lines" aria-hidden="true"></svg>
      <div class="hgr-hots">${hotHtml}</div>
    </div>
    <div class="hgr-stats"><p class="dh-role"><b style="color:${X.color}">${X.name}:</b> ${esc(X.text)}.</p>${gauges(st, m.prev)}${modLine(id)}</div>
    <div class="hgr-foot"><button class="btn" ${act('duel-back')}>Zurück</button>${m.jagd || m.big ? '' : `<button class="btn primary" ${act('duel-launch')}>${icon('play', 16)}Ins Gefecht · Stufe ${m.level}</button>`}</div>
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
  const g = duelGear(), D = DUEL_SHIPS[g.ship ?? 'dragon'], ship = spriteUrl(`${D.art}-ki`);
  return `<button class="dh-teaser" style="background-image:url('${hall}')" ${act('duel-hangar')}>
    <span class="dh-tship">${ship ? `<img src="${ship}" alt="">` : ''}</span>
    <span class="dh-ttxt"><small>Gefechtshangar</small><b>${D.name} bewaffnen</b><span class="dh-tguns">${g.guns.map((id) => `<i style="--c:${GUNS[id].color}">${gunImg(id) ? `<img src="${gunImg(id)}" alt="">` : ''}</i>`).join('')}</span><em>${g.guns.map((id) => GUNS[id].short).join(' · ')}</em></span>${icon('chev', 22, 'chev')}</button>`;
}
