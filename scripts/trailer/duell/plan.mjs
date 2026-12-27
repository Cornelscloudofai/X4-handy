// Drehplan „Schweres Gefecht“. Die Musik (musik.py) ist eigens dafür geschrieben: 90 Schläge je Minute, ein Takt = 64 Filmbilder.
// Szene, Länge in Schlägen (ein Schlag = 16 Bilder), weiche Überblendung in Bildern. g_… sind echte Spielaufnahmen.
export const FPS = 24, SCHLAG = 16, BAR = 64 / 24;
const L = [
  // Weite (Takt 0)
  ['a1', 9], ['a2', 7, 14],
  // Anruf (Takt 4), endet mit einem Schlag Stille
  ['a3', 5, 12], ['g_anruf', 5, 10], ['a5', 5, 8], ['a6', 1],
  // Erste Salve (Takt 8), im letzten Schlag von Takt 11 Stille
  ['b1', 4], ['b2', 3], ['g_salve', 6], ['b3', 3], ['b4', 4], ['g_stoss', 5], ['b5', 3], ['g_ramme', 4],
  // Treffer (Takt 16): fast ohne Ton
  ['c1', 6], ['c2', 6, 12], ['g_brand', 4, 10],
  // Aufbäumen (Takt 20), ein Schlag Schwarz
  ['c3', 4, 8], ['c4', 3], ['schwarz', 1],
  // Alle Gegner (Takt 22)
  ['d1', 3], ['g_rate', 3], ['d2', 3], ['g_xenon', 3], ['d3', 3], ['g_khaak', 3], ['d4', 3], ['g_senk', 3],
  // Entscheidung (Takt 28), zwei Schläge Atemholen, Einschlag (Takt 30)
  ['e1', 3], ['g_breit', 3], ['e2', 2], ['e3', 8],
  // Titel (Takt 32), Nachspiel (Takt 35)
  ['titel', 12], ['n1', 6, 12], ['n2', 5], ['schwarz', 2],
];
export const PLAN = []; { let t = 0; for (const [name, len, blende = 0] of L) { PLAN.push({ name, a: t * SCHLAG, b: (t + len) * SCHLAG, blende, nach: 0 }); t += len; } PLAN.forEach((p, i) => { p.nach = PLAN[i + 1]?.blende ?? 0; }); }
/** Anfang und Ende jeder Szene im Film (s); von „schwarz“ zählt das erste */
export const AT = {}, BIS = {}; for (const p of PLAN) if (!(p.name in AT)) { AT[p.name] = p.a / FPS; BIS[p.name] = p.b / FPS; } export const LEN = PLAN[PLAN.length - 1].b, TITEL = 'Schweres Gefecht – Trailer';
if (globalThis.process?.argv?.[1]?.endsWith('plan.mjs')) { for (const p of PLAN) console.log(p.name.padEnd(9), `Takt ${(p.a / 64).toFixed(2).padStart(5)}`, (p.a / FPS).toFixed(2).padStart(6), (p.b / FPS).toFixed(2).padStart(6), String(p.b - p.a).padStart(4), p.nach ? `+${p.nach}` : ''); const g = PLAN.filter((p) => p.name.startsWith('g_')).reduce((a, p) => a + p.b - p.a, 0) / FPS; console.log(`Länge ${(LEN / FPS).toFixed(1)} s, davon Spiel ${g.toFixed(1)} s`); }
