// Kulisse und Geschosse, gemeinsam für die Drehseite und den Flottenfilm (../film): Nebelhimmel, Umgebungslicht, Abgasstrahlen, Schüsse.
import * as T from './drei.js';

export const RAUSCHEN = `
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<8;i++){s+=a*n(p);p=p*2.03+7.1;a*=.55;}return s*.9;}`;
const kugel = (vertex, fragment) => new T.Mesh(new T.SphereGeometry(100, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: vertex, fragmentShader: fragment }));
const richtung = 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// Himmel: einmal in einen Würfel gerechnet, danach nur noch ein Bild
export function himmelbild(r, groesse = 2048, sterne = true) {
  const s = new T.Scene();
  s.add(kugel(richtung, `varying vec3 v;${RAUSCHEN}
    void main(){vec3 d=normalize(v);vec3 w=vec3(fbm(d*2.+3.),fbm(d*2.+9.),fbm(d*2.+17.));
    float a=fbm(d*1.9+w*1.3),b=fbm(d*4.5+w*.7+20.);
    vec3 c=mix(vec3(.0015,.003,.006),vec3(.010,.062,.084),smoothstep(.42,.66,a));
    c=mix(c,vec3(.07,.23,.26),smoothstep(.6,.85,a));c=mix(c,vec3(.004,.006,.01),.8*smoothstep(.5,.72,b));
    vec3 g=d*150.;vec3 i=floor(g);float z=h(i+3.);vec3 m=i+.5+.5*(vec3(h(i+11.),h(i+23.),h(i+37.))-.5);
    c+=${sterne ? '1.' : '0.'}*step(.985,z)*smoothstep(.15,.0,length(g-m))*pow(h(i+51.),3.)*2.5;
    gl_FragColor=vec4(c,1.);}`));
  const ziel = new T.WebGLCubeRenderTarget(groesse, { type: T.HalfFloatType });
  new T.CubeCamera(0.1, 200, ziel).update(r, s);
  return ziel.texture;
}
// Umgebungslicht wie beim Rendern: oben kühl, unten warm
export function umgebung(r) {
  const s = new T.Scene();
  s.add(kugel(richtung, `varying vec3 v;void main(){float t=normalize(v).y*.5+.5;
    vec3 c=t<.52?mix(vec3(.05,.028,.02),vec3(.10,.12,.14),t/.52):mix(vec3(.10,.12,.14),vec3(.05,.105,.14),(t-.52)/.48);gl_FragColor=vec4(c*1.7,1.);}`));
  return new T.PMREMGenerator(r).fromScene(s, 0.02).texture;
}

// Abgasstrahl: zwei ineinanderliegende Kegel je Düse; gibt die neuen Farbstoffe zurück, deren z die Zeit ist. Am Rand rechnen Telefone mit t knapp
// über 1; ohne die Grenze wird daraus eine ungültige Zahl, und das Leuchten verteilt sie über das ganze Bild (alles schwarz).
export function zuende(gruppe, duesen, punkt, k0, sichtbar, blau) {
  const neu = [];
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
      neu.push(m);
    }
  }
  return neu;
}

// ---- Geschosse: alle zusammen in zwei Zeichenaufrufen, egal wie viele Türme feuern
const bolzen = new T.LatheGeometry([...Array(12)].map((_, i) => { const t = i / 11; return new T.Vector2(Math.max(Math.sin(Math.PI * t) ** 0.6, 0.02), t - 0.5); }), 12).rotateX(Math.PI / 2);
const ball = new T.SphereGeometry(1, 16, 12);
/**
 * Eigene Helligkeitskurve statt der von three.js (vor dem ersten Bild aufrufen). Die mitgelieferte „neutrale“ Kurve zieht von
 * jedem Bildpunkt seinen kleinsten Farbanteil ab. Fällt oranges Licht auf blaugrünen Nebel, wird er dadurch dunkler statt heller:
 * Rund um jede Flamme entsteht ein schwarzes Loch. Hier richtet sich der Abzug nach dem größten Anteil, also macht zusätzliches
 * Licht nie dunkler. Die Farbkraft kommt danach bei gleicher Helligkeit zurück, in hellen Stellen weniger, damit Flammen orange bleiben.
 */
export function lichtkurve(abzug = 0.62, farbkraft = 1.5, hell = 1.1) {
  const c = T.ShaderChunk.tonemapping_pars_fragment, teile = [/float x = min\( color\.r, min\( color\.g, color\.b \) \);/, /color -= offset;/];
  if (!teile.every((t) => t.test(c))) throw new Error('Helligkeitskurve von three.js nicht gefunden');
  T.ShaderChunk.tonemapping_pars_fragment = c.replace(teile[0], 'float x = max( color.r, max( color.g, color.b ) );').replace(teile[1], `color *= 1.0 - ${abzug.toFixed(3)} * offset / max( x, 1e-5 );
\tcolor = max( vec3( 0.0 ), mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, mix( ${farbkraft.toFixed(3)}, ${hell.toFixed(3)}, smoothstep( 0.12, 0.7, x ) ) ) );`);
}
const tuch = () => new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
const nachVorn = new T.Vector3(0, 0, 1), m4 = new T.Matrix4(), v3 = new T.Vector3(), q4 = new T.Quaternion(), achse = new T.Vector3(), ab = new T.Vector3();
export class Geschosse extends T.Group {
  constructor(platz = 5000) {
    super();
    this.fliegend = [];
    this.auge = null; // Ort der Kamera; gesetzt nur im Film
    this.formen = { bolzen: new T.InstancedMesh(bolzen, tuch(), platz), ball: new T.InstancedMesh(ball, tuch(), 400) };
    for (const f of Object.values(this.formen)) {
      f.instanceColor = new T.InstancedBufferAttribute(new Float32Array(f.instanceMatrix.count * 3), 3);
      f.instanceMatrix.setUsage(T.DynamicDrawUsage);
      f.instanceColor.setUsage(T.DynamicDrawUsage);
      f.frustumCulled = false;
      f.count = 0;
      this.add(f);
    }
  }
  // g: form, ort, dreh, mass [x, y, z], farbe, leben; dazu v (Geschwindigkeit), platzt (Farbe der Wolke am Ende), strahl, klein, waechst, rakete, auf
  los(g) { g.alter = 0; g.form ??= 'bolzen'; this.fliegend.push(g); }
  leeren() { this.fliegend.length = 0; this.schritt(0); }
  schritt(dt) {
    const n = { bolzen: 0, ball: 0 };
    for (let i = this.fliegend.length - 1; i >= 0; i--) {
      const g = this.fliegend[i];
      g.alter += dt;
      if (g.rakete) { // erst vom Rumpf weg, nach 0,45 s dreht sie nach vorn ein und wird schneller
        if (g.alter > 0.45) { const bremse = Math.min(1, dt * 3.2); g.v.x += (0.25 * g.auf.x - g.v.x) * bremse; g.v.y += (0.25 * g.auf.y - g.v.y) * bremse; g.v.z += (-g.rakete - g.v.z) * Math.min(1, dt * 2); }
        g.dreh.setFromUnitVectors(nachVorn, v3.copy(g.v).normalize());
      }
      if (g.v) g.ort.addScaledVector(g.v, dt);
      const rest = 1 - g.alter / g.leben;
      if (rest <= 0) {
        this.fliegend.splice(i, 1);
        if (g.platzt) this.los({ form: 'ball', ort: g.ort.clone(), dreh: new T.Quaternion(), mass: [0.01, 0.01, 0.01], farbe: g.platzt.map((c) => c * 1.6), leben: 0.22, waechst: g.wolke ?? 0.13 });
        continue;
      }
      const form = this.formen[g.form], nr = n[g.form];
      if (nr >= form.instanceMatrix.count) continue;
      n[g.form]++;
      const hell = g.strahl || g.klein || g.waechst ? rest : Math.min(1, rest * 4);
      const dick = g.v ? 1 + 0.3 * g.alter : 1; // mit der Entfernung etwas dicker, sonst verschwinden sie im Bildraster
      if (g.waechst) v3.setScalar(g.waechst * (1 - rest * rest)); else v3.set(g.mass[0] * dick, g.mass[1] * dick, g.mass[2]);
      if (this.auge && g.v) { // fliegt ein Schuss dicht an der Kamera vorbei, füllt er sonst für ein, zwei Bilder den halben Schirm
        const laengs = achse.copy(nachVorn).applyQuaternion(g.dreh), lage = ab.copy(this.auge).sub(g.ort), t = Math.max(-0.5, Math.min(0.5, lage.dot(laengs) / g.mass[2]));
        v3.multiplyScalar(Math.min(1, (0.018 * lage.addScaledVector(laengs, -t * g.mass[2]).length()) / v3.x));
      }
      form.setMatrixAt(nr, m4.compose(g.ort, g.dreh ?? q4, v3));
      form.instanceColor.setXYZ(nr, g.farbe[0] * hell, g.farbe[1] * hell, g.farbe[2] * hell);
    }
    for (const [name, form] of Object.entries(this.formen)) {
      form.count = n[name];
      form.visible = n[name] > 0;
      for (const a of [form.instanceMatrix, form.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n[name] * a.itemSize); a.needsUpdate = true; }
    }
  }
}
