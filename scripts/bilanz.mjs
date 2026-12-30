// Warenbilanz der Sektoren ohne Spieler: Wie gut laufen die Hallen, was fehlt ihnen, reicht die Leistung für den Verbrauch, sind die Leute satt?
//   node scripts/bilanz.mjs [--stunden 12] [--vorlauf 4] [--seeds 4] [--nur teladianium,spacefuel]
import { spawn } from 'node:child_process';
import { cpus, tmpdir } from 'node:os';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const opt = { stunden: Number(arg('stunden', 12)), vorlauf: Number(arg('vorlauf', 4)) }, nur = arg('nur', '').split(',').filter(Boolean);
const all = Array.from({ length: Number(arg('seeds', 4)) }, (_, i) => 101 + i), n = Math.min(cpus().length, all.length);
const erg = (await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, fail) => {
  const out = join(tmpdir(), `bilanz-${process.pid}-${k}.json`);
  const p = spawn('npx', ['vitest', 'run', 'tests/bilanz.worker.test.ts', '--reporter=dot'], { cwd: root, env: { ...process.env, BILANZ: JSON.stringify({ ...opt, seeds: all.filter((_, i) => i % n === k), out }) }, stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('exit', (c) => { if (c) return fail(new Error(`Messlauf ${k} fehlgeschlagen`)); const r = JSON.parse(readFileSync(out, 'utf8')); rmSync(out); ok(r); });
})))).flat();
const mittel = (v) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), pz = (x) => `${Math.round(100 * x)} %`, z = (x) => Math.round(x).toLocaleString('de-DE');
const zeigt = (w) => !nur.length || nur.includes(w);
console.log(`${erg.length} Starts, ${opt.stunden} h nach ${opt.vorlauf} h Vorlauf\n\nHallen: Auslastung, Lager voll, was fehlt`);
let hN = 0, hU = 0;
for (const k of Object.keys(erg[0].hallen)) {
  const r = erg.map((e) => e.hallen[k]).filter(Boolean), [st, w] = k.split(':'), h = mittel(r.map((x) => x.n)), u = mittel(r.map((x) => x.u));
  hN += h; hU += h * u;
  if (!zeigt(w)) continue;
  const f = {}; for (const x of r) for (const i in x.fehlt) f[i] = (f[i] ?? 0) + x.fehlt[i] / r.length;
  console.log(`  ${st.padEnd(20)} ${w.padEnd(21)} ${h.toFixed(1).padStart(4)} Hallen ${pz(u).padStart(6)}  voll ${pz(mittel(r.map((x) => x.voll))).padStart(5)}  ${Object.entries(f).filter((x) => x[1] > 0.1).sort((a, b) => b[1] - a[1]).map(([i, a]) => `${i} ${pz(a)}`).join(', ')}`);
}
console.log(`  zusammen ${hN.toFixed(0)} Hallen, im Schnitt ${pz(hU / hN)} ausgelastet\n\nWaren je Stunde: volle Leistung · wirklich hergestellt | Bewohner + Werften + Fabriken (bei voller Leistung) | Füllung der Handelsposten`);
for (const w of Object.keys(erg[0].ware).sort()) {
  const r = erg.map((e) => e.ware[w]).filter(Boolean), a = (k) => mittel(r.map((x) => x[k]));
  if (!zeigt(w)) continue;
  console.log(`  ${w.padEnd(21)} ${z(a('voll')).padStart(8)} · ${z(a('made')).padStart(8)} | ${z(a('leute')).padStart(7)} + ${z(a('werft')).padStart(6)} + ${z(a('fabrik')).padStart(8)} | ${r[0].lager.map((x) => String(Math.round(x * 100)).padStart(3)).join(' ')}`);
}
console.log('\nVersorgung:', Object.keys(erg[0].satt).map((k) => `${k} ${pz(mittel(erg.map((e) => e.satt[k])))}`).join(', '), `\nHändler: ${mittel(erg.map((e) => e.haendler)).toFixed(1)}`);
