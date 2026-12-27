// Fassung für das Claude-Artifact (höchstens 511 Dateien je Version): aus dist/ eine Kopie, in der die über 200
// Klangdateien in wenige Pakete gepackt sind. Das Spiel schneidet jeden Klang beim Laden wieder heraus
// (src/audio/engine.ts, window.__SOUND_PACKS). Klänge mit 96 oder 192 kHz kommen verlustfrei mit 48 kHz ins Paket: Das
// Spiel rechnet sie beim Laden ohnehin darauf herunter, und eine Version darf höchstens 256 MiB groß sein. Weggelassen wird nur, was eingebettet nie lädt:
// Service Worker, App-Manifest, großes App-Symbol, Intro-Ordner, Formularseite. Netlify und App bleiben unverändert.
// Pakete heißen .wasm: das Artifact liefert nur bekannte Dateiarten aus, die Bytes liest das Spiel roh (kein WebAssembly).
//
//   node scripts/artifact-pack.mjs [dist] [ausgabe]      → Ausgabe neu aufbauen, Übersicht ausgeben
//   node scripts/artifact-pack.mjs [dist] [ausgabe] --check  → zusätzlich jedes Paket gegen die Einzeldateien prüfen
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const check = process.argv.includes('--check');
const dist = args[0] ?? 'dist';
const out = args[1] ?? 'dist-artifact';

/** Zielgröße eines Pakets: groß genug für wenige Dateien, klein genug, dass ein Klang schnell da ist */
const PACK_MAX = 4 * 1024 * 1024;
/** Bedienklänge (Tippen, Fenster, Meldungen): eigenes kleines Paket, damit der erste Tipp nicht warten muss */
const UI = new Set(['tippen', 'oeffnen', 'schliessen', 'ablehnen', 'angenommen', 'credits', 'nachricht', 'warnung', 'erledigt', 'aufsammeln']);
/** Nicht ins Artifact: lädt eingebettet nie (Service Worker und Installation sind dort abgeschaltet) */
const SKIP_ROOT = new Set(['sw.js', 'manifest.webmanifest', 'icon-512.png', 'intro', 'filme', '__forms.html', 'trailer-1.mp4', 'artifact.html']);

const SOUND = /^((es|kd|sn)-.+)-[A-Za-z0-9_-]{8}\.(ogg|wav)$/;

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
for (const f of fs.readdirSync(dist)) {
  if (SKIP_ROOT.has(f) || f === 'assets') continue;
  fs.cpSync(path.join(dist, f), path.join(out, f), { recursive: true });
}

// Klänge sammeln, nach Gruppe (Vorsatz und Art: kd-schuss, sn-expl …) ordnen
const sounds = [];
for (const f of fs.readdirSync(path.join(dist, 'assets')).sort()) {
  const m = f.match(SOUND);
  if (!m) { fs.copyFileSync(path.join(dist, 'assets', f), path.join(out, 'assets', f)); continue; }
  const [prefix, kind] = m[1].split('-');
  const group = prefix === 'kd' && UI.has(kind) ? 'kd-bedienung' : prefix;
  sounds.push({ file: f, group, kind, size: fs.statSync(path.join(dist, 'assets', f)).size });
}

// Pakete füllen: je Gruppe, Arten zusammenhalten, bis zur Zielgröße
const packs = [];
const groups = [...new Set(sounds.map((s) => s.group))];
for (const g of groups) {
  const list = sounds.filter((s) => s.group === g).sort((a, b) => a.kind.localeCompare(b.kind) || a.file.localeCompare(b.file));
  let cur = null;
  for (const s of list) {
    if (!cur || (cur.size + s.size > PACK_MAX && cur.items.length)) { cur = { group: g, items: [], size: 0 }; packs.push(cur); }
    cur.items.push(s);
    cur.size += s.size;
  }
}

/** Klang mit höchstens 48 kHz (Zwischenspeicher im Temp-Ordner; ohne ffmpeg bleibt die Datei, wie sie ist) */
const CACHE = path.join(os.tmpdir(), 'x4-klang-48k');
let gespart = 0;
function sound48(file) {
  const src = path.join(dist, 'assets', file), raw = fs.readFileSync(src);
  if (!file.endsWith('.ogg')) return raw;
  const to = path.join(CACHE, `${crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24)}.ogg`);
  if (!fs.existsSync(to)) {
    try {
      const [rate] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', src]).toString().trim().split(',');
      if (Number(rate) <= 48000) return raw;
      fs.mkdirSync(CACHE, { recursive: true });
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-map', '0:a', '-map_metadata', '-1', '-af', 'aresample=48000:filter_size=128:cutoff=0.97:dither_method=triangular', '-sample_fmt', 's16', '-c:a', 'flac', '-compression_level', '12', `${to}.neu.ogg`]);
      fs.renameSync(`${to}.neu.ogg`, to);
    } catch { return raw; }
  }
  const neu = fs.readFileSync(to);
  if (neu.length >= raw.length) return raw;
  gespart += raw.length - neu.length;
  return neu;
}

/** Verzeichnis für das Spiel: Dateiname → [Paket, Anfang, Länge] */
const index = {};
for (const [i, p] of packs.entries()) {
  const bufs = p.items.map((s) => sound48(s.file));
  const data = Buffer.concat(bufs);
  p.size = data.length;
  const hash = crypto.createHash('sha256').update(data).digest('base64url').slice(0, 8);
  p.name = `assets/klaenge-${p.group}-${i + 1}-${hash}.wasm`;
  fs.writeFileSync(path.join(out, p.name), data);
  let at = 0;
  for (const [k, s] of p.items.entries()) { index[s.file] = [`./${p.name}`, at, bufs[k].length]; at += bufs[k].length; }
}

// Seite: Verzeichnis vor dem Spielcode, Manifest-Verweis raus (Datei fehlt im Artifact)
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');
html = html.replace(/(\s*<script type="module")/, `\n<script>window.__SOUND_PACKS=${JSON.stringify(index)};</script>$1`);
fs.writeFileSync(path.join(out, 'index.html'), html);

if (check) {
  for (const s of sounds) {
    const [name, at, len] = index[s.file];
    const a = fs.readFileSync(path.join(out, name.slice(2))).subarray(at, at + len);
    if (!a.equals(sound48(s.file))) { console.error(`Paket fehlerhaft: ${s.file}`); process.exit(1); }
  }
}

const count = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
const mb = (b) => (b / 1024 / 1024).toFixed(1).replace('.', ',');
console.log(`${out}: ${count(out)} Dateien (dist: ${count(dist)}) · ${sounds.length} Klänge in ${packs.length} Paketen`);
for (const p of packs) console.log(`  ${p.name}  ${p.items.length} Klänge, ${mb(p.size)} MB`);
const total = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? total(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0), sum = total(out);
console.log(`Gesamt ${mb(sum)} von 256 MiB (Klänge über 48 kHz: ${mb(gespart / (check ? 2 : 1))} MiB gespart)`);
if (sum > 256 * 1024 * 1024) { console.error('Zu groß für das Artifact'); process.exit(1); }
if (check) console.log('Pakete geprüft: jeder Klang Byte für Byte wie vorgesehen');
