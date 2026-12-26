/** „Stille Fahrt“: gezeichnete Routen. Glättet, was der Finger gezeichnet hat, und sagt, wie schnell ein Schiff durch die Kurven kommt. Ohne Bild und Ton */
import type { P2 } from './sim';

const d = (a: P2, b: P2): number => Math.hypot(a.x - b.x, a.y - b.y), mix = (a: P2, b: P2, k: number): P2 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
export const lengthOf = (L: P2[]): number => { let s = 0; for (let i = 1; i < L.length; i++) s += d(L[i - 1], L[i]); return s; };
/** Punkte in gleichem Abstand auf einer Linie, Ende eingeschlossen */
export function resample(L: P2[], gap: number): P2[] { if (L.length < 2) return [...L]; const n = Math.max(1, Math.round(lengthOf(L) / gap)), step = lengthOf(L) / n, out = [L[0]]; let i = 1, a = L[0], left = step; while (out.length < n && i < L.length) { const e = d(a, L[i]); if (e >= left) { a = mix(a, L[i], left / (e || 1)); out.push(a); left = step; } else { left -= e; a = L[i++]; } } out.push(L[L.length - 1]); return out; }
/** nur Punkte behalten, die mehr als tol neben der direkten Verbindung liegen (Douglas-Peucker) */
export function simplify(L: P2[], tol: number): P2[] { if (L.length < 3) return [...L]; const a = L[0], b = L[L.length - 1], l = d(a, b); let k = 0, m = 0; for (let i = 1; i < L.length - 1; i++) { const q = L[i], t = l ? Math.max(0, Math.min(1, ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / (l * l))) : 0, e = d(q, mix(a, b, t)); if (e > m) { m = e; k = i; } } return m <= tol ? [a, b] : [...simplify(L.slice(0, k + 1), tol).slice(0, -1), ...simplify(L.slice(k), tol)]; }
/** so viel (m) dürfen gezeichnete Zacken und Kurven geglättet werden */
export const SLACK = 260;
/** Fingerlinie → Route: kleine Zacken weg, Ecken rund, höchstens rund 60 Punkte. Der erste Punkt ist der Anfang der Linie */
export function smooth(raw: P2[]): P2[] {
  const len = lengthOf(raw); if (raw.length < 3 || len < 200) return [...raw]; const gap = Math.max(140, Math.min(600, len / 55)); let L = resample(simplify(raw, Math.max(60, Math.min(SLACK, len * 0.025))), gap); const n = Math.round(Math.max(3, Math.min(14, (420 / gap) ** 2 * 3)));
  for (let k = 0; k < n; k++) L = L.map((q, i) => (i && i < L.length - 1 ? { x: (L[i - 1].x + 2 * q.x + L[i + 1].x) / 4, y: (L[i - 1].y + 2 * q.y + L[i + 1].y) / 4 } : q)); return resample(L, gap);
}
/** Punkt, der von i aus um w (m) weiter vorn (dir 1) oder hinten (dir -1) auf der Linie liegt */
function along(P: P2[], i: number, w: number, dir: 1 | -1): P2 { let q = P[i]; for (let j = i + dir; j >= 0 && j < P.length; j += dir) { const e = d(q, P[j]); if (e >= w) return mix(q, P[j], w / e); w -= e; q = P[j]; } return q; }
/**
 * höchstes Tempo je Punkt für ein Schiff dieser Schubkraft (m/s²); der erste Punkt ist das Schiff selbst. Gemessen wird die Biegung über ein
 * Stück von je WIDE m davor und dahinter, damit kleine Schlenker nicht bremsen. Das Schiff darf Kurven etwas schneiden und bremst nie unter FLOOR ab
 */
const WIDE = 650, FLOOR = 0.18;
export function curve(P: P2[], acc: number, top: number): number[] {
  const V = P.map(() => top); for (let i = 1; i < P.length - 1; i++) { const a = along(P, i, WIDE, -1), b = along(P, i, WIDE, 1), la = d(a, P[i]), lb = d(P[i], b); if (la < 60 || lb < 60) continue; const t = Math.abs(Math.atan2((P[i].x - a.x) * (b.y - P[i].y) - (P[i].y - a.y) * (b.x - P[i].x), (P[i].x - a.x) * (b.x - P[i].x) + (P[i].y - a.y) * (b.y - P[i].y))); if (t > 0.12) V[i] = Math.max(top * FLOOR, Math.min(top, Math.sqrt((acc * 0.42 * (la + lb)) / 2 / t))); }
  // rechtzeitig vor der Kurve langsamer werden
  for (let i = P.length - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + acc * 0.7 * d(P[i], P[i + 1]))); return V;
}
