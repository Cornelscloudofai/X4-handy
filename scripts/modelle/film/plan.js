// Flottenfilm: Aufstellung, Türme, Kamerafahrt und Feuerbefehle. Reine Zahlen ohne 3D, damit auch die Kollisionsprüfung (kollision.py) sie lesen kann.
// Alle Orte in Metern: x rechts, y oben, z nach hinten (die Flotte fliegt nach −z). Punkte am Schiff stehen in Bildpunkten wie in ../schau/daten.js.
import { SCHIFFE, CM } from '../schau/daten.js';

export const BPS = 30, DAUER = 122;
// ort: Mitte des Schiffs; wiege: wie stark es schwankt (Meter); tuerme: Waffe je Sockel, der Reihe nach wiederholt
export const FLOTTE = {
  mamba: { ort: [0, 0, 0], wiege: 0.5 },
  asp: { ort: [48, 6, 36], wiege: 0.5 },
  balaur: { ort: [98, -7, 84], wiege: 0.5 },
  wolf: { ort: [10, -16, 92], wiege: 0.5 },
  jaguar: { ort: [-44, -5, 40], wiege: 0.5 },
  chimera: { ort: [-92, 9, 84], wiege: 0.5 },
  dragon: { ort: [190, -20, 240], wiege: 0.5, klein: ['neutron'] },
  cobra: { ort: [20, -50, 330], wiege: 0.5, klein: ['tau', 'tau', 'puls', 'puls'], gast: { schiff: 'jaguar', ort: [512, 643, 75.8], beine: [[512, 300, -38.5], [447, 640, -16], [577, 640, -16]], deck: 58 } },
  waran: { ort: [-290, 40, 420], wiege: 0.6, klein: ['puls', 'puls', 'flak', 'flak', 'neutron', 'neutron'], gross: ['l-tau'] },
  klapperschlange: { ort: [-680, -60, 1050], wiege: 0.6, klein: ['puls', 'puls', 'flak', 'flak', 'neutron', 'neutron'], gross: ['l-plasma', 'l-plasma', 'l-boson', 'l-boson'] },
  raptor: { ort: [260, -40, 2450], wiege: 0, klein: ['puls', 'puls', 'puls', 'puls', 'flak', 'flak', 'flak', 'flak', 'neutron', 'neutron', 'neutron', 'neutron', 'plasma', 'plasma', 'plasma', 'plasma'], gross: ['l-neutron', 'l-neutron', 'l-plasma', 'l-plasma', 'l-silo', 'l-silo', 'l-tau', 'l-tau'],
    gast: { schiff: 'dragon', ort: [512, 3475, 169], beine: [[512, 290, -36], [446, 600, -40], [578, 600, -40], [440, 790, -19], [584, 790, -19]], deck: 133.8 } },
};
export const weltpunkt = (schiff, [x, y, z]) => {
  if (!schiff) return [x, y, z];
  const s = SCHIFFE[schiff], m = CM[schiff], o = FLOTTE[schiff].ort;
  return [o[0] + ((x - 512) / 100) * m, o[1] + (z / 100) * m, o[2] + ((y - 512) / 100 - s.mitte[2]) * m];
};

// Welche Waffe auf welchem Sockel sitzt: [Waffe, Sockel]
export const turmwahl = (name) => {
  const s = SCHIFFE[name], f = FLOTTE[name], zaehler = [0, 0];
  return (s.sockel ?? []).map((q) => { const g = s.gruppen && q[4] === 1 ? 1 : 0, liste = g ? f.gross : f.klein; return [liste[zaehler[g]++ % liste.length], q]; });
};

// Kamera. bei: Zeit, Schiff, Punkt, auf den sie blickt (Bildpunkte), Abstand der Kamera davon in Metern, Brennwinkel, Querlage in Grad.
// blick: nur wohin sie schaut (so sieht sie schon das nächste Schiff, während sie noch fliegt); durch: nur wo sie ist, flug: beides (Meter in der Welt)
const WEG = [], bei = (t, schiff, punkt, ab, fov, roll = 0) => WEG.push({ t, ziel: weltpunkt(schiff, punkt), ort: weltpunkt(schiff, punkt).map((w, i) => w + ab[i]), fov, roll });
const blick = (t, schiff, punkt) => WEG.push({ t, ziel: weltpunkt(schiff, punkt) }), flug = (t, ort, ziel, fov, roll = 0) => WEG.push({ t, ort, ziel, fov, roll }), durch = (t, ort) => WEG.push({ t, ort });
bei(0, 'mamba', [512, 300, 55], [-1.6, 1.1, -3.4], 32);
bei(3.5, 'mamba', [512, 300, 45], [-6, 3.2, -7.5], 36);
bei(6, 'mamba', [480, 190, 5], [-9, 2.2, -7.5], 40, 3);
bei(8.4, 'mamba', [512, 430, 10], [-13, 7, -33], 44);
blick(9.4, 'jaguar', [540, 400, 10]);
bei(10.8, 'jaguar', [540, 330, 10], [-6, 2.6, -11], 38, -3);
bei(13, 'jaguar', [500, 560, 15], [-9, 3, 2], 40);
blick(13.9, 'chimera', [512, 350, 20]);
bei(15.2, 'chimera', [500, 300, 20], [-8, 4, -14], 38, -3);
bei(17.2, 'chimera', [512, 400, 10], [5, 8, -11], 40);
blick(18.3, 'wolf', [512, 450, 0]);
bei(20, 'wolf', [512, 400, 0], [-12, -3, -17], 40, 4);
bei(22, 'wolf', [512, 330, 30], [-5, 5, -8], 38);
blick(22.9, 'asp', [512, 420, 20]);
bei(24.4, 'asp', [512, 385, 20], [-5, 3.5, -13], 38, 3);
bei(26.2, 'asp', [512, 430, 20], [7, 5, -9], 40);
blick(27, 'balaur', [460, 400, 10]);
bei(28.5, 'balaur', [420, 300, 10], [-9, 4, -14], 38, 3);
bei(30.6, 'balaur', [512, 560, -60], [-7, -12, -13], 42);
blick(31.8, 'dragon', [512, 420, 0]);
bei(34, 'dragon', [512, 300, 0], [-50, 17, -85], 40, 4);
bei(36.7, 'dragon', [438.5, 560, 70], [-13, 10, -15], 38);
bei(38.1, 'dragon', [420, 470, 0], [-48, 0, -32], 40);
bei(39.5, 'dragon', [500, 380, -52], [-27, -15, -30], 42, -3);
blick(40.8, 'cobra', [512, 420, 20]);
bei(43, 'cobra', [512, 190, 14], [-38, 15, -52], 40, -4);
bei(45.5, 'cobra', [512, 320, 46], [-13, 9, -19], 38);
bei(48.5, 'cobra', [512, 640, 66], [-25, 15, -18], 40);
bei(51, 'cobra', [512, 690, 70], [-12, 20, 26], 42, 3);
blick(52.4, 'waran', [512, 350, 0]);
durch(53.4, [-170, 62, 180]);
bei(55, 'waran', [512, 150, 2], [-78, 34, -95], 40, -4);
bei(58.5, 'waran', [512, 250, 42], [-42, 32, -40], 38);
bei(62, 'waran', [413, 445, 54], [-52, 34, -66], 40);
bei(65.5, 'waran', [440, 330, -40], [-54, -44, -62], 42, 3);
blick(67, 'klapperschlange', [512, 350, 0]);
bei(70, 'klapperschlange', [512, 130, 0], [-210, 80, -330], 42, -4);
bei(73.5, 'klapperschlange', [396, 270, 14], [-135, 36, -105], 40);
bei(77, 'klapperschlange', [450, 500, -60], [-130, -95, -140], 42, 3);
bei(80.5, 'klapperschlange', [512, 800, 140], [-120, 50, -150], 40);
bei(83.5, 'klapperschlange', [430, 1070, 10], [-150, 95, 135], 42);
blick(85, 'raptor', [420, 1900, 40]);
bei(87.5, 'raptor', [420, 2050, 20], [-720, 270, -560], 46, -3);
bei(91.5, 'raptor', [200, 2230, 30], [-250, 60, -190], 42);
bei(95, 'raptor', [300, 2750, 20], [-200, 30, -80], 42);
bei(98.5, 'raptor', [512, 3475, 145], [-190, 150, -200], 40);
bei(102, 'raptor', [512, 3960, 285], [-205, 85, -290], 40);
blick(103.6, 'raptor', [480, 2200, 130]);
bei(105.4, 'raptor', [440, 1900, 130], [0, 130, 560], 46);
bei(108.2, 'raptor', [395, 1150, 112], [-26, 46, 120], 44);
flug(110.6, [90, 120, 760], [-60, -10, 260], 50);
flug(112.8, [-120, 60, 290], [-10, 0, 60], 52, 3);
flug(114.8, [-120, 48, 20], [10, 0, 80], 50, 4);
flug(117, [-80, 50, -200], [-40, -5, 400], 46);
flug(122, [-200, 130, -450], [-50, -5, 600], 42);

// Wer wann schießt: Zeit, Schiff, was ('kanonen', 'klein', 'gross', 'alle'), dazu Salven (Standard 1) und Auswahl über den Sockel [x, y, z, r, art, grad]
export const FEUER = [
  [4.7, 'mamba', 'kanonen', 2],
  [10, 'jaguar', 'kanonen', 3],
  [14.5, 'chimera', 'kanonen', 2],
  [19.3, 'wolf', 'kanonen', 3],
  [23.7, 'asp', 'kanonen', 2],
  [27.8, 'balaur', 'kanonen', 2],
  [32.8, 'dragon', 'kanonen', 2],
  [35.6, 'dragon', 'klein', 2],
  [41.6, 'cobra', 'kanonen', 2],
  [44.6, 'cobra', 'klein', 1, (s) => s[1] < 600],
  [48, 'cobra', 'klein', 4, (s) => s[1] > 600],
  [53.6, 'waran', 'kanonen', 3],
  [60, 'waran', 'gross', 3],
  [60.8, 'waran', 'klein', 2, (s) => s[2] > 0],
  [64, 'waran', 'klein', 3, (s) => s[2] < 0],
  [68.6, 'klapperschlange', 'kanonen', 3],
  [72, 'klapperschlange', 'gross', 2],
  [75.6, 'klapperschlange', 'klein', 3],
  [86, 'raptor', 'klein', 2, (s) => s[2] > 0],
  [87, 'raptor', 'gross', 2],
  [96.6, 'raptor', 'klein', 2, (s) => s[1] > 2600 && s[2] > 0],
  [105, 'raptor', 'gross', 3],
  [105.4, 'raptor', 'klein', 2, (s) => s[1] < 2200],
  ...['raptor', 'klapperschlange', 'waran', 'cobra', 'dragon'].map((n, i) => [115.2 + i * 0.25, n, 'alle', 5]),
  ...['klapperschlange', 'waran', 'cobra', 'dragon', 'mamba', 'asp', 'balaur', 'wolf', 'jaguar', 'chimera'].map((n, i) => [115.8 + i * 0.12, n, 'kanonen', 6]),
];
// Jäger, die aus den Hallen des Raptors starten: Zeit, Schiff, y der Halle in Bildpunkten, Ablage zur Seite in Metern
export const STARTER = [[88.3, 'mamba', 2210, -14], [88.9, 'asp', 2210, 14], [90.2, 'mamba', 2508, -14], [90.9, 'asp', 2508, 14]];

// Schrift unten links: von, bis, Schiff
export const NAMEN = [[1, 7.6, 'mamba'], [10.3, 12.9, 'jaguar'], [14.8, 17.2, 'chimera'], [19.3, 21.9, 'wolf'], [23.9, 26.1, 'asp'], [28, 30.8, 'balaur'], [33.2, 39, 'dragon'], [42.4, 51, 'cobra'], [54.4, 65.6, 'waran'], [69.2, 83, 'klapperschlange'], [86.6, 107, 'raptor']];

// ---- Weg glätten: Ort und Blickpunkt laufen je auf einer Kurve ohne Überschwingen, danach wird die ganze Fahrt weichgezeichnet
const TAKT = 120;
const kurve = (t, w) => { // stückweise kubisch, hält die Stützwerte ein, schwingt nicht über (Fritsch-Carlson)
  const n = t.length, h = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { h[i] = t[i + 1] - t[i]; d[i] = (w[i + 1] - w[i]) / h[i]; }
  m[0] = m[n - 1] = 0;
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
  return (z) => {
    let i = 0;
    while (i < n - 2 && z > t[i + 1]) i++;
    const u = Math.max(0, Math.min(1, (z - t[i]) / h[i])), a = 1 - u;
    return w[i] * (1 + 2 * u) * a * a + m[i] * h[i] * u * a * a + w[i + 1] * u * u * (3 - 2 * u) - m[i + 1] * h[i] * u * u * a;
  };
};
const spur = (was, f = (w) => w) => { const da = WEG.filter((w) => w[was] !== undefined); return kurve(da.map((w) => w.t), da.map((w) => f(w[was]))); };
const spuren = [...[0, 1, 2].map((a) => spur('ort', (w) => w[a])), ...[0, 1, 2].map((a) => spur('ziel', (w) => w[a])), spur('fov'), spur('roll')];
const roh = [...Array(DAUER * TAKT + 1)].map((_, i) => spuren.map((f) => f(i / TAKT)));
const WEICH = 0.32 * TAKT, kern = [...Array(Math.ceil(WEICH * 3) * 2 + 1)].map((_, i, a) => Math.exp(-0.5 * ((i - (a.length - 1) / 2) / WEICH) ** 2)), summe = kern.reduce((a, b) => a + b), mitte = (kern.length - 1) / 2;
const glatt = roh.map((_, i) => roh[0].map((_, a) => { let s = 0; for (let k = 0; k < kern.length; k++) s += kern[k] * roh[Math.max(0, Math.min(roh.length - 1, i + k - mitte))][a]; return s / summe; }));
export const kameraBei = (z) => {
  const i = Math.max(0, Math.min(glatt.length - 1.001, z * TAKT)), a = Math.floor(i), u = i - a, w = glatt[a].map((x, k) => x + (glatt[a + 1][k] - x) * u);
  return { ort: w.slice(0, 3), ziel: w.slice(3, 6), fov: w[6], roll: w[7] };
};
