/**
 * Türme und Module als eigene Teile, wie bei den Großkampfschiffen im Welleneinsatz: Jedes hat eine eigene Hülle, fällt
 * einzeln aus und wird wieder geflickt. Ein System (SysId) läuft, solange eines seiner Teile läuft; seine Hülle ist die
 * Summe der Teile. Je öfter dasselbe Teil zerstört wird, desto länger dauert die Reparatur.
 */
import type { SysId } from './duelSim';

export interface Part {
  sys: SysId; /** Lage im Schiffsbild (Anteile, Bug oben) */ u: number; v: number; hp: number; max: number;
  /** Nummer des Turms (−1: Modul) */ tur: number; name: string;
  /** wie oft zerstört, Reparatur: Rest und ganze Dauer (s; 0 = noch nicht begonnen), gerade in Arbeit, nicht mehr zu retten */
  lost: number; rep: number; repMax: number; work: boolean; gone: boolean;
  /** Zeitpunkt des letzten Treffers */ hit: number;
}
export interface Sys { id: SysId; u: number; v: number; hp: number; max: number; /** setzt nach einem Ionentreffer noch so lange aus (s) */ off: number; parts: Part[] }

const PRIO: Record<SysId, number> = { antrieb: 0, bug: 1, schild: 2, turmL: 3, turmR: 3 };
/** jede weitere Zerstörung desselben Teils: so viel länger dauert es, und so viel weniger hält es danach */
export const REP_GROW = 1.55, REP_WEAR = 0.88;
/** Hülle eines geflickten Teils */
export const REP_HP = 0.6;
/** ein gesprengtes Teil reißt den Rumpf mit auf (Anteil seiner eigenen Hülle), beim wiederholten Mal weniger */
export const TEAR = 0.4;

function sysOfParts(id: SysId, u: number, v: number, parts: Part[]): Sys {
  return {
    id, u, v, off: 0, parts,
    get max() { return parts.reduce((a, p) => a + p.max, 0); },
    set max(x: number) { const k = x / Math.max(1e-9, this.max); for (const p of parts) p.max *= k; },
    get hp() { return parts.reduce((a, p) => a + p.hp, 0); },
    // im Ganzen gesetzt (ausgefallen, geflickt, mitgebrachte Schäden): alle Teile gleich
    set hp(x: number) { const k = Math.max(0, x) / Math.max(1e-9, this.max); for (const p of parts) { p.hp = p.max * k; if (k > 0) { p.rep = 0; p.work = false; } } },
  };
}
export interface TurSpot { u: number; v: number; sys: SysId; weight: number; name: string }
/** Systeme eines Schiffs aus Türmen und Modulen; mods: mehrere Teile je System (Triebwerke, Buchten, Generatoren) */
export function makeSys(at: Partial<Record<SysId, [number, number]>>, sysHp: number, names: (id: SysId) => string, turs: TurSpot[] = [], mods: Partial<Record<SysId, [number, number][]>> = {}, bare: SysId[] = []): Sys[] {
  return (Object.keys(at) as SysId[]).map((id) => {
    const T = turs.map((t, i) => ({ t, i })).filter(({ t }) => t.sys === id), M = mods[id] ?? (T.length && (id !== 'bug' || bare.includes(id)) ? [] : [at[id]!]);
    const n = T.length + M.length, sum = T.reduce((a, { t }) => a + t.weight, 0) + M.length * 1.2, all = sysHp * (n > 1 ? 1.1 : 1), mk = (u: number, v: number, w: number, tur: number, name: string): Part => { const hp = (all * w) / sum; return { sys: id, u, v, hp, max: hp, tur, name, lost: 0, rep: 0, repMax: 0, work: false, gone: false, hit: -9 }; };
    return sysOfParts(id, at[id]![0], at[id]![1], [...M.map(([u, v]) => mk(u, v, 1.2, -1, names(id))), ...T.map(({ t, i }) => mk(0.5 + t.u, 0.5 + t.v, t.weight, i, t.name))]);
  });
}
/** Anteil der Teile, die noch laufen */
export const running = (s: Sys | undefined): number => (s ? s.parts.filter((p) => p.hp > 0).length / Math.max(1, s.parts.length) : 0);

export interface Yard { /** Trupps, die zugleich arbeiten (der Antrieb bekommt immer einen eigenen) */ crews: number; /** Dauer der ersten Reparatur (s) */ time: (p: Part) => number }
/** ein Zeitschritt der Reparaturen; liefert die Teile, die gerade fertig geworden sind */
export function mendParts(sys: Sys[], Y: Yard, dt: number): Part[] {
  const dead = sys.flatMap((s) => s.parts).filter((p) => p.hp <= 0 && !p.gone);
  for (const p of dead) if (p.rep <= 0) { p.lost = Math.max(1, p.lost); p.rep = p.repMax = Y.time(p) * REP_GROW ** (p.lost - 1); p.work = false; }
  // angefangene Arbeit geht vor, dann nach Wichtigkeit
  dead.sort((a, b) => Number(b.work) - Number(a.work) || PRIO[a.sys] - PRIO[b.sys] || b.max - a.max);
  let free = Y.crews, drive = 1; const done: Part[] = [];
  for (const p of dead) {
    p.work = p.sys === 'antrieb' && drive > 0 ? !!drive-- : p.sys !== 'antrieb' && free > 0 ? !!free-- : false;
    if (!p.work) continue;
    p.rep -= dt;
    if (p.rep > 0) continue;
    p.rep = 0; p.work = false; p.hp = p.max * REP_HP * REP_WEAR ** (p.lost - 1); done.push(p);
  }
  return done;
}
