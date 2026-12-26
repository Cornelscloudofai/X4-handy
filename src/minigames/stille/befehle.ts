/**
 * „Stille Fahrt“: Befehle als Daten. Alles, was der Spieler am Spielstand ändert, geht durch apply() und wird mit der Nummer des
 * Rechenschritts mitgeschrieben. Weil die Regeln immer mit denselben Schritten und demselben Zufall rechnen, genügen Einsatz,
 * Startwert und diese Liste, um einen Einsatz genau nachzurechnen: fürs Weiterspielen und für den Rückblick.
 */
import type { SysId } from '../duelSim';
import { armed, type Energy, type Lever, type Man, type P2, type SEvent, type Sec, type Sim, type Tell, type Unit } from './sim';

/** Länge eines Rechenschritts (s) */
export const STEP = 0.05;
type Val = number | string | null | number[];
/** Befehl, Schiffe, Werte */
export type Order = [cmd: string, ids: number[], ...v: Val[]];
/** Rechenschritt, vor dem der Befehl galt, und der Befehl */
export type Entry = [at: number, ...Order];

/** Befehl ausführen. Was er auslöst, kommt gleich zurück und bleibt nicht liegen: Sonst hinge der weitere Verlauf davon ab, in welchem Bild er kam */
export function apply(s: Sim, o: Order): { ok: boolean; events: SEvent[] } { const ok = run(s, o), events = s.events.splice(0); s.regie.heard(events); return { ok, events }; }
function run(s: Sim, o: Order): boolean {
  const [c, ids, a = null, b = null, d = null] = o, U = ids.map((i) => s.get(i)).filter((u): u is Unit => !!u && !u.dead && !u.gone), A = U.filter(armed), n = Number(a), u = U[0], to: P2 | undefined = a == null ? undefined : { x: n, y: Number(b) };
  switch (c) {
    case 'ans': s.answer(n); return true;
    case 'won': s.end(true, 'fertig'); return true;
    case 'lever': s.setLever(U, n as Lever); return true;
    case 'battle': s.setBattle(A, !!a); return true;
    case 'man': s.manoeuvre(A, a as Man); return true;
    case 'dist': for (const q of A) q.dist = (q.cls.pref * n) / 100; return true;
    case 'en': for (const q of A) q.energy = a as Energy; return true;
    case 'focus': for (const q of A) q.focus = a as SysId | 'feuer' | null; return true;
    case 'fire': for (const q of A) q.fire = !!a; return true;
    case 'use': for (const q of A) q.use[a as 'bug' | 'tur'] = !!b; return true;
    case 'aim': for (const q of A) q.aim = a as SysId | null; return true;
    case 'torp': { let k = 0; for (const q of A) if (s.canTorp(q) && s.torpedo(q)) k++; return k > 0; }
    case 'attack': s.attack(A, n); return true;
    case 'bundle': s.bundle(A, a as Sec | null); return true;
    case 'evade': s.evade(A); return true;
    case 'heavy': s.load(A.filter((q) => s.canLoad(q))); for (const q of A) if (q.man === 'kurs' && !q.to) s.manoeuvre([q], 'bug'); return true;
    case 'brake': s.brake(U); return true;
    case 'cease': s.cease(A); return true;
    case 'scan': return !!u && s.scan(u);
    case 'sonde': return !!u && s.probe(u, to);
    case 'koeder': return !!u && s.decoy(u, to);
    case 'course': s.course(U, n, Number(b)); wake(U); return true;
    case 'follow': { const L = a as number[], P: P2[] = []; for (let i = 0; i + 1 < L.length; i += 2) P.push({ x: L[i], y: L[i + 1] }); s.follow(U, P, !!b); wake(U); return true; }
    case 'mark': s.mark(U, n, Number(b)); return true;
    case 'tell': s.tell(U, n, b as Tell, Number(d)); return true;
    case 'los': if (!s.posted.length && !s.coming.length) return false; s.strikeAll(false); return true;
  }
  return false;
}
/** stehende Schiffe fahren mit einem neuen Kurs langsam an */
const wake = (U: Unit[]): void => { for (const q of U) if (!q.lever) q.lever = 1; };

/** Prüfzahl des Spielstands: Weicht sie nach dem Nachrechnen ab, haben sich die Regeln geändert */
export function checksum(s: Sim): string {
  let h = 2166136261; const put = (v: number): void => { let k = Math.round(v * 8) | 0; for (let i = 0; i < 4; i++) { h = Math.imul(h ^ (k & 255), 16777619); k >>= 8; } };
  put(s.t); put(s.shots); put(s.hits); put(s.shells.length); put(s.torps.length); for (const u of s.units) { put(u.x); put(u.y); put(u.ang * 100); put(u.hull); put(u.ready * 100); } for (const c of s.contacts.values()) { put(c.k * 100); put(c.x); } return (h >>> 0).toString(36);
}

/** rechnet einen mitgeschriebenen Einsatz Schritt für Schritt nach */
export class Replay {
  n = 0; private i = 0; /** von Befehlen Ausgelöstes, noch nicht abgeholt */ readonly late: SEvent[] = [];
  constructor(readonly s: Sim, private readonly log: Entry[], readonly end: number) {}
  get done(): boolean { return this.n >= this.end && this.i >= this.log.length; }
  /** ein Schritt samt der Befehle davor; gibt false zurück, wenn alles nachgerechnet ist */
  step(): boolean {
    while (this.i < this.log.length && this.log[this.i][0] <= this.n) { const [, ...o] = this.log[this.i++]; this.late.push(...apply(this.s, o as Order).events); } if (this.n >= this.end) return false;
    if (this.s.question || this.s.outcome) { this.n = this.end; return false; } this.s.update(STEP); this.n++; return true;
  }
}
