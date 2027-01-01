// Schiffe zum Drehen: lädt je Schiff eine GLB-Datei, dazu Nebelhimmel, Sonne mit Schatten, Leuchten und Abgasstrahlen.
// Große Schiffe haben leere Turmsockel; Türme sind eigene Dateien, die man aufsetzt und abnimmt.
import * as T from './drei.js';
import { GELESEN } from './gelesen.js';
import { HEBEN } from './heben.js';

const $ = (id) => document.getElementById(id);
const buehne = $('buehne'), ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Alle Maße in Bildpunkten des Schiffsbilds (1024 px, Mitte 512). kasten: linker, oberer, rechter, unterer Rand; duesen: x, y, Radius; kanzel: y und Höhe der Pilotenköpfe
const SCHIFFE = {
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
    name: 'Waran', art: 'Sturmfregatte', meter: '400 m', text: 'Zwei Bugrohre, zwei schwere und acht kleine Turmsockel, vier davon am Bauch. Die Brücke ist ein langes, flaches Cockpit im Rücken.', mb: 16.1, gross: true, riese: true, kanzel: [250, 42], blick: [-1.2, 0.85, -1.05], blau: true,
    gast: { schiff: 'dragon', knopf: 'Dragon daneben', ort: [815, 530, 95], schub: true },
    nah: { Türme: { gross: [[413, 445, 54], [-1.3, 1.0, -1.9]], klein: [[429.7, 309.6, 42], [-0.9, 0.55, -1.0]] }, Bauch: [[490, 470, -40], [-2.0, -2.1, -2.6]], Rohre: [[512, 90, 2], [-1.5, 0.6, -1.7]] },
  },
  klapperschlange: {
    name: 'Klapperschlange', art: 'Zerstörer', meter: '906 m', text: 'Vier Hauptrohre im Bug. Die vier schweren Türme sitzen seitlich in der Bordwand, von den zwölf kleinen sitzen vier am Bauch neben dem offenen Hangar. An drei Triebwerken: die Rasselringe.', mb: 18.3, gross: true, riese: true, kanzel: [800, 140], blick: [-1.5, 0.6, -2.0],
    gast: { schiff: 'dragon', knopf: 'Dragon daneben', ort: [830, 560, 60], schub: true },
    nah: { Türme: { gross: [[392, 345, 14], [-2.9, 0.75, -2.0]], klein: [[450, 360, 50], [-1.3, 1.0, -1.6]] }, Bauch: [[480, 590, -50], [-2.6, -2.6, -3.6]], Hangar: [[512, 560, -60], [-1.6, -1.5, -1.9]], Rassel: [[600, 1060, 10], [1.7, 1.5, 1.9]] },
  },
  raptor: {
    name: 'Raptor', art: 'Träger', meter: '3.191 m', text: '114 kleine und 8 schwere Turmsockel, ein Drittel davon am Bauch. An beiden Seiten klafft das Maul: Dort fliegen die Schiffe in fünf Hangars hinein.', mb: 50.3, gross: true, riese: true, teile: 3, fern: true, schuss: 3, heran: 0.8, hallen: [1706, 2210, 2508, 2828, 3141].map((y) => [318, y, 46]), kanzel: [3960, 285], blick: [-3.4, 1.3, -4.6],
    gast: { schiff: 'dragon', knopf: 'Dragon landet', ort: [512, 3475, 162], schub: false },
    nah: { Türme: { gross: [[388, 1160, 112], [-1.7, 0.9, -1.8]], klein: [[366, 2470, 140], [-1.9, 1.1, -1.9]] }, Bauch: [[420, 1900, -130], [-4.6, -4.2, -5.4]], Maul: [[200, 2330, 30], [-6.5, 1.5, -3.2]], Hangar: [[330, 2470, 14], [-1.2, 0.25, 0.95]], Landeplatz: [[512, 3475, 140], [-3.2, 2.6, -3.0]], Bug: [[512, 330, 50], [-4.5, 3.0, -6.5]] },
  },
};
for (const [n, d] of Object.entries(GELESEN)) {
  const s = Object.assign(SCHIFFE[n], d);
  s.sockel = d.sockel.map((p) => [...p.slice(0, 4), p[3] > 14 ? 1 : 0, p[4] ?? 0, HEBEN[n][`${p[0].toFixed(1)},${p[1].toFixed(1)}`]]);
  s.gruppen = ['Kleine Türme', 'Große Türme'];
}
const CM = { mamba: 3.28, jaguar: 3.24, dragon: 16.99, cobra: 16.48, waran: 39.8, klapperschlange: 73.3, raptor: 63.7 }; // Zentimeter je Bildpunkt, daraus das echte Größenverhältnis
// Turmwaffen in Bildpunkten des Turmbilds. dreh: Drehpunkt; muendung: x, y, Höhe; schuss: Anzahl; takt: Sekunden; laenge, dick, tempo in Schiffseinheiten
const TUERME = {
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
let schiff = SCHIFFE.dragon;
// Kamera je Ansicht; nah = Punkt am Schiff, um den sich dann alles dreht (sonst die Schiffsmitte)
const ANSICHT = {
  Vorn: { ort: [-7.5, 5.2, -13.5] }, Seite: { ort: [-15, 1.6, -1] }, Heck: { ort: [8.5, 4.4, 12.5] }, Bauch: { ort: [-7.5, -9, -9.5] }, Oben: { ort: [0, 19, 0.02] },
};
const nahe = (p, v) => { const n = schiff.punkt(...p); return { ort: n.map((w, i) => w + v[i] * schiff.k), nah: n }; };
const HERAN = { Vorn: 0.74, Heck: 0.88, Bauch: 0.88, Oben: 1.02, Seite: 0.94 }; // schmale, lange Schiffe füllen das Bild erst aus der Nähe
const ansicht = (name) => (ANSICHT[name] && schiff.gross ? { ort: ANSICHT[name].ort.map((w) => w * HERAN[name] * (schiff.heran ?? 1)) } : ANSICHT[name]) ?? (schiff.nah?.[name] ? nahe(...(schiff.nah[name].klein ? schiff.nah[name][paar === 0 ? 'klein' : 'gross'] : schiff.nah[name])) : nahe([512, ...schiff.kanzel], schiff.blick ?? (schiff.gross ? [-0.8, 0.85, -1.15] : [-1.55, 2.25, -1.7])));

const r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
r.setPixelRatio(Math.min(devicePixelRatio, 3));
r.toneMapping = T.NeutralToneMapping;
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
buehne.prepend(r.domElement);
r.domElement.setAttribute('aria-label', 'Drehbares 3D-Modell des gewählten Schiffs');

const szene = new T.Scene(), kamera = new T.PerspectiveCamera(35, 1, 0.04, 400);
const steuer = new T.OrbitControls(kamera, r.domElement);
Object.assign(steuer, { enableDamping: true, dampingFactor: 0.06, enablePan: false, minDistance: 4.5, maxDistance: 34, autoRotate: !ruhig, autoRotateSpeed: 0.8, rotateSpeed: 0.8 });

// ---- Himmel: einmal in einen Würfel gerechnet, danach nur noch ein Bild
const RAUSCHEN = `
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<8;i++){s+=a*n(p);p=p*2.03+7.1;a*=.55;}return s*.9;}`;
const kugel = (vertex, fragment) => new T.Mesh(new T.SphereGeometry(100, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: vertex, fragmentShader: fragment }));
const richtung = 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
{
  const s = new T.Scene();
  s.add(kugel(richtung, `varying vec3 v;${RAUSCHEN}
    void main(){vec3 d=normalize(v);vec3 w=vec3(fbm(d*2.+3.),fbm(d*2.+9.),fbm(d*2.+17.));
    float a=fbm(d*1.9+w*1.3),b=fbm(d*4.5+w*.7+20.);
    vec3 c=mix(vec3(.0015,.003,.006),vec3(.010,.062,.084),smoothstep(.42,.66,a));
    c=mix(c,vec3(.07,.23,.26),smoothstep(.6,.85,a));c=mix(c,vec3(.004,.006,.01),.8*smoothstep(.5,.72,b));
    vec3 g=d*150.;vec3 i=floor(g);float z=h(i+3.);vec3 m=i+.5+.5*(vec3(h(i+11.),h(i+23.),h(i+37.))-.5);
    c+=step(.985,z)*smoothstep(.15,.0,length(g-m))*pow(h(i+51.),3.)*2.5;
    gl_FragColor=vec4(c,1.);}`));
  const ziel = new T.WebGLCubeRenderTarget(2048, { type: T.HalfFloatType });
  new T.CubeCamera(0.1, 200, ziel).update(r, s);
  szene.background = ziel.texture;
}
// ---- Umgebungslicht wie beim Rendern: oben kühl, unten warm
{
  const s = new T.Scene();
  s.add(kugel(richtung, `varying vec3 v;void main(){float t=normalize(v).y*.5+.5;
    vec3 c=t<.52?mix(vec3(.05,.028,.02),vec3(.10,.12,.14),t/.52):mix(vec3(.10,.12,.14),vec3(.05,.105,.14),(t-.52)/.48);gl_FragColor=vec4(c*1.7,1.);}`));
  szene.environment = new T.PMREMGenerator(r).fromScene(s, 0.02).texture;
}
const sonne = new T.DirectionalLight(0xffe9d0, 5.4), gegen = new T.DirectionalLight(0x59b3ff, 0.9), unten = new T.DirectionalLight(0xff8c59, 0.7);
sonne.castShadow = true;
sonne.shadow.mapSize.set(4096, 4096);
Object.assign(sonne.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
sonne.shadow.bias = -0.0004;
sonne.shadow.normalBias = 0.02;
unten.position.set(-3, -10, -4);
szene.add(sonne, gegen, unten);
const stelleSonne = () => { const a = ($('sonne').value * Math.PI) / 180; sonne.position.set(-14 * Math.sin(a), 13, -14 * Math.cos(a)); gegen.position.set(14 * Math.sin(a), 5, 14 * Math.cos(a)); };
$('sonne').oninput = stelleSonne;
stelleSonne();

// ---- Abgasstrahl: zwei ineinanderliegende Kegel je Düse. Am Rand rechnen Telefone mit t knapp über 1; ohne die Grenze wird
// daraus eine ungültige Zahl, und das Leuchten verteilt sie über das ganze Bild (alles schwarz).
const schub = new T.Group();
let strahl = [], feuer = [], an = true;
szene.add(schub);
// Echtes Licht in den Hangars des Raptors. Es brennt immer auf der Seite, von der man hineinschaut; die andere sieht man ja nicht.
const hallenlicht = new T.Group();
szene.add(hallenlicht);
const baueStrahlen = () => {
  for (const o of schub.children) { o.geometry?.dispose(); o.material?.dispose(); }
  schub.clear();
  strahl = [];
  feuer = [];
  zuende(schub, schiff.duesen, schiff.punkt, schiff.k, an, schiff.blau);
  for (const [px, py, , pz = 0] of schiff.duesen) {
    const [x, y, z] = schiff.punkt(px, py, pz);
    const l = new T.PointLight(schiff.blau ? 0x4aa0ff : 0xff5a1c, 10, 6, 2);
    l.position.set(x, y + 0.1, z + 0.9);
    schub.add(l);
    feuer.push(l);
  }
  hallenlicht.clear();
  for (const p of schiff.hallen ?? []) {
    const l = new T.PointLight(0xbfe0ff, 0.032, 0.9, 2);
    l.position.set(...schiff.punkt(...p));
    hallenlicht.add(l);
  }
};
function zuende(gruppe, duesen, punkt, k0, sichtbar, blau) {
  const kalt = blau ? 'vec3(.01,.16,1.),vec3(.25,.7,1.)' : 'vec3(1.,.09,.006),vec3(1.,.42,.1)';
  for (const [px, py, radius, pz = 0] of duesen) {
    const [x, y, z] = punkt(px, py, pz), gross = (radius / 100) * 0.75 * k0;
    for (const [b, l, k] of [[gross, gross * 15, 1.7], [gross * 0.53, gross * 7, 6]]) {
      const p = [...Array(24)].map((_, i) => { const t = i / 23; return new T.Vector2(Math.max(b * (1 + 0.25 * Math.sin(Math.PI * t)) * (1 - t) ** 0.7, 0.004), t * l); });
      const m = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { k: { value: k }, z: { value: 0 } },
        vertexShader: 'varying vec3 n,e;varying float t;void main(){n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);e=-q.xyz;t=uv.y;gl_Position=projectionMatrix*q;}',
        fragmentShader: `uniform float k,z;varying vec3 n,e;varying float t;void main(){float w=dot(n,e)/max(length(n)*length(e),1e-4);float f=pow(clamp(1.-t,1e-4,1.),2.2)*w*w*(1.+.12*sin(z*31.)+.07*sin(z*53.+t*9.));gl_FragColor=vec4(mix(${kalt},smoothstep(.1,.7,f))*f*k,1.);}`,
      });
      const g = new T.Mesh(new T.LatheGeometry(p, 32), m);
      g.rotation.x = Math.PI / 2;
      g.position.set(x, y, z);
      g.visible = sichtbar;
      gruppe.add(g);
      strahl.push(m);
    }
  }
}

// ---- Bildkette: Szene, Leuchten, Ausgabe
const kette = new T.EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }));
kette.addPass(new T.RenderPass(szene, kamera));
// Sicherung: ungültige oder riesige Werte ersetzen, bevor das Leuchten sie verteilt
kette.addPass(new T.ShaderPass(new T.ShaderMaterial({
  uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 u;float g(float x){return x>=0.&&x<=64.?x:(x>64.?64.:0.);}void main(){vec3 c=texture2D(tDiffuse,u).rgb;gl_FragColor=vec4(g(c.r),g(c.g),g(c.b),1.);}',
})));
const leuchten = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.38, 0.7, 1.05);
kette.addPass(leuchten);
// Leuchten: aus der Nähe weniger (blanke Kanten), bei vielen Triebwerken weniger, bei rotem Lack weniger (leuchtet sonst selbst mit)
const lack = () => (schiff === SCHIFFE.mamba ? 1 : 0.4);
const glut = () => { leuchten.strength = nah ? 0.12 : (schiff.gross ? 0.6 : 1) * 0.38 * Math.sqrt(2 / Math.max(2, schiff.duesen.length)) * (0.4 + 0.6 * lack()); };
kette.addPass(new T.OutputPass());
let weit = 1, nah = false;
const groesse = () => {
  const b = buehne.clientWidth, h = buehne.clientHeight;
  if (!b || !h) return;
  r.setSize(b, h, false);
  kette.setPixelRatio(r.getPixelRatio());
  kette.setSize(b, h);
  kamera.aspect = b / h;
  const neu = Math.max(1, 1.14 / kamera.aspect); // hochkant weiter weg, damit die Flügel ganz zu sehen sind
  if (neu > 1) kamera.setViewOffset(b, h, 0, -h * 0.06, b, h); else kamera.clearViewOffset(); // hochkant etwas tiefer, oben steht der Text
  if (!nah) kamera.position.multiplyScalar(neu / weit);
  weit = neu;
  kamera.updateProjectionMatrix();
};
kamera.position.set(...ansicht('Vorn').ort);
const beobachter = new ResizeObserver(groesse);
beobachter.observe(buehne);
groesse();

// ---- Bedienung
let flug = null;
const zeige = (name) => {
  const a = ansicht(name), mitte = new T.Vector3(...(a.nah ?? [0, 0, 0]));
  nah = !!a.nah;
  $('daten').hidden = nah; // liegt sonst quer über dem Schiff
  const z = nah ? new T.Vector3(...a.ort).sub(mitte) : new T.Vector3(...a.ort).multiplyScalar(weit);
  flug = { von: new T.Spherical().setFromVector3(kamera.position.clone().sub(steuer.target)), nach: new T.Spherical().setFromVector3(z), ab: steuer.target.clone(), zu: mitte, t: ruhig ? 1 : 0 };
  steuer.minDistance = nah ? (schiff.riese ? 1.1 * schiff.k : schiff.gross ? 0.6 : 1.1) : 4.5;
  glut();
  const d = flug.nach.theta - flug.von.theta; // immer den kurzen Weg herum
  flug.nach.theta -= Math.PI * 2 * Math.round(d / (Math.PI * 2));
  drehen(false);
};
const knopf = (wo, text, tun) => { const b = document.createElement('button'); b.textContent = text; b.onclick = tun; $(wo).append(b); return b; };
const ansichten = () => {
  $('ansichten').replaceChildren();
  $('ansichten').classList.toggle('gross', !!schiff.gross);
  for (const name of [...Object.keys(ANSICHT), schiff.gross ? 'Brücke' : 'Cockpit', ...Object.keys(schiff.nah ?? {})]) knopf('ansichten', name, () => zeige(name));
};
const drehen = (an) => { steuer.autoRotate = an; $('dreh').setAttribute('aria-pressed', an); };
drehen(steuer.autoRotate);
$('dreh').onclick = () => drehen(!steuer.autoRotate);
$('schub').onclick = () => { an = !an; for (const o of [...schub.children, ...gast.children]) if (o.isMesh) o.visible = an; $('schub').setAttribute('aria-pressed', an); };
steuer.addEventListener('start', () => { flug = null; drehen(false); });

// ---- Modelle laden, mit echtem Fortschritt; das vorige Schiff gibt seinen Speicher frei
const geholt = new Map(), lader = new T.GLTFLoader();
let modell = null;
const holen = async (kurz, s, nr = 0, anzahl = 1) => {
  if (geholt.has(kurz)) return geholt.get(kurz);
  const a = await fetch(`${kurz}.glb`);
  if (!a.ok) throw new Error(a.status);
  const teile = [], leser = a.body.getReader(), voll = +a.headers.get('content-length') || (s.mb * 1e6) / anzahl;
  let da = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    teile.push(value);
    da += value.length;
    if (!s.meter || schiff === s) $('balken').style.width = `${Math.min(100, (100 * (nr + da / Math.max(voll, da))) / anzahl)}%`;
  }
  const puffer = await new Blob(teile).arrayBuffer();
  geholt.set(kurz, puffer);
  let summe = 0; // höchstens rund 150 MB fertig bereithalten, das Älteste zuerst weg
  for (const q of geholt.values()) summe += q.byteLength;
  for (const [alt, q] of geholt) if (summe > 150e6 && alt !== kurz) { geholt.delete(alt); summe -= q.byteLength; }
  return puffer;
};
const weg = (o) => o.traverse((m) => {
  if (!m.isMesh) return;
  m.geometry.dispose();
  for (const v of Object.values(m.material)) if (v?.isTexture) v.dispose();
  m.material.dispose();
});
const fein = (o) => {
  if (!o.isMesh) return;
  if (o.material.transparent) { // Kanzelglas
    Object.assign(o.material, { depthWrite: false, side: T.DoubleSide, envMapIntensity: 3 });
    return;
  }
  o.castShadow = o.receiveShadow = true;
  o.material.emissiveIntensity = 3.2;
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (o.material[k]) o.material[k].anisotropy = r.capabilities.getMaxAnisotropy();
};
const melde = (text) => { $('balken').style.width = '0'; $('stand').textContent = text; $('laden').hidden = !text; };

// ---- Aufbauten: liegen in den Maßen des Schiffsbilds und werden mit dem Schiff vergrößert
const bau = new T.Group(), gast = new T.Group(), geschosse = new T.Group();
bau.add(gast, geschosse);
szene.add(bau);
const ort = (x, y, z) => new T.Vector3((x - 512) / 100, z / 100, (y - 512) / 100);
const vorlagen = new Map(); // geladene Türme, jeder nur einmal
let tuerme = [], paar = -1; // paar: welche Sockel die Auswahl betrifft (-1 alle)
const turmbau = async (art) => {
  if (!vorlagen.has(art)) vorlagen.set(art, (async () => {
    const glb = await lader.parseAsync((await holen(`turm-${art}`, { mb: 5 })).slice(0), '');
    glb.scene.traverse(fein);
    return glb.scene;
  })());
  try { return await vorlagen.get(art); } catch (e) { vorlagen.delete(art); throw e; }
};
const ferne = new Map();
const fernbau = (art) => { // nur die Form, dazu die Bilder des vollen Turms
  if (!ferne.has(art)) ferne.set(art, (async () => {
    const voll = await turmbau(art), glb = await lader.parseAsync((await holen(`turm-${art}-fern`, { mb: 0.2 })).slice(0), '');
    let stoff;
    voll.traverse((o) => { if (o.isMesh) stoff ??= o.material; });
    glb.scene.traverse((o) => { if (o.isMesh) o.material = stoff; });
    return glb.scene;
  })().catch((e) => { ferne.delete(art); throw e; }));
  return ferne.get(art);
};
const nimmAb = (nr) => { if (tuerme[nr]) { bau.remove(tuerme[nr].gruppe); tuerme[nr] = null; } };
const setzeAuf = async (nr, art, fall = true) => {
  const s = schiff, [x, y, z, r0, , grad = 0, heben] = s.sockel[nr], a = TUERME[art];
  const vorlage = await (s.fern && !a.schwer ? fernbau : turmbau)(art);
  if (schiff !== s || s.belegt[nr] !== art) return; // inzwischen umgewählt
  nimmAb(nr);
  const innen = vorlage.clone(true), gruppe = new T.Group();
  innen.position.set(-(a.dreh[0] - 512) / 100, 0, -(a.dreh[1] - 512) / 100);
  gruppe.add(innen);
  gruppe.scale.setScalar((r0 * 4) / 3 / a.radius);
  gruppe.position.copy(ort(x, y, z));
  gruppe.rotation.z = (grad * Math.PI) / 180; // 90 = sitzt an der linken Bordwand, 180 = hängt am Bauch
  bau.add(gruppe);
  const dreh = innen.getObjectByName('dreh'), rohr = innen.getObjectByName('rohr') ?? dreh, buendel = innen.getObjectByName('lauf');
  tuerme[nr] = { art, a, gruppe, dreh, rohr, buendel, schwung: 0, fein: (r0 / 29) * (a.schwer ? 1 : s.schuss ?? 1), rohrOrt: rohr.position.clone(), fuss: gruppe.position.clone(), auf: new T.Vector3(0, 1, 0).applyQuaternion(gruppe.quaternion), zurueck: gruppe.quaternion.clone().invert(), heben, fall: fall && !ruhig ? 1 : 0, seite: Math.sign(x - 512), gier: 0, nick: 0, naechster: 0, offen: 0, lauf: 0, stoss: 0 };
};
const wahl = () => { // Knöpfe an den Zustand anpassen
  const nrn = schiff.sockel.map((s, i) => (paar < 0 || s[4] === paar ? i : -1)).filter((i) => i >= 0);
  const arten = new Set(nrn.map((i) => schiff.belegt[i])), art = arten.size === 1 ? [...arten][0] : 'verschieden';
  for (const b of $('waffen').children) b.setAttribute('aria-pressed', b.dataset.turm === (art ?? 'leer'));
  [...$('paare').children].forEach((b, i) => b.setAttribute('aria-pressed', i - (schiff.gruppen ? 0 : 1) === paar));
  $('turmtext').textContent = art === 'verschieden' ? 'Hier stehen verschiedene Türme.' : art ? (TUERME[art].schwer ? TUERME[art].text : `${TUERME[art].name}-Turm: ${TUERME[art].text}`) : 'Die Sockel sind leer. Tippe auf eine Waffe, um Türme aufzusetzen.';
  $('salve').disabled = !schiff.belegt.some(Boolean);
  return nrn;
};
const waffenliste = () => { // kleine und schwere Türme haben verschiedene Waffen
  const schwer = !!schiff.gruppen && paar === 1, kurz = schiff.name.toLowerCase();
  const liste = Object.entries(TUERME).filter(([, a]) => !!a.schwer === schwer && (!a.nur || a.nur === kurz));
  $('waffen').replaceChildren();
  for (const [art, name] of [['leer', 'Leer'], ...liste.map(([k, a]) => [k, a.name])]) {
    const b = knopf('waffen', '', () => waffe(art === 'leer' ? null : art));
    b.dataset.turm = art;
    b.innerHTML = `<img src="turm-${art}.webp" alt="">${name}`;
  }
  $('waffen').style.gridTemplateColumns = `repeat(${liste.length + 1},1fr)`;
};
const waffe = async (art) => {
  const nrn = wahl();
  for (const i of nrn) { schiff.belegt[i] = art; if (!art) nimmAb(i); }
  wahl();
  if (!art) return;
  try {
    if (!vorlagen.has(art)) melde(`${TUERME[art].name}-Turm wird geladen …`);
    await Promise.all(nrn.map((i) => setzeAuf(i, art)));
    melde('');
  } catch (e) { melde(`Der Turm konnte nicht geladen werden (${e.message}). Bitte noch einmal antippen.`); }
};
// Nach dem Schiffswechsel: Knöpfe und Türme so, wie man sie dort zuletzt hatte
const ausruesten = () => {
  tuerme.forEach((_, i) => nimmAb(i));
  tuerme = [];
  geschosse.clear();
  salve.offen = 0;
  bau.scale.setScalar(schiff.k);
  bau.position.set(0, 0, -schiff.mitte[2] * schiff.k);
  $('tuerme').hidden = !schiff.sockel;
  $('kanonen').hidden = !schiff.kanonen.length;
  $('gast').hidden = !schiff.gast;
  if (!schiff.sockel) return;
  schiff.belegt ??= schiff.sockel.map(() => null);
  paar = schiff.gruppen ? 1 : -1;
  $('paare').replaceChildren();
  if (schiff.gruppen) schiff.gruppen.forEach((n, i) => knopf('paare', n, () => { paar = i; waffenliste(); wahl(); }));
  else ['Alle', ...schiff.paare].forEach((n, i) => knopf('paare', n, () => { paar = i - 1; wahl(); }));
  waffenliste();
  $('gast').textContent = schiff.gast.knopf;
  wahl();
  schiff.belegt.forEach((art, i) => { if (art) setzeAuf(i, art, false).catch(() => {}); });
};
// Vergleichsschiff im echten Größenverhältnis
const gastWeg = () => { for (const o of [...gast.children]) { strahl = strahl.filter((m) => m !== o.material); weg(o); gast.remove(o); } $('gast').setAttribute('aria-pressed', false); };
$('gast').onclick = async () => {
  if (gast.children.length) return gastWeg();
  const s = schiff, g = s.gast, klein = SCHIFFE[g.schiff];
  $('gast').setAttribute('aria-pressed', true);
  try {
    if (!geholt.has(g.schiff)) melde(`${klein.name} wird geladen …`);
    const glb = await lader.parseAsync((await holen(g.schiff, { mb: klein.mb })).slice(0), '');
    melde('');
    if (schiff !== s || gast.children.length) return weg(glb.scene);
    glb.scene.traverse(fein);
    glb.scene.position.z = -klein.mitte[2];
    gast.add(glb.scene);
    if (g.schub) zuende(gast, klein.duesen, (x, y, z) => [(x - 512) / 100, z / 100, (y - 512) / 100 - klein.mitte[2]], 1, an);
    gast.scale.setScalar(CM[g.schiff] / CM[schiff.name.toLowerCase()]);
  } catch (e) { melde(`${klein.name} konnte nicht geladen werden (${e.message}).`); $('gast').setAttribute('aria-pressed', false); }
};

// ---- Schießen: leuchtende Geschosse, Rückstoß, Granaten platzen
const bolzen = new T.LatheGeometry([...Array(12)].map((_, i) => { const t = i / 11; return new T.Vector2(Math.max(Math.sin(Math.PI * t) ** 0.6, 0.02), t - 0.5); }), 12).rotateX(Math.PI / 2);
const ball = new T.SphereGeometry(1, 16, 12);
const leucht = (farbe, staerke) => new T.MeshBasicMaterial({ color: new T.Color(...farbe.map((c) => c * staerke)), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
const flug1 = [], tuermeRuhe = new T.Vector3(), nachVorn = new T.Vector3(0, 0, 1);
const los = (o, leben, bewegt) => { geschosse.add(o); flug1.push({ o, leben, alter: 0, ...bewegt }); };
const feuern = (t) => {
  const { a, rohr } = t, dick = a.dick * t.fein, lang = a.tempo ? a.laenge * t.fein : a.laenge, laeufe = a.zugleich ? a.muendung : [a.muendung[t.lauf++ % a.muendung.length]];
  bau.updateMatrixWorld(true);
  const welt = new T.Matrix4().copy(bau.matrixWorld).invert().multiply(rohr.matrixWorld);
  const dreh = new T.Quaternion(), hier = new T.Vector3();
  welt.decompose(new T.Vector3(), dreh, new T.Vector3());
  const vor = new T.Vector3(0, 0, -1).applyQuaternion(dreh);
  for (const [mx, my, mz] of laeufe) {
    if (a.fest) { // Silo
      const o = new T.Mesh(bolzen, leucht(a.farbe, 3)), g = tuermeRuhe.set((mx - a.dreh[0]) / 100, mz / 100, (my - a.dreh[1]) / 100).multiplyScalar(t.gruppe.scale.x).applyQuaternion(t.gruppe.quaternion).add(t.gruppe.position);
      o.position.copy(g);
      o.scale.set(dick, dick, lang);
      o.quaternion.setFromUnitVectors(nachVorn, t.auf);
      los(o, 2.6, { v: t.auf.clone().multiplyScalar(a.tempo * 0.55), auf: t.auf, rakete: a.tempo * 2.4 });
      continue;
    }
    // Mündung vom Turmbild in die Maße des Rohrteils (dessen Nullpunkt ist der Zapfen)
    hier.set((mx - 512) / 100, mz / 100, (my - 512) / 100).sub(t.rohrOrt).sub(t.dreh.position).applyMatrix4(welt);
    const g = new T.Mesh(bolzen, leucht(a.farbe, 3));
    g.scale.set(dick, dick, lang);
    g.quaternion.copy(dreh);
    g.position.copy(hier).addScaledVector(vor, lang / 2);
    los(g, a.tempo ? a.platzt ?? 1.1 : 0.32, { v: vor.clone().multiplyScalar(a.tempo), platzt: a.platzt && a.farbe, strahl: !a.tempo });
    const f = new T.Mesh(bolzen, leucht(a.farbe, 2.4)), l = dick * (7 + 5 * Math.random()); // Mündungsfeuer
    f.scale.set(dick * 1.6, dick * 1.6, l);
    f.quaternion.copy(dreh);
    f.position.copy(hier).addScaledVector(vor, l * 0.4);
    los(f, 0.09, { klein: true });
  }
  t.stoss = Math.min(1, t.stoss + 1);
};
// Bordkanonen: reihum, links und rechts im Wechsel
let salve = { offen: 0, naechster: 0, lauf: 0 };
const kanone = ([x, y, z, r]) => {
  const dick = r * 0.0026, lang = dick * 24, farbe = [1.9, 0.75, 0.12];
  for (const [d, l, v, leben] of [[dick, lang, 17, 1], [dick * 2.2, dick * (11 + 7 * Math.random()), 0, 0.08]]) { // Geschoss und Mündungsfeuer
    const g = new T.Mesh(bolzen, leucht(farbe, v ? 1.7 : 1.1));
    g.scale.set(d, d, l);
    g.position.copy(ort(x, y, z));
    g.position.z -= l * 0.45;
    los(g, leben, v ? { v: new T.Vector3(0, 0, -v) } : { klein: true });
  }
};
$('kanonen').onclick = () => { salve = { offen: schiff.kanonen.length * 7, naechster: 0, lauf: 0 }; };
$('salve').onclick = () => {
  const da = tuerme.filter(Boolean), viele = da.length > 20; // sehr viele Türme: kurze Feuerstöße, die vom Bug zum Heck laufen
  da.sort((a, b) => a.gruppe.position.z - b.gruppe.position.z).forEach((t, i) => { t.offen = viele && !t.a.schwer ? Math.ceil(t.a.schuss / 3) : t.a.schuss; t.naechster = i * (viele ? 0.045 : t.a.takt * 0.5) + (t.a.anlauf ?? 0); });
};
const bewegeTuerme = (z, dt) => {
  // Ein gemeinsames, unsichtbares Ziel zieht langsam vor dem Bug hin und her; alle Türme folgen ihm
  const w = ruhig ? 0.25 : 0.62 * Math.sin(z * 0.21) + 0.2 * Math.sin(z * 0.53), ziel = new T.Vector3(11 * Math.sin(w), 2.4 + 1.1 * Math.sin(z * 0.31), -11 * Math.cos(w)), unten = ziel.clone().setY(-ziel.y); // am Bauch spiegelt sich das Ziel nach unten
  for (const t of tuerme) {
    if (!t) continue;
    if (t.fall > 0) t.fall = Math.max(0, t.fall - dt / 0.9);
    t.gruppe.position.copy(t.fuss).addScaledVector(t.auf, 1.5 * t.fall ** 2);
    const d = (t.auf.y < -0.3 ? unten : ziel).clone().sub(t.gruppe.position).applyQuaternion(t.zurueck), schritt = dt * 0.55, folge = (hat, soll) => hat + Math.max(-schritt, Math.min(schritt, soll - hat));
    if (!t.fall) {
      t.gier = folge(t.gier, Math.max(-0.7, Math.min(0.7, Math.atan2(-d.x, -d.z))));
      const feld = (t.gier / 0.2618) + 3, links = Math.max(0, Math.min(5, Math.floor(feld))); // gemessen in 15-Grad-Schritten: so weit muss das Rohr über Nachbarn und Platten steigen
      const frei = t.heben ? 0.07 + (Math.max(t.heben[links], t.heben[links + 1]) * Math.PI) / 180 : 0.07;
      t.nick = folge(t.nick, Math.max(frei, Math.min(0.5, Math.atan2(d.y, Math.hypot(d.x, d.z)))));
    }
    if (!t.a.fest) { t.dreh.rotation.y = t.gier; t.rohr.rotation.x = t.nick; }
    if (t.offen > 0 && (t.naechster -= dt) <= 0) { t.offen--; t.naechster += t.a.takt; feuern(t); }
    if (t.buendel) { // Gatling: läuft an, macht je Schuss eine Sechstel Umdrehung und läuft langsam aus
      t.schwung += ((t.offen > 0 ? 1 : 0) - t.schwung) * (1 - Math.exp(-dt / (t.offen > 0 ? 0.16 : 0.7)));
      t.buendel.rotation.z += (t.schwung * dt * Math.PI) / 3 / t.a.takt;
    }
    t.stoss *= Math.exp(-dt / 0.09);
    t.rohr.position.copy(t.rohrOrt);
    t.rohr.position.z += t.a.rueck * t.stoss;
  }
  if (salve.offen > 0 && (salve.naechster -= dt) <= 0) {
    salve.naechster += 0.26 / schiff.kanonen.length;
    salve.offen--;
    kanone(schiff.kanonen[salve.lauf++ % schiff.kanonen.length]);
  }
  for (let i = flug1.length - 1; i >= 0; i--) {
    const g = flug1[i];
    g.alter += dt;
    if (g.rakete) { // erst vom Rumpf weg, nach 0,45 s dreht sie nach vorn ein und wird schneller
      if (g.alter > 0.45) { const bremse = Math.min(1, dt * 3.2); g.v.x += (0.25 * g.auf.x - g.v.x) * bremse; g.v.y += (0.25 * g.auf.y - g.v.y) * bremse; g.v.z += (-g.rakete - g.v.z) * Math.min(1, dt * 2); }
      g.o.quaternion.setFromUnitVectors(nachVorn, tuermeRuhe.copy(g.v).normalize());
    }
    if (g.v) g.o.position.addScaledVector(g.v, dt);
    const rest = 1 - g.alter / g.leben;
    g.o.material.opacity = Math.max(0, g.strahl || g.klein ? rest : Math.min(1, rest * 4));
    if (g.waechst) g.o.scale.setScalar(g.waechst * (1 - rest * rest));
    if (rest > 0) continue;
    geschosse.remove(g.o);
    g.o.material.dispose();
    flug1.splice(i, 1);
    if (g.platzt) {
      const f = new T.Mesh(ball, leucht(g.platzt, 1.6));
      f.position.copy(g.o.position);
      f.scale.setScalar(0.01);
      los(f, 0.22, { waechst: 0.13 });
    }
  }
  if (schiff.gast && gast.children.length) { // schwebt leicht
    const [x, y, h] = schiff.gast.ort;
    gast.position.copy(ort(x, y, h + (ruhig ? 0 : 2.2 * Math.sin(z * 0.9))));
    gast.rotation.z = ruhig ? 0 : 0.03 * Math.sin(z * 0.7);
  }
};

const waehle = async (kurz) => {
  const s = SCHIFFE[kurz], andere = !!schiff.gross !== !!s.gross;
  schiff = s;
  window.fertig = false;
  for (const b of $('schiffe').children) b.setAttribute('aria-pressed', b.dataset.schiff === kurz);
  $('name').textContent = s.name;
  $('daten').textContent = `${s.art}, ${s.meter} lang. ${s.text}`;
  melde(`${s.name} wird geladen …`);
  try {
    const glb = { scene: new T.Group() }, n = s.teile ?? 1;
    for (let i = 0; i < n; i++) {
      glb.scene.add((await lader.parseAsync((await holen(s.teile ? `${kurz}-${i + 1}` : kurz, s, i, n)).slice(0), '')).scene);
      if (schiff !== s) return weg(glb.scene); // inzwischen ein anderes gewählt
    }
    glb.scene.traverse(fein);
    if (s.ton) glb.scene.traverse((o) => { if (o.isMesh && !o.material.transparent) o.material.color.setScalar(s.ton); });
    unten.intensity = s.gross ? 2.2 : 0.7; // die eigene Unterseite der großen Schiffe soll man sehen
    if (modell) { szene.remove(modell); weg(modell); }
    modell = new T.Group();
    modell.add(glb.scene);
    modell.scale.setScalar(s.k);
    modell.position.set(0, 0, -s.mitte[2] * s.k);
    szene.add(modell);
    gastWeg();
    baueStrahlen();
    ansichten();
    ausruesten();
    glut();
    if (nah) zeige(schiff.gross ? 'Brücke' : 'Cockpit');
    else if (andere) { const an = steuer.autoRotate; zeige('Vorn'); drehen(an); }
    $('laden').hidden = true;
    window.fertig = true;
  } catch (e) {
    if (schiff === s) $('stand').textContent = `${s.name} konnte nicht geladen werden (${e.message}). Bitte noch einmal antippen.`;
  }
};
for (const [kurz, s] of Object.entries(SCHIFFE)) {
  const b = document.createElement('button');
  b.dataset.schiff = kurz;
  b.innerHTML = `<img src="klein-${kurz}.webp" alt="">${s.name}`;
  b.onclick = () => { if (schiff !== s || !window.fertig) waehle(kurz); };
  $('schiffe').append(b);
}
waehle(SCHIFFE[location.hash.slice(1)] ? location.hash.slice(1) : 'dragon');

let vorher = 0;
r.setAnimationLoop((ms) => {
  const z = ms / 1000, dt = Math.min(z - vorher, 0.05);
  vorher = z;
  if (flug) {
    flug.t = Math.min(1, flug.t + dt / 1.1);
    const e = flug.t * flug.t * (3 - 2 * flug.t), m = (a) => flug.von[a] + (flug.nach[a] - flug.von[a]) * e;
    steuer.target.lerpVectors(flug.ab, flug.zu, e);
    kamera.position.setFromSpherical(new T.Spherical(m('radius'), m('phi'), m('theta'))).add(steuer.target);
    if (flug.t === 1) flug = null;
  }
  steuer.update(dt);
  for (const l of hallenlicht.children) l.position.x = Math.abs(l.position.x) * (kamera.position.x < 0 ? -1 : 1);
  bewegeTuerme(z, dt);
  for (const m of strahl) m.uniforms.z.value = z;
  for (const l of feuer) l.intensity = an ? (10 + Math.sin(z * 31) * 1.2) * lack() * (schiff.gross ? 0.5 / feuer.length : 2 / feuer.length) : 0;
  kette.render();
});
window.schau = { zeige, waehle, waffe, kamera, r };
