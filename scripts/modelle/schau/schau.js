// Schiffe zum Drehen: lädt je Schiff eine GLB-Datei, dazu Nebelhimmel, Sonne mit Schatten, Leuchten und Abgasstrahlen.
// Große Schiffe haben leere Turmsockel; Türme sind eigene Dateien, die man aufsetzt und abnimmt.
import * as T from './drei.js';
import { SCHIFFE, CM, TUERME } from './daten.js';
import { Geschosse, himmelbild, lichtkurve, umgebung, zuende } from './kulisse.js';

const $ = (id) => document.getElementById(id);
const buehne = $('buehne'), ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
lichtkurve(); // sonst werden dunkle Nebel rund um die Flammen schwarz
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
buehne.prepend(r.domElement);
r.domElement.setAttribute('aria-label', 'Drehbares 3D-Modell des gewählten Schiffs');

const szene = new T.Scene(), kamera = new T.PerspectiveCamera(35, 1, 0.04, 400);
const steuer = new T.OrbitControls(kamera, r.domElement);
Object.assign(steuer, { enableDamping: true, dampingFactor: 0.06, enablePan: false, minDistance: 4.5, maxDistance: 34, autoRotate: !ruhig, autoRotateSpeed: 0.8, rotateSpeed: 0.8 });

szene.background = himmelbild(r);
szene.environment = umgebung(r);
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
  strahl = zuende(schub, schiff.duesen, schiff.punkt, schiff.k, an, schiff.blau);
  feuer = [];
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
const bau = new T.Group(), gast = new T.Group(), geschosse = new Geschosse();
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
  geschosse.leeren();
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
    if (g.schub) strahl.push(...zuende(gast, klein.duesen, (x, y, z) => [(x - 512) / 100, z / 100, (y - 512) / 100 - klein.mitte[2]], 1, an));
    gast.scale.setScalar(CM[g.schiff] / CM[schiff.name.toLowerCase()]);
  } catch (e) { melde(`${klein.name} konnte nicht geladen werden (${e.message}).`); $('gast').setAttribute('aria-pressed', false); }
};

// ---- Schießen: leuchtende Geschosse, Rückstoß, Granaten platzen
const WEIT = 3.3, nachVorn = new T.Vector3(0, 0, 1), mal = (farbe, k) => farbe.map((c) => c * k); // WEIT: so viel länger leuchten die Geschosse als anfangs, entsprechend weiter fliegen sie
const feuern = (t) => {
  const { a, rohr } = t, dick = a.dick * t.fein, lang = a.tempo ? a.laenge * t.fein : a.laenge, laeufe = a.zugleich ? a.muendung : [a.muendung[t.lauf++ % a.muendung.length]];
  bau.updateMatrixWorld(true);
  const welt = new T.Matrix4().copy(bau.matrixWorld).invert().multiply(rohr.matrixWorld);
  const dreh = new T.Quaternion(), hier = new T.Vector3();
  welt.decompose(new T.Vector3(), dreh, new T.Vector3());
  const vor = new T.Vector3(0, 0, -1).applyQuaternion(dreh);
  for (const [mx, my, mz] of laeufe) {
    if (a.fest) { // Silo
      const g = new T.Vector3((mx - a.dreh[0]) / 100, mz / 100, (my - a.dreh[1]) / 100).multiplyScalar(t.gruppe.scale.x).applyQuaternion(t.gruppe.quaternion).add(t.gruppe.position);
      geschosse.los({ ort: g, dreh: new T.Quaternion().setFromUnitVectors(nachVorn, t.auf), mass: [dick, dick, lang], farbe: mal(a.farbe, 3), leben: 7, v: t.auf.clone().multiplyScalar(a.tempo * 0.55), auf: t.auf, rakete: a.tempo * 2.4 });
      continue;
    }
    // Mündung vom Turmbild in die Maße des Rohrteils (dessen Nullpunkt ist der Zapfen)
    hier.set((mx - 512) / 100, mz / 100, (my - 512) / 100).sub(t.rohrOrt).sub(t.dreh.position).applyMatrix4(welt);
    const weit = a.tempo ? lang : lang * WEIT, l = dick * (7 + 5 * Math.random());
    geschosse.los({ ort: hier.clone().addScaledVector(vor, weit / 2), dreh, mass: [dick, dick, weit], farbe: mal(a.farbe, 3), leben: a.tempo ? (a.platzt ?? 1.1) * WEIT : 0.32, v: a.tempo ? vor.clone().multiplyScalar(a.tempo) : null, platzt: a.platzt && a.farbe, strahl: !a.tempo });
    geschosse.los({ ort: hier.clone().addScaledVector(vor, l * 0.4), dreh, mass: [dick * 1.6, dick * 1.6, l], farbe: mal(a.farbe, 2.4), leben: 0.09, klein: true }); // Mündungsfeuer
  }
  t.stoss = Math.min(1, t.stoss + 1);
};
// Bordkanonen: reihum, links und rechts im Wechsel
let salve = { offen: 0, naechster: 0, lauf: 0 };
const kanone = ([x, y, z, r]) => {
  const dick = r * 0.0026, lang = dick * 24, farbe = [1.9, 0.75, 0.12];
  for (const [d, l, v, leben] of [[dick, lang, 17, WEIT], [dick * 2.2, dick * (11 + 7 * Math.random()), 0, 0.08]]) { // Geschoss und Mündungsfeuer
    const g = ort(x, y, z);
    g.z -= l * 0.45;
    geschosse.los({ ort: g, mass: [d, d, l], farbe: mal(farbe, v ? 1.7 : 1.1), leben, v: v ? new T.Vector3(0, 0, -v) : null, klein: !v });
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
  geschosse.schritt(dt);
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
