// Oberflächen der Halle: kachelnde Bilder plus eingerechnetes Licht (Lichtkarte). Echte Lampen wirken hier nicht –
// das Licht samt Schatten und Abstrahlung steckt schon in der Karte; dazu kommen Spiegelungen aus dem Rundumbild der Halle.
import { AdditiveBlending, Color, DoubleSide, MeshStandardMaterial, ShaderChunk, ShaderMaterial, Vector2, Vector3, type Texture } from 'three';

/** gemeinsame Werte aller Stoffe, je Bild gesetzt */
export const WERTE = {
  zeit: { value: 0 },
  /** Helligkeit der Leuchtkörper: im Bild gedämpft, beim Aufnehmen der Umgebung volle Kraft */
  leucht: { value: 0.3 },
  spiegel: { value: null as Texture | null },
  aufl: { value: new Vector2(1, 1) },
  /** im Spiegelbild selbst keine weitere Spiegelung */
  spiegelnd: { value: 0 },
};
/** Großes Dock: Maßstab (m je Längeneinheit) und Höhe des Liegeplatzes, Richtung zur Sonne; loese: was näher an der Kamera ist, löst sich auf, damit keine Kralle den Blick verstellt */
export const DOCKWERTE = { dockG: { value: 12.5 }, dockH: { value: 720 }, sonne: { value: new Vector3(0.127, 0.406, -0.904) }, loese: { value: 0 }, zeit: WERTE.zeit, leucht: WERTE.leucht };
/** Dunst wie in scripts/modelle/hangar/dunst.py: am Boden dichter, zur Ausfahrt hin heller */
const DUNST_DOCK = `uniform float dockG, dockH, loese; uniform vec3 sonne;
vec3 dunst(vec3 c, vec3 p) { vec3 d = p - cameraPosition; float w = max(length(d), 1e-4), m = min(w * dockG, 9000.0), tief = clamp((500.0 - dockH - (p.y - 5.4) * dockG) / 1400.0, 0.0, 1.6), s = max(dot(d / w, sonne), 0.0);
  return mix(c, vec3(0.020, 0.078, 0.100) + pow(s, 6.0) * vec3(0.30, 0.23, 0.15) + s * s * vec3(0.035, 0.060, 0.060), 1.0 - exp(-max(m - 150.0, 0.0) / 16000.0 * (1.0 + 2.2 * tief))); }
void aufloesen(vec3 p) { float q = distance(p, cameraPosition) / max(loese, 1e-4); if (q < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > q * q * q) discard; }
`;
/** Was mit der Drehscheibe in den Schacht hinabfährt, versinkt im Dunkeln (im Spiegelbild steht alles auf dem Kopf, dort nicht; unter -21 hängen die Greifer der Plattform im Freien) */
const SCHACHT = 'if (spiegelnd > 0.5 && vWelt.y < 0.0 && vWelt.y > -21.0 && dot(vWelt.xz, vWelt.xz) < 370.0) outgoingLight *= smoothstep(-15.0, -1.0, vWelt.y);\n';

const LICHT_AUS = ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_(DIR|POINT|SPOT|RECT_AREA|HEMI)_LIGHTS > 0 \)[^\n]*/g, '#if 0').replace(/#if \( NUM_\w+_LIGHTS > 0 \) && defined\([^\n]*/g, '#if 0');

export interface StoffArt { farbe: Texture; relief: Texture; karte: Texture; metall: number; rau?: number; boden?: boolean; faerben?: number; dunkel?: number; tiefe?: number; /** unter freiem Himmel (Plattform): Spiegelung ohne Bezug auf Hallenwände */ offen?: boolean; /** Teil des großen Docks: in wechselndem Maßstab, mit Dunst nach Metern */ dock?: boolean }

export function gebacken(a: StoffArt): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map: a.farbe, normalMap: a.relief, lightMap: a.karte, metalness: a.metall, roughness: a.rau ?? 1, vertexColors: true });
  a.karte.channel = 1;
  m.normalScale.setScalar(a.tiefe ?? 1);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, WERTE, a.dock ? DOCKWERTE : {}, { faerben: { value: a.faerben ?? 0 }, dunkel: { value: a.dunkel ?? 1 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWelt;').replace('#include <project_vertex>', '#include <project_vertex>\nvWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWelt; uniform float faerben, dunkel, spiegelnd; uniform sampler2D spiegel; uniform vec2 aufl;${a.dock ? `\n${DUNST_DOCK}` : ''}`)
      .replace('#include <color_fragment>', `${a.dock ? 'aufloesen(vWelt);' : ''}
        float hell = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(min(hell * faerben, 1.0)), step(0.001, faerben)) * vColor.rgb * 2.0 * dunkel;`)
      .replace('#include <roughnessmap_fragment>', `
        vec3 relief = texture2D(normalMap, vNormalMapUv).xyz;
        float roughnessFactor = clamp(roughness * relief.z, 0.08, 1.0);`)
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN = vec3((relief.xy * 2.0 - 1.0) * normalScale, 0.0); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy)));
        vec3 flach = normal; normal = normalize(tbn * mapN);`)
      .replace('#include <lights_fragment_begin>', LICHT_AUS)
      .replace('#include <lights_fragment_maps>', `
        vec4 lmt = texture2D(lightMap, vLightMapUv); vec3 li = lmt.rgb * lmt.rgb * 8.0;
        // Relief im eingerechneten Licht: Hauptrichtung schräg aus der Hallenmitte von oben
        vec3 zurMitte = normalize((viewMatrix * vec4(normalize(${a.dock ? 'vec3(-vWelt.x * 0.5, 6.0 + abs(vWelt.x) * 0.4, -vWelt.z * 0.3 - 4.0)' : `vec3(-vWelt.x * 0.8, 30.0 - vWelt.y, ${a.offen ? '-vWelt.z * 0.6' : '3.0'})`}), 0.0)).xyz);
        float gewicht = clamp(1.0 + 1.15 * (dot(normal, zurMitte) - dot(flach, zurMitte)), 0.25, 2.2);
        ${a.offen && !a.dock ? `// Außenwand unter dem Ring: Widerschein der Dockstadt von unten und von der Ausfahrt, damit man Platten und Rippen erkennt
        if (dot(vWelt.xz, vWelt.xz) > 372.0 || vWelt.y < -21.0) { vec3 na = inverseTransformDirection(flach, viewMatrix);
          li += (1.0 - smoothstep(-3.5, 0.5, vWelt.y)) * (vec3(0.105, 0.115, 0.115) + vec3(0.11, 0.21, 0.25) * max(dot(na, vec3(0.34, 0.1, -0.935)), 0.0) + vec3(0.24, 0.15, 0.08) * max(-na.y, 0.0) + vec3(0.21, 0.15, 0.10) * max(dot(na, vec3(-0.3, 0.0, 0.954)), 0.0)); }` : ''}
        irradiance += li * PI * gewicht;
        // Spiegelung: Rundumbild auf die Hallenwände bezogen (Quader), im Dunkeln gedämpft
        vec3 blick = normalize(vWelt - cameraPosition), nw = inverseTransformDirection(normal, viewMatrix), r = reflect(blick, nw);
        r = normalize(mix(r, nw, material.roughness * material.roughness));
        ${a.offen ? 'vec3 rb = vWelt * 0.02 + r;' : `vec3 a1 = (vec3(40.0, 50.0, 58.0) - vWelt) / r, a2 = (vec3(-40.0, 0.0, -56.0) - vWelt) / r, am = max(a1, a2);
        vec3 rb = vWelt + r * max(0.0, min(min(am.x, am.y), am.z)) - vec3(0.0, 9.0, 0.0);`}
        vec3 glanz = textureCubeUV(envMap, rb, material.roughness).rgb;
        float lum = dot(li, vec3(0.3, 0.5, 0.2));
        glanz *= clamp(lum * 2.2 + 0.12, 0.0, 1.0);
        ${a.boden ? `
        if (spiegelnd > 0.5) {
          vec2 su = gl_FragCoord.xy / aufl + (normal - flach).xy * 0.055;
          float stufe = material.roughness * 7.5; vec2 w = exp2(stufe) * 0.75 / vec2(textureSize(spiegel, 0));
          vec3 sp = (textureLod(spiegel, su + vec2(w.x, w.y * 0.4), stufe).rgb + textureLod(spiegel, su + vec2(-w.x, w.y), stufe).rgb + textureLod(spiegel, su + vec2(w.x * 0.3, -w.y), stufe).rgb + textureLod(spiegel, su - vec2(w.x * 0.6, w.y * 0.5), stufe).rgb) * 0.25;
          float f = pow(1.0 - clamp(dot(-blick, nw), 0.0, 1.0), 4.0);
          sp /= 1.0 + 0.55 * max(sp.r, max(sp.g, sp.b)); // Lampen spiegeln sich im nassen Metall, ohne den Boden zu überstrahlen
          glanz = mix(glanz * 0.3, sp, 0.92) * (1.6 + 3.0 * f);
        }` : ''}
        radiance += glanz;`)
      .replace('#include <opaque_fragment>', (a.dock ? 'outgoingLight = dunst(outgoingLight, vWelt);\n' : SCHACHT) + '#include <opaque_fragment>');
  };
  if (a.dock) m.fog = false;
  m.customProgramCacheKey = () => `halle-${a.boden ? 1 : 0}${a.offen ? 1 : 0}${a.dock ? 1 : 0}`;
  return m;
}

/**
 * Bemalter Rumpf. Aus der Nähe (unter 14 m) kommt eine feine Oberfläche dazu – Walzspuren, Kratzer, kleine Dellen –,
 * von drei Seiten aufgelegt, damit sie überall passt. So bleibt der Rumpf auch eine Armlänge vor der Kamera scharf.
 * mass: wie viel feiner die Spuren werden (M-Schiffe stehen verkleinert da, ihre Kratzer müssen mitschrumpfen); schacht: steht auf einer Scheibe, die hinabfährt
 */
export function schiffsstoff(farbe: Texture, normal: Texture, orm: Texture, licht: Texture, fein: Texture, mass = 1, schacht = true): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map: farbe, normalMap: normal, aoMap: orm, roughnessMap: orm, metalnessMap: orm, metalness: 1, roughness: 1, emissive: new Color(1, 1, 1), emissiveMap: licht, emissiveIntensity: 2.2, side: DoubleSide });
  orm.channel = 0; m.aoMapIntensity = 0.9;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { zeit: WERTE.zeit, spiegelnd: WERTE.spiegelnd, fein: { value: fein }, feinMass: { value: mass } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWelt, vOrt, vOrtN;').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvWelt = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif\nvOrt = transformed; vOrtN = objectNormal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWelt, vOrt, vOrtN; uniform mat4 modelMatrix; uniform sampler2D fein; uniform float spiegelnd, feinMass;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float nahe = spiegelnd * (1.0 - smoothstep(4.0, 15.0, vViewPosition.z));
        if (nahe > 0.002) {
          vec3 g = pow(abs(normalize(vOrtN + 1e-4)), vec3(4.0)); g /= g.x + g.y + g.z; vec3 q = vOrt * 0.42 * feinMass, q2 = vOrt.yzx * 2.3 * feinMass + 0.37;
          vec3 fx = texture2D(fein, q.yz).xyz, fy = texture2D(fein, q.xz).xyz, fz = texture2D(fein, q.xy).xyz, gx = texture2D(fein, q2.xy).xyz, gy = texture2D(fein, q2.yz).xyz, gz = texture2D(fein, q2.xz).xyz;
          vec2 ex = (fx.xy + gx.xy * 0.7) * 2.0 - 1.7, ey = (fy.xy + gy.xy * 0.7) * 2.0 - 1.7, ez = (fz.xy + gz.xy * 0.7) * 2.0 - 1.7;
          vec3 hub = g.x * vec3(0.0, ex) + g.y * vec3(ey.x, 0.0, ey.y) + g.z * vec3(ez, 0.0);
          normal = normalize(normal + nahe * 0.55 * (viewMatrix * modelMatrix * vec4(hub, 0.0)).xyz * faceDirection);
          float rauh = dot(g, vec3(fx.z + gx.z, fy.z + gy.z, fz.z + gz.z)) * 0.5; roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.5 + rauh, nahe), 0.08, 1.0);
          vec3 grob = texture2D(map, vMapUv, 2.5).rgb; diffuseColor.rgb = max(vec3(0.0), diffuseColor.rgb + (diffuseColor.rgb - grob) * 0.55 * nahe) * mix(1.0, 0.45 + rauh * 0.95, nahe); // Kanten der Bemalung nachschärfen, Abrieb
        }`)
      .replace('#include <opaque_fragment>', (schacht ? SCHACHT : '') + '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `schiff-fein${schacht ? '' : '-dock'}`;
  return m;
}

/** Wand des Schachts unter der Drehscheibe: Platten, Führungsschienen, umlaufende Lichtringe; nach unten wird es dunkel */
export const schachtwand = () => new ShaderMaterial({
  uniforms: WERTE, side: DoubleSide,
  vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP; uniform float leucht;
  float fuge(float x, float b) { float f = abs(fract(x) - 0.5) * 2.0, w = fwidth(x) * 2.0; return smoothstep(1.0 - b - w, 1.0 - b + w, f); }
  void main() { float a = atan(vP.y, vP.x) / 6.28318, t = -vP.z, ring = mod(t, 3.6) - 1.8, schiene = fuge(a * 12.0, 0.10);
    float platte = fract(sin(dot(vec2(floor(a * 48.0), floor(t / 1.8 + 0.5)), vec2(12.9, 78.2))) * 43758.5);
    vec3 c = vec3(0.10, 0.075, 0.06) * (0.6 + 0.6 * platte) * (1.0 - 0.7 * max(fuge(a * 48.0, 0.05), fuge(t / 1.8, 0.05))) * mix(1.0, 1.9, schiene);
    vec3 amber = vec3(1.0, 0.44, 0.10); float b = 1.0 - smoothstep(0.07, 0.07 + fwidth(t) * 1.5, abs(ring));
    vec3 aus = c * amber * (2.6 / (1.0 + 2.2 * ring * ring)) + c * vec3(1.0, 0.84, 0.66) * 2.5 * exp(-t * 0.5) + amber * 9.0 * b * (1.0 - schiene) * leucht / 0.3;
    gl_FragColor = vec4(aus * smoothstep(17.5, 3.0, t), 1.0); }`,
});

/** Leuchtkörper: Farbe und Kraft stehen in den Ecken */
export const leuchten = () => new ShaderMaterial({
  uniforms: WERTE, vertexColors: true,
  vertexShader: 'varying vec3 vF; void main() { vF = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec3 vF; uniform float leucht; void main() { gl_FragColor = vec4(vF * leucht, 1.0); }',
});

const WELT = `varying vec3 vW; varying vec2 vU; void main() { vU = uv; vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
  vec4 w = modelMatrix * p; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Leuchtkörper im großen Dock: im Dunst, und der Hochofen in der Rückwand flackert (dort ist es hinten und rötlich) */
export const dockleuchten = () => new ShaderMaterial({
  uniforms: { ...DOCKWERTE }, vertexColors: true,
  vertexShader: 'varying vec3 vF, vW; varying float vO; void main() { vF = color; vO = position.y < -4540.0 && color.b < color.r * 0.16 ? position.z : -1.0; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying vec3 vF, vW; varying float vO; uniform float zeit, leucht; ${DUNST_DOCK}
  void main() { aufloesen(vW); vec3 c = vF * leucht; if (vO >= 0.0) c *= 0.85 + 0.22 * sin(zeit * 1.7 - vO * 0.011) * sin(zeit * 0.63 + vO * 0.004) + 0.10 * sin(zeit * 5.1 - vO * 0.03); gl_FragColor = vec4(dunst(c, vW), 1.0); }`,
});
/** Schiffe, die gerade nur daliegen: leichte Form mit fertig gerechnetem Licht */
export const dockschiff = (bild: Texture) => new ShaderMaterial({
  uniforms: { ...DOCKWERTE, bild: { value: bild } }, side: DoubleSide, vertexShader: WELT,
  fragmentShader: `varying vec3 vW; varying vec2 vU; uniform sampler2D bild; ${DUNST_DOCK}
  void main() { aufloesen(vW); vec3 c = texture2D(bild, vU).rgb; gl_FragColor = vec4(dunst(c * c * 8.0, vW), 1.0); }`,
});
/** Himmel vor der Ausfahrt (Wurzel aus Helligkeit / 6) */
export const dockhimmel = (bild: Texture) => new ShaderMaterial({
  uniforms: { bild: { value: bild } }, side: DoubleSide, depthWrite: false, vertexShader: WELT,
  fragmentShader: 'varying vec2 vU; uniform sampler2D bild; void main() { vec3 c = texture2D(bild, vU).rgb; gl_FragColor = vec4(c * c * 6.0, 1.0); }',
});

const RAUSCH = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float wolken(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * rausch(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;

/** Glut hinter dem Schmiedetor: aufsteigende Hitze */
export const glut = () => new ShaderMaterial({
  uniforms: WERTE, side: DoubleSide,
  vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP; uniform float zeit, leucht; ${RAUSCH}
  void main() { float h = vP.z / 19.0, w = wolken(vec2(vP.x * 0.35, vP.z * 0.22 - zeit * 0.55)); float k = clamp(1.15 - h * 1.1 + (w - 0.5) * 0.9, 0.0, 1.5);
    gl_FragColor = vec4(mix(vec3(0.10, 0.012, 0.003), vec3(1.0, 0.34, 0.06), k) * k * 14.0 * leucht, 1.0); }`,
});

/**
 * Dock rund um die Plattform: scharfes Bild je Drittel; über und unter dem Streifen übernimmt das kleine Rundumbild.
 * unten, oben: Ränder des Streifens (Grad), die Ecken tragen Höhe und Lage
 */
export const rundblick = (bild: Texture, rund: Texture, unten: number, oben: number) => new ShaderMaterial({
  uniforms: { bild: { value: bild }, rund: { value: rund }, rand: { value: new Vector2(unten, oben) } }, side: DoubleSide, depthWrite: false,
  vertexShader: 'varying vec3 vU; attribute float hoehe; attribute vec2 uv1; varying vec2 vR; void main() { vU = vec3(uv, hoehe); vR = uv1; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vU; varying vec2 vR; uniform sampler2D bild, rund; uniform vec2 rand;
  void main() { vec3 a = texture2D(rund, vR).rgb; float k = smoothstep(rand.x, rand.x + 5.0, vU.z) * (1.0 - smoothstep(rand.y - 5.0, rand.y, vU.z));
    vec3 c = k > 0.0 ? mix(a, textureLod(bild, clamp(vU.xy, 0.0005, 0.9995), 0.0).rgb, k) : a; c *= c * 6.0; float m = max(max(c.r, c.g), c.b); c *= (m < 0.8 ? m : m < 3.0 ? 0.8 + (m - 0.8) * 0.4 : 1.68 + (m - 3.0) * 1.44) / max(m, 1e-4); // sonnenbeschienene Felsen zurücknehmen, Lampen nicht: das Schiff soll das Hellste sein
    gl_FragColor = vec4(c, 1.0); }`,
});

/** Blick aus dem Tor: gerechnetes Bild des großen Docks (Wurzel aus Helligkeit / 6) */
export const ausblick = (bild: Texture) => new ShaderMaterial({
  uniforms: { bild: { value: bild }, zeit: WERTE.zeit }, side: DoubleSide, depthWrite: false,
  vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec2 vU; uniform sampler2D bild; void main() { vec3 c = texture2D(bild, vU).rgb; gl_FragColor = vec4(c * c * 6.0, 1.0); }',
});

/**
 * Lichtkegel unter den Deckenlampen: hell an der Lampe, weich am Rand, Staub zieht hindurch.
 * max(vT, 0): Beim Kantenglätten rechnen Telefone am Rand knapp über die Fläche hinaus; pow() aus einer negativen Zahl ist
 * ungültig und leuchtete als heller Ring auf dem Boden.
 */
export const kegel = () => new ShaderMaterial({
  uniforms: WERTE, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
  vertexShader: 'varying vec3 vN, vB, vW; varying float vT, vD; void main() { vT = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; vN = normalize(normalMatrix * normal); vB = normalize(-p.xyz); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec3 vN, vB, vW; varying float vT, vD; uniform float zeit; ${RAUSCH}
  void main() { float k = pow(abs(dot(normalize(vN), normalize(vB))), 2.2); float s = 0.65 + 0.7 * wolken(vec2(vW.x * 0.10 + vW.z * 0.13, vW.y * 0.09 - zeit * 0.05)); gl_FragColor = vec4(vec3(1.0, 0.80, 0.58) * k * s * pow(max(vT, 0.0), 1.6) * smoothstep(6.0, 34.0, vD) * 0.058, 1.0); }`,
});

/** Schwebeteilchen, Dampf, Funken und ferner Verkehr: alles rechnet die Grafikkarte aus Startwert und Zeit */
/** Triebwerksglut der Jägerstaffel im Dock: ein heller Punkt je Düse, knapp 3 m groß */
export const gluehen = () => new ShaderMaterial({
  uniforms: { ...WERTE, px: { value: 1 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
  vertexShader: 'uniform float px; void main() { vec4 q = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = clamp(2.7 * length(modelViewMatrix[0].xyz) * px / max(0.1, -q.z), 2.0, 300.0); }',
  fragmentShader: 'void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q); if (d > 1.0) discard; float k = pow(1.0 - d, 2.0); gl_FragColor = vec4(mix(vec3(1.0, 0.30, 0.06), vec3(1.0, 0.82, 0.55), k) * k * 5.0, 1.0); }',
});

/** gr: wie groß die Teilchen und ihre Wege sind (1 = Meter in der Jägerbucht) */
export const punkte = (art: 'staub' | 'dampf' | 'funken' | 'verkehr' | 'strasse' | 'drohne', gr = 1) => new ShaderMaterial({
  uniforms: { ...WERTE, px: { value: 1 }, gr: { value: gr } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
  defines: { [art.toUpperCase()]: 1 },
  vertexShader: `attribute vec4 zufall; attribute vec3 ziel; uniform float zeit, px, gr; varying vec4 vF; varying float vZ;
  void main() { vec3 p = position; float g = 1.0, t = zeit; vZ = zufall.x;
  #ifdef STAUB
    p = mod(p + vec3(sin(t * 0.07 + zufall.x * 40.0) * 1.5 + t * 0.10 * (zufall.y - 0.5), t * 0.12 * (zufall.z - 0.35), t * 0.16 * (zufall.w - 0.4)) + vec3(28.0, 0.0, 44.0), vec3(56.0, 27.0, 92.0)) - vec3(28.0, 0.0, 44.0);
    float licht = 0.25 + 1.2 * smoothstep(5.0, 24.0, p.y); g = 0.05 + 0.05 * zufall.w; vF = vec4(mix(vec3(1.0, 0.72, 0.45), vec3(0.45, 0.85, 1.0), smoothstep(5.0, -40.0, p.z)) * licht * 0.55, 1.0);
  #endif
  #ifdef DAMPF
    float a = fract(t * (0.10 + 0.05 * zufall.y) + zufall.x); p += gr * vec3((zufall.y - 0.5) * 2.4 * a + sin(t * 0.4 + zufall.z * 9.0) * a, a * 6.5, (zufall.w - 0.5) * 2.6 * a); g = 1.2 + 4.2 * a; vF = vec4(vec3(0.75, 0.62, 0.50) * 0.055 * smoothstep(0.0, 0.12, a) * pow(1.0 - a, 1.5), 1.0);
  #endif
  #ifdef FUNKEN
    float takt = fract(t * 0.115 + 0.35), an = step(takt, 0.34) * step(0.35, fract(sin(floor(t * 9.0) * 12.9) * 43758.5)); float a = fract(t * 1.3 + zufall.x), l = a * (0.5 + 0.5 * zufall.w);
    vec3 v = vec3((zufall.y - 0.5) * 5.5, 2.0 + 4.0 * zufall.z, (fract(zufall.x * 7.0) - 0.5) * 5.5); p += gr * (v * l - vec3(0.0, 5.2 * l * l, 0.0)); p.y = max(p.y, 0.05); g = 0.055; vF = vec4(mix(vec3(6.0, 4.4, 2.6), vec3(2.4, 0.5, 0.06), a) * (1.0 - a) * an, 1.0);
    if (zufall.x < 0.02) { p = position; g = 2.6; vF = vec4(vec3(1.3, 1.9, 3.2) * an * (0.4 + 0.6 * fract(sin(floor(t * 27.0)) * 999.0)), 1.0); }
  #endif
  #ifdef VERKEHR
    float a = fract(t * (0.004 + 0.007 * zufall.y) + zufall.x); p = mix(position, ziel, a); p.y += sin(a * 9.0 + zufall.z * 6.0) * 6.0; g = 1.9; float b = zufall.w < 0.45 ? 1.0 : step(0.82, fract(t * 0.7 + zufall.z)) * 1.6; vF = vec4((zufall.w < 0.45 ? vec3(1.0, 0.72, 0.42) : zufall.w < 0.75 ? vec3(1.0, 0.10, 0.05) : vec3(0.4, 0.9, 1.0)) * 2.4 * b * smoothstep(0.0, 0.05, a) * smoothstep(1.0, 0.95, a), 1.0);
  #endif
  #ifdef STRASSE
    float a = fract(t * (0.010 + 0.006 * zufall.y) + zufall.x); p = mix(position, ziel, a); g = 0.42; vF = vec4((zufall.w < 0.5 ? vec3(1.0, 0.86, 0.66) : vec3(1.0, 0.16, 0.06)) * 3.0 * smoothstep(0.0, 0.03, a) * smoothstep(1.0, 0.97, a), 1.0);
  #endif
  #ifdef DROHNE
    // Arbeitsdrohnen: ziehen gemächlich ihre Runde um den Rumpf (ziel: Halbmesser quer und längs, Auf und Ab), bleiben stehen, leuchten und blinken
    float w = t * (0.05 + 0.05 * zufall.y) * (zufall.z < 0.5 ? -1.0 : 1.0) + zufall.x * 6.2832; w += 0.35 * sin(w * 5.0); p += vec3(sin(w) * ziel.x, sin(w * 2.0 + zufall.w * 6.0) * ziel.y, cos(w) * ziel.z); g = 0.34;
    vF = vec4(zufall.w < 0.7 ? vec3(1.0, 0.88, 0.70) * 2.6 : vec3(1.0, 0.12, 0.06) * 4.0 * step(0.75, fract(t * 0.8 + zufall.x * 5.0)), 1.0);
  #endif
    g *= gr * length(modelViewMatrix[0].xyz); vec4 q = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; float gross = 700.0;
  #if defined(VERKEHR) || defined(DROHNE) || defined(STRASSE)
    gross = px * 0.014; // dicht vor der Kamera bleiben Lampen Lampen
  #endif
    gl_PointSize = clamp(g * px / max(0.5, -q.z), 1.0, gross);
  #ifdef STAUB
    float punkt = g * px / max(0.5, -q.z); vF.rgb *= min(1.0, punkt * punkt) * smoothstep(78.0, 34.0, -q.z); // von weitem verschwindet der Staub, statt als Flimmern zu stehen
  #endif
  }`,
  fragmentShader: `varying vec4 vF; varying float vZ; uniform float zeit; ${RAUSCH}
  void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q); if (d > 1.0) discard; float k = pow(1.0 - d, 2.0);
  #ifdef DAMPF
    k *= 0.3 + 1.2 * wolken(q * 1.6 + vZ * 30.0 + vec2(0.0, zeit * 0.25));
  #endif
    gl_FragColor = vec4(vF.rgb * k, 1.0); }`,
});

export const DUNST = new Color(0.020, 0.032, 0.038);
