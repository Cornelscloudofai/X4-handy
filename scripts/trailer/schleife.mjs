// Stumme Schleife für das Titelbild einer Simulator-Seite: Ausschnitte der Filmbilder mit weichen Übergängen, das Ende
// geht nahtlos in den Anfang über. Dazu das erste Bild als Standbild.
//   node schleife.mjs <filmbilder> <aus.mp4> <standbild.webp> [--weich 0.5] [--crf 22] szene:von-bis …
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf(`--${n}`); return i < 0 ? d : Number(A.splice(i, 2)[1]); };
const weich = opt('weich', 0.5), crf = opt('crf', 22), [bilder, aus, still, ...teile] = A;
const T = teile.map((t) => { const [, s, a, b] = t.match(/^(\w+):(\d+)-(\d+)$/); return { s, a: Number(a), n: Number(b) - Number(a) + 1 }; });
// der erste Ausschnitt hängt noch einmal hinten: herausgeschnitten wird genau eine Runde
const R = [...T, T[0]], arg = R.flatMap((q) => ['-framerate', '24', '-start_number', String(q.a), '-t', String(q.n / 24), '-i', `${bilder}/${q.s}-%04d.jpg`]);
let f = R.map((_, i) => `[${i}:v]settb=1/24,setpts=N,format=yuv444p[v${i}]`).join(';'), at = 0, last = 'v0';
R.slice(1).forEach((_, i) => { at += R[i].n / 24 - weich; f += `;[${last}][v${i + 1}]xfade=transition=fade:duration=${weich}:offset=${at.toFixed(4)}[x${i}]`; last = `x${i}`; });
f += `;[${last}]trim=start=${weich}:duration=${at.toFixed(4)},setpts=PTS-STARTPTS,format=yuv420p[o]`;
execFileSync('ffmpeg', ['-v', 'error', '-y', ...arg, '-filter_complex', f, '-map', '[o]', '-an', '-r', '24', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-maxrate', '9M', '-bufsize', '18M', '-profile:v', 'high', '-movflags', '+faststart', aus], { stdio: 'inherit' });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', aus, '-frames:v', '1', `${aus}.png`]);
execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], quality=95, method=6)', `${aus}.png`, still]); fs.rmSync(`${aus}.png`);
console.log(aus, `${at.toFixed(1)} s`, `${(fs.statSync(aus).size / 1e6).toFixed(1)} MB`);
