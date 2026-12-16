// Sonnenlicht für Bilder der Sektorkarte (Stationsmodule, Kerne, Schiffe), vorberechnet: je Bild, Lichtrichtung
// (16 Stufen) und Sonne einmal auf der Grafikkarte gerechnet und als fertiges Bild zwischengespeichert. Beim Zeichnen
// wird nur noch das passende Bild genommen – kein Zusatzaufwand je Bild (die frühere Fassung mit Maske je Bild hat
// die Bildrate eingebrochen: zweites Zeichnen jedes Bilds plus Übertragung einer bildschirmgroßen Fläche).

const FS = `#version 300 es
precision highp float;
uniform sampler2D uImg;
uniform vec2 uSize;
uniform vec2 uDir;   // Richtung zur Sonne im Bild (y nach unten)
uniform vec3 uCol;
uniform float uK;
uniform float uLod;  // Mip-Stufe für die grobe Form (bezogen auf die Ausgabegröße)
uniform float uBase; // Mip-Stufe der Quelle, die der Ausgabegröße entspricht
out vec4 o;
float lum(vec4 c) { return c.a > 0.0 ? dot(c.rgb / c.a, vec3(0.3, 0.55, 0.15)) * c.a : 0.0; }
void main() {
  vec2 uv = vec2(gl_FragCoord.x / uSize.x, 1.0 - gl_FragCoord.y / uSize.y);
  vec4 c = textureLod(uImg, uv, uBase);
  if (c.a < 0.004) { o = vec4(0.0); return; }
  vec2 tx = 1.0 / uSize;
  // mittlere Form (Platten, Aufbauten) – nicht pixelfein, sonst flimmert es beim Verkleinern
  float fl = max(0.0, uLod - 2.2), f = exp2(fl);
  float hx = lum(textureLod(uImg, uv + vec2(tx.x * f, 0.0), fl + uBase)) - lum(textureLod(uImg, uv - vec2(tx.x * f, 0.0), fl + uBase));
  float hy = lum(textureLod(uImg, uv + vec2(0.0, tx.y * f), fl + uBase)) - lum(textureLod(uImg, uv - vec2(0.0, tx.y * f), fl + uBase));
  float g = exp2(uLod);
  float gx = textureLod(uImg, uv + vec2(tx.x * g, 0.0), uLod + uBase).a - textureLod(uImg, uv - vec2(tx.x * g, 0.0), uLod + uBase).a;
  float gy = textureLod(uImg, uv + vec2(0.0, tx.y * g), uLod + uBase).a - textureLod(uImg, uv - vec2(0.0, tx.y * g), uLod + uBase).a;
  vec3 N = normalize(vec3(-(hx * 1.6 + gx * 1.6), -(hy * 1.6 + gy * 1.6), 1.0));
  vec3 L = normalize(vec3(uDir, 0.55));
  float diff = dot(N, L);
  vec3 alb = c.rgb / c.a;
  float l0 = dot(alb, vec3(0.3, 0.55, 0.15));
  vec4 bl = textureLod(uImg, uv, uLod - 2.0 + uBase);
  float blur = dot(bl.rgb, vec3(0.3, 0.55, 0.15)) / max(0.05, bl.a);
  float emis = smoothstep(0.12, 0.35, l0 - blur) * smoothstep(0.45, 0.8, l0);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(0.0, dot(N, H)), 18.0) * 0.3;
  vec3 lit = (alb * max(0.0, diff - 0.45) * 1.3 + vec3(spec) * smoothstep(0.2, 0.6, l0)) * uCol * uK;
  float shade = clamp((0.55 - diff) * 0.6, 0.0, 0.32) * uK * (1.0 - emis);
  vec3 glow = alb * emis * 0.5 * clamp(0.62 - diff, 0.0, 1.0) * 1.6;
  vec3 col = min(alb * (1.0 - shade) + lit + glow, vec3(1.0));
  o = vec4(col * c.a, c.a);
}`;
const VS = `#version 300 es
in vec2 aP;
void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;

/** Größte Kantenlänge der vorberechneten Bilder (Bildpunkte) */
const MAX_SIDE = 1024;
/** Obergrenze des Zwischenspeichers (Bildpunkte gesamt, ≈ 4 Byte je Punkt) */
const BUDGET = 48e6;
/** Höchstens so viele neue Berechnungen je Bild (der Rest kommt in den nächsten Bildern; bis dahin unbeleuchtet) */
const PER_FRAME = 3;
export const LIT_STEPS = 16;

type Src = HTMLCanvasElement | HTMLImageElement;
interface Baker { gl: WebGL2RenderingContext; canvas: HTMLCanvasElement; tex: WebGLTexture; u: Record<string, WebGLUniformLocation | null> }

let baker: Baker | null | undefined;
function getBaker(): Baker | null {
  if (baker !== undefined) return baker;
  baker = null;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sh = (t: number, src: string) => {
    const s = gl.createShader(t)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'Shader');
    return s;
  };
  try {
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, 'aP');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const u: Baker['u'] = {};
    for (const n of ['uImg', 'uSize', 'uDir', 'uCol', 'uK', 'uLod', 'uBase']) u[n] = gl.getUniformLocation(p, n);
    const tex = gl.createTexture()!;
    baker = { gl, canvas, tex, u };
  } catch { baker = null; }
  return baker;
}

const cache = new Map<Src, Map<string, HTMLCanvasElement>>();
/** Reihenfolge der Nutzung (für das Verdrängen) */
const order: { src: Src; key: string; px: number }[] = [];
let used = 0;
let frameBudget = PER_FRAME;

/** Zu Beginn jedes Kartenbilds aufrufen (verteilt die Berechnungen über mehrere Bilder) */
export function litFrame(): void { frameBudget = PER_FRAME; }

function bake(src: Src, dir: number, sun: SunLight, side: number): HTMLCanvasElement | null {
  const b = getBaker();
  if (!b) return null;
  const w0 = src instanceof HTMLImageElement ? src.naturalWidth : src.width, h0 = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  if (!w0 || !h0) return null;
  const k = Math.min(1, side / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  const { gl, canvas, tex, u } = b;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const a = (dir / LIT_STEPS) * Math.PI * 2;
  gl.uniform1i(u.uImg ?? null, 0);
  gl.uniform2f(u.uSize ?? null, w, h);
  gl.uniform2f(u.uDir ?? null, Math.cos(a), Math.sin(a));
  gl.uniform3f(u.uCol ?? null, sun.color[0], sun.color[1], sun.color[2]);
  gl.uniform1f(u.uK ?? null, sun.k);
  // grobe Form auf etwa 1/40 der Bildgröße (Wölbung des ganzen Moduls)
  gl.uniform1f(u.uLod ?? null, Math.max(1, Math.log2(Math.max(w, h) / 40)));
  gl.uniform1f(u.uBase ?? null, Math.max(0, Math.log2(Math.max(w0, h0) / Math.max(w, h))));
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.getContext('2d')!.drawImage(canvas, 0, 0);
  return out;
}

export interface SunLight { color: [number, number, number]; k: number; key: string }

/**
 * Beleuchtete Fassung eines Bilds; angle: Richtung zur Sonne im Bild (Bogenmaß, y nach unten), px: angezeigte Größe
 * (Gerätepixel). Gibt das Original zurück,
 * solange die Fassung noch nicht berechnet ist (oder ohne WebGL 2)
 */
export function litSprite(src: Src, angle: number, sun: SunLight, px: number): Src {
  const dir = ((Math.round((angle / (Math.PI * 2)) * LIT_STEPS) % LIT_STEPS) + LIT_STEPS) % LIT_STEPS;
  // Größe passend zur Anzeige (Stufen 64 … 1024 Bildpunkte): das Bild wird beim Zeichnen kaum noch verkleinert
  const side = Math.min(MAX_SIDE, Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(1, px) * 1.25))));
  const key = `${sun.key}|${dir}|${side}`;
  let m = cache.get(src);
  const hit = m?.get(key);
  if (hit) return hit;
  if (frameBudget <= 0) return src;
  frameBudget--;
  const c = bake(src, dir, sun, side);
  if (!c) return src;
  if (!m) { m = new Map(); cache.set(src, m); }
  m.set(key, c);
  const area = c.width * c.height;
  order.push({ src, key, px: area });
  used += area;
  while (used > BUDGET && order.length > 1) {
    const o = order.shift()!;
    cache.get(o.src)?.delete(o.key);
    used -= o.px;
  }
  return c;
}
