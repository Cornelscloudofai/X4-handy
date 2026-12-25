import { StealthSim, type Contact } from '../src/minigames/stealthSim';

const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** Schleicher: lauscht, folgt dem lautesten Schiff mit unbekanntem Ziel, wird in der Nähe leise und lässt sich zuletzt treiben */
export function sneak(s: StealthSim, st: { next: number; goal?: Contact }): void {
  if (s.canStrike) { s.strike(); return; }
  if (s.t < st.next) return; st.next = s.t + 4;
  const S = s.contacts.get(0), V = s.contacts.get(1), p = s.p;
  // was er weiß: die Senkblei selbst, sonst den Versorger; Händler erkennt er erst am Typ
  const maybe = [...s.contacts.values()].filter((c) => { const q = s.foes[c.id]; return c.k < 3 ? Math.hypot(c.vx, c.vy) > 60 : q.kind === 'versorger'; }).sort((a, b) => b.k - a.k || d(a, p) - d(b, p));
  const g = S && S.k >= 2 ? S : V && V.k >= 2 ? V : maybe[0]; st.goal = g;
  if (s.probesLeft && s.t > 20 && (!g || (V && Math.hypot(V.vx, V.vy) < 20 && !S)) && !s.probes.some((q) => q.t < 60)) s.probe();
  // entdeckt: Antrieb aus und treiben, bis sie die Suche aufgeben
  if (s.alarm && s.t - s.alarm.t < 70) { s.setLever(Math.hypot(p.vx, p.vy) < 40 && s.t - s.alarm.t < 12 ? 2 : 0); if (!s.zoneAt(p.x, p.y)) { const f = s.zones.filter((q) => q.kind !== 'mond').sort((a, b) => d(a, p) - d(b, p))[0]; s.course(f.x, f.y); } return; }
  if (!g) { if (s.t > 60 && !p.to) { s.course(p.x * 0.35, p.y * 0.35); s.setLever(1); } return; }
  const D = d(g, p), watch = [...s.contacts.values()].filter((c) => s.foes[c.id].kind === 'streife' && c.k >= 2).map((c) => d(c, p)).sort((a, b) => a - b)[0] ?? 1e9;
  s.course(g.x, g.y);
  // Ring nie bis zu einer bekannten Streife oder zum Ziel reichen lassen
  const free = Math.min(watch, D) - Math.min(1500, g.err * 0.5);
  const quiet = ([3, 2, 1, 0] as const).find((l) => s.ringAt(l) < free * 0.72) ?? 0; s.setLever(quiet || (Math.hypot(p.vx, p.vy) < 26 && free > 2500 ? 1 : 0));
  if (g === S && D < s.reach + 500) s.setLever(Math.hypot(p.vx, p.vy) < 20 ? 1 : 0);
  const z = s.zoneAt(p.x, p.y); if (z?.kind === 'feld' && p.lever > 1) s.setLever(1);
}
/** Draufgänger: scannt sofort und fliegt mit voller Fahrt hin */
export function rush(s: StealthSim, st: { next: number }): void {
  if (s.canStrike) { s.strike(); return; }
  if (s.t < st.next) return; st.next = s.t + 4; s.scan();
  const S = s.contacts.get(0) ?? s.contacts.get(1); if (S) s.course(S.x, S.y); else if (!s.p.to) s.course(0, 6000); s.setLever(3);
}
export function playStealth(level: 1 | 2 | 3 | 4 | 5, seed: number, ship: 'dragon' | 'cobra' | 'sturmfregatte' | 'klapperschlange', bot: (s: StealthSim, st: { next: number }) => void, max = 1500): StealthSim {
  const s = new StealthSim(level, seed, ship), st = { next: 0 };
  while (!s.outcome && s.t < max) { bot(s, st); s.update(1 / 15); s.events.length = 0; }
  return s;
}
