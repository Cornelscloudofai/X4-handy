// Drehplan: Szene, Länge und weiche Überblendung (Bilder) aus der Szene davor. Ab der Karte liegen alle Schnitte auf den Schlägen von „Iron Armada“
// (132,5 Schläge je Minute); HIT ist der Einschlag der Musik. Jede Filmszene läuft in voller Länge, Spielszenen stehen als eigene Einstellungen dazwischen.
export const FPS = 24, BAR = 1.8113;
const RUHE = [['s1', 5.2], ['s2', 4.5, 10], ['s3', 5, 12], ['g_suche', 2.8, 12], ['hg1', 3.4, 10]];
const SCHLEICH = [['g_karte', 2, 10], ['g_route', 2, 8], ['s6a', 1.5, 6], ['s6b', 1, 6], ['g_schleich', 1, 8], ['s7', 1, 8], ['g_lauer', 1, 6], ['s8a', 0.5], ['g_rad', 0.5], ['s8b', 0.5], ['s8c', 0.5], ['schwarz', 0.5]];
const KAMPF = [['s9a', 0.5], ['g_salve', 0.5], ['s9b', 0.5], ['s10', 0.5], ['g_schild', 0.5], ['s11', 1.5], ['s12', 1], ['g_torp', 0.5], ['s13', 1], ['g_bruch', 0.5], ['s14', 2], ['hg2', 1.5], ['s15', 1], ['g_ur', 1], ['s16', 1], ['g_k', 1], ['s17', 1], ['g_brut', 1], ['g_kampf1', 0.75], ['g_kampf2', 0.75], ['g_kampf3', 0.5], ['g_schlacht', 1], ['s19', 2]];
const ENDE = [['s20', 6], ['s21', 3.6]];
const sum = (L) => L.reduce((a, q) => a + q[1], 0), A = sum(RUHE); export const HIT = A + sum(SCHLEICH) * BAR, FIN = HIT + sum(KAMPF) * BAR;
export const PLAN = []; { let t = 0; for (const [L, k] of [[RUHE, 1], [SCHLEICH, BAR], [KAMPF, BAR], [ENDE, 1]]) for (const [name, len, blende = 0] of L) { PLAN.push({ name, a: Math.round(t * FPS), b: Math.round((t + len * k) * FPS), blende, nach: 0 }); t += len * k; } PLAN.forEach((p, i) => { p.nach = PLAN[i + 1]?.blende ?? 0; }); }
/** Anfang und Ende jeder Szene im Film (s) */
export const AT = Object.fromEntries(PLAN.map((p) => [p.name, p.a / FPS])), BIS = Object.fromEntries(PLAN.map((p) => [p.name, p.b / FPS])), LEN = PLAN[PLAN.length - 1].b;
if (globalThis.process?.argv?.[1]?.endsWith('plan.mjs')) { for (const p of PLAN) console.log(p.name.padEnd(10), (p.a / FPS).toFixed(2).padStart(6), (p.b / FPS).toFixed(2).padStart(6), String(p.b - p.a).padStart(4), p.nach ? `+${p.nach}` : ''); const g = PLAN.filter((p) => p.name.startsWith('g_')).reduce((a, p) => a + p.b - p.a, 0) / FPS; console.log(`Länge ${(LEN / FPS).toFixed(1)} s, davon Spiel ${g.toFixed(1)} s, Einschlag ${HIT.toFixed(2)} s, letzter Schlag ${FIN.toFixed(2)} s`); }
