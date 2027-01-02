// Schweres Gefecht messen: Ein geübter Testspieler fliegt ein Schiff gegen feste Gegner, mehrere Zufallsstarts auf alle Kerne verteilt.
//   node scripts/duell-messen.mjs [--ship sturmfregatte] [--foes richtmass,senkblei,urmeter] [--seeds 16] [--level 3] [--kerne 4]
// Ausgabe je Gegner: Siege, Resthülle in Prozent und Dauer als Mittel mit Spanne. Daraus ergeben sich die Kräfteverhältnisse ODDS in duelFoe.ts.
// Für Vorher/Nachher zweimal laufen lassen (alter Stand in einem git worktree): gleiche Zufallsstarts, also gepaarter Vergleich.
import { spawn } from 'node:child_process';
import { cpus, tmpdir } from 'node:os';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const root = arg('ordner', new URL('..', import.meta.url).pathname), ship = arg('ship', 'sturmfregatte'), foes = arg('foes', 'richtmass,senkblei,urmeter').split(',');
const all = Array.from({ length: Number(arg('seeds', 16)) }, (_, i) => 11 + i), n = Math.min(Number(arg('kerne', cpus().length)), all.length);
const parts = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, fail) => {
  const out = join(tmpdir(), `duell-${process.pid}-${k}.json`);
  const p = spawn('npx', ['vitest', 'run', 'tests/duell.worker.test.ts', '--reporter=dot'], {
    cwd: root, env: { ...process.env, DUELL: JSON.stringify({ ship, foes, level: Number(arg('level', 3)), seeds: all.filter((_, i) => i % n === k), out }) }, stdio: ['ignore', 'ignore', 'inherit'],
  });
  p.on('exit', (c) => { if (c) return fail(new Error(`Messlauf ${k} fehlgeschlagen`)); const r = JSON.parse(readFileSync(out, 'utf8')); rmSync(out); ok(r); });
})));
const fmt = (xs) => `${(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(0)} (${Math.min(...xs).toFixed(0)}–${Math.max(...xs).toFixed(0)})`;
console.log(`${ship}, Stufe ${arg('level', 3)}, ${all.length} Duelle je Gegner`);
for (const foe of foes) {
  const r = parts.flatMap((p) => p[foe]);
  console.log(`  ${foe}: Siege ${r.reduce((a, b) => a + b.sieg, 0)} von ${r.length} · Resthülle ${fmt(r.map((x) => x.huelle))} % · Dauer ${fmt(r.map((x) => x.dauer))} s`);
}
