// Titelbild für die Galeriekarte des Artifacts (public/titelbild.png, 1200 × 630), aus den Schiffsbildern des Spiels.
//   node scripts/titelbild.mjs [ausgabe.png]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const A = path.resolve('src/assets');
const uri = (f) => `data:image/${f.endsWith('jpg') ? 'jpeg' : 'webp'};base64,${fs.readFileSync(path.join(A, f)).toString('base64')}`;
const ship = (f, x, y, w, rot, k = '') => `<img src="${uri(`sprites/${f}.webp`)}" style="left:${x}px;top:${y}px;width:${w}px;transform:translate(-50%,-50%) rotate(${rot}deg);${k}">`;
const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&display=swap"><style>
*{margin:0}body{width:1200px;height:630px;overflow:hidden;background:#050b14;position:relative;font-family:'Chakra Petch','DejaVu Sans',sans-serif}
.bg{position:absolute;inset:0;background:url(${uri('bg/ringplanet.jpg')}) center/cover;filter:saturate(1.15) contrast(1.05)}
.sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(3,8,16,.82),rgba(3,8,16,.35) 42%,transparent 70%),linear-gradient(0deg,rgba(3,8,16,.7),transparent 45%)}
img{position:absolute;filter:drop-shadow(0 18px 26px rgba(0,0,0,.6)) brightness(1.12)}canvas{position:absolute;inset:0}
.t{position:absolute;left:58px;bottom:52px;color:#f2f7fb}.t b{display:block;font-size:92px;line-height:.92;letter-spacing:-1px;font-weight:700}.t i{display:block;width:120px;height:5px;background:#5ff0d8;margin:0 0 22px}
</style><div class="bg"></div><div class="sh"></div>
${ship('heg-fregatte-ki', 905, 178, 620, 236)}${ship('heg-korvette-ki', 1105, 462, 235, 262)}
<canvas width="1200" height="630"></canvas>
${ship('split-dragon-ki', 474, 366, 290, 64)}${ship('split-jaeger-s-ki', 330, 150, 92, 70)}${ship('split-jaeger-s-ki', 690, 548, 92, 60)}
<div class="t"><i></i><b>X4</b><b>Sektorbau</b></div>
<script>const c=document.querySelector('canvas').getContext('2d');c.globalCompositeOperation='lighter';
function glow(x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.12,col.replace('A','.95'));g.addColorStop(.4,col.replace('A','.28'));g.addColorStop(1,col.replace('A','0'));c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
function bolt(x,y,a,l,w,col){c.save();c.translate(x,y);c.rotate(a);for(const[k,o,p]of[[4.4,.16,col],[2.1,.5,col],[.8,1,'rgba(255,255,255,A)']]){const g=c.createLinearGradient(-l,0,0,0);g.addColorStop(0,p.replace('A','0'));g.addColorStop(1,p.replace('A',o));c.strokeStyle=g;c.lineWidth=w*k;c.lineCap='round';c.beginPath();c.moveTo(-l,0);c.lineTo(0,0);c.stroke()}c.restore()}
const T='rgba(95,240,216,A)',O='rgba(255,150,70,A)',B='rgba(130,176,255,A)';
const a=Math.atan2(214-310,838-600);for(const[d,o]of[[0,-13],[34,13],[92,-9],[150,10],[196,-7]])bolt(622+Math.cos(a)*d-Math.sin(a)*o,301+Math.sin(a)*d+Math.cos(a)*o,a,70,4.6,T);
glow(838,214,120,O);glow(852,204,52,O);glow(818,232,34,T);
for(let i=0;i<46;i++){const q=i*2.399,r=22+((i*37)%92);bolt(838+Math.cos(q)*r,214+Math.sin(q)*r,q,10+(i%5)*6,1.1,O)}
const b=Math.atan2(400-452,700-1010);for(const d of[0,70,150])bolt(985+Math.cos(b)*d,448+Math.sin(b)*d,b,54,3.6,B);
</script>`;
const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(html, { waitUntil: 'networkidle' }).catch(() => {}); await p.evaluate(() => document.fonts.ready);
const out = process.argv[2] ?? 'public/titelbild.png';
await p.screenshot({ path: out }); await br.close(); console.log(out, fs.statSync(out).size);
