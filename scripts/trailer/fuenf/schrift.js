// Schrift des Trailers „Fünf Gegner“ als durchsichtige Bilder (1920 × 1080). Die großen Namen stehen als Körper in den Welten, hier kommt nur eine ruhige Zeile unten in der Mitte dazu
import { AT, BIS } from './plan.mjs';
const fonts = new URLSearchParams(location.search).get('fonts'); for (const w of [500, 600, 700]) for (const [n, k] of [['Barlow', 'latin'], ['BarlowX', 'latin-ext']]) { const f = new FontFace(n, `url(/@fs${fonts}/@fontsource/barlow-condensed/files/barlow-condensed-${k}-${w}-normal.woff2)`, { weight: String(w) }); document.fonts.add(await f.load()); }
const blatt = document.getElementById('c').getContext('2d'), c = new OffscreenCanvas(1920, 1080).getContext('2d'), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Eine Zeile: erscheint als Ganzes, steht still, geht. Weicher Schatten statt Kasten */
function zeile(text, t, a, b, o = {}) {
  if (t < a || t > b) return; const T = t - a, D = b - a, k = ss(0, o.ein ?? 0.3, T) * (1 - ss(D - (o.aus ?? 0.25), D, T)), g = o.size ?? 62, x = o.x ?? 960, y = o.y ?? 978; c.save(); c.textAlign = o.links ? 'left' : 'center'; c.textBaseline = 'alphabetic'; c.font = `${o.w ?? 600} ${g}px Barlow, BarlowX`; c.letterSpacing = `${g * (o.weit ?? 0.035)}px`; 
  c.fillStyle = `rgba(0,0,0,${o.dunkel ?? 0.55})`; c.shadowColor = `rgba(0,0,0,${o.dunkel ?? 0.55})`; for (const s of [g * 0.9, g * 0.4, g * 0.12]) { c.shadowBlur = s; c.fillText(text, x, y); } c.shadowBlur = 0; c.fillStyle = o.c ?? '#ffffff'; c.fillText(text, x, y); c.restore(); blatt.globalAlpha = k; blatt.drawImage(c.canvas, 0, 0); blatt.globalAlpha = 1; c.clearRect(0, 0, 1920, 1080); // erst fertig setzen, dann als Ganzes einblenden: sonst ist zuerst nur der Schatten zu sehen
}
/** Datenzeile im Auge der Maschine: tippt sich in festen Schritten */
function daten(text, t, a, b, y) { if (t < a || t > b) return; const n = Math.floor((t - a) * 48), s = text.slice(0, n) + (n < text.length || Math.floor((t - a) * 4) % 2 ? '▌' : ''); c.save(); c.font = '600 44px Barlow, BarlowX'; c.letterSpacing = '3px'; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 14; c.fillStyle = '#ff5a48'; c.fillText(s, 120, y); c.fillText(s, 120, y); c.restore(); blatt.drawImage(c.canvas, 0, 0); c.clearRect(0, 0, 1920, 1080); }
window.bild = (T) => {
  blatt.clearRect(0, 0, 1920, 1080); const S = (n, text, ab, bis, o) => zeile(text, T, AT[n] + ab, bis ?? BIS[n] - 0.05, o);
  S('fl1', 'Fünf Gegner.', 0.1, BIS.fl2 - 0.05); S('fl3', 'Jeder kämpft anders.', 0.1, BIS.fl5 - 0.75);
  S('g_eis', 'Sie zielt genau. Weich spät aus.', 0.45, BIS.eis2 - 1.75);
  S('sch2', 'Sie haut ab. Halt sie fest.', 0.25, BIS.g_sch - 1.2);
  daten('ZIEL: KORVETTE', T, AT.xen1 + 0.5, BIS.xen1 - 0.05, 940); daten('FUNKSPRUCH: VERWORFEN', T, AT.xen1 + 1.5, BIS.xen1 - 0.05, 996);
  S('g_xen', 'Er gibt nie auf. Nimm ihm die Systeme.', 0.3, AT.xen2 + 1.45);
  S('g_kri', 'Stell ihr ein Wrack in den Weg.', 0.5, BIS.kri1 - 0.7); S('kri2', 'Sie springt hinter dich.', 0.55, AT.kri2 + 2.4);
  S('g_stu', 'Zu groß für vorn. Bleib an ihrem Heck.', 0.35, BIS.stu2 - 1.3);
  S('fin2', '„Nicht schießen. Neunzehn Mann und ein Hund.“', 0.35, BIS.fin2 - 0.03, { ein: 0.18, aus: 0.12, size: 58 });
  S('son1', 'Mit wem fängst du an?', 0.9, BIS.son1 - 0.2, { ein: 0.5, size: 70 });
  S('titel', 'X4 SEKTORBAU', 2.7, BIS.titel - 0.75, { ein: 0.8, aus: 0.7, size: 44, weit: 0.42, y: 985, dunkel: 0.35 });
  return new Uint32Array(blatt.getImageData(0, 0, 1920, 1080).data.buffer).some((v) => v >>> 24 > 2);
};
window.daten = () => document.getElementById('c').toDataURL('image/png'); window.bereit = true;
