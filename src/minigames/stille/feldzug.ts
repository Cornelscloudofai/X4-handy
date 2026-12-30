/**
 * „Stille Fahrt“: der Feldzug. Sechs Einsätze hängen zusammen: Dieselben Schiffe fahren von Einsatz zu Einsatz, mit ihren Schäden,
 * Torpedos, Ausbauten und ihrer Erfahrung. Jeder Tag im Dock repariert, gibt der Hegemonie aber Zeit für Verstärkung. Was in einem
 * Einsatz passiert, ändert die späteren. Nur Regeln und Spielstand; die Seite dazu steht in src/ui/feldzugView.ts.
 */
import { rng, type Level } from '../common';
import type { SysId } from '../duelSim';
import { MISSIONS, missionOf, type Line, type MissionId } from './missions';
import { CHIEFS4, LESSONS, chiefOf, heir, keyOf4, type Lesson, type Rival } from './kommandanten';
import { CLASSES, isOwnId, type Class4, type OwnId } from './ships';
import { armed, type P2, type Sim } from './sim';

export type UpId = 'rohre' | 'lader' | 'daempfer' | 'empf' | 'schild' | 'umleiter' | 'schub' | 'torp' | 'platten' | 'trupp';
export interface FzShip { uid: number; id: OwnId; name: string; chief: string; hull: number; torps: number; xp: number; ups: UpId[]; kills: string[] }
export type Verstaerkung = 'wachboot' | 'korvette' | 'fregatte';
export interface Feldzug {
  v: 1; seed: number; level: Level; day: number; /** nächster Einsatz: 0 … 5, 6 = alles vorbei */ at: number; ships: FzShip[]; parts: number; uids: number; stars: (number | null)[]; log: { day: number; text: string }[]; /** was bisher geschah und später zählt */ f: Partial<Record<'gehoert' | 'senkFlucht' | 'fahrplan' | 'versorger' | 'kante' | 'verraten' | 'spulen' | 'rohr' | 'normteile' | 'geborgen', number>>; hunts: number; tries: number; talk: Line[]; end: '' | 'gewonnen' | 'verloren'; /** Kommandanten der Hegemonie, denen wir begegnet sind (nach Schiff) */ rivals?: Record<string, Rival>;
}
/** besiegte Schiffe und wer an ihrer Stelle fährt; Senkblei und Urmeter gehören zur Geschichte und bleiben */
export function heirsOf(z: Feldzug): Record<string, string> { const R = z.rivals ?? {}, out: Record<string, string> = {}, used = ['Senkblei', 'Winkelmaß', 'Richtmaß', 'Schublehre', 'Setzwaage', 'Stahlband', 'Zollstock', 'Lotrecht', 'Waagschale', 'Tara', ...Object.keys(R).filter((k) => R[k].state !== 'frei')]; for (const [ship, r] of Object.entries(R)) if (r.state !== 'frei' && ship !== 'Senkblei') { const c = CHIEFS4.find((k) => k.ship === ship); if (!c) continue; const h = heir(c.cls, used); if (h) { out[ship] = h.ship; used.push(h.ship); } } return out; }
/** gewählte Schiffe und Lage eines Einsatzes, für das Spiel */
export interface FzStart { /** Kennungen der Schiffe, für die Rückmeldung nach dem Fortsetzen */ uids: number[]; ships: FzShip[]; extra: Verstaerkung[]; hear: number; dock: number; xl: number; wings: number; senk: number; plan: boolean; kante: boolean; brief: Line[]; place?: string; /** wer von ihnen uns kennt, und wer an die Stelle eines besiegten Schiffs tritt */ rivals?: Record<string, Rival>; heirs?: Record<string, string>; done: (r: FzReport) => [string, string][] }
export interface FzReport { win: boolean; how: string; stars: number; alarms: number; time: number; ships: { hull: number; torps: number; lost: boolean; kills: string[] }[]; beaten: { cls: string; name: string; how: string }[]; flags: Record<string, number>; saved: boolean; met?: { ship: string; cls: string; state: Rival['state']; learn?: Lesson }[] }

export const UPS: Record<UpId, { name: string; text: string; cost: number; /** halber Preis, wenn das erbeutet wurde */ loot?: 'rohr' | 'normteile' }> = {
  rohre: { name: 'Lange Rohre', text: 'Bugkanonen reichen 15 % weiter und laden 10 % schneller', cost: 60, loot: 'rohr' }, lader: { name: 'Schnelllader', text: 'Alle Geschütze laden 12 % schneller nach', cost: 55 }, daempfer: { name: 'Gedämpfter Antrieb', text: 'Das Signal reicht ein Fünftel weniger weit', cost: 50 }, empf: { name: 'Große Empfänger', text: 'Fangen Signale 30 % weiter auf', cost: 40 }, schild: { name: 'Zweiter Generator', text: 'Jede Schildseite hält 30 % mehr aus', cost: 60 },
  umleiter: { name: 'Schneller Umleiter', text: 'Nach einem Zusammenbruch sind die Schilde nach 8 statt 14 Sekunden wieder da', cost: 40 }, schub: { name: 'Seitendüsen', text: 'Ausweichen ist nach 24 statt 40 Sekunden wieder bereit, dreht 15 % schneller', cost: 45 }, torp: { name: 'Torpedowerfer', text: 'Drei Torpedos mehr an Bord', cost: 45 }, platten: { name: 'Normplatten', text: '20 % mehr Rumpf', cost: 50, loot: 'normteile' }, trupp: { name: 'Zweiter Reparaturtrupp', text: 'Löscht und repariert im Kampf viel schneller', cost: 35 },
};
export const UP_IDS = Object.keys(UPS) as UpId[], MAX_UPS = 3, FLEET = 4;
export const SHIP_COST: Record<OwnId, number> = { dragon: 80, cobra: 90, sturmfregatte: 150, klapperschlange: 260 };
/** Tag, an dem der Einsatz spätestens beginnen sollte; danach kommt je zwei Tage ein Schiff dazu */
const PLAN = [1, 2, 4, 5, 7, 9];
const RANKS: [number, string][] = [[0, 'neu'], [3, 'eingespielt'], [7, 'erfahren'], [12, 'gefürchtet']];
export const rank = (xp: number): { name: string; n: number; next: number | null } => { let n = 0; for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i][0]) n = i; return { name: RANKS[n][1], n, next: RANKS[n + 1]?.[0] ?? null }; };
const CHIEFS = ['Ishra Vek', 'Tol Rhamat', 'Neska Orr', 'Vraal Zhin', 'Odet Kho', 'Rasu Tkr'], NAMES: Record<OwnId, string[]> = { dragon: ['Nadelzahn', 'Dornschwanz'], cobra: ['Spuckviper', 'Sandotter'], sturmfregatte: ['Steinhaut', 'Echsenfaust'], klapperschlange: ['Hornviper', 'Rasselhaut'] };
const KEY = 'x4-sektorbau-stille-feldzug'; let mem: Feldzug | null | undefined;

// ---------- Spielstand ----------

export function feldzug(): Feldzug | null { if (mem !== undefined) return mem; try { const q = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null') as Feldzug | null; mem = q && q.v === 1 && Array.isArray(q.ships) && q.ships.every((s) => isOwnId(s.id)) ? q : null; } catch { mem = null; } return mem; }
export function saveFeldzug(z: Feldzug | null): void { mem = z; try { if (z) globalThis.localStorage?.setItem(KEY, JSON.stringify(z)); else globalThis.localStorage?.removeItem(KEY); } catch { /* Speicher nicht verfügbar */ } }
const log = (z: Feldzug, text: string): void => { z.log.push({ day: z.day, text }); if (z.log.length > 60) z.log.shift(); };
export function addShip(z: Feldzug, id: OwnId, hull = 1): FzShip { const n = z.uids++, L = NAMES[id], used = z.ships.map((q) => q.name), s: FzShip = { uid: n, id, name: L.find((k) => !used.includes(k)) ?? `${L[0]} ${n}`, chief: CHIEFS[(z.seed + n) % CHIEFS.length], hull, torps: CLASSES[id].torps, xp: 0, ups: [], kills: [] }; z.ships.push(s); return s; }
export function newFeldzug(level: Level, start: OwnId[], seed: number): Feldzug { const z: Feldzug = { v: 1, seed, level, day: 1, at: 0, ships: [], parts: 40, uids: 1, stars: [null, null, null, null, null, null], log: [], f: {}, hunts: 0, tries: 0, talk: [{ who: 'kerra', pic: 'kerra-ernst', text: 'Zwei Schiffe kann ich euch geben, mehr habe ich gerade nicht übrig. In neun Tagen ist der Zerstörer Urmeter fertig, und dann haben wir ein Problem. Bis dahin müssen wir herausfinden, wo er liegt, wer ihn versorgt und wie man ihn aufhält.' }], end: '' }; for (const id of start) addShip(z, id); log(z, `Kerra Zhin gibt uns ${z.ships.map((s) => `die ${s.name}`).join(' und ')}. Neun Tage.`); return z; }

// ---------- Werte ----------

export const maxTorps = (s: FzShip): number => CLASSES[s.id].torps + (s.ups.includes('torp') ? 3 : 0);
export const upCost = (z: Feldzug, u: UpId): number => { const q = UPS[u]; return q.loot && z.f[q.loot] ? Math.round(q.cost / 2) : q.cost; };
/** Schiffsklasse mit allen Ausbauten */
export function tuned(s: FzShip): Class4 {
  const c = { ...CLASSES[s.id] }, has = (u: UpId): boolean => s.ups.includes(u); if (has('rohre') && c.bow) c.bow = { ...c.bow, range: c.bow.range * 1.15, reload: c.bow.reload * 0.9 }; if (has('daempfer')) c.loud *= 0.8; if (has('empf')) c.ear *= 1.3; if (has('schild')) { c.shield *= 1.3; c.regen *= 1.2; } if (has('schub')) c.turn *= 1.15; if (has('platten')) c.hull *= 1.2; if (has('trupp')) c.crews += 1; c.torps = maxTorps(s); return c;
}
export const slots = (id: MissionId): number => Math.min(3, missionOf(id).ships + 1);
export const nextId = (z: Feldzug): MissionId => MISSIONS[Math.min(5, z.at)].id;
/** Verspätung in Tagen und Verstärkung, die dadurch schon da ist; next: Tage bis zum nächsten Schiff */
export function delay(z: Feldzug): { late: number; extra: number; next: number } { const late = Math.max(0, z.day - PLAN[Math.min(5, z.at)]), extra = Math.min(3, Math.ceil(late / 2)); return { late, extra, next: extra >= 3 ? 99 : PLAN[Math.min(5, z.at)] + extra * 2 + 1 - z.day }; }

// ---------- Zwischen den Einsätzen ----------

/** ein Tag im Dock: alle Schiffe werden repariert, Torpedos nachgeladen */
export const HEAL = 0.3;
export function restDay(z: Feldzug, but: number[] = []): void { z.day++; for (const s of z.ships) if (!but.includes(s.uid)) { s.hull = Math.min(1, s.hull + HEAL); s.torps = Math.min(maxTorps(s), s.torps + 2); } }
export function buyUp(z: Feldzug, uid: number, u: UpId): boolean { const s = z.ships.find((q) => q.uid === uid), c = upCost(z, u); if (!s || s.ups.includes(u) || s.ups.length >= MAX_UPS || z.parts < c) return false; z.parts -= c; s.ups.push(u); if (u === 'torp') s.torps += 3; log(z, `${s.name}: ${UPS[u].name} eingebaut.`); return true; }
export function buildShip(z: Feldzug, id: OwnId): boolean { const c = SHIP_COST[id]; if (z.parts < c || z.ships.length >= FLEET) return false; z.parts -= c; restDay(z); const s = addShip(z, id); log(z, `Die Werft liefert die ${s.name}, ${CLASSES[id].kind}. Kommando: ${s.chief}.`); return true; }

// ---------- Start eines Einsatzes ----------

/** Lage in Sätzen: was frühere Einsätze und die Zeit bewirken */
export function outlook(z: Feldzug, id: MissionId): { good: boolean; text: string }[] {
  const L: { good: boolean; text: string }[] = [], d = delay(z), f = z.f, add = (good: boolean, text: string): void => { L.push({ good, text }); };
  if (d.extra && id !== 'jagd') add(false, `${d.late} ${d.late === 1 ? 'Tag' : 'Tage'} im Rückstand: ${['', 'ein weiteres Schiff', 'zwei weitere Schiffe', 'drei weitere Schiffe'][d.extra]} der Hegemonie ${d.extra > 1 ? 'warten' : 'wartet'} dort`);
  if (id === 'versorger' || id === 'geleitzug') { if (f.gehoert === 1) add(true, 'Der Horchposten ist weg: Die Gegner bemerken euch später'); if (f.gehoert === -1) add(false, 'Der Horchposten sendet noch: Die Gegner bemerken euch früher'); }
  if (id === 'geleitzug') { if (f.fahrplan) add(true, 'Fahrplan aus dem Rechner der Senkblei: Ihr kennt die Strecke des Geleitzugs von Anfang an'); }
  if (id === 'heimweg' && f.verraten) add(false, 'Ihr wurdet am Depot bemerkt: Die Suchtrupps sind aufmerksamer');
  if (id === 'urmeter') { if (f.versorger != null) add(f.versorger >= 2, f.versorger >= 3 ? 'Kein Versorger kam durch: Den Drillingstürmen fehlt Munition, sie laden viel langsamer' : f.versorger === 2 ? 'Zwei Versorger fehlen ihnen: Die Drillingstürme laden etwas langsamer' : 'Der Nachschub kam durch: Eine zusätzliche Bomberstaffel steht bereit'); if (f.kante === 1) add(true, 'Niemand weiß, dass ihr das Depot kennt: Die Urmeter braucht 30 Sekunden länger zum Ablegen'); if (f.verraten) add(false, 'Sie wissen, dass ihr das Depot kennt: Die Urmeter legt 20 Sekunden früher ab'); if (f.senkFlucht) add(false, 'Die Senkblei ist damals entkommen. Sie liegt jetzt beim Depot'); }
  for (const [ship, r] of Object.entries(z.rivals ?? {})) { const c = chiefOf(ship); if (c && r.state === 'frei' && r.learn && id !== 'jagd') add(false, `${c.rank} ${c.last} (${c.ship}) ist noch unterwegs und ${LESSONS[r.learn].text}`); }
  return L;
}
const talkFor = (z: Feldzug, id: MissionId): Line[] => {
  const f = z.f, L: Line[] = []; if (id === 'versorger' && f.gehoert === -1) L.push({ who: 'tevka', text: 'Denkt bitte daran, dass der Horchposten noch steht. Die bemerken euch also früher als sonst.' }); if (id === 'geleitzug' && f.senkFlucht) L.push({ who: 'kerra', pic: 'kerra-kuehl', text: 'Die Senkblei ist uns leider entwischt, aber die sehen wir bestimmt wieder. Kümmern wir uns jetzt erst mal um den Geleitzug.' }); if (id === 'geleitzug' && f.fahrplan) L.push({ who: 'tevka', text: 'In dem Bordrechner der Senkblei stand wirklich alles drin! Ich habe euch die Strecke vom Geleitzug eingezeichnet, sogar mit Uhrzeiten.' });
  if (id === 'heimweg' && f.verraten) L.push({ who: 'tevka', text: 'Seit ihr am Depot wart, suchen die überall nach euch. Auch da, wo mein Onkel langmuss.' }); if (id === 'urmeter' && f.senkFlucht) L.push({ who: 'funk', text: 'Beim Depot liegt noch eine Fregatte, und das Signal kenne ich doch … Das ist die Senkblei! Die haben sie wieder repariert.' }); if (id === 'urmeter' && (f.versorger ?? 0) >= 3) L.push({ who: 'sae', pic: 'sae-zufrieden', text: 'Von den Versorgern ist kein einziger durchgekommen. Ich habe mal nachgerechnet, die haben für jeden Drillingsturm höchstens noch zwanzig Granaten. Die überlegen sich jeden Schuss zweimal.' }); return L;
};
export function startOf(z: Feldzug, id: MissionId, uids: number[], done: FzStart['done']): FzStart {
  const f = z.f, d = delay(z), base: Verstaerkung[] = id === 'jagd' ? [] : (['korvette', 'wachboot', 'fregatte'] as const).slice(0, d.extra), near = id === 'versorger' || id === 'geleitzug';
  return { uids: [...uids], ships: uids.map((u) => z.ships.find((s) => s.uid === u)!).filter(Boolean), extra: base, hear: (near ? (f.gehoert === 1 ? 0.88 : f.gehoert === -1 ? 1.14 : 1) : 1) * (id === 'heimweg' && f.verraten ? 1.12 : 1), dock: id === 'urmeter' ? (f.kante ? 30 : 0) - (f.verraten ? 20 : 0) : 0, xl: id === 'urmeter' ? ((f.versorger ?? 1) >= 3 ? 1.6 : f.versorger === 2 ? 1.2 : 1) : 1, wings: id === 'urmeter' && (f.versorger ?? 1) < 2 ? 1 : 0, senk: id === 'urmeter' && f.senkFlucht ? 0.85 : 0, plan: id === 'geleitzug' && !!f.fahrplan, kante: id === 'urmeter' && !!f.kante, brief: talkFor(z, id), rivals: z.rivals ?? {}, heirs: heirsOf(z), done };
}
/** Feldzug-Lage auf den fertig aufgebauten Einsatz anwenden */
export function equip(s: Sim, z: FzStart, seed: number): void {
  const own = s.units.filter((u) => u.side === 'own' && u.cls.id !== 'frachter'), r = rng(seed ^ 0x77aa31); own.forEach((u, i) => {
    const q = z.ships[i]; if (!q) return; const c = tuned(q), k = rank(q.xp).n; u.cls = c; u.name = q.name; u.fem = true; u.hullMax = c.hull; u.hull = c.hull * Math.max(0.1, q.hull); u.shMax = c.shield; u.torps = q.torps; for (const p of Object.keys(u.sys) as SysId[]) { u.sys[p]!.max = c.sysHp; u.sys[p]!.hp = c.sysHp * (q.hull < 0.5 ? 0.6 : 1); }
    u.mod.aim = 1 - 0.07 * k; u.mod.re = (1 - 0.04 * k) * (q.ups.includes('lader') ? 0.88 : 1); u.mod.abs = 1 - 0.04 * k; if (q.ups.includes('umleiter')) u.mod.over = 0.57; if (q.ups.includes('schub')) u.mod.dash = 0.6; if (q.ups.includes('trupp')) u.mod.fire = 1.8;
  });
  (s as { LV: Sim['LV'] }).LV = { ...s.LV, hear: s.LV.hear * z.hear }; const big = s.units.filter((u) => u.side === 'heg' && armed(u) && u.cls.v > 0).sort((a, b) => b.cls.L - a.cls.L), key = big.find((u) => /senk|ur|sig2|ziel/.test(u.tag)) ?? big[0], over = own.length - s.mission.ships, E = [...z.extra, ...(over > 0 ? [s.level >= 3 ? 'korvette' : 'wachboot'] as Verstaerkung[] : [])], N = { wachboot: ['Wachboot Messlatte', 'Wachboot Nonius'], korvette: ['Korvette Zollstock', 'Korvette Lotrecht'], fregatte: ['Fregatte Waagschale', 'Fregatte Tara'] }, used: Record<string, number> = {};
  for (const cls of E) {
    const name = N[cls][(used[cls] = (used[cls] ?? -1) + 1) % 2], V = s.units.filter((u) => u.cls.id === 'versorger' && u.role === 'faehrt' && s.mission.id === 'geleitzug'); if (V.length) { const L = V[Math.floor(r() * V.length)], slot = { x: 700 - 1600 * r(), y: (r() < 0.5 ? -1 : 1) * 2300 }; s.add(cls, 'heg', name, L.x + slot.x, L.y + slot.y, { role: 'folgt', leader: L.id, slot, lever: 2, ang: L.ang }); continue; }
    const c: P2 = key ? { x: key.x, y: key.y } : { x: 0, y: 0 }, a = r() * 6.283, R = 5200 + r() * 2200, loop = [0, 1, 2, 3].map((i) => { const p = { x: Math.max(-s.H * 0.95, Math.min(s.H * 0.95, c.x + Math.cos(a + i * 1.571) * R)), y: Math.max(-s.H * 0.95, Math.min(s.H * 0.95, c.y + Math.sin(a + i * 1.571) * R)) }; s.clear(p, 900); return p; }), far = loop.map((p, i) => [Math.min(...own.map((u) => Math.hypot(u.x - p.x, u.y - p.y))), i]).sort((x, y) => y[0] - x[0])[0][1], q = s.add(cls, 'heg', name, loop[far].x, loop[far].y, { role: 'runde', loop, leg: (far + 1) % 4, lever: 2 }); q.to = loop[q.leg];
  }
  if (z.senk) { const D = s.tagged('depot') ?? key; if (D) s.add('fregatte', 'heg', 'Senkblei', D.x + 3000, D.y + 3000, { role: 'wache', ang: 2.4, hull: CLASSES.fregatte.hull * s.LV.hp * z.senk }); } if (z.dock) s.flags.dock = z.dock; if (z.wings) s.flags.fluegel = z.wings; if (z.xl !== 1) { const U = s.units.find((u) => u.cls.id === 'zerstoerer'); if (U) U.mod.re = z.xl; }
  // besiegte Schiffe sind ersetzt, Überlebende haben dazugelernt
  for (const q of s.units) { if (q.side !== 'heg') continue; const k = keyOf4(q.name); let to = z.heirs?.[k], n = 0; while (to && z.heirs?.[to] && n++ < 5) to = z.heirs[to]; if (to) q.name = q.name.replace(k, to); s.crew(q); const R = z.rivals?.[keyOf4(q.name)]; if (R?.learn && q.habit) { if (R.learn === 'wache') q.cls = { ...q.cls, ear: q.cls.ear * 1.22 }; else if (R.learn === 'abwehr') q.guns4 = 2; else q.cls = { ...q.cls, turn: q.cls.turn * 1.4 }; } }
  if (z.plan) for (const q of s.units) if (q.cls.id === 'versorger' && q.tag === 'v0') { s.regie.intel.set(q.id, 0); s.learn(q, 2, 900); }
}

// ---------- Nach einem Einsatz ----------

const WORTH: Record<string, number> = { zerstoerer: 150, fregatte: 55, korvette: 34, versorger: 20, wachboot: 12, staffel: 6, depot: 80 }, POINTS: Record<string, number> = { zerstoerer: 5, fregatte: 3, korvette: 2, versorger: 1, wachboot: 1 };
/** Ergebnis eintragen; hunt: freie Jagd zwischendurch. Gibt Zeilen für die Auswertung zurück */
export function settle(z: Feldzug, id: MissionId, uids: number[], r: FzReport): [string, string][] {
  const hunt = id === 'jagd', L = uids.map((u) => z.ships.find((s) => s.uid === u)!), before = z.ships.length; let parts = hunt ? 0 : r.stars * 14 + (r.win ? 10 : 0); for (const b of r.beaten) parts += (WORTH[b.cls] ?? 0) * (b.how === 'ergeben' ? 1.4 : 1); parts = Math.round(parts * (hunt ? 0.75 : 1)); z.parts += parts; const lost: FzShip[] = [];
  L.forEach((s, i) => { const q = r.ships[i]; if (!s || !q) return; s.torps = q.torps; s.hull = Math.max(0.05, q.hull); s.xp += 1 + q.kills.reduce((a, k) => a + (POINTS[k.split('|')[0]] ?? 0), 0); s.kills.push(...q.kills.map((k) => k.split('|')[1])); if (q.lost) lost.push(s); });
  // verlorene Schiffe: auf Stufe 1 und 2 schleppt Tevka das Wrack heim, sonst sind sie weg
  for (const s of lost) if (z.level <= 2) { s.hull = 0.1; s.torps = 0; log(z, `Die ${s.name} ist ein Wrack, aber Tevka hat sie heimgeschleppt. ${s.chief} lebt.`); } else { z.ships = z.ships.filter((q) => q !== s); log(z, `Die ${s.name} ist verloren. ${s.chief} und die Besatzung wurden aus den Kapseln geborgen.`); }
  const good = L.filter((s) => s && !lost.includes(s)).map((s) => `${s.name} ${Math.round(s.hull * 100)} %`).join(', '), f = z.f, M = missionOf(id), out: [string, string][] = [['Teile erbeutet', String(parts)]]; if (r.saved) { f.geborgen = (f.geborgen ?? 0) + 1; }
  if (hunt) { meet(z, r); z.hunts++; log(z, `Freie Jagd: ${r.beaten.length ? r.beaten.map((b) => b.name).join(', ') : 'niemand'} besiegt. ${good ? `Rumpf: ${good}.` : ''}`); z.talk = [{ who: 'sae', pic: parts > 60 ? 'sae-zufrieden' : 'sae-ungeduldig', text: parts > 60 ? 'So viele Teile an einem Tag? Macht das ruhig öfter.' : 'Na ja. Für ein paar Bolzen reicht es.' }]; restDay(z, uids); reserve(z); return out; }
  meet(z, r);
  const has = (n: string): boolean => r.beaten.some((b) => b.name === n), K = (pic: string, text: string): Line => ({ who: 'kerra', pic, text }); z.talk = [];
  if (id === 'horchposten') { f.gehoert = r.win ? 1 : -1; z.talk.push(r.win ? K('kerra-zufrieden', r.alarms ? 'Der Posten ist weg. Dass sie euch bemerkt haben, ist nicht schön, aber sie wissen nicht, wer ihr seid.' : 'Der Posten ist weg, und niemand hat euch bemerkt. So will ich das haben.') : K('kerra-ernst', 'Der Posten sendet weiter. Dann müssen wir damit leben, dass sie jeden unserer Antriebe früher bemerken.')); }
  if (id === 'versorger') { const got = has('Senkblei'); if (got) f.rohr = 1; else f.senkFlucht = 1; if (r.flags.daten) f.fahrplan = 1; z.talk.push(got ? { who: 'sae', pic: 'sae-zufrieden', text: 'Ihr habt mir die Bugrohre der Senkblei mitgebracht! Die bekomme ich bei euch eingebaut, ganz sicher. Lange Rohre kosten euch ab jetzt nur noch die Hälfte.' } : K('kerra-kuehl', 'Die Senkblei lebt noch. Sie wird repariert, und dann steht sie irgendwann wieder vor uns.')); if (got && !r.flags.daten) z.talk.push({ who: 'tevka', text: 'Schade um ihren Bordrechner. Darin hätte der Fahrplan des Geleitzugs gestanden.' }); }
  if (id === 'geleitzug') { const n = r.beaten.filter((b) => b.cls === 'versorger').length; f.versorger = n; if (n) f.normteile = 1; z.talk.push(n >= 3 ? K('kerra-stolz', 'Drei von drei. Die Urmeter bekommt keine Munition. Das werden wir merken, wenn es so weit ist.') : n === 2 ? K('kerra-zufrieden', 'Zwei von drei. Einer ist durchgekommen, damit müssen sie auskommen.') : K('kerra-ernst', 'Der Nachschub ist durch. Die Urmeter wird mit vollen Magazinen auf uns warten.')); if (n) z.talk.push({ who: 'sae', pic: 'sae-zufrieden', text: 'In den Kisten waren lauter Rumpfplatten, und die passen alle zusammen, stellt euch das mal vor! Normplatten kosten euch ab jetzt nur noch die Hälfte.' }); }
  if (id === 'keinschuss') { if (r.win && !r.alarms) f.kante = 1; else if (!r.win || r.alarms) f.verraten = 1; z.talk.push(f.kante ? K('kerra-stolz', 'Wir wissen, wo sie liegt, und sie wissen nicht, dass wir es wissen. Mehr kann ich nicht verlangen.') : K('kerra-kuehl', r.win ? 'Wir wissen, wo sie liegt. Aber sie wissen, dass jemand da war. Sie werden schneller ablegen, als uns lieb ist.' : 'Kein Bericht, und sie sind gewarnt. Tevka hat den Ort aus dem Funk erraten. Verlasst euch nicht darauf, dass es ruhig bleibt.')); }
  if (id === 'heimweg') { if (r.win) { f.spulen = 1; if (z.ships.length < FLEET) { const s = addShip(z, z.ships.some((q) => q.id === 'klapperschlange') ? 'sturmfregatte' : z.ships.length >= 3 ? 'sturmfregatte' : 'klapperschlange', 0.7); z.talk.push({ who: 'dravo', text: `Die Spulen sind drin, das Tor läuft wieder. Und schaut, was durchgekommen ist: die ${s.name}, ${CLASSES[s.id].kind}. Sie hat schon was hinter sich, aber sie gehört euch.` }); log(z, `Durch das reparierte Tor kommt die ${s.name} (${CLASSES[s.id].name}) zu uns.`); } else { z.parts += 100; z.talk.push({ who: 'dravo', text: 'Die Spulen sind drin, das Tor läuft wieder. Die Werft schickt euch hundert Teile durch, mit schönem Gruß.' }); } } else z.talk.push(K('kerra-ernst', 'Kessel 3 ist nicht angekommen. Das Tor bleibt aus, und das Schiff, das auf der anderen Seite wartet, bleibt dort.')); }
  z.stars[z.at] = r.win ? r.stars : 0; log(z, `Einsatz „${M.name}“ ${r.win ? 'geschafft' : 'gescheitert'}. ${r.beaten.length ? `Besiegt: ${r.beaten.map((b) => b.name).join(', ')}. ` : ''}${good ? `Rumpf: ${good}.` : ''}`);
  if (id === 'urmeter') { z.tries++; if (r.win) { z.end = 'gewonnen'; z.at = 6; z.talk = []; log(z, 'Die Urmeter ist besiegt.'); } else if (z.tries >= 2) { z.end = 'verloren'; z.talk = [K('kerra-ernst', 'Sie ist weg. Bei Zhin wird man die Drillingstürme hören, bevor man sie sieht. Holt alle zurück. Wir fangen neu an.')]; log(z, 'Die Urmeter ist ausgelaufen.'); } else z.talk = [{ who: 'tevka', text: 'Die Urmeter ist zwar gesprungen, aber weit ist sie nicht gekommen. Sie liegt wieder am Depot und wird repariert. Einen Versuch haben wir also noch.' }]; } else z.at++;
  restDay(z, uids); reserve(z); if (z.ships.length > before) out.push(['Neues Schiff', z.ships[z.ships.length - 1].name]); out.push(['Tag', String(z.day)]); return out;
}
/** Begegnungen mit Kommandanten festhalten: Wer davonkommt, hat etwas gelernt */
function meet(z: Feldzug, r: FzReport): void {
  const R = (z.rivals ??= {}); for (const m of r.met ?? []) { const c = chiefOf(m.ship); if (!c) continue; const o = R[m.ship] ?? { met: 0, state: 'frei', day: z.day }; R[m.ship] = { met: o.met + 1, state: m.state, day: z.day, ...(m.state === 'frei' && (m.learn ?? o.learn) ? { learn: m.learn ?? o.learn } : {}) }; if (m.state === 'frei' && m.learn) log(z, `${c.rank} ${c.name} ist mit der ${c.ship} davongekommen und ${LESSONS[m.learn].text}.`); }
}
/** nie ohne fahrbereites Schiff dastehen */
function reserve(z: Feldzug): void {
  if (z.end || z.ships.some((s) => s.hull >= 0.35)) return; if (z.ships.length < 2) { const s = addShip(z, 'cobra', 0.8); z.talk.push({ who: 'kerra', pic: 'kerra-kuehl', text: `Von euren Schiffen fährt ja keins mehr. Dann nehmt die ${s.name}. Aber passt bitte auf sie auf, danach habe ich keine mehr für euch.` }); log(z, `Kerra schickt die ${s.name} als Ersatz.`); return; }
  const s = [...z.ships].sort((a, b) => CLASSES[b.id].hull * b.hull - CLASSES[a.id].hull * a.hull)[0]; s.hull = 0.45; z.talk.push({ who: 'sae', pic: 'sae-ungeduldig', text: `Ich habe die ganze Nacht an der ${s.name} geschweißt, und sie fährt wieder. Fragt mich nicht, wo ich die Platten herhabe, und stoßt bitte nirgendwo an.` }); log(z, `Sae Zhin hat die ${s.name} über Nacht notdürftig geflickt.`);
}
/** Sterne aller Einsätze zusammen */
export const fzStars = (z: Feldzug): number => z.stars.reduce((a: number, b) => a + (b ?? 0), 0);
