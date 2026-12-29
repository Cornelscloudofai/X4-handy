// Wirtschaft ohne Spieler messen: Was stellen die Fabriken her, was gibt der Handelsposten von selbst dazu, wie voll sind die Lager?
//   node scripts/wirtschaft.mjs [--tage 6] [--ab 2] [--seeds 8] [--kauf claytronics,energycells] [--lager zhin,zhin-huette]
// --ab: erst ab diesem Spieltag messen (Einschwingen) · --kauf: ein Spieler kauft diese Waren alle 30 Minuten überall leer
// --lager: mittlere Füllung dieser Märkte zeigen · Zahlen je Spieltag, Mittel und Spanne über die Zufallsstarts
import { spawn } from 'node:child_process';
import { cpus, tmpdir } from 'node:os';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const liste = (k) => (arg(k, '') ? arg(k).split(',') : []);
const tage = Number(arg('tage', 6)), ab = Number(arg('ab', 2)), kauf = liste('kauf'), lager = liste('lager');
const all = Array.from({ length: Number(arg('seeds', 8)) }, (_, i) => 101 + i), n = Math.min(cpus().length, all.length);
const teile = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, fail) => {
  const out = join(tmpdir(), `wirtschaft-${process.pid}-${k}.json`);
  const p = spawn('npx', ['vitest', 'run', 'tests/wirtschaft.worker.test.ts', '--reporter=dot'], { cwd: root, env: { ...process.env, WIRTSCHAFT: JSON.stringify({ seeds: all.filter((_, i) => i % n === k), tage, ab, kauf, out }) }, stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('exit', (c) => { if (c) return fail(new Error(`Messlauf ${k} fehlgeschlagen`)); const r = JSON.parse(readFileSync(out, 'utf8')); rmSync(out); ok(r); });
})));
const erg = teile.flat(), d = tage - ab, z = (x) => Math.round(x).toLocaleString('de-DE');
const zeile = (f) => { const v = erg.map(f); const m = v.reduce((a, b) => a + b, 0) / v.length; return `${z(m).padStart(9)} (${z(Math.min(...v))}–${z(Math.max(...v))})`; };
const ids = [...new Set(erg.flatMap((e) => [...Object.keys(e.made), ...Object.keys(e.plus), ...Object.keys(e.minus)]))].sort();
console.log(`${erg.length} Starts, Tag ${ab} bis ${tage}, je Spieltag${kauf.length ? ', leergekauft: ' + kauf.join(', ') : ''}\n`);
console.log('Ware'.padEnd(20), 'hergestellt'.padEnd(30), 'Posten gibt dazu'.padEnd(30), 'Posten verbraucht'.padEnd(30), kauf.length ? 'gekauft' : '');
for (const id of ids) if (erg.some((e) => (e.made[id] ?? 0) + (e.plus[id] ?? 0) + (e.minus[id] ?? 0) > d)) console.log(id.padEnd(20), ...['made', 'plus', 'minus', ...(kauf.length ? ['gekauft'] : [])].map((k) => zeile((e) => (e[k][id] ?? 0) / d).padEnd(30)));
console.log('\nAuslastung am Ende');
for (const f of [...new Set(erg.flatMap((e) => Object.keys(e.util)))]) {
  const da = erg.filter((e) => e.util[f]);
  if (da.length < erg.length / 2) continue;
  console.log(' ', f.padEnd(20), Object.keys(da[0].util[f]).map((w) => { const v = da.map((e) => Math.round((e.util[f][w] ?? 0) * 100)); return `${w} ${Math.round(v.reduce((a, b) => a + b, 0) / v.length)} % (${Math.min(...v)}–${Math.max(...v)}, ${da[0].mod[f][w]} Mod.)`; }).join(' · '));
}
for (const k of lager) console.log('\nFüllung', k, '\n ', [...new Set(erg.flatMap((e) => Object.keys(e.fuell)))].filter((x) => x.startsWith(k + ':')).map((x) => { const v = erg.map((e) => e.fuell[x] ?? 0); return `${x.slice(k.length + 1)} ${Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100)} %`; }).join(' · '));
