// Drehplan: Szene, Anfang und Ende im fertigen Film (s). Schnitte liegen auf den Schlägen von „Iron Armada“ (132,5 Schläge je Minute).
export const FPS = 24, HIT = 32.03, BAR = 1.8113, bar = (n) => HIT + n * BAR;
const T0 = bar(-10.67);
// vierte Zahl: ab welcher Zeit der Szene (s) das Stück beginnt, wenn davor eine Spielszene eingeschnitten ist
export const PLAN = [
  ['s1', 0, 5.2], ['s2', 5.2, 9.7], ['s3', 9.7, T0], ['g_suche', T0, bar(-9)],
  ['g_karte', bar(-9), bar(-7)], ['g_route', bar(-7), bar(-5)], ['s6a', bar(-5), bar(-4)], ['g_schleich', bar(-4), bar(-3)], ['g_lauer', bar(-3), bar(-2)],
  ['g_rad', bar(-2), bar(-1.5)], ['s8b', bar(-1.5), bar(-1)], ['s8c', bar(-1), bar(-0.5)], ['schwarz', bar(-0.5), bar(0)],
  ['s9a', bar(0), bar(0.5)], ['g_salve', bar(0.5), bar(1)], ['s10', bar(1), bar(1.5)], ['g_schild', bar(1.5), bar(2)], ['s11', bar(2), bar(3), 0.9057], ['s12', bar(3), bar(4)], ['g_torp', bar(4), bar(4.5)], ['s13', bar(4.5), bar(5), 0.9057], ['g_bruch', bar(5), bar(5.5)], ['s14', bar(5.5), bar(7), 0.9057],
  ['s15', bar(7), bar(7.5)], ['g_ur', bar(7.5), bar(8)], ['s16', bar(8), bar(8.5), 0.3], ['g_k', bar(8.5), bar(9)], ['s17', bar(9), bar(9.5), 0.3], ['g_brut', bar(9.5), bar(10)],
  ['g_kampf1', bar(10), bar(10.34)], ['g_kampf2', bar(10.34), bar(10.67)], ['g_kampf3', bar(10.67), bar(11)], ['s19', bar(11), bar(11.5)], ['g_schlacht', bar(11.5), bar(12)], ['s19', bar(12), bar(13), 1.8113], ['s20', bar(13), bar(13) + 6], ['s21', bar(13) + 6, bar(13) + 9.6],
].map(([name, a, b, von = 0]) => ({ name, a: Math.round(a * FPS), b: Math.round(b * FPS), von: Math.round(von * FPS) }));
export const LEN = PLAN[PLAN.length - 1].b;
if (globalThis.process?.argv?.[1]?.endsWith('plan.mjs')) for (const p of PLAN) console.log(p.name.padEnd(8), (p.a / FPS).toFixed(2), (p.b / FPS).toFixed(2), p.b - p.a, 'Bilder');
