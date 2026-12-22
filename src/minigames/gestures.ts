/**
 * Gezeichnete Staffelbefehle: erkennt aus einem Fingerstrich (Bildschirmpunkte) seine Form. Was die Form bedeutet,
 * entscheidet shooter.ts anhand dessen, was darunter liegt (eigenes Schiff, Gegner, Schutzziel).
 */
export type Pt = [number, number];
export type Shape = 'tipp' | 'linie' | 'kreis' | 'zickzack';

export const pathLen = (p: Pt[]): number => p.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

/** Strich in gleichen Abständen neu abtasten (step in denselben Einheiten), Anfang und Ende bleiben */
export function resample(p: Pt[], step: number): Pt[] {
  if (p.length < 2) return p.slice();
  const out: Pt[] = [p[0]];
  let need = step;
  for (let i = 1; i < p.length; i++) {
    let [x, y] = p[i - 1];
    const [bx, by] = p[i];
    let d = Math.hypot(bx - x, by - y);
    while (d >= need && d > 0) {
      x += ((bx - x) * need) / d; y += ((by - y) * need) / d;
      out.push([x, y]);
      d = Math.hypot(bx - x, by - y); need = step;
    }
    need -= d;
  }
  const [lx, ly] = out[out.length - 1], e = p[p.length - 1];
  if (Math.hypot(lx - e[0], ly - e[1]) > step * 0.3) out.push(e);
  return out;
}

/** Zittern des Fingers glätten (gleitendes Mittel, Enden fest) */
export function smooth(p: Pt[], n = 2): Pt[] {
  return p.map((q, i): Pt => {
    const k = Math.min(n, i, p.length - 1 - i);
    if (!k) return q;
    let x = 0, y = 0;
    for (let j = i - k; j <= i + k; j++) { x += p[j][0]; y += p[j][1]; }
    return [x / (2 * k + 1), y / (2 * k + 1)];
  });
}

/** Linienzug auf seine Ecken vereinfachen (Douglas-Peucker) */
function corners(p: Pt[], eps: number): Pt[] {
  if (p.length < 3) return p;
  const [ax, ay] = p[0], [bx, by] = p[p.length - 1], l = Math.hypot(bx - ax, by - ay);
  let best = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = l < 1e-6 ? Math.hypot(p[i][0] - ax, p[i][1] - ay) : Math.abs((bx - ax) * (p[i][1] - ay) - (by - ay) * (p[i][0] - ax)) / l;
    if (d > best) { best = d; at = i; }
  }
  if (best <= eps) return [p[0], p[p.length - 1]];
  return [...corners(p.slice(0, at + 1), eps).slice(0, -1), ...corners(p.slice(at), eps)];
}

export function recognize(raw: Pt[]): Shape {
  const L = pathLen(raw);
  if (raw.length < 2 || L < 16) return 'tipp';
  const p = smooth(resample(raw, Math.max(3, L / 64)), 1);
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const D = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  // scharfe Umkehrungen (über 105°): Zickzack
  const c = corners(p, D * 0.09);
  let sharp = 0;
  for (let i = 1; i < c.length - 1; i++) {
    const a = Math.atan2(c[i][1] - c[i - 1][1], c[i][0] - c[i - 1][0]), b = Math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0]);
    if (Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) > 1.83) sharp++;
  }
  if (sharp >= 2) return 'zickzack';
  // Gesamtdrehung (mit Vorzeichen) und geschlossene Form: Kreis
  let turn = 0;
  const q = resample(p, L / 24);
  for (let i = 1; i < q.length - 1; i++) {
    const a = Math.atan2(q[i][1] - q[i - 1][1], q[i][0] - q[i - 1][0]), b = Math.atan2(q[i + 1][1] - q[i][1], q[i + 1][0] - q[i][0]);
    turn += Math.atan2(Math.sin(b - a), Math.cos(b - a));
  }
  const gap = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]);
  if (Math.abs(turn) > 3.9 && gap < D * 0.55) return 'kreis';
  return 'linie';
}

/** Punkt im (von selbst geschlossenen) Vieleck? */
export function inside(poly: Pt[], x: number, y: number): boolean {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) r = !r;
  }
  return r;
}
/** kleinster Abstand eines Punkts zum Linienzug */
export function distTo(p: Pt[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], dx = p[i][0] - ax, dy = p[i][1] - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
    best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return p.length === 1 ? Math.hypot(p[0][0] - x, p[0][1] - y) : best;
}

// ---------- Manöver ----------

export type ManKind = 'bahn' | 'zange' | 'kessel' | 'ring' | 'sturm' | 'heim' | 'ziel';
export const MAN_NAME: Record<ManKind, string> = { bahn: 'Angriffsbahn', zange: 'Zangenangriff', kessel: 'Einkesseln', ring: 'Schutzring', sturm: 'Sturmangriff', heim: 'Rückruf', ziel: 'Schwerpunkt' };
/** Merkzettel im Befehlsmodus: Zeichen und kurze Erklärung */
export const MAN_HELP: [ManKind, string][] = [['bahn', 'Linie ziehen'], ['zange', 'zwei Linien'], ['kessel', 'Gegner umkreisen'], ['ring', 'dich umkreisen'], ['sturm', 'Zickzack auf Ziel'], ['heim', 'Linie zu dir']];
/** Wirkung: Tempo, Feuerrate und Schaden der Begleiter während des Manövers */
export const MAN_K: Record<'bahn' | 'zange' | 'kessel' | 'ring' | 'sturm', { sp: number; rate: number; dmg: number }> = {
  bahn: { sp: 1.6, rate: 1.25, dmg: 1 }, zange: { sp: 1.6, rate: 1.25, dmg: 1.15 }, kessel: { sp: 1.25, rate: 1, dmg: 1.25 },
  ring: { sp: 1.2, rate: 1.1, dmg: 1 }, sturm: { sp: 1.6, rate: 1.6, dmg: 1.2 },
};
/** Sturmangriff: Dauer und Pause (s); Zeitlupe beim Zeichnen: Vorrat (echte Sekunden) und Faktor */
export const STURM_T = 7, STURM_CD = 25, CMD_SLOW = 5, CMD_DT = 0.2;

/** kleines Zeichen eines Manövers (Mitte x, y; Größe s) */
export function manIcon(ctx: CanvasRenderingContext2D, k: ManKind, x: number, y: number, s: number): void {
  const arrow = (ax: number, ay: number, a: number) => { ctx.moveTo(ax + Math.cos(a + 2.5) * s * 0.42, ay + Math.sin(a + 2.5) * s * 0.42); ctx.lineTo(ax, ay); ctx.lineTo(ax + Math.cos(a - 2.5) * s * 0.42, ay + Math.sin(a - 2.5) * s * 0.42); };
  ctx.beginPath();
  if (k === 'bahn') { ctx.moveTo(x - s, y + s * 0.7); ctx.bezierCurveTo(x - s * 0.2, y + s * 0.7, x - s * 0.2, y - s * 0.6, x + s, y - s * 0.6); arrow(x + s, y - s * 0.6, 0); }
  else if (k === 'zange') { for (const q of [-1, 1]) { ctx.moveTo(x - s, y + q * s * 0.25); ctx.quadraticCurveTo(x, y + q * s * 1.25, x + s * 0.85, y + q * s * 0.3); arrow(x + s * 0.85, y + q * s * 0.3, -q * 0.75); } }
  else if (k === 'kessel') { ctx.arc(x, y, s * 0.95, 0.5, Math.PI * 2 + 0.2); ctx.moveTo(x + s * 0.25, y); ctx.arc(x, y, s * 0.25, 0, Math.PI * 2); }
  else if (k === 'ring') { ctx.arc(x, y, s * 0.95, 0.5, Math.PI * 2 + 0.2); ctx.moveTo(x, y - s * 0.45); ctx.lineTo(x + s * 0.35, y + s * 0.35); ctx.lineTo(x - s * 0.35, y + s * 0.35); ctx.closePath(); }
  else if (k === 'sturm') { ctx.moveTo(x - s, y - s * 0.7); ctx.lineTo(x + s * 0.7, y - s * 0.35); ctx.lineTo(x - s * 0.7, y + s * 0.25); ctx.lineTo(x + s, y + s * 0.75); }
  else if (k === 'heim') { ctx.moveTo(x + s, y - s * 0.7); ctx.quadraticCurveTo(x + s * 0.2, y - s * 0.9, x - s * 0.35, y + s * 0.1); arrow(x - s * 0.35, y + s * 0.1, 2.1); ctx.moveTo(x - s * 0.55, y + s * 0.35); ctx.lineTo(x - s * 0.2, y + s); ctx.lineTo(x - s * 0.9, y + s); ctx.closePath(); }
  else { ctx.arc(x, y, s * 0.6, 0, Math.PI * 2); for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { ctx.moveTo(x + a * s * 0.35, y + b * s * 0.35); ctx.lineTo(x + a * s, y + b * s); } }
  ctx.stroke();
}
