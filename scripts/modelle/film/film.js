// Flottenfilm: baut die ganze Split-Flotte auf und rechnet jedes Bild einzeln. window.bild(nr) liefert Bild nr; gleiche Nummer, gleiches Bild, egal in welchem Lauf.
import * as T from '../schau/drei.js';
import { SCHIFFE, CM, TUERME } from '../schau/daten.js';
import { Geschosse, himmelbild, lichtkurve, umgebung, zuende } from '../schau/kulisse.js';
import { BPS, FLOTTE, FEUER, NAMEN, STARTER, DAUER, kameraBei, turmwahl, weltpunkt } from './plan.js';

const frage = new URLSearchParams(location.search), B = +(frage.get('b') ?? 1920), H = Math.round((B * 9) / 16), FEIN = frage.get('fein') !== '0';
const V = (...a) => new T.Vector3(...a), mal = (f, k) => f.map((c) => c * k), glatt = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let saat = 7;
const zufall = () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };

// ---- Zwei Schattenkarten für eine Sonne: eine scharfe rund um das gezeigte Schiff, eine grobe für die ganze Flotte
{
  const alt = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
  const c = T.ShaderChunk.lights_fragment_begin;
  if (!c.includes(alt)) throw new Error('Schattenstelle nicht gefunden');
  const hole = (n) => `getShadow( directionalShadowMap[ ${n} ], directionalLightShadows[ ${n} ].shadowMapSize, 1.0, directionalLightShadows[ ${n} ].shadowBias, directionalLightShadows[ ${n} ].shadowRadius, vDirectionalShadowCoord[ ${n} ] )`;
  T.ShaderChunk.lights_fragment_begin = c.replace(alt, `
    #if UNROLLED_LOOP_INDEX == 0
    if ( directLight.visible && receiveShadow ) {
      vec3 eng = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
      bool drin = all( greaterThan( eng, vec3( 0.01 ) ) ) && all( lessThan( eng, vec3( 0.99 ) ) );
      directLight.color *= drin ? ${hole(0)} : ${hole(1)};
    }
    #endif`);
}

lichtkurve();
const r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true, preserveDrawingBuffer: true });
r.setPixelRatio(1);
r.setSize(B, H, false);
r.toneMapping = T.NeutralToneMapping;
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
const umgekehrt = r.capabilities.reversedDepthBuffer;
const szene = new T.Scene(), kamera = new T.PerspectiveCamera(40, B / H, 0.3, 60000);
szene.background = himmelbild(r, 2048, false);
szene.environment = umgebung(r);
szene.fog = new T.FogExp2(0x0b2f3a, 0.00008);

// ---- Licht
const SONNE = V(-14 * Math.sin(0.61), 13, -14 * Math.cos(0.61)).normalize();
const sonne = new T.DirectionalLight(0xffe9d0, 5.4), weite = new T.DirectionalLight(0xffe9d0, 0.00001), gegen = new T.DirectionalLight(0x59b3ff, 1.35), unten = new T.DirectionalLight(0xff8c59, 2.9);
for (const [l, n] of [[sonne, FEIN ? 4096 : 2048], [weite, FEIN ? 8192 : 2048]]) {
  l.castShadow = true;
  l.shadow.mapSize.set(n, n);
  szene.add(l, l.target);
}
const stelle = (l, mitte, halb) => {
  l.target.position.copy(mitte);
  l.position.copy(mitte).addScaledVector(SONNE, halb * 3 + 400);
  Object.assign(l.shadow.camera, { left: -halb, right: halb, top: halb, bottom: -halb, near: 1, far: halb * 6 + 800 });
  l.shadow.camera.updateProjectionMatrix();
  l.shadow.bias = (umgekehrt ? 1 : -1) * 0.0003; // bei umgekehrter Tiefe zeigt der Ausgleich andersherum
  l.shadow.normalBias = (halb / l.shadow.mapSize.x) * 2.5;
  l.updateMatrixWorld();
  l.target.updateMatrixWorld();
};
gegen.position.set(14 * Math.sin(0.61), 5, 14 * Math.cos(0.61));
unten.position.set(-3, -10, -4);
szene.add(gegen, unten);

// ---- Sterne als Punkte (scharf auch bei langer Brennweite) und die Sonne selbst
{
  const n = 5200, ort = [], farbe = [];
  for (let i = 0; i < n; i++) {
    const v = V(zufall() * 2 - 1, zufall() * 2 - 1, zufall() * 2 - 1);
    if (v.length() > 1 || v.length() < 0.05) { i--; continue; }
    v.normalize();
    ort.push(v.x, v.y, v.z);
    const h = 0.05 + 1.9 * zufall() ** 9 + 0.28 * zufall() ** 3, w = zufall();
    farbe.push(h * (w > 0.5 ? 1 : 0.72), h * 0.9, h * (w > 0.5 ? 0.74 : 1));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(ort, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(farbe, 3));
  const sterne = new T.Points(g, new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, vertexColors: true, uniforms: { gr: { value: H / 1080 } },
    vertexShader: 'uniform float gr;varying vec3 f;void main(){f=color;float h=max(f.r,f.b);vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*30000.,1.);gl_Position=p;gl_PointSize=(1.9+1.7*smoothstep(.2,1.5,h))*gr;}',
    fragmentShader: 'varying vec3 f;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(f*exp(-d*d*2.6)*smoothstep(1.,.7,d),1.);}',
  }));
  sterne.frustumCulled = false;
  sterne.renderOrder = -2;
  szene.add(sterne);
  const scheibe = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    vertexShader: 'uniform vec3 s;varying vec2 u;void main(){u=uv*2.-1.;vec3 a=normalize(cross(s,vec3(0,1,0))),b=cross(a,s);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(s*30000.+(a*u.x+b*u.y)*9000.),1.);}',
    fragmentShader: 'varying vec2 u;void main(){float d=length(u);float k=smoothstep(.034,.028,d)*26.+.012/(d*d+.004)*smoothstep(1.,.2,d)*.55;gl_FragColor=vec4(vec3(1.,.86,.66)*k,1.);}',
    uniforms: { s: { value: SONNE } },
  }));
  scheibe.frustumCulled = false;
  scheibe.renderOrder = -1;
  szene.add(scheibe);
}

// ---- Staub: zieht im Fahrtwind der Flotte nach hinten, drei Größenordnungen. Jedes Korn ist ein Strich so lang wie sein Weg während der Belichtung
const STAUB = [[30, 420, 9, 0.011], [260, 380, 45, 0.05], [2200, 300, 130, 0.22]].map(([weit, n, wind, dick]) => {
  const g = new T.InstancedBufferGeometry(), s = new Float32Array(n * 4);
  g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < s.length; i++) s[i] = zufall();
  g.setAttribute('saat', new T.InstancedBufferAttribute(s, 4));
  const m = new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
    uniforms: { weit: { value: weit }, dick: { value: dick }, wind: { value: 0 }, kam: { value: V() }, strich: { value: V() }, bild: { value: new T.Vector2(B, H) } },
    vertexShader: `attribute vec4 saat;uniform float weit,dick,wind;uniform vec3 kam,strich;uniform vec2 bild;varying float a;varying vec2 u;
      void main(){vec3 c=mod(saat.xyz*weit+vec3(0.,0.,wind)-kam,weit)-weit*.5+kam;vec4 p=projectionMatrix*viewMatrix*vec4(c-strich*.5,1.),q=projectionMatrix*viewMatrix*vec4(c+strich*.5,1.);
      float nah=weit*.03;u=position.xy;if(p.w<nah||q.w<nah){gl_Position=vec4(2.,2.,2.,1.);a=0.;return;}
      vec2 d=(q.xy/q.w-p.xy/p.w)*bild*.5;float l=length(d);vec2 e=l>.01?d/l:vec2(1.,0.);float b=dick*(.4+saat.w)*projectionMatrix[1][1]*bild.y/p.w,w=max(b,1.4);
      vec4 s=mix(p,q,position.x);s.xy+=(vec2(-e.y,e.x)*position.y*w*.5+e*(position.x-.5)*w)/bild*2.*s.w;gl_Position=s;
      float f=length(c-kam)/weit;a=smoothstep(.5,.3,f)*smoothstep(.03,.1,f)*min(1.,b/1.4)*sqrt(w/(w+l))*(.35+.65*saat.w);}`,
    fragmentShader: 'varying float a;varying vec2 u;void main(){gl_FragColor=vec4(vec3(.52,.78,.86)*a*.75*(1.-u.y*u.y)*smoothstep(0.,.25,u.x)*smoothstep(1.,.75,u.x),1.);}',
  });
  const o = new T.Mesh(g, m);
  g.instanceCount = n;
  o.frustumCulled = false;
  szene.add(o);
  return { m, wind };
});

// ---- Modelle
// Jeder Lauf dreht nur einen Abschnitt. Oberflächenbilder von Schiffen, die darin weit weg bleiben, werden auf die Größe gebracht, in der man sie höchstens
// sieht (mit Reserve); in voller Größe brauchte die ganze Flotte über 6 GB Arbeitsspeicher.
const VON = +(frage.get('von') ?? 0) / BPS, BIS = +(frage.get('bis') ?? 0) / BPS, punkte = [];
for (let z = VON; z <= BIS + 0.1; z += 0.1) punkte.push(kameraBei(z).ort);
const naechste = (min, max) => Math.min(...punkte.map((p) => Math.hypot(...p.map((w, a) => Math.max(0, min[a] - w, w - max[a])))));
const kacheln = (meter, weg) => 2 ** Math.ceil(Math.log2(Math.max(256, (meter * H * 1.9) / Math.max(1, weg)))); // so viele Bildpunkte deckt das Teil im Film höchstens ab
const kasten = (name, teil) => { // linker unterer und rechter oberer Rand in Metern
  const [x0, y0, x1, y1] = SCHIFFE[name].kasten, h = SCHIFFE[name].hoehe ?? [-130, 130], n = SCHIFFE[name].teile ?? 1, l = (y1 - y0) / n;
  return [weltpunkt(name, [x0, y0 + l * teil * 0.9, h[0]]), weltpunkt(name, [x1, y0 + l * (teil + 1) * 1.1, h[1]])];
};
const bedarf = {};
for (const [n, f] of Object.entries(FLOTTE)) {
  const t = SCHIFFE[n].teile ?? 1, m = CM[n] / 100;
  for (let i = 0; i < t; i++) {
    const k = kasten(n, i), groesse = Math.max(k[1][2] - k[0][2], k[1][0] - k[0][0]), datei = t > 1 ? `${n}-${i + 1}` : n;
    bedarf[datei] = Math.max(bedarf[datei] ?? 0, kacheln(groesse, naechste(...k)));
    if (f.gast && i === t - 1) bedarf[f.gast.schiff] = Math.max(bedarf[f.gast.schiff] ?? 0, kacheln(CM[f.gast.schiff] * 9, naechste(...[-1, 1].map((v) => weltpunkt(n, f.gast.ort).map((w) => w + v * CM[f.gast.schiff] * 3)))));
  }
  for (const [art, [x, y, z, r0]] of turmwahl(n)) { const p = weltpunkt(n, [x, y, z]); bedarf[`turm-${art}`] = Math.max(bedarf[`turm-${art}`] ?? 0, kacheln(r0 * m * 5, naechste(p, p))); }
}
for (const [t, n] of STARTER) if (t < BIS && t + 16 > VON) bedarf[n] = Math.max(bedarf[n], 1024);
const lader = new T.GLTFLoader(), hole = async (n) => {
  const g = (await lader.loadAsync(`/m/${n}.glb`)).scene, bilder = new Set();
  g.traverse((o) => { if (o.isMesh) for (const v of Object.values(o.material)) if (v?.isTexture) bilder.add(v); });
  for (const t of bilder) {
    const grenze = bedarf[n] ?? 4096;
    if (t.image.width > grenze) { const alt = t.image; t.image = await createImageBitmap(alt, { resizeWidth: grenze, resizeHeight: grenze, resizeQuality: 'high' }); alt.close?.(); t.source.needsUpdate = true; t.needsUpdate = true; }
    t.onUpdate = () => { t.image.close?.(); }; // liegt jetzt auf der Grafikseite
  }
  return g;
};
const fein = (o) => {
  if (!o.isMesh) return;
  if (o.material.transparent) { Object.assign(o.material, { depthWrite: false, side: T.DoubleSide, envMapIntensity: 3 }); return; }
  o.castShadow = o.receiveShadow = true;
  o.material.emissiveIntensity = 3.2;
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (o.material[k]) o.material[k].anisotropy = FEIN ? 8 : 1;
};
const vorlagen = {}, vorlage = (n) => (vorlagen[n] ??= hole(n).then((s) => { s.traverse(fein); return s; }));
const rumpf = async (name) => {
  const g = new T.Group(), n = SCHIFFE[name].teile ?? 1;
  for (const s of await Promise.all([...Array(n)].map((_, i) => vorlage(n > 1 ? `${name}-${i + 1}` : name)))) g.add(s.clone(true));
  return g;
};
const ort = (x, y, z) => V((x - 512) / 100, z / 100, (y - 512) / 100);
const flotte = {}, tuerme = [], strahlen = [], lampen = [];
const baue = async (name, f) => {
  const s = SCHIFFE[name], m = CM[name], aussen = new T.Group(), innen = new T.Group();
  aussen.position.set(...f.ort);
  innen.scale.setScalar(m);
  innen.position.z = -s.mitte[2] * m;
  innen.add(await rumpf(name));
  const p = (x, y, z) => ort(x, y, z).toArray(), feuer = new T.Group();
  strahlen.push(...zuende(feuer, s.duesen, p, 1, true, s.blau));
  innen.add(feuer);
  aussen.add(innen);
  szene.add(aussen);
  const mittel = s.duesen.reduce((a, d) => a.add(ort(d[0], d[1], d[3] ?? 0)), V()).divideScalar(s.duesen.length), seite = m / s.k;
  lampen.push({ innen, ort: mittel.add(V(0, 0.1, 0.9 / s.k)), farbe: s.blau ? 0x4aa0ff : 0xff5a1c, stark: (s.gross ? 2 : 8) * seite ** 2, weit: 6 * seite, zuckt: true });
  for (const h of s.hallen ?? []) for (const x of [h[0], 1024 - h[0]]) lampen.push({ innen, ort: ort(x, h[1], h[2]), farbe: 0xbfe0ff, stark: 0.045 * seite ** 2, weit: 0.9 * seite });
  const eintrag = (flotte[name] = { name, s, m, f, aussen, innen, kanonen: { offen: 0, naechster: 0, lauf: 0 }, phase: Object.keys(FLOTTE).indexOf(name) * 1.7 });
  await Promise.all(turmwahl(name).map(async ([art, [x, y, z, r0, art4, grad = 0, heben]], i) => {
    const gross = !!s.gruppen && art4 === 1, a = TUERME[art];
    const gruppe = new T.Group(), formen = [];
    for (const n of a.schwer ? [`turm-${art}`] : [`turm-${art}`, `turm-${art}-fern`]) {
      const g = (await vorlage(n)).clone(true), stoff = n.endsWith('-fern') ? formen[0].stoff : null;
      let erster;
      g.traverse((o) => { if (o.isMesh) { if (stoff) { o.material = stoff; o.castShadow = o.receiveShadow = true; } erster ??= o.material; } });
      g.position.set(-(a.dreh[0] - 512) / 100, 0, -(a.dreh[1] - 512) / 100);
      gruppe.add(g);
      const dreh = g.getObjectByName('dreh'), rohr = g.getObjectByName('rohr') ?? dreh;
      formen.push({ g, stoff: erster, dreh, rohr, buendel: g.getObjectByName('lauf'), rohrOrt: rohr.position.clone() });
    }
    gruppe.scale.setScalar((r0 * 4) / 3 / a.radius);
    gruppe.position.copy(ort(x, y, z));
    gruppe.rotation.z = (grad * Math.PI) / 180;
    innen.add(gruppe);
    tuerme.push({ schiff: eintrag, nr: i, sockel: s.sockel[i], gross, a, art, gruppe, formen, fein: (r0 / 29) * (a.schwer ? 1 : s.schuss ?? 1), radius: (r0 / 100) * m, auf: V(0, 1, 0).applyQuaternion(gruppe.quaternion), zurueck: gruppe.quaternion.clone().invert(), heben, gier: 0, nick: 0.07, naechster: 0, offen: 0, lauf: 0, stoss: 0, schwung: 0, umlauf: 0 });
  }));
  if (f.gast) { // gelandet: steht auf Federbeinen, Triebwerke aus
    const g = f.gast, k = SCHIFFE[g.schiff], t = CM[g.schiff] / m, da = new T.Group();
    da.scale.setScalar(t);
    da.position.copy(ort(...g.ort));
    const drin = await rumpf(g.schiff);
    drin.position.z = -k.mitte[2];
    da.add(drin);
    const stahl = new T.MeshStandardMaterial({ color: 0x2b2e31, metalness: 0.85, roughness: 0.42 }), blank = new T.MeshStandardMaterial({ color: 0x9aa3a8, metalness: 1, roughness: 0.25 });
    for (const [x, y, z] of g.beine) {
      const oben = ort(x, y, z).add(V(0, 0.05, -k.mitte[2])), boden = (g.deck - g.ort[2]) / 100 / t, lang = oben.y - boden, dick = 0.055;
      const teil = (geo, stoff, h) => { const o = new T.Mesh(geo, stoff); o.position.set(oben.x, h, oben.z); o.castShadow = o.receiveShadow = true; da.add(o); return o; };
      teil(new T.CylinderGeometry(dick * 1.5, dick * 1.7, lang * 0.55, 16), stahl, oben.y - lang * 0.26);
      teil(new T.CylinderGeometry(dick * 0.8, dick * 0.8, lang * 0.6, 16), blank, boden + lang * 0.32);
      teil(new T.CylinderGeometry(dick * 2.6, dick * 3.4, 0.045, 20), stahl, boden + 0.022);
      const strebe = teil(new T.CylinderGeometry(dick * 0.5, dick * 0.5, lang * 0.95, 10), stahl, boden + lang * 0.55);
      strebe.position.z += lang * 0.24;
      strebe.rotation.x = 0.5;
    }
    innen.add(da);
  }
};

// ---- Jäger, die aus den Hallen des Raptors starten: erst quer hinaus, dann in einer Kurve nach vorn
const starter = [];
const baueStarter = async () => {
  for (const [t, name, y, seite] of STARTER) {
    const s = SCHIFFE[name], m = CM[name], g = new T.Group(), drin = new T.Group();
    drin.scale.setScalar(m);
    drin.position.z = -s.mitte[2] * m;
    drin.add(await rumpf(name));
    strahlen.push(...zuende(drin, s.duesen, (a, b, c) => ort(a, b, c).toArray(), 1, true, s.blau));
    g.add(drin);
    g.visible = false;
    szene.add(g);
    starter.push({ t, g, anfang: V(...weltpunkt('raptor', [400, y, 32])).add(V(0, 0, seite)) });
  }
};
const fliegeStarter = (z) => {
  for (const s of starter) {
    const u = z - s.t;
    s.g.visible = u > 0 && u < 16;
    if (!s.g.visible) continue;
    s.g.position.copy(s.anfang);
    let kurs = Math.PI / 2, v = 30;
    for (let i = 0; i < u * 60; i++) { v = Math.min(330, v + 1.6); kurs = (Math.PI / 2) * (1 - glatt(1.9, 4.6, i / 60)); s.g.position.x -= Math.sin(kurs) * v / 60; s.g.position.z -= Math.cos(kurs) * v / 60; s.g.position.y += (glatt(1.5, 5, i / 60) * 26) / 60; }
    s.g.rotation.set(0, kurs, -0.95 * glatt(1.6, 2.6, u) * (1 - glatt(3.8, 5, u)), 'YXZ');
  }
};

// ---- Bildkette: Szene, Bewegungsunschärfe der Kamera (aus der Tiefe zurückgerechnet), Leuchten, Ausgabe
const tiefe = new T.DepthTexture(B, H, T.FloatType);
const kette = new T.EffectComposer(r, new T.WebGLRenderTarget(B, H, { type: T.HalfFloatType, samples: FEIN ? 4 : 0, depthTexture: tiefe }));
kette.setPixelRatio(1);
kette.setSize(B, H);
kette.addPass(new T.RenderPass(szene, kamera));
class Wischen extends T.ShaderPass {
  render(re, wohin, woher, ...rest) { this.uniforms.tiefe.value = woher.depthTexture; super.render(re, wohin, woher, ...rest); }
}
const wischen = new Wischen(new T.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, tiefe: { value: null }, nf: { value: new T.Vector2() }, welt: { value: new T.Matrix4() }, vorher: { value: new T.Matrix4() }, halb: { value: new T.Vector2() }, hier: { value: V() } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse,tiefe;uniform vec2 nf,halb;uniform mat4 welt,vorher;uniform vec3 hier;varying vec2 u;
    float g(float x){return x>=0.&&x<=16.?x:(x>16.?16.:0.);}
    float weit(vec2 p){float z=texture2D(tiefe,p).r;return ${umgekehrt ? 'nf.x*nf.y/(nf.x+z*(nf.y-nf.x))' : '2.*nf.x*nf.y/(nf.y+nf.x-(z*2.-1.)*(nf.y-nf.x))'};}
    void main(){vec2 n=u*2.-1.;float d=weit(u);vec3 w=(welt*vec4(n*halb*d,-d,1.)).xyz;vec4 a=vorher*vec4(w,1.);vec2 v=(n-a.xy/a.w)*.5;float l=length(v);v*=min(1.,.06/max(l,1e-5));
      float k=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 s=vec3(0.);
      for(int i=0;i<12;i++){vec3 c=texture2D(tDiffuse,u+v*((float(i)+k)/12.-.5)).rgb;s+=vec3(g(c.r),g(c.g),g(c.b));}
      gl_FragColor=vec4(s/12.,1.);}`,
}));
kette.addPass(wischen);
const leuchten = new T.UnrealBloomPass(new T.Vector2(B, H), 0.12, 0.55, 1.05);
kette.addPass(leuchten);
kette.addPass(new T.OutputPass());

// ---- Schüsse
const geschosse = new Geschosse(9000), ereignisse = []; // ereignisse: für den Ton
for (const g of geschosse.children) g.material.fog = false; // Leuchtspuren sollen in der Ferne nicht blau werden
szene.add(geschosse);
geschosse.auge = kamera.position;
const blitze = [0, 1].map(() => { const l = new T.PointLight(0xffffff, 0, 100, 2); szene.add(l); return Object.assign(l, { kraft: 0 }); });
const blitz = (wo, farbe, radius) => {
  const l = blitze.reduce((a, b) => (a.kraft < b.kraft ? a : b)), nah = wo.distanceTo(kamera.position);
  const kraft = (radius * radius * 90) / (1 + (nah / (radius * 90)) ** 2);
  if (kraft < l.kraft) return;
  l.position.copy(wo);
  l.color.setRGB(...mal(farbe, 1 / Math.max(...farbe)));
  l.distance = radius * 26;
  l.kraft = kraft;
};
const klang = (art, wo, radius) => ereignisse.push({ t: +zeit.toFixed(3), art, r: +radius.toFixed(2), d: +wo.distanceTo(kamera.position).toFixed(1), x: +V().copy(wo).project(kamera).x.toFixed(2) });
const dreh = new T.Quaternion(), hier = V(), vorn = V(), nachVorn = V(0, 0, 1);
const feuern = (t) => {
  const { a } = t, m = t.schiff.m, dick = a.dick * t.fein * m, form = t.formen.find((f) => f.g.visible), lang = a.laenge * t.fein * m, laeufe = a.zugleich ? a.muendung : [a.muendung[t.lauf++ % a.muendung.length]];
  form.rohr.updateWorldMatrix(true, false);
  form.rohr.matrixWorld.decompose(hier, dreh, V());
  vorn.set(0, 0, -1).applyQuaternion(dreh);
  const v = Math.min(1700, Math.max(a.platzt ? 380 : 260, a.tempo * m * 2.2));
  for (const [mx, my, mz] of laeufe) {
    if (a.fest) { // Silo
      const auf = t.auf.clone().applyQuaternion(t.schiff.aussen.quaternion), g = t.gruppe.localToWorld(V((mx - a.dreh[0]) / 100, mz / 100, (my - a.dreh[1]) / 100));
      geschosse.los({ ort: g, dreh: new T.Quaternion().setFromUnitVectors(nachVorn, auf), mass: [dick, dick, lang], farbe: mal(a.farbe, 3), leben: 6, v: auf.clone().multiplyScalar(140), auf, rakete: 620 });
      klang('rakete', g, t.radius);
      continue;
    }
    hier.set((mx - 512) / 100, mz / 100, (my - 512) / 100).sub(form.rohrOrt).sub(form.dreh.position).applyMatrix4(form.rohr.matrixWorld);
    const weit = a.tempo ? (a.laenge > 0.32 || a.takt < 0.15 ? Math.max(lang, v * 0.022) : lang) : a.laenge * m * (a.laenge < 10 ? 2 : 12), l = dick * (7 + 5 * zufall());
    geschosse.los({ ort: hier.clone().addScaledVector(vorn, weit / 2), dreh: dreh.clone(), mass: [dick, dick, weit], farbe: mal(a.farbe, 3), leben: a.tempo ? (a.platzt ? 1.6 : 4) : 0.34, v: a.tempo ? vorn.clone().multiplyScalar(v) : null, platzt: a.platzt && a.farbe, wolke: t.radius * 1.3, strahl: !a.tempo });
    geschosse.los({ ort: hier.clone().addScaledVector(vorn, l * 0.4), dreh: dreh.clone(), mass: [dick * 1.6, dick * 1.6, l], farbe: mal(a.farbe, 2.4), leben: 0.09, klein: true });
    blitz(hier, a.farbe, t.radius);
    klang(t.art, hier, t.radius);
  }
  t.stoss = Math.min(1, t.stoss + 1);
};
const kanone = (s, [x, y, z, rad]) => {
  const m = s.m, dick = rad * 0.0028 * m, v = Math.max(300, 11 * m), farbe = [1.9, 0.75, 0.12], wo = s.innen.localToWorld(ort(x, y, z)), q = s.aussen.quaternion;
  vorn.set(0, 0, -1).applyQuaternion(q);
  for (const [d, l, leben] of [[dick, Math.max(dick * 24, v * 0.02), 4], [dick * 2.2, dick * (11 + 7 * zufall()), 0.08]]) {
    geschosse.los({ ort: wo.clone().addScaledVector(vorn, l * 0.45), dreh: q.clone(), mass: [d, d, l], farbe: mal(farbe, leben > 1 ? 1.9 : 1.1), leben, v: leben > 1 ? vorn.clone().multiplyScalar(v) : null, klein: leben < 1 });
  }
  blitz(wo, farbe, (rad / 100) * m * 1.6);
  klang('kanone', wo, (rad / 100) * m);
};

// ---- Ablauf in festen Schritten
let zeit = 0, schritt = 0, befehl = 0;
const befehle = [...FEUER].sort((a, b) => a[0] - b[0]), ziel = V(), d = V();
const weiter = () => {
  const dt = 1 / BPS, z = (zeit = ++schritt / BPS);
  const k = kameraBei(z);
  kamera.position.set(...k.ort);
  kamera.lookAt(...k.ziel);
  kamera.updateMatrixWorld();
  for (const s of Object.values(flotte)) {
    const w = s.f.wiege, p = s.phase;
    s.aussen.position.set(s.f.ort[0] + w * 0.7 * Math.sin(z * 0.7 + p), s.f.ort[1] + w * Math.sin(z * 0.9 + p * 2), s.f.ort[2] + w * Math.sin(z * 0.43 + p * 3));
    s.aussen.rotation.z = w * (s.m < 5 ? 0.05 : 0.008) * Math.sin(z * 0.6 + p);
    s.aussen.updateMatrixWorld(true);
  }
  for (; befehl < befehle.length && befehle[befehl][0] <= z; befehl++) {
    const [, name, was, mehr = 1, wahl] = befehle[befehl], s = flotte[name];
    if (!s) continue; // Probelauf mit einzelnen Schiffen
    if (was === 'kanonen') { s.kanonen = { offen: s.s.kanonen.length * 7 * mehr, naechster: 0, lauf: 0 }; continue; }
    const da = tuerme.filter((t, i) => t.schiff === s && (was === 'alle' || t.gross === (was === 'gross')) && (!wahl || wahl(t.sockel, i))).sort((a, b) => a.sockel[1] - b.sockel[1]), viele = da.length > 20;
    da.forEach((t, i) => { t.offen = Math.ceil((viele && !t.a.schwer ? t.a.schuss / 3 : t.a.schuss) * mehr); t.naechster = i * (viele ? 0.03 : t.a.takt * 0.5) + (t.a.anlauf ?? 0); });
  }
  const w = 0.5 * Math.sin(z * 0.24) + 0.16 * Math.sin(z * 0.61);
  ziel.set(11 * Math.sin(w), 2 + 0.9 * Math.sin(z * 0.31), -11 * Math.cos(w));
  for (const t of tuerme) {
    d.copy(ziel);
    if (t.auf.y < -0.3) d.y = -d.y;
    const hoch = t.schiff.s.kasten;
    d.z += (hoch[1] - 512) / 100; // das Ziel liegt vor dem Bug, egal wie lang das Schiff ist
    d.sub(t.gruppe.position).applyQuaternion(t.zurueck);
    const weit = dt * 0.55, folge = (hat, soll) => hat + Math.max(-weit, Math.min(weit, soll - hat));
    t.gier = folge(t.gier, Math.max(-0.7, Math.min(0.7, Math.atan2(-d.x, -d.z))));
    const feld = t.gier / 0.2618 + 3, links = Math.max(0, Math.min(5, Math.floor(feld))), frei = t.heben ? 0.05 + (Math.max(t.heben[links], t.heben[links + 1]) * Math.PI) / 180 : 0.05;
    t.nick = folge(t.nick, Math.max(frei, Math.min(0.5, Math.atan2(d.y, Math.hypot(d.x, d.z)))));
    const pixel = (t.radius / t.gruppe.getWorldPosition(V()).distanceTo(kamera.position)) * H * 2.7;
    if (t.formen.length > 1) { t.formen[0].g.visible = pixel > 34; t.formen[1].g.visible = pixel <= 34; }
    if (t.formen[0].buendel) { t.schwung += ((t.offen > 0 ? 1 : 0) - t.schwung) * (1 - Math.exp(-dt / (t.offen > 0 ? 0.16 : 0.7))); t.umlauf += (t.schwung * dt * Math.PI) / 3 / t.a.takt; }
    t.stoss *= Math.exp(-dt / 0.09);
    const stelleForm = () => { for (const f of t.formen) { if (!t.a.fest) { f.dreh.rotation.y = t.gier; f.rohr.rotation.x = t.nick; } if (f.buendel) f.buendel.rotation.z = t.umlauf; f.rohr.position.copy(f.rohrOrt); f.rohr.position.z += t.a.rueck * t.stoss; } };
    stelleForm();
    if (t.offen > 0) { t.naechster -= dt; while (t.offen > 0 && t.naechster <= 0) { t.offen--; t.naechster += t.a.takt; feuern(t); } stelleForm(); }
  }
  for (const s of Object.values(flotte)) {
    const k0 = s.kanonen;
    if (k0.offen > 0) { k0.naechster -= dt; while (k0.offen > 0 && k0.naechster <= 0) { k0.naechster += (s.m < 5 ? 0.26 : s.m < 20 ? 0.34 : 0.7) / s.s.kanonen.length; k0.offen--; kanone(s, s.s.kanonen[k0.lauf++ % s.s.kanonen.length]); } }
  }
  geschosse.schritt(dt);
  fliegeStarter(z);
  for (const l of blitze) l.kraft *= Math.exp(-dt / 0.045);
};

// Die vier hellsten Lampen in Kameranähe (Triebwerke, Hallen) brennen wirklich; mehr sieht man nicht, und jede kostet Rechenzeit
const plaetze = [0, 1, 2, 3].map(() => { const l = new T.PointLight(0xffffff, 0, 10, 2); szene.add(l); return l; });
const beleuchte = () => {
  for (const l of lampen) { l.wo = l.innen.localToWorld(l.ort.clone()); l.wert = l.stark / (l.wo.distanceToSquared(kamera.position) + l.weit ** 2 * 0.1); }
  lampen.sort((a, b) => b.wert - a.wert).slice(0, plaetze.length).forEach((l, i) => { const p = plaetze[i]; p.position.copy(l.wo); p.color.set(l.farbe); p.distance = l.weit; p.intensity = l.stark * (l.zuckt ? 1 + 0.12 * Math.sin(zeit * 31 + i) : 1); });
  for (const l of blitze) l.intensity = l.kraft;
};

// ---- Ausgabe mit Schrift
const blatt = document.createElement('canvas');
blatt.width = B;
blatt.height = H;
document.body.append(blatt);
const c = blatt.getContext('2d');
const schrift = () => {
  const n = NAMEN.find(([a, b]) => zeit >= a - 0.1 && zeit <= b + 0.7);
  const dunkel = Math.max(1 - glatt(0, 1.4, zeit), glatt(DAUER - 1.8, DAUER - 0.2, zeit)), g = c.createRadialGradient(B / 2, H / 2, H * 0.55, B / 2, H / 2, B * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.42)');
  c.fillStyle = g;
  c.fillRect(0, 0, B, H);
  if (n) {
    const s = SCHIFFE[n[2]] ?? { name: 'Die Split-Flotte', art: 'Elf Schiffe', meter: 'vom Aufklärer bis zum Träger' }, a = glatt(n[0], n[0] + 0.7, zeit) * (1 - glatt(n[1], n[1] + 0.6, zeit)), e = B / 1920, x = 96 * e - 22 * e * (1 - glatt(n[0], n[0] + 0.9, zeit)), y = H - 96 * e;
    c.globalAlpha = a;
    c.shadowColor = 'rgba(0,0,0,.8)';
    c.shadowBlur = 14 * e;
    c.fillStyle = '#ff6a2a';
    c.fillRect(x, y - 66 * e, 5 * e, 76 * e);
    c.fillStyle = '#eef5f4';
    c.font = `600 ${54 * e}px "Chakra Petch"`;
    c.fillText(s.name, x + 24 * e, y - 22 * e);
    c.fillStyle = '#b9cccd';
    c.font = `500 ${27 * e}px Barlow`;
    c.fillText(`${s.art} · ${s.meter}`, x + 25 * e, y + 10 * e);
    c.globalAlpha = 1;
    c.shadowBlur = 0;
  }
  if (dunkel > 0) { c.fillStyle = `rgba(0,0,0,${dunkel})`; c.fillRect(0, 0, B, H); }
};
let fernSchatten = false;
window.bild = (nr, nurLauf = false) => {
  while (schritt < nr + 1) weiter();
  if (nurLauf) return null;
  leuchten.strength = 0.12 - 0.07 * glatt(117.3, 120, zeit); // wenn alle feuern, soll der Schein die Schiffe nicht verhüllen
  const k = kameraBei(zeit), vor = kameraBei(zeit - 0.5 / BPS), ab = V(...k.ort), zu = V(...k.ziel);
  const setze = (q) => { kamera.position.set(...q.ort); kamera.fov = q.fov; kamera.lookAt(...q.ziel); kamera.rotateZ((-q.roll * Math.PI) / 180); kamera.near = 0.3; kamera.updateProjectionMatrix(); kamera.updateMatrixWorld(); };
  setze(vor);
  wischen.uniforms.vorher.value.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse);
  setze(k);
  wischen.uniforms.welt.value.copy(kamera.matrixWorld);
  wischen.uniforms.nf.value.set(kamera.near, kamera.far);
  wischen.uniforms.halb.value.set(Math.tan((k.fov * Math.PI) / 360) * kamera.aspect, Math.tan((k.fov * Math.PI) / 360));
  const fahrt = ab.clone().sub(V(...vor.ort)); // Weg während der Belichtung
  for (const { m, wind } of STAUB) { m.uniforms.kam.value.copy(ab); m.uniforms.wind.value = wind * zeit; m.uniforms.strich.value.set(0, 0, (wind * 0.5) / BPS).sub(fahrt); }
  for (const m of strahlen) m.uniforms.z.value = zeit;
  const weit = ab.distanceTo(zu);
  stelle(sonne, zu.clone().lerp(ab, 0.15), Math.max(22, Math.min(2400, weit * 1.5)));
  beleuchte();
  if (!fernSchatten) { stelle(weite, V(0, 0, 2300), 3000); weite.shadow.needsUpdate = true; fernSchatten = true; weite.shadow.autoUpdate = false; }
  kette.render();
  c.drawImage(r.domElement, 0, 0);
  schrift();
  if (r.getContext().isContextLost()) throw new Error('Grafikspeicher verloren'); // sonst entstünden schwarze Bilder, ohne dass es jemand merkt
  return blatt.toDataURL('image/jpeg', +(frage.get('guete') ?? 0.95));
};
window.ereignisse = ereignisse;
window.tuerme = tuerme;
window.fertig = (async () => {
  await Promise.all(['600 54px "Chakra Petch"', '500 27px Barlow'].map((f) => document.fonts.load(f)));
  const nur = frage.get('nur')?.split(',');
  await Promise.all(Object.entries(FLOTTE).filter(([n]) => !nur || nur.includes(n)).map(([n, f]) => baue(n, f)));
  // Die Modelle kommen in wechselnder Reihenfolge an. Ohne feste Reihenfolge verteilt jeder Abschnitt die Zufallszahlen anders, und an den Grenzen springt das Bild
  for (const n of Object.keys(FLOTTE)) if (flotte[n]) { const e = flotte[n]; delete flotte[n]; flotte[n] = e; }
  tuerme.sort((x, y) => x.schiff.phase - y.schiff.phase || x.nr - y.nr);
  if (!nur || nur.includes('raptor')) await baueStarter();
  if (nur) for (const n of Object.keys(flotte)) if (!nur.includes(n)) delete flotte[n];
  return { umgekehrt, tuerme: tuerme.length, bilder: bedarf };
})();
