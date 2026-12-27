// Drehplan „Schweres Gefecht – Fünf Gegner“. Musik: 120 Schläge je Minute, ein Schlag = 12 Filmbilder, ein Takt = 48 Bilder = 2 s.
// Szene, Länge in Schlägen, weiche Überblendung in Bildern. g_… sind echte Spielaufnahmen, alles füllt das ganze Bild (keine Balken).
export const FPS = 24, SCHLAG = 12, BAR = 2, HOCH = 1080;
const L = [
  // Kaltstart im Spiel: der Stick, die Ladung, der Schuss (Takt 0)
  ['g_start', 16],
  // Der Schuss fliegt durch fünf Welten (Takt 4)
  ['fl1', 2], ['fl2', 2], ['fl3', 2], ['fl4', 2], ['fl5', 4],
  // Eis: Richtmaß (Takt 7)
  ['eis1', 8], ['g_eis', 8], ['eis2', 8],
  // Schrott: Letzte Rate (Takt 13)
  ['sch1', 10], ['sch2', 6], ['g_sch', 8],
  // Das Auge: Xenon P (Takt 19)
  ['xen1', 8], ['g_xen', 6], ['xen2', 10],
  // Kristall: Kha’ak (Takt 25), Spiel kippt in den Film
  ['g_kri', 7], ['kri1', 9, 10], ['kri2', 8],
  // Sturm: Senkblei (Takt 31)
  ['stu1', 12], ['g_stu', 8], ['stu2', 8],
  // Atem holen (Takt 38)
  ['g_halt', 4],
  // Fünf Treffer (Takt 39)
  ['fin1', 4], ['fin2', 4], ['fin3', 4], ['fin4', 4], ['fin5', 8],
  // Sonne und Titel (Takt 45)
  ['son1', 8, 8], ['titel', 16], ['schwarz', 3],
];
export const PLAN = []; { let t = 0; for (const [name, len, blende = 0] of L) { PLAN.push({ name, a: t * SCHLAG, b: (t + len) * SCHLAG, blende, nach: 0 }); t += len; } PLAN.forEach((p, i) => { p.nach = PLAN[i + 1]?.blende ?? 0; }); }
/** Anfang und Ende jeder Szene im Film (s) */
export const AT = {}, BIS = {}; for (const p of PLAN) if (!(p.name in AT)) { AT[p.name] = p.a / FPS; BIS[p.name] = p.b / FPS; } export const LEN = PLAN[PLAN.length - 1].b, TITEL = 'Schweres Gefecht – Fünf Gegner';
if (globalThis.process?.argv?.[1]?.endsWith('plan.mjs')) { for (const p of PLAN) console.log(p.name.padEnd(9), `Takt ${(p.a / 48).toFixed(2).padStart(5)}`, (p.a / FPS).toFixed(2).padStart(6), (p.b / FPS).toFixed(2).padStart(6), String(p.b - p.a).padStart(4), p.nach ? `+${p.nach}` : ''); const g = PLAN.filter((p) => p.name.startsWith('g_')).reduce((a, p) => a + p.b - p.a, 0) / FPS; console.log(`Länge ${(LEN / FPS).toFixed(1)} s, davon Spiel ${g.toFixed(1)} s`); }
