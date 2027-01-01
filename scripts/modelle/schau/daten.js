// Angaben zu allen Schiffen und Türmen, gemeinsam für die Drehseite und den Flottenfilm (../film).
import { GELESEN } from './gelesen.js';
import { HEBEN } from './heben.js';

// Alle Maße in Bildpunkten des Schiffsbilds (1024 px, Mitte 512). kasten: linker, oberer, rechter, unterer Rand; duesen: x, y, Radius; kanzel: y und Höhe der Pilotenköpfe
export const SCHIFFE = {
  mamba: { name: 'Mamba', art: 'Jäger', meter: '32 m', text: 'Zwei Bugkanonen, ein Pilot.', mb: 8.7, kasten: [30, 13, 994, 989], duesen: [[453, 880, 45], [571, 880, 45]], kanzel: [302, 50] },
  jaguar: { name: 'Jaguar', art: 'Aufklärer', meter: '25,8 m', text: 'Eine schwere Kanone rechts, links als Gegengewicht eine Panzerklinge.', mb: 6.9, kasten: [283, 88, 787, 884], duesen: [[512, 846, 50]], kanzel: [364, 52] },
  asp: { name: 'Asp', art: 'Jäger', meter: '26,9 m', text: 'Drei Kanonen. Pilot und Waffenoffizier sitzen hintereinander.', mb: 8.7, kasten: [276, 107, 748, 868], duesen: [[437, 846, 35], [587, 846, 35]], kanzel: [385, 52] },
  balaur: { name: 'Balaur', art: 'Schwerer Jäger', meter: '30,7 m', text: 'Vier Kanonen mit Rückstoßfedern, drei Triebwerke, unten ein großer Munitionsschacht.', mb: 12.1, kasten: [86, 66, 938, 950], duesen: [[362, 898, 34], [662, 898, 34], [512, 914, 56]], kanzel: [358, 52] },
  chimera: { name: 'Chimera', art: 'Schwerer Jäger', meter: '31,2 m', text: 'Fünf Kanonen, vier Triebwerke.', mb: 10.4, kasten: [136, 80, 888, 888], duesen: [[375, 852, 26], [430, 852, 26], [594, 852, 26], [649, 852, 26]], kanzel: [342, 50] },
  wolf: { name: 'Wolf', art: 'Bomber', meter: '30,7 m', text: 'Raketen im offenen Schacht auf dem Rücken und in den Flügeln, eine Bordkanone.', mb: 10.4, kasten: [21, 32, 1003, 950], duesen: [[387, 914, 44], [637, 914, 44]], kanzel: [246, 46] },
  // sockel: x, y, Oberkante, Außenradius, Seite für die Auswahl; gast: Vergleichsschiff mit Platz
  dragon: {
    name: 'Dragon', art: 'Korvette', meter: '149 m', text: 'Sechs Bugkanonen, ein Raketenwerfer, Torpedos im Kiel, zwei Turmsockel.', mb: 12.7, gross: true, ton: 0.8, kasten: [281, 72, 743, 945], duesen: [[512, 922, 46]], kanzel: [655, 74],
    paare: ['Links', 'Rechts'], sockel: [[438.5, 572, 59, 21, 0], [585.5, 572, 59, 21, 1]], gast: { schiff: 'mamba', knopf: 'Mamba daneben', ort: [806, 430, 96], schub: true },
    nah: { Turm: [[438.5, 548, 68], [-1.2, 0.8, -1.2]], Torpedos: [[512, 350, -52], [-1.5, -0.7, -2.4]] },
  },
  cobra: {
    name: 'Cobra', art: 'Fregatte', meter: '148 m', text: 'Ein schweres Buggeschütz, Landeplatz für einen Jäger, vier Turmsockel.', mb: 12.5, gross: true, kasten: [248, 45, 776, 941], duesen: [[428, 916, 33], [512, 930, 37], [596, 916, 33]], kanzel: [300, 46],
    paare: ['Vorn', 'Hinten'], sockel: [[434, 510, 59, 20, 0], [590, 510, 59, 20, 0], [394, 728, 60, 20, 1], [630, 728, 60, 20, 1]], gast: { schiff: 'jaguar', knopf: 'Jaguar landet', ort: [512, 643, 84], schub: false },
    nah: { Turm: [[434, 488, 68], [-1.2, 0.8, -1.2]], Landeplatz: [[512, 643, 64], [-2.1, 1.8, -2.0]] },
  },
  // Ab L: Maße, Sockel und Mündungen stehen in gelesen.js. gruppen: Sockel nach Größe; teile: Schiff aus mehreren Dateien; kanzel: y und Höhe der Brücke, blick: Kamera davor
  waran: {
    name: 'Waran', art: 'Sturmfregatte', meter: '400 m', text: 'Langes Cockpit im Rücken, zwei Bugrohre, zwei schwere und acht kleine Türme, vier davon am Bauch.', mb: 17.5, gross: true, riese: true, kanzel: [250, 42], blick: [-1.2, 0.85, -1.05], blau: true,
    gast: { schiff: 'dragon', knopf: 'Dragon daneben', ort: [815, 530, 95], schub: true },
    nah: { Türme: { gross: [[413, 445, 54], [-1.3, 1.0, -1.9]], klein: [[429.7, 309.6, 42], [-0.9, 0.55, -1.0]] }, Bauchtürme: [[440, 320, -40], [-1.2, -1.0, -1.5]], Rohre: [[512, 90, 2], [-1.5, 0.6, -1.7]] },
  },
  klapperschlange: {
    name: 'Klapperschlange', art: 'Zerstörer', meter: '906 m', text: 'Vier Hauptrohre im Bug, vier schwere Türme in der Bordwand, zwölf kleine auf Rücken und Bauch.', mb: 19.0, gross: true, riese: true, kanzel: [800, 140], blick: [-1.5, 0.6, -2.0],
    gast: { schiff: 'dragon', knopf: 'Dragon daneben', ort: [830, 560, 60], schub: true },
    nah: { Türme: { gross: [[396, 262, 14], [-2.1, 0.55, -1.5]], klein: [[450, 360, 50], [-1.3, 1.0, -1.6]] }, Bauchtürme: [[440, 430, -55], [-1.6, -1.5, -2.0]], Hangar: [[512, 560, -60], [-1.6, -1.5, -1.9]], Rassel: [[600, 1060, 10], [1.7, 1.5, 1.9]] },
  },
  raptor: {
    name: 'Raptor', art: 'Träger', meter: '3.191 m', text: '114 kleine und 8 schwere Türme, ein Drittel davon am Bauch. An den Seiten das Maul mit fünf Hangars.', mb: 49.1, gross: true, riese: true, teile: 3, fern: true, schuss: 3, heran: 0.8, hallen: [1706, 2210, 2508, 2828, 3141].map((y) => [318, y, 46]), kanzel: [3960, 285], blick: [-3.4, 1.3, -4.6],
    gast: { schiff: 'dragon', knopf: 'Dragon landet', ort: [512, 3475, 162], schub: false },
    nah: { Türme: { gross: [[388, 1160, 112], [-1.7, 0.9, -1.8]], klein: [[366, 2470, 140], [-1.9, 1.1, -1.9]] }, Bauchtürme: [[340, 1820, -130], [-2.4, -2.2, -2.8]], Maul: [[200, 2330, 30], [-6.5, 1.5, -3.2]], Hangar: [[330, 2470, 14], [-1.2, 0.25, 0.95]], Landeplatz: [[512, 3475, 140], [-3.2, 2.6, -3.0]], Bug: [[512, 330, 50], [-4.5, 3.0, -6.5]] },
  },
};
for (const [n, d] of Object.entries(GELESEN)) {
  const s = Object.assign(SCHIFFE[n], d);
  s.sockel = d.sockel.map((p) => [...p.slice(0, 4), p[3] > 14 ? 1 : 0, p[4] ?? 0, HEBEN[n][`${p[0].toFixed(1)},${p[1].toFixed(1)}`]]);
  s.gruppen = ['Kleine Türme', 'Große Türme'];
}
export const CM = { mamba: 3.28, jaguar: 3.24, asp: 3.53, chimera: 3.86, balaur: 3.47, wolf: 3.34, dragon: 16.99, cobra: 16.48, waran: 39.8, klapperschlange: 73.3, raptor: 63.7 }; // Zentimeter je Bildpunkt, daraus das echte Größenverhältnis
// Turmwaffen in Bildpunkten des Turmbilds. dreh: Drehpunkt; muendung: x, y, Höhe; schuss: Anzahl; takt: Sekunden; laenge, dick, tempo in Schiffseinheiten
export const TUERME = {
  puls: { name: 'Puls', text: 'Zwei Schienen, schnelle blaue Schüsse im Wechsel.', radius: 258, dreh: [512, 674], muendung: [[463, 40, 92], [561, 40, 92]], farbe: [0.08, 0.7, 1.6], schuss: 14, takt: 0.13, laenge: 0.5, dick: 0.02, tempo: 15, rueck: 0.25 },
  plasma: { name: 'Plasma', text: 'Ein dickes Rohr, langsame Plasmakugeln mit viel Wucht.', radius: 276, dreh: [512, 673], muendung: [[512, 40, 108]], farbe: [0.12, 1.5, 0.05], schuss: 3, takt: 0.75, laenge: 0.3, dick: 0.075, tempo: 7, rueck: 0.7 },
  boson: { name: 'Boson', text: 'Lange Lanze, ein gebündelter Strahl mit großer Reichweite.', radius: 180, dreh: [512, 768], muendung: [[512, 60, 82]], farbe: [0.5, 0.12, 2], schuss: 2, takt: 1.1, laenge: 14, dick: 0.022, tempo: 0, rueck: 0.2 },
  neutron: { name: 'Neutron', text: 'Gatling: Sechs Rohre im Kreis laufen an, drehen sich und feuern reihum. Die Munition kommt über einen Gurt aus dem Kasten.', radius: 338, dreh: [512, 590], muendung: [[512, 86, 175]], anlauf: 0.55, farbe: [1.8, 0.55, 0.08], schuss: 36, takt: 0.055, laenge: 0.26, dick: 0.012, tempo: 18, rueck: 0.12 },
  tau: { name: 'Tau', text: 'Glühende Spulen beschleunigen schwere Geschosse, zwei auf einmal.', radius: 276, dreh: [512, 655], muendung: [[474, 60, 96], [550, 60, 96]], farbe: [1.9, 0.3, 0.05], schuss: 5, takt: 0.42, laenge: 0.8, dick: 0.026, tempo: 21, rueck: 0.5, zugleich: true },
  flak: { name: 'Flak', text: 'Vier lange Rohre gegen Jäger. Die Granaten platzen in der Luft.', radius: 358, dreh: [512, 614], muendung: [[397, 10, 118], [474, 10, 118], [550, 10, 118], [627, 10, 118]], farbe: [1.6, 0.95, 0.25], schuss: 20, takt: 0.1, laenge: 0.16, dick: 0.013, tempo: 14, rueck: 0.45, platzt: 0.42 },
  // Schwere Türme, nur auf großen Sockeln
  'l-plasma': { name: 'Plasma', text: 'Schweres Plasmarohr: sehr große Kugeln in ruhigem Takt.', schwer: true, radius: 268, dreh: [512, 690], muendung: [[512, 34, 122]], farbe: [0.12, 1.5, 0.05], schuss: 3, takt: 0.9, laenge: 0.34, dick: 0.085, tempo: 7, rueck: 0.7 },
  'l-boson': { name: 'Boson', text: 'Schwere Lanze: ein einziger greller Strahl, der sofort trifft.', schwer: true, radius: 268, dreh: [512, 690], muendung: [[512, 34, 122]], farbe: [0.5, 0.12, 2], schuss: 2, takt: 1.2, laenge: 16, dick: 0.03, tempo: 0, rueck: 0.3 },
  'l-neutron': { name: 'Neutron', text: 'Schwere Gatling: Acht Rohre laufen an und feuern reihum.', schwer: true, radius: 268, dreh: [512, 690], muendung: [[512, 34, 155]], anlauf: 0.55, farbe: [1.8, 0.55, 0.08], schuss: 36, takt: 0.055, laenge: 0.3, dick: 0.016, tempo: 18, rueck: 0.1 },
  'l-tau': { name: 'Tau', text: 'Spulen beschleunigen vier schwere Geschosse kurz nacheinander.', schwer: true, radius: 268, dreh: [512, 690], muendung: [[512, 34, 122]], farbe: [1.9, 0.3, 0.05], schuss: 8, takt: 0.16, laenge: 0.9, dick: 0.03, tempo: 22, rueck: 0.45 },
  'l-schlaechter': { name: 'Schlächter', text: 'Plasmaschneider: Ein kurzer, greller Strahl brennt sich eine Sekunde lang ins Ziel.', schwer: true, radius: 268, dreh: [512, 690], muendung: [[512, 380, 122]], farbe: [2, 0.6, 0.1], schuss: 14, takt: 0.07, laenge: 6, dick: 0.05, tempo: 0, rueck: 0.05 },
  'l-silo': { name: 'Silo', text: 'Raketensilo: Acht Raketen steigen kurz nacheinander auf und drehen dann auf das Ziel ein.', schwer: true, nur: 'raptor', fest: true, radius: 300, dreh: [512, 512], muendung: [376.9, 647.1].flatMap((x) => [267, 431, 594, 758].map((y) => [x, y, 140])), farbe: [1.9, 0.7, 0.15], schuss: 8, takt: 0.3, laenge: 0.5, dick: 0.04, tempo: 6, rueck: 0 },
};
// Mündungen der Bordkanonen: x, y, Höhe, Radius (aus bau.LAEUFE). Sie schießen genau nach vorn.
const KANONEN = {
  mamba: [[432, 13.5, -3, 4.6], [592, 13.5, -3, 4.6]], jaguar: [[561, 142, 6, 9]], asp: [[512, 108, 9, 7], [408.5, 362, 18.1, 7.4], [615.5, 362, 18.1, 7.4]],
  balaur: [[290, 140, 14, 8.6], [734, 140, 14, 8.6], [355, 144, 12, 8.6], [669, 144, 12, 8.6]], chimera: [[512, 81, 8, 10.4], [300, 172, 31.5, 12.4], [724, 172, 31.5, 12.4], [416, 270, 24, 14], [608, 270, 24, 14]],
  wolf: [[512, 34, 0, 6.2]], cobra: [[512, 46, 14, 8], [474, 155, 6, 4], [550, 155, 6, 4]],
  dragon: [[399, 141, 13, 8.8], [625, 141, 13, 8.8], [357, 273, 6, 8.8], [667, 273, 6, 8.8], [310, 404, 0, 8.8], [714, 404, 0, 8.8]],
};
for (const [kurz, s] of Object.entries(SCHIFFE)) {
  s.kanonen ??= KANONEN[kurz];
  const [a, b, c, d] = s.kasten;
  s.k = 945 / Math.max(c - a, d - b); // alle Schiffe gleich groß im Bild
  s.mitte = [0, 0, (b + d) / 200 - 5.12];
  s.punkt = (x, y, z) => [((x - 512) / 100) * s.k, (z / 100) * s.k, ((y - 512) / 100 - s.mitte[2]) * s.k];
}
