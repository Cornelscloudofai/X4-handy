// Drehplan „Welle um Welle“ (Endloses Überleben). Musik: 144 Schläge je Minute, ein Schlag = 10 Filmbilder, ein Takt = 40 Bilder = 1,67 s.
// Rhythmus der See: Ruhe, Anschwellen, Brechen. Zwischen den Szenen schwappt eine gezeichnete Welle über das Bild (schrift.js), darunter liegt der Schnitt.
// Szene, Länge in Takten. g_… sind echte Spielaufnahmen, alles füllt das ganze Bild.
export const FPS = 24, SCHLAG = 10, TAKT = 40, BAR = TAKT / FPS, HOCH = 1080;
const L = [
  ['ruh', 5],                                  // Ein Schiff über einem Ring aus Eis. Am Horizont geht ein Licht an
  ['g_1', 4], ['jagd', 4], ['g_4', 4],         // Welle 1, 4
  ['g_karte', 3], ['linie', 5], ['g_12', 4],   // Atem holen; der ganze Horizont hebt sich; Welle 12
  ['g_15', 3], ['g_20', 4],                    // Raketen, Großschiffe
  ['woge', 9], ['rohr', 6], ['g_27', 4],       // Die große Welle, durch ihr Inneres, der letzte Kampf
  ['wrack', 3], ['g_ende', 3], ['g_neu', 2],   // Stille. „Nochmal“
  ['titel', 5], ['schwarz', 1],
];
export const PLAN = []; { let t = 0; for (const [name, len] of L) { PLAN.push({ name, a: t * TAKT, b: (t + len) * TAKT, blende: 0, nach: 0 }); t += len; } }
/** Anfang und Ende jeder Szene im Film (s) */
export const AT = {}, BIS = {}; for (const p of PLAN) if (!(p.name in AT)) { AT[p.name] = p.a / FPS; BIS[p.name] = p.b / FPS; } export const LEN = PLAN[PLAN.length - 1].b, TITEL = 'Welle um Welle – Endloses Überleben';
/** gezeichnete Wellen: Schnitt nach dieser Szene liegt unter dem Schaum. von: Seite, aus der sie kommt */
export const SCHWAPP = { ruh: 'l', jagd: 'r', linie: 'l', g_12: 'r', woge: 'l', g_neu: 'l' };
if (globalThis.process?.argv?.[1]?.endsWith('plan.mjs')) { for (const p of PLAN) console.log(p.name.padEnd(9), `Takt ${String(p.a / TAKT).padStart(3)}`, (p.a / FPS).toFixed(2).padStart(6), (p.b / FPS).toFixed(2).padStart(6), String(p.b - p.a).padStart(4)); const g = PLAN.filter((p) => p.name.startsWith('g_')).reduce((a, p) => a + p.b - p.a, 0) / FPS; console.log(`Länge ${(LEN / FPS).toFixed(1)} s, davon Spiel ${g.toFixed(1)} s`); }
