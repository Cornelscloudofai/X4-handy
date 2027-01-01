// Misst, wie schnell die Kamera schwenkt (Grad je Sekunde, höchster Wert je Sekunde): node schwenk.mjs
import { kameraBei, DAUER } from './plan.js';
const r = (t) => { const k = kameraBei(t), d = k.ziel.map((w, i) => w - k.ort[i]), l = Math.hypot(...d); return d.map((w) => w / l); };
const z = [];
for (let t = 0; t < DAUER - 0.1; t += 0.1) { const a = r(t), b = r(t + 0.1); z.push([t, (Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 1800) / Math.PI]); }
const je = [...Array(DAUER)].map((_, s) => Math.max(...z.filter((q) => q[0] >= s && q[0] < s + 1).map((q) => q[1])));
console.log('über 50 Grad je Sekunde:', je.map((w, s) => [s, w]).filter((q) => q[1] > 50).map((q) => `${q[0]} s: ${q[1].toFixed(0)}`).join(', ') || 'nirgends');
