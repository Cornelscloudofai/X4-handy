/** Weg über das Schlachtfeld: Raster mit Kosten statt Sperren, damit immer ein Weg herauskommt (Anlegen beim Entern) */
export type Spot = [number, number];
const STEP = 52;

/**
 * Nächster Punkt, auf den das Schiff von (x, y) aus halten soll, um nach (gx, gy) zu kommen.
 * cost: Zuschlag je Rasterfeld an dieser Stelle (0: frei); über 1 gilt eine Stelle als belegt
 */
export function routeTo(x: number, y: number, gx: number, gy: number, cost: (x: number, y: number) => number): Spot {
  const clear = (ax: number, ay: number, bx: number, by: number): boolean => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (STEP * 0.5)));
    for (let i = 1; i <= n; i++) if (cost(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n) > 1) return false;
    return true;
  };
  if (clear(x, y, gx, gy)) return [gx, gy];
  // Raster um beide Punkte, mit Platz zum Ausholen
  const pad = 620, x0 = Math.min(x, gx) - pad, y0 = Math.min(y, gy) - pad, W = Math.ceil((Math.abs(x - gx) + pad * 2) / STEP) + 1, H = Math.ceil((Math.abs(y - gy) + pad * 2) / STEP) + 1;
  const at = (px: number, py: number) => Math.round((px - x0) / STEP) + Math.round((py - y0) / STEP) * W, pos = (i: number): Spot => [x0 + (i % W) * STEP, y0 + Math.floor(i / W) * STEP];
  const from = at(x, y), goal = at(gx, gy), G = new Float64Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), shut = new Uint8Array(W * H), C = new Float32Array(W * H).fill(-1), open = [from];
  G[from] = 0;
  const [tx, ty] = pos(goal), guess = (i: number) => Math.hypot(tx - (x0 + (i % W) * STEP), ty - (y0 + Math.floor(i / W) * STEP)) / STEP;
  while (open.length) {
    let b = 0; for (let k = 1; k < open.length; k++) if (G[open[k]] + guess(open[k]) < G[open[b]] + guess(open[b])) b = k;
    const i = open[b]; open[b] = open[open.length - 1]; open.pop();
    if (i === goal) break;
    if (shut[i]) continue;
    shut[i] = 1;
    const cx = i % W, cy = Math.floor(i / W);
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const nx = cx + ox, ny = cy + oy, j = nx + ny * W;
      if ((!ox && !oy) || nx < 0 || ny < 0 || nx >= W || ny >= H || shut[j]) continue;
      if (C[j] < 0) C[j] = cost(...pos(j));
      const g = G[i] + Math.hypot(ox, oy) * (1 + C[j]);
      if (g < G[j]) { G[j] = g; prev[j] = i; open.push(j); }
    }
  }
  const path: Spot[] = [[gx, gy]];
  for (let i = prev[goal]; i >= 0 && i !== from; i = prev[i]) path.push(pos(i));
  // den weitesten Punkt nehmen, zu dem es geradeaus frei ist
  for (const q of path) if (clear(x, y, ...q)) return q;
  return path[Math.max(0, path.length - 2)];
}
