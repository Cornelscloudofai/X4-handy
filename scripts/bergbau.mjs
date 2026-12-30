// Bergbau messen: Wie gut versorgen n Miner eine Fabrik (Auslastung der Raffinerie-Hallen), und was verdient ein freier Miner je Stunde?
//   node scripts/bergbau.mjs [--stunden 8] [--vorlauf 1] [--seeds 2] [--abbau tempo=1.65,dichte=240,nachwuchs=0.4] [--fabrik tuatara_min:3:1,alligator_min:1:1] [--frei tuatara_min:1:ore]
// --fabrik Schiff:Anzahl:Hallen[:Produkt, z. B. siliconwafers] · --frei Schiff:Anzahl:Rohstoff · --abbau: andere Werte ausprobieren, ohne den Code zu ändern
import { spawn } from 'node:child_process';
import { cpus, tmpdir } from 'node:os';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const liste = (k, d) => arg(k, d).split(',').filter(Boolean).map((x) => x.split(':'));
const abbau = arg('abbau', '') ? Object.fromEntries(arg('abbau', '').split(',').map((x) => { const [k, v] = x.split('='); return [k, Number(v)]; })) : undefined;
const basis = { stunden: Number(arg('stunden', 8)), vorlauf: Number(arg('vorlauf', 1)), abbau }, seeds = Array.from({ length: Number(arg('seeds', 2)) }, (_, i) => 101 + i);
const laeufe = seeds.flatMap((seed) => [
  ...liste('fabrik', 'tuatara_min:3:1,alligator_min:1:1,alligator_min:2:1,wyvern_min:1:2').map(([cls, n, m, produkt = 'refinedmetals']) => ({ ...basis, seed, art: 'fabrik', cls, n: Number(n), module: Number(m), produkt })),
  ...liste('frei', 'tuatara_min:1:ore,tuatara_min:1:silicon,alligator_min:1:silicon').map(([cls, n, ware]) => ({ ...basis, seed, art: 'frei', cls, n: Number(n), ware })),
]);
const k = Math.min(cpus().length, laeufe.length);
const erg = (await Promise.all(Array.from({ length: k }, (_, i) => new Promise((ok, fail) => {
  const out = join(tmpdir(), `bergbau-${process.pid}-${i}.json`);
  const p = spawn('npx', ['vitest', 'run', 'tests/bergbau.worker.test.ts', '--reporter=dot'], { cwd: root, env: { ...process.env, BERGBAU: JSON.stringify({ laeufe: laeufe.filter((_, j) => j % k === i), out }) }, stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('exit', (c) => { if (c) return fail(new Error(`Messlauf ${i} fehlgeschlagen`)); const r = JSON.parse(readFileSync(out, 'utf8')); rmSync(out); ok(r); });
})))).flat();
const mittel = (v) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), z = (x) => Math.round(x).toLocaleString('de-DE');
const gruppen = {}; for (const e of erg) (gruppen[`${e.art}|${e.n} × ${e.cls}|${e.art === 'fabrik' ? `${e.module} Hallen ${e.produkt}` : e.ware}`] ??= []).push(e);
console.log(`${seeds.length} Starts, ${basis.stunden} h${abbau ? `, ${arg('abbau')}` : ''} (erste Stunde nicht gezählt)`);
for (const [g, v] of Object.entries(gruppen).sort()) {
  const w = v.map((e) => mittel(e.reihe.slice(1))), f = mittel(v.map((e) => e.feld.at(-1))), fab = g.startsWith('fabrik'), t = (x) => (fab ? `${Math.round(x * 100)} %` : `${z(x)} Cr/h`);
  console.log(' ', g.split('|').slice(1).join(' → ').padEnd(44), fab ? 'Auslastung' : 'Verdienst ', `${t(mittel(w))} (${t(Math.min(...w))} bis ${t(Math.max(...w))})`.padEnd(40), `Feld am Ende ${Math.round(f * 100)} %`);
}
