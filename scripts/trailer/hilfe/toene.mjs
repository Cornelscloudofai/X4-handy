// Fasst die beim Drehen der Spielszenen mitgeschriebenen Klänge zusammen: node toene.mjs <filmbilder> <film>   → ../<film>/toene.json
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const [dir, film] = process.argv.slice(2), o = {};
for (const f of readdirSync(dir)) if (/^g_[a-z0-9]+\.json$/.test(f)) o[f.slice(0, -5)] = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
writeFileSync(new URL(`../${film}/toene.json`, import.meta.url), JSON.stringify(o));
console.log(Object.entries(o).map(([k, v]) => `${k}: ${v.length}`).join(' · '));
