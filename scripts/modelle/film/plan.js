// Flottenfilm: Aufstellung, Türme, Kamerafahrt und Feuerbefehle. Reine Zahlen ohne 3D, damit auch die Kollisionsprüfung (kollision.py) sie lesen kann.
// Alle Orte in Metern: x rechts, y oben, z nach hinten (die Flotte fliegt nach −z). Punkte am Schiff stehen in Bildpunkten wie in ../schau/daten.js.
import { SCHIFFE, CM } from '../schau/daten.js';

export const BPS = 30, DAUER = 130;
// ort: Mitte des Schiffs; wiege: wie stark es schwankt (Meter); tuerme: Waffe je Sockel, der Reihe nach wiederholt
export const FLOTTE = {
  mamba: { ort: [0, 0, 0], wiege: 0.5 },
  asp: { ort: [48, 6, 36], wiege: 0.5 },
  balaur: { ort: [98, -7, 84], wiege: 0.5 },
  wolf: { ort: [0, -16, 46], wiege: 0.5 },
  jaguar: { ort: [-44, -5, 40], wiege: 0.5 },
  chimera: { ort: [-92, 9, 84], wiege: 0.5 },
  dragon: { ort: [20, -20, 240], wiege: 0.5, klein: ['neutron'] },
  cobra: { ort: [-130, -50, 340], wiege: 0.5, klein: ['tau', 'tau', 'puls', 'puls'], gast: { schiff: 'jaguar', ort: [512, 643, 75.8], beine: [[512, 300, -38.5], [447, 640, -16], [577, 640, -16]], deck: 58 } },
  waran: { ort: [-330, 40, 460], wiege: 0.6, klein: ['puls', 'puls', 'flak', 'flak', 'neutron', 'neutron'], gross: ['l-tau'] },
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
bei(8.2, 'mamba', [512, 430, 10], [-13, 7, -33], 44);
// Ab hier verlässt die Kamera jedes Schiff auf der Seite, von der aus das nächste schon dahinter zu sehen ist: so bleiben die Schwenks ruhig
bei(10.6, 'jaguar', [512, 330, 10], [4, 3, -15], 38, 3);
bei(12.8, 'jaguar', [512, 480, 15], [9.5, 3, -8], 40);
durch(13.9, [-54, 7, 40]);
bei(15.2, 'chimera', [512, 300, 20], [6, 5, -16], 38, 3);
bei(16.9, 'chimera', [512, 350, 10], [-7, 6, -12], 40);
bei(18.7, 'chimera', [480, 480, 10], [-17, 5, -2], 42, 3);
durch(19.8, [-82, 21, 80]);
bei(21.6, 'wolf', [512, 500, 0], [-17, 3, 2], 42, -3);
bei(23.6, 'wolf', [512, 380, 10], [-10, 4, -12], 38);
bei(25.7, 'asp', [512, 420, 20], [-13, 3, -6], 38, 3);
bei(27.4, 'asp', [512, 400, 20], [-6, 5, -11], 40);
durch(28.5, [57, 15, 33]);
bei(29.8, 'balaur', [420, 300, 10], [-9, 4, -14], 38, 3);
bei(31.8, 'balaur', [512, 560, -60], [5, -12, -13], 42);
bei(34.8, 'dragon', [512, 300, 0], [42, 17, -85], 40, -4);
bei(37.3, 'dragon', [585.5, 560, 70], [13, 10, -15], 38);
bei(38.8, 'dragon', [604, 470, 0], [48, 0, -32], 40);
bei(40.3, 'dragon', [524, 380, -52], [27, -15, -30], 42, 3);
bei(43.8, 'cobra', [512, 190, 14], [38, 15, -52], 40, 4);
bei(46.2, 'cobra', [512, 320, 46], [13, 9, -19], 38);
bei(49, 'cobra', [512, 640, 66], [25, 15, -18], 40);
bei(51.3, 'cobra', [512, 690, 70], [31, 19, 0], 42, -3);
durch(53.3, [-190, 72, 285]);
blick(53.6, 'waran', [512, 400, 0]);
bei(56.4, 'waran', [512, 150, 2], [-78, 34, -95], 40, -4);
bei(59.7, 'waran', [512, 250, 42], [-42, 32, -40], 38);
bei(63, 'waran', [413, 445, 54], [-52, 34, -66], 40);
bei(66.2, 'waran', [440, 330, -40], [-30, -44, -75], 42, 3);
blick(68, 'klapperschlange', [512, 350, 0]);
bei(70.8, 'klapperschlange', [512, 130, 0], [-210, 80, -330], 42, -4);
bei(74.2, 'klapperschlange', [396, 270, 14], [-135, 36, -105], 40);
bei(77.6, 'klapperschlange', [450, 500, -60], [-130, -95, -140], 42, 3);
bei(81, 'klapperschlange', [512, 800, 140], [-120, 50, -150], 40);
bei(83.8, 'klapperschlange', [430, 1050, 20], [-165, 95, 50], 42);
bei(88, 'raptor', [420, 2050, 20], [-720, 270, -560], 46, -3);
bei(92, 'raptor', [200, 2230, 30], [-250, 60, -190], 42);
bei(95.5, 'raptor', [300, 2750, 20], [-200, 30, -80], 42);
bei(99, 'raptor', [512, 3475, 145], [-190, 150, -200], 40);
bei(102, 'raptor', [512, 3960, 285], [-205, 85, -290], 40);
bei(104.5, 'raptor', [512, 3960, 285], [-280, 100, 30], 44, 3);
bei(107.4, 'raptor', [440, 1900, 130], [0, 130, 560], 46);
bei(110.2, 'raptor', [395, 1150, 112], [-26, 46, 120], 44);
flug(112.6, [90, 120, 760], [-60, -10, 260], 50);
flug(114.8, [-90, 70, 290], [-10, 0, 60], 52, 3);
flug(116.8, [-120, 48, 20], [10, 0, 80], 50, 4);
flug(119, [-70, 46, -190], [-30, -8, 300], 48, 2);
flug(121.4, [-230, 110, -330], [-60, 0, 450], 46, 3);
flug(124.6, [-780, 270, -420], [-170, 50, 640], 44, 2);
flug(127.6, [-1090, 350, -420], [-190, 82, 690], 43);
flug(130, [-1200, 380, -420], [-196, 89, 695], 42);

// Wer wann schießt: Zeit, Schiff, was ('kanonen', 'klein', 'gross', 'alle'), dazu Salven (Standard 1) und Auswahl über den Sockel [x, y, z, r, art, grad]
export const FEUER = [
  [4.7, 'mamba', 'kanonen', 2],
  [9.8, 'jaguar', 'kanonen', 3],
  [14.5, 'chimera', 'kanonen', 2],
  [22.4, 'wolf', 'kanonen', 3],
  [25.8, 'asp', 'kanonen', 2],
  [29, 'balaur', 'kanonen', 2],
  [33.4, 'dragon', 'kanonen', 2],
  [36.1, 'dragon', 'klein', 2],
  [42.4, 'cobra', 'kanonen', 2],
  [45.2, 'cobra', 'klein', 1, (s) => s[1] < 600],
  [48.4, 'cobra', 'klein', 4, (s) => s[1] > 600],
  [54.8, 'waran', 'kanonen', 3],
  [61, 'waran', 'gross', 3],
  [61.8, 'waran', 'klein', 2, (s) => s[2] > 0],
  [64.8, 'waran', 'klein', 3, (s) => s[2] < 0],
  [69.4, 'klapperschlange', 'kanonen', 3],
  [72.8, 'klapperschlange', 'gross', 2],
  [76.2, 'klapperschlange', 'klein', 3],
  [86.5, 'raptor', 'klein', 2, (s) => s[2] > 0],
  [87.5, 'raptor', 'gross', 2],
  [97.1, 'raptor', 'klein', 2, (s) => s[1] > 2600 && s[2] > 0],
  [106.6, 'raptor', 'gross', 3],
  [107, 'raptor', 'klein', 2, (s) => s[1] < 2200],
  // zum Schluss feuern alle; beim Raptor nur jeder dritte Turm, sonst verschwinden die Schiffe hinter den Leuchtspuren
  ...['raptor', 'klapperschlange', 'waran', 'cobra', 'dragon'].map((n, i) => [118.4 + i * 0.25, n, 'alle', 10, n === 'raptor' ? (_, k) => k % 3 === 0 : undefined]),
  ...['klapperschlange', 'waran', 'cobra', 'dragon', 'mamba', 'asp', 'balaur', 'wolf', 'jaguar', 'chimera'].flatMap((n, i) => [[117 + i * 0.12, n, 'kanonen', 2.2], [122.6 + i * 0.12, n, 'kanonen', 6]]),
].sort((a, b) => a[0] - b[0]);
// Jäger, die aus den Hallen des Raptors starten: Zeit, Schiff, y der Halle in Bildpunkten, Ablage zur Seite in Metern
export const STARTER = [[88.9, 'mamba', 2210, -14], [89.5, 'asp', 2210, 14], [90.8, 'mamba', 2508, -14], [91.5, 'asp', 2508, 14]];

// Schrift unten links: von, bis, Schiff
export const NAMEN = [[1, 7.4, 'mamba'], [9.7, 13, 'jaguar'], [14.8, 18.9, 'chimera'], [21, 24, 'wolf'], [25.2, 27.8, 'asp'], [29.3, 32.2, 'balaur'], [34, 40.4, 'dragon'], [43.2, 51.4, 'cobra'], [55.8, 66.4, 'waran'], [70, 83.8, 'klapperschlange'], [87.2, 108.6, 'raptor'], [124.6, 129, 'flotte']];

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
