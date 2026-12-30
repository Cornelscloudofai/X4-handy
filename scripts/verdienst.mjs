// Wie viel verdient man mit Handel? Ein gedachter Spieler fliegt mit seinen Frachtern immer das beste Geschäft, das der Flugplan zeigt.
//   node scripts/verdienst.mjs [--stunden 12] [--vorlauf 12] [--schiffe 2] [--cls tuatara] [--geld 30000] [--weit] [--seeds 8] [--werte speed=2.5,capacity=7500]
// --vorlauf: Spielstunden ohne Spieler davor · --weit: alle Sektoren frei · Ausgabe: Cr je Stunde und Schiff, Gewinnspannen nach Umsatz
import { spawn } from 'node:child_process';
import { cpus, tmpdir } from 'node:os';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const stunden = Number(arg('stunden', 12)), schiffe = Number(arg('schiffe', 2)), cls = arg('cls', 'tuatara');
const opt = { stunden, vorlauf: Number(arg('vorlauf', 12)), schiffe, cls, geld: Number(arg('geld', 30000)), weit: process.argv.includes('--weit'),
  werte: arg('werte', '') ? Object.fromEntries(arg('werte', '').split(',').map((x) => { const [k, v] = x.split('='); return [k, Number(v)]; })) : undefined };
const all = Array.from({ length: Number(arg('seeds', 8)) }, (_, i) => 101 + i), n = Math.min(cpus().length, all.length);
const erg = (await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, fail) => {
  const out = join(tmpdir(), `verdienst-${process.pid}-${k}.json`);
  const p = spawn('npx', ['vitest', 'run', 'tests/verdienst.worker.test.ts', '--reporter=dot'], { cwd: root, env: { ...process.env, VERDIENST: JSON.stringify({ ...opt, seeds: all.filter((_, i) => i % n === k), out }) }, stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('exit', (c) => { if (c) return fail(new Error(`Messlauf ${k} fehlgeschlagen`)); const r = JSON.parse(readFileSync(out, 'utf8')); rmSync(out); ok(r); });
})))).flat();
const z = (x) => Math.round(x).toLocaleString('de-DE'), mittel = (v) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), spanne = (v) => `${z(mittel(v))} (${z(Math.min(...v))}–${z(Math.max(...v))})`;
console.log(`${erg.length} Starts, ${schiffe} × ${cls}, ${z(opt.geld)} Cr am Anfang, nach ${opt.vorlauf} h Vorlauf${opt.weit ? ', alle Sektoren frei' : ''}`);
console.log('Gewinn nach', stunden, 'h:', spanne(erg.map((e) => e.credits)), 'Cr');
console.log('je Stunde und Schiff:', spanne(erg.map((e) => e.credits / stunden / schiffe)), 'Cr');
console.log('Verlauf (gesamt je Stunde):', Array.from({ length: stunden }, (_, i) => z(mittel(erg.map((e) => e.stunde[i])) / 1000) + 'k').join(' '));
const f = erg.flatMap((e) => e.fahrten), w = f.reduce((a, x) => a + x.w, 0);
for (const [von, bis] of [[-9, 0.1], [0.1, 0.25], [0.25, 0.5], [0.5, 1], [1, 99]]) { const t = f.filter((x) => x.m >= von && x.m < bis); console.log(`  Spanne ${von < 0 ? 'unter 10' : `${von * 100}–${bis > 9 ? '∞' : bis * 100}`} %:`.padEnd(24), `${Math.round((100 * t.length) / f.length)} % der Fahrten, ${Math.round((100 * t.reduce((a, x) => a + x.w, 0)) / w)} % des Einsatzes`); }
console.log(`Fahrten je Start: ${(f.length / erg.length).toFixed(0)} · Laderaum im Schnitt ${Math.round(100 * mittel(f.map((x) => x.voll)))} % voll · Gewinn je Fahrt ${z(mittel(f.map((x) => x.g)))} Cr · Dauer ${z(mittel(f.map((x) => x.sek)))} s`);
const je = {}; for (const x of f) (je[x.ware] ??= []).push(x);
console.log('Waren:', Object.entries(je).sort((a, b) => b[1].length - a[1].length).slice(0, 10).map(([k, v]) => `${k} ${v.length}× ø ${Math.round(100 * mittel(v.map((x) => x.m)))} %`).join(', '));
const j = erg.flatMap((e) => e.jetzt);
console.log('Zu haben am Ende (je Start):', [0.1, 0.25, 0.5, 1].map((g) => `über ${g * 100} %: ${(j.filter((x) => x.m > g).length / erg.length).toFixed(1)} Waren`).join(' · '));
