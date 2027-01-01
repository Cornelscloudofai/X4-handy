// Macht GLB-Dateien kleiner, ohne dass man es sieht: node schlank.mjs <ordner mit node_modules> <datei.glb> [...]
// Ecken doppelter Punkte zusammenlegen, Zahlen platzsparend speichern (Bruchteile eines Millimeters genau), Bilder in voller Größe als WebP mit Qualität 95.
// Bei Türmen bleiben die Punkte unverändert, weil sonst die Drehpunkte der Teile verschoben würden.
// Einmalig nötig: in einem eigenen Ordner `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions sharp`.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const hole = async (n) => import(createRequire(process.argv[2] + '/x.js').resolve(n));
const { NodeIO } = await hole('@gltf-transform/core'), { ALL_EXTENSIONS } = await hole('@gltf-transform/extensions'), { dedup, prune, weld, quantize, textureCompress } = await hole('@gltf-transform/functions');
const sharp = (await hole('sharp')).default, io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of process.argv.slice(3)) {
  const vor = fs.statSync(f).size, d = await io.read(f), bilder = d.getRoot().listTextures();
  if (bilder.length && bilder.every((b) => b.getMimeType() === 'image/webp')) continue; // schon schlank
  await d.transform(dedup(), weld(), quantize({ pattern: /turm-/.test(f) ? /^(NORMAL|TEXCOORD)/ : /.*/, quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 16 }), prune({ keepAttributes: true }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 95, effort: 5 }));
  await io.write(f, d);
  console.log(f.split('/').pop(), (vor / 1e6).toFixed(1), '->', (fs.statSync(f).size / 1e6).toFixed(1), 'MB');
}
