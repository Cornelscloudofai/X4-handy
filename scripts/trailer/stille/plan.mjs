// Drehplan: Szene, Anfang und Ende im fertigen Film (s). Schnitte liegen auf den Schlägen von „Iron Armada“ (132,5 Schläge je Minute).
export const FPS = 24, HIT = 32.03, BAR = 1.8113, bar = (n) => HIT + n * BAR;
export const PLAN = [
  ['s1', 0, 5.2], ['s2', 5.2, 9.7], ['s3', 9.7, bar(-9)],
  ['g_karte', bar(-9), bar(-7)], ['g_route', bar(-7), bar(-5)],
  ['s6a', bar(-5), bar(-4)], ['s6b', bar(-4), bar(-3)], ['s7', bar(-3), bar(-2)], ['s8a', bar(-2), bar(-1.5)], ['s8b', bar(-1.5), bar(-1)], ['s8c', bar(-1), bar(-0.5)], ['schwarz', bar(-0.5), bar(0)],
  ['s9a', bar(0), bar(0.5)], ['s9b', bar(0.5), bar(1)], ['s10', bar(1), bar(1.5)], ['s11', bar(1.5), bar(3)], ['s12', bar(3), bar(4)], ['s13', bar(4), bar(5)], ['s14', bar(5), bar(7)],
  ['s15', bar(7), bar(8)], ['s16', bar(8), bar(9)], ['s17', bar(9), bar(10)], ['g_kampf1', bar(10), bar(10.34)], ['g_kampf2', bar(10.34), bar(10.67)], ['g_kampf3', bar(10.67), bar(11)], ['s19', bar(11), bar(13)], ['s20', bar(13), bar(13) + 6], ['s21', bar(13) + 6, bar(13) + 9.6],
].map(([name, a, b]) => ({ name, a: Math.round(a * FPS), b: Math.round(b * FPS) }));
export const LEN = PLAN[PLAN.length - 1].b;
if (globalThis.process?.argv?.[1]?.endsWith('plan.mjs')) for (const p of PLAN) console.log(p.name.padEnd(8), (p.a / FPS).toFixed(2), (p.b / FPS).toFixed(2), p.b - p.a, 'Bilder');
