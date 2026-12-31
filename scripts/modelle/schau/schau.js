// Schiffe zum Drehen: lädt je Schiff eine GLB-Datei, dazu Nebelhimmel, Sonne mit Schatten, Leuchten und Abgasstrahlen.
import * as T from './drei.js';

const $ = (id) => document.getElementById(id);
const buehne = $('buehne'), ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Alle Maße in Bildpunkten des Schiffsbilds (1024 px, Mitte 512). kasten: linker, oberer, rechter, unterer Rand; duesen: x, y, Radius; kanzel: y und Höhe der Pilotenköpfe
const SCHIFFE = {
  mamba: { name: 'Mamba', art: 'Jäger', meter: '32 m', text: 'Zwei Bugkanonen, ein Pilot.', mb: 11.1, kasten: [30, 13, 994, 989], duesen: [[453, 880, 45], [571, 880, 45]], kanzel: [302, 50] },
  jaguar: { name: 'Jaguar', art: 'Aufklärer', meter: '25,8 m', text: 'Eine schwere Kanone rechts, links als Gegengewicht eine Panzerklinge.', mb: 9.4, kasten: [283, 88, 787, 884], duesen: [[512, 846, 50]], kanzel: [364, 52] },
  asp: { name: 'Asp', art: 'Jäger', meter: '26,9 m', text: 'Drei Kanonen. Pilot und Waffenoffizier sitzen hintereinander.', mb: 11.6, kasten: [276, 107, 748, 868], duesen: [[437, 846, 35], [587, 846, 35]], kanzel: [385, 52] },
  balaur: { name: 'Balaur', art: 'Schwerer Jäger', meter: '30,7 m', text: 'Vier Kanonen mit Rückstoßfedern, drei Triebwerke, unten ein großer Munitionsschacht.', mb: 16.2, kasten: [86, 66, 938, 950], duesen: [[362, 898, 34], [662, 898, 34], [512, 914, 56]], kanzel: [358, 52] },
  chimera: { name: 'Chimera', art: 'Schwerer Jäger', meter: '31,2 m', text: 'Fünf Kanonen, vier Triebwerke.', mb: 13.9, kasten: [136, 80, 888, 888], duesen: [[375, 852, 26], [430, 852, 26], [594, 852, 26], [649, 852, 26]], kanzel: [342, 50] },
  wolf: { name: 'Wolf', art: 'Bomber', meter: '30,7 m', text: 'Raketen im offenen Schacht auf dem Rücken und in den Flügeln, eine Bordkanone.', mb: 13.9, kasten: [21, 32, 1003, 950], duesen: [[387, 914, 44], [637, 914, 44]], kanzel: [246, 46] },
};
for (const s of Object.values(SCHIFFE)) {
  const [a, b, c, d] = s.kasten;
  s.k = 945 / Math.max(c - a, d - b); // alle Schiffe gleich groß im Bild
  s.mitte = [0, 0, (b + d) / 200 - 5.12];
  s.punkt = (x, y, z) => [((x - 512) / 100) * s.k, (z / 100) * s.k, ((y - 512) / 100 - s.mitte[2]) * s.k];
}
let schiff = SCHIFFE.mamba;
// Kamera je Ansicht; nah = Punkt am Schiff, um den sich dann alles dreht (sonst die Schiffsmitte)
const ANSICHT = {
  Vorn: { ort: [-7.5, 5.2, -13.5] }, Seite: { ort: [-15, 1.6, -1] }, Heck: { ort: [8.5, 4.4, 12.5] }, Bauch: { ort: [-7.5, -9, -9.5] }, Oben: { ort: [0, 19, 0.02] },
  get Cockpit() { const n = schiff.punkt(512, ...schiff.kanzel); return { ort: [n[0] - 1.55 * schiff.k, n[1] + 2.25 * schiff.k, n[2] - 1.7 * schiff.k], nah: n }; },
};

const r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
r.setPixelRatio(Math.min(devicePixelRatio, 3));
r.toneMapping = T.NeutralToneMapping;
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
buehne.prepend(r.domElement);
r.domElement.setAttribute('aria-label', 'Drehbares 3D-Modell des gewählten Schiffs');

const szene = new T.Scene(), kamera = new T.PerspectiveCamera(35, 1, 0.1, 400);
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
const baueStrahlen = () => {
  for (const o of schub.children) { o.geometry?.dispose(); o.material?.dispose(); }
  schub.clear();
  strahl = [];
  feuer = [];
  for (const [px, py, radius] of schiff.duesen) {
    const [x, y, z] = schiff.punkt(px, py, 0), gross = (radius / 100) * 0.75 * schiff.k;
    for (const [b, l, k] of [[gross, gross * 15, 1.7], [gross * 0.53, gross * 7, 6]]) {
      const p = [...Array(24)].map((_, i) => { const t = i / 23; return new T.Vector2(Math.max(b * (1 + 0.25 * Math.sin(Math.PI * t)) * (1 - t) ** 0.7, 0.004), t * l); });
      const m = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { k: { value: k }, z: { value: 0 } },
        vertexShader: 'varying vec3 n,e;varying float t;void main(){n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);e=-q.xyz;t=uv.y;gl_Position=projectionMatrix*q;}',
        fragmentShader: 'uniform float k,z;varying vec3 n,e;varying float t;void main(){float w=dot(n,e)/max(length(n)*length(e),1e-4);float f=pow(clamp(1.-t,1e-4,1.),2.2)*w*w*(1.+.12*sin(z*31.)+.07*sin(z*53.+t*9.));gl_FragColor=vec4(mix(vec3(1.,.09,.006),vec3(1.,.42,.1),smoothstep(.1,.7,f))*f*k,1.);}',
      });
      const g = new T.Mesh(new T.LatheGeometry(p, 32), m);
      g.rotation.x = Math.PI / 2;
      g.position.set(x, y, z);
      g.visible = an;
      schub.add(g);
      strahl.push(m);
    }
    const l = new T.PointLight(0xff5a1c, 10, 6, 2);
    l.position.set(x, y + 0.1, z + 0.9);
    schub.add(l);
    feuer.push(l);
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
const glut = () => { leuchten.strength = nah ? 0.12 : 0.38 * Math.sqrt(2 / Math.max(2, schiff.duesen.length)) * (0.4 + 0.6 * lack()); };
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
  if (!nah) kamera.position.multiplyScalar(neu / weit);
  weit = neu;
  kamera.updateProjectionMatrix();
};
kamera.position.set(...ANSICHT.Vorn.ort);
const beobachter = new ResizeObserver(groesse);
beobachter.observe(buehne);
groesse();

// ---- Bedienung
let flug = null;
const zeige = (name) => {
  const a = ANSICHT[name], mitte = new T.Vector3(...(a.nah ?? [0, 0, 0]));
  nah = !!a.nah;
  $('daten').hidden = nah; // liegt sonst quer über dem Schiff
  const z = nah ? new T.Vector3(...a.ort).sub(mitte) : new T.Vector3(...a.ort).multiplyScalar(weit);
  flug = { von: new T.Spherical().setFromVector3(kamera.position.clone().sub(steuer.target)), nach: new T.Spherical().setFromVector3(z), ab: steuer.target.clone(), zu: mitte, t: ruhig ? 1 : 0 };
  steuer.minDistance = nah ? 1.1 : 4.5;
  glut();
  const d = flug.nach.theta - flug.von.theta; // immer den kurzen Weg herum
  flug.nach.theta -= Math.PI * 2 * Math.round(d / (Math.PI * 2));
  drehen(false);
};
for (const name of Object.keys(ANSICHT)) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => zeige(name); $('ansichten').append(b); }
const drehen = (an) => { steuer.autoRotate = an; $('dreh').setAttribute('aria-pressed', an); };
drehen(steuer.autoRotate);
$('dreh').onclick = () => drehen(!steuer.autoRotate);
$('schub').onclick = () => { an = !an; for (const o of schub.children) if (o.isMesh) o.visible = an; $('schub').setAttribute('aria-pressed', an); };
steuer.addEventListener('start', () => { flug = null; drehen(false); });

// ---- Modelle laden, mit echtem Fortschritt; das vorige Schiff gibt seinen Speicher frei
const geholt = new Map(), lader = new T.GLTFLoader();
let modell = null;
const holen = async (kurz, s) => {
  if (geholt.has(kurz)) return geholt.get(kurz);
  const a = await fetch(`${kurz}.glb`);
  if (!a.ok) throw new Error(a.status);
  const teile = [], leser = a.body.getReader();
  let da = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    teile.push(value);
    da += value.length;
    if (schiff === s) $('balken').style.width = `${Math.min(100, (da / s.mb) * 1e-4)}%`;
  }
  const puffer = await new Blob(teile).arrayBuffer();
  geholt.set(kurz, puffer);
  return puffer;
};
const weg = (o) => o.traverse((m) => {
  if (!m.isMesh) return;
  m.geometry.dispose();
  for (const v of Object.values(m.material)) if (v?.isTexture) v.dispose();
  m.material.dispose();
});
const waehle = async (kurz) => {
  const s = SCHIFFE[kurz];
  schiff = s;
  window.fertig = false;
  for (const b of $('schiffe').children) b.setAttribute('aria-pressed', b.dataset.schiff === kurz);
  $('name').textContent = s.name;
  $('daten').textContent = `${s.art}, ${s.meter} lang. ${s.text}`;
  $('balken').style.width = '0';
  $('stand').textContent = `${s.name} wird geladen …`;
  $('laden').hidden = false;
  try {
    const glb = await lader.parseAsync((await holen(kurz, s)).slice(0), '');
    if (schiff !== s) return weg(glb.scene); // inzwischen ein anderes gewählt
    glb.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.transparent) { // Kanzelglas
        Object.assign(o.material, { depthWrite: false, side: T.DoubleSide, envMapIntensity: 3 });
        return;
      }
      o.castShadow = o.receiveShadow = true;
      o.material.emissiveIntensity = 3.2;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (o.material[k]) o.material[k].anisotropy = r.capabilities.getMaxAnisotropy();
    });
    if (modell) { szene.remove(modell); weg(modell); }
    modell = new T.Group();
    modell.add(glb.scene);
    modell.scale.setScalar(s.k);
    modell.position.set(0, 0, -s.mitte[2] * s.k);
    szene.add(modell);
    baueStrahlen();
    glut();
    if (nah) zeige('Cockpit');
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
waehle('mamba');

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
  for (const m of strahl) m.uniforms.z.value = z;
  for (const l of feuer) l.intensity = an ? (10 + Math.sin(z * 31) * 1.2) * lack() * (2 / feuer.length) : 0;
  kette.render();
});
window.schau = { zeige, waehle, kamera, r };
