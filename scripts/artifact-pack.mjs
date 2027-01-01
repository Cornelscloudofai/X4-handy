// Fassung für das Claude-Artifact (höchstens 511 Dateien je Version): aus dist/ eine Kopie, in der die über 200
// Klangdateien in wenige Pakete gepackt sind. Das Spiel schneidet jeden Klang beim Laden wieder heraus
// (src/audio/engine.ts, window.__SOUND_PACKS). Klänge mit 96 oder 192 kHz kommen verlustfrei mit 48 kHz ins Paket: Das
// Spiel rechnet sie beim Laden ohnehin darauf herunter, und eine Version darf höchstens 256 MiB groß sein. Weggelassen wird nur, was eingebettet nie lädt:
// Service Worker, App-Manifest, großes App-Symbol, Intro-Ordner, Formularseite. Netlify und App bleiben unverändert.
// Ebenso die Kampfbilder (Hive, Kha'ak, Xenon, Piraten, Hegemonie, Asteroiden, Wracks): unverändert, nur zusammengefasst
// (src/render/imgPack.ts, window.__IMG_PACKS). WAV-Klänge kommen verlustfrei gepackt (FLAC) ins Paket.
// Am Ende steht die Reserve bis zu den Grenzen; unter 8 MiB oder 25 Dateien warnt das Skript.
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

/** Bilder in Paketen: Sprites dieser Gruppen (nur aus src/assets/sprites, gleich benannte Bilder anderer Ordner bleiben) */
const IMG_GROUP = /^(asteroid|hive|khaak|xenon|heg|pirat|wrack)-/;
const spriteStems = new Set(fs.readdirSync('src/assets/sprites').map((f) => f.replace(/\.\w+$/, '')).filter((n) => IMG_GROUP.test(n)));
const others = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'sprites' ? [] : others(path.join(dir, e.name))) : [e.name.replace(/\.\w+$/, '')]));
for (const n of others('src/assets')) spriteStems.delete(n);
const LIMIT = { files: 511, bytes: 256 * 1024 * 1024 };

/**
 * Ausgelagerte Bilder und Filme: Sie liegen im Zusatzspeicher des Artifacts (eigene Grenze, unabhängig von der Version) und
 * laden von dort als /_blob/<id>, unverändert und unter derselben Adresse wie das Spiel, also auch für WebGL (hangar3d). Was das Spiel Punkt für Punkt
 * ausliest (szenen, sektoren), bleibt bisher in der Version. Welche Datei wo liegt, steht in artifact-auslagerung.json (Prüfsumme → id).
 *   --auslagern   schreibt die Dateien, die noch hochgeladen werden müssen, nach <ausgabe>-auslagern.json
 */
const AUSLAGERN = ['filme', 'menu', 'schiffe', 'hangar', 'gefecht', 'wellen', 'crew', 'story', 'hangar3d'], LISTE = new URL('./artifact-auslagerung.json', import.meta.url);
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const blobs = fs.existsSync(LISTE) ? JSON.parse(fs.readFileSync(LISTE, 'utf8')).dateien : {};
const kandidat = new Map(AUSLAGERN.flatMap((d) => fs.readdirSync(path.join('src/assets', d)).filter((n) => !n.startsWith('.')).map((n) => { const p = path.join('src/assets', d, n); return [sha(fs.readFileSync(p)), p]; })));
/** Dateiname im Bau → id im Zusatzspeicher */
const draussen = new Map(), fehlen = [];
for (const n of fs.readdirSync(path.join(dist, 'assets'))) {
  if (!/\.(mp4|jpg|webp|png)$/.test(n)) continue;
  const h = sha(fs.readFileSync(path.join(dist, 'assets', n)));
  if (!kandidat.has(h)) continue;
  if (blobs[h]) draussen.set(n, blobs[h].id); else fehlen.push({ sha256: h, path: path.resolve(kandidat.get(h)), size: fs.statSync(kandidat.get(h)).size });
}
if (process.argv.includes('--auslagern')) { fs.writeFileSync(`${out}-auslagern.json`, JSON.stringify(fehlen, null, 1)); console.log(`${fehlen.length} Dateien noch nicht im Zusatzspeicher (${(fehlen.reduce((n, q) => n + q.size, 0) / 1048576).toFixed(1)} MiB): ${out}-auslagern.json`); process.exit(0); }

const SOUND = /^((es|kd|sn)-.+)-[A-Za-z0-9_-]{8}\.(ogg|wav)$/;

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
for (const f of fs.readdirSync(dist)) {
  if (SKIP_ROOT.has(f) || f === 'assets') continue;
  fs.cpSync(path.join(dist, f), path.join(out, f), { recursive: true });
}

// Klänge sammeln, nach Gruppe (Vorsatz und Art: kd-schuss, sn-expl …) ordnen
const sounds = [], pics = [];
for (const f of fs.readdirSync(path.join(dist, 'assets')).sort()) {
  if (draussen.has(f)) continue;
  const m = f.match(SOUND);
  const stem = f.replace(/-[A-Za-z0-9_-]{8}\.(webp|png|jpg)$/, '');
  if (!m && stem !== f && spriteStems.has(stem)) { pics.push({ file: f, group: stem.match(IMG_GROUP)[1], size: fs.statSync(path.join(dist, 'assets', f)).size }); continue; }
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
  const wav = file.endsWith('.wav');
  const to = path.join(CACHE, `${crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24)}.ogg`);
  if (!fs.existsSync(to)) {
    try {
      const [rate] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', src]).toString().trim().split(',');
      if (!wav && Number(rate) <= 48000) return raw;
      fs.mkdirSync(CACHE, { recursive: true });
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-map', '0:a', '-map_metadata', '-1', ...(Number(rate) > 48000 ? ['-af', 'aresample=48000:filter_size=128:cutoff=0.97:dither_method=triangular'] : []), '-sample_fmt', 's16', '-c:a', 'flac', '-compression_level', '12', `${to}.neu.ogg`]);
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

// Bilder: je Gruppe Pakete bis zur Zielgröße, Bytes unverändert
const imgIndex = {}, imgPacks = [];
for (const g of new Set(pics.map((p) => p.group))) {
  let cur = null;
  for (const p of pics.filter((q) => q.group === g)) {
    if (!cur || (cur.size + p.size > PACK_MAX && cur.items.length)) { cur = { group: g, items: [], size: 0 }; imgPacks.push(cur); }
    cur.items.push(p); cur.size += p.size;
  }
}
for (const [i, p] of imgPacks.entries()) {
  const data = Buffer.concat(p.items.map((q) => fs.readFileSync(path.join(dist, 'assets', q.file))));
  p.name = `assets/bilder-${p.group}-${i + 1}-${crypto.createHash('sha256').update(data).digest('base64url').slice(0, 8)}.wasm`;
  fs.writeFileSync(path.join(out, p.name), data);
  let at = 0;
  for (const q of p.items) { imgIndex[q.file] = [`./${p.name}`, at, q.size]; at += q.size; }
}

// Seite: Verzeichnis vor dem Spielcode, Manifest-Verweis raus (Datei fehlt im Artifact)
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');
html = html.replace(/(\s*<script type="module")/, `\n<script>window.__SOUND_PACKS=${JSON.stringify(index)};window.__IMG_PACKS=${JSON.stringify(imgIndex)};</script>$1`);
fs.writeFileSync(path.join(out, 'index.html'), html);

// Verweise auf ausgelagerte Dateien umschreiben; bleibt einer übrig, würde das Bild im Spiel fehlen
if (draussen.size) for (const f of ['index.html', ...fs.readdirSync(path.join(out, 'assets')).filter((n) => /\.(js|css)$/.test(n)).map((n) => `assets/${n}`)]) {
  const p = path.join(out, f), alt = fs.readFileSync(p, 'utf8');
  let neu = alt;
  for (const [n, id] of draussen) if (neu.includes(n)) neu = neu.replaceAll(`"./assets/${n}"`, `"/_blob/${id}"`).replaceAll(`"${n}"`, `"/_blob/${id}"`).replaceAll(`url(./${n})`, `url(/_blob/${id})`).replaceAll(`url(${n})`, `url(/_blob/${id})`);
  for (const n of draussen.keys()) if (neu.includes(n)) { console.error(`Verweis auf ausgelagerte Datei nicht umgeschrieben: ${n} in ${f}`); process.exit(1); }
  if (neu !== alt) fs.writeFileSync(p, neu);
}

// 3D-Formen (.bin) nimmt das Artifact unter dieser Endung nicht an: wie die Pakete als .wasm ablegen, Inhalt unverändert
const formen = fs.readdirSync(path.join(out, 'assets')).filter((n) => n.endsWith('.bin'));
for (const n of formen) fs.renameSync(path.join(out, 'assets', n), path.join(out, 'assets', n.replace(/\.bin$/, '.wasm')));
if (formen.length) for (const n of fs.readdirSync(path.join(out, 'assets')).filter((q) => q.endsWith('.js'))) {
  const p = path.join(out, 'assets', n), alt = fs.readFileSync(p, 'utf8'); let neu = alt;
  for (const f of formen) neu = neu.replaceAll(f, f.replace(/\.bin$/, '.wasm'));
  if (neu !== alt) fs.writeFileSync(p, neu);
}

if (check) {
  for (const s of sounds) {
    const [name, at, len] = index[s.file];
    const a = fs.readFileSync(path.join(out, name.slice(2))).subarray(at, at + len);
    if (!a.equals(sound48(s.file))) { console.error(`Paket fehlerhaft: ${s.file}`); process.exit(1); }
  }
  for (const p of pics) {
    const [name, at, len] = imgIndex[p.file];
    if (!fs.readFileSync(path.join(out, name.slice(2))).subarray(at, at + len).equals(fs.readFileSync(path.join(dist, 'assets', p.file)))) { console.error(`Bildpaket fehlerhaft: ${p.file}`); process.exit(1); }
  }
}

const count = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
const mb = (b) => (b / 1024 / 1024).toFixed(1).replace('.', ',');
console.log(`${out}: ${count(out)} Dateien (dist: ${count(dist)}) · ${sounds.length} Klänge in ${packs.length} Paketen`);
for (const p of packs) console.log(`  ${p.name}  ${p.items.length} Klänge, ${mb(p.size)} MB`);
const total = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? total(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0), ganz = total(out);
// Notventil: Passt es nicht mehr, bleiben zuerst die bewegten Titelbilder weg (größte zuerst) – das Spiel zeigt dann das
// Standbild derselben Szene. So blockiert eine volle Fassung nie die Veröffentlichung.
let sum = ganz;
const filme = fs.readdirSync(path.join(out, 'assets')).filter((f) => f.endsWith('.mp4')).map((f) => ({ f, n: fs.statSync(path.join(out, 'assets', f)).size })).sort((a, b) => b.n - a.n);
while (sum > LIMIT.bytes && filme.length) { const { f, n } = filme.shift(); fs.rmSync(path.join(out, 'assets', f)); sum -= n; console.warn(`Zu groß: bewegtes Titelbild ${f} weggelassen (${mb(n)} MiB), das Standbild bleibt`); }
const loops = filme.reduce((n, q) => n + q.n, 0);
const files = count(out), restMB = (LIMIT.bytes - sum) / 1024 / 1024, restN = LIMIT.files - files;
for (const p of imgPacks) console.log(`  ${p.name}  ${p.items.length} Bilder, ${mb(p.size)} MB`);
if (draussen.size || fehlen.length) console.log(`Im Zusatzspeicher: ${draussen.size} Dateien${fehlen.length ? `, ${fehlen.length} weitere könnten dorthin (--auslagern)` : ''}`);
console.log(`Gesamt ${mb(sum)} von 256 MiB (Klänge verlustfrei verkleinert: ${mb(gespart / (check ? 2 : 1))} MiB gespart)`);
console.log(`Reserve bis zu den Grenzen: ${restMB.toFixed(1).replace('.', ',')} MiB und ${restN} Dateien (im Notfall weitere ${mb(loops)} MiB: bewegte Titelbilder durch ihre Standbilder ersetzen)`);
if (restMB < 0 || restN < 0) { console.error('Zu groß für das Artifact'); process.exit(1); }
if (restMB < 8 || restN < 25) console.warn('Achtung: Die Reserve wird knapp – vor dem nächsten großen Bild- oder Filmpaket Platz schaffen (docs/artifact.md).');
if (check) console.log('Pakete geprüft: jeder Klang und jedes Bild Byte für Byte wie vorgesehen');
