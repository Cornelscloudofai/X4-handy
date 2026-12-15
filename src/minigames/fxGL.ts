/**
 * Teilchen der Kampfeinsätze in WebGL 2 (Explosionen, Feuerbälle, Rauch, Druckringe, Funken, Bröckchen, Glutpunkte).
 * Eine eigene Zeichenfläche über der 2D-Spielwelt; darüber liegt eine 2D-Fläche für Anzeigen und Tasten.
 *
 * Warum: In Canvas 2D legte jeder Feuerball und jede Rauchwolke je Bild einen eigenen Farbverlauf an und wechselte den
 * Mischmodus – bei Flak-Salven hunderte Male je Bild, was Safari (CoreGraphics, Prozessor) zum Ruckeln bringt. Hier
 * zeichnet ein einziger Aufruf alle Teilchen; jedes Teilchen ist ein Viereck, dessen Form der Shader berechnet.
 *
 * Leuchtende Teilchen werden aufaddiert: vormultipliziertes Licht mit Deckkraft 0 (der Browser legt die Ebene mit
 * „Quelle + Ziel × (1 − Deckkraft)“ auf die Spielwelt – das ist Aufaddieren). Deckende Teilchen (Rauch, Brocken) haben
 * ihre Deckkraft und überdecken.
 */
import type { Particle } from './common';

const KIND: Record<Particle['kind'], number> = { dot: 0, fire: 1, smoke: 2, ring: 3, spark: 4, chunk: 5 };
/** Gleitkommazahlen je Teilchen: x, y, Halbmaße (ex, ey), Drehung, p1, p2, Art, Farbe (r, g, b), f, deckend */
const STRIDE = 13;

const VS = `#version 300 es
in vec2 aCorner;
in vec4 aA;   // x, y, ex, ey
in vec4 aB;   // Drehung, p1, p2, Art
in vec4 aC;   // r, g, b, f
in float aD;  // deckend
uniform vec2 uRes;
uniform mat3 uM; // Welt → Gerät
out vec2 vL;
flat out vec4 vB;
flat out vec4 vC;
flat out float vD;
void main() {
  vec2 l = aCorner * aA.zw;
  float c = cos(aB.x), s = sin(aB.x);
  vec2 w = aA.xy + vec2(l.x * c - l.y * s, l.x * s + l.y * c);
  vec2 d = (uM * vec3(w, 1.0)).xy;
  gl_Position = vec4(d.x / uRes.x * 2.0 - 1.0, 1.0 - d.y / uRes.y * 2.0, 0.0, 1.0);
  vL = l; vB = aB; vC = aC; vD = aD;
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vL;
flat in vec4 vB;
flat in vec4 vC;
flat in float vD;
uniform float uPx; // Weltpunkte je Gerätepixel
out vec4 o;
float cover(float d) { return clamp(d / uPx + 0.5, 0.0, 1.0); }
// Bröckchen: unförmiges Fünfeck (wie in 2D), Kanten als Halbebenen
float chunk(vec2 p, float s) {
  vec2 v[5] = vec2[5](vec2(1.0, 0.0), vec2(0.2, 0.8), vec2(-0.9, 0.3), vec2(-0.5, -0.7), vec2(0.4, -0.8));
  float m = 1e9;
  for (int i = 0; i < 5; i++) {
    vec2 a = v[i] * s, b = v[(i + 1) % 5] * s, e = normalize(b - a);
    m = min(m, (p - a).x * e.y - (p - a).y * e.x);
  }
  return cover(-m);
}
void main() {
  int k = int(vB.w + 0.5);
  vec3 col = vC.rgb;
  float f = vC.a, a = 0.0;
  float d = length(vL);
  if (k == 0) { a = 0.9 * f * cover(vB.y - d); }
  else if (k == 1) {
    // Feuerball: weißer Kern, farbiger Rand, außen durchsichtig
    float t = d / vB.y;
    if (t >= 1.0) discard;
    vec4 c0 = vec4(1.0, 0.957, 0.839, 0.95 * f * f), c1 = vec4(col, 0.75 * f), c2 = vec4(col, 0.0);
    vec4 c = t < 0.3 ? mix(c0, c1, t / 0.3) : mix(c1, c2, (t - 0.3) / 0.7);
    col = c.rgb; a = c.a;
  }
  else if (k == 2) { float t = d / vB.y; if (t >= 1.0) discard; a = 0.38 * f * (1.0 - t); }
  else if (k == 3) { a = 0.6 * f * cover(vB.z * 0.5 - abs(d - vB.y)); }
  else if (k == 4) { float dx = max(abs(vL.x) - vB.y, 0.0); a = 0.9 * f * cover(vB.z * 0.5 - length(vec2(dx, vL.y))); }
  else { a = 0.85 * f * chunk(vL, vB.y); }
  if (a <= 0.002) discard;
  o = vec4(col * a, vD > 0.5 ? a : 0.0);
}`;

const rgbCache = new Map<string, [number, number, number]>();
function rgbOf(c: string): [number, number, number] {
  let v = rgbCache.get(c);
  if (v) return v;
  let r = 1, g = 1, b = 1;
  const h = c.trim();
  if (h[0] === '#') {
    const x = h.length === 4 ? h.slice(1).split('').map((q) => q + q).join('') : h.slice(1, 7);
    r = parseInt(x.slice(0, 2), 16) / 255; g = parseInt(x.slice(2, 4), 16) / 255; b = parseInt(x.slice(4, 6), 16) / 255;
  } else {
    const m = h.match(/[\d.]+/g);
    if (m && m.length >= 3) { r = +m[0] / 255; g = +m[1] / 255; b = +m[2] / 255; }
  }
  v = [r, g, b];
  rgbCache.set(c, v);
  return v;
}

export class FxGL {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private u: { res: WebGLUniformLocation | null; m: WebGLUniformLocation | null; px: WebGLUniformLocation | null };
  private vao: WebGLVertexArrayObject;
  private inst: WebGLBuffer;
  private data = new Float32Array(4000 * STRIDE);
  private lost = false;
  /** im letzten Bild etwas gezeichnet (sonst bleibt die Fläche leer stehen, ohne neu zu zeichnen) */
  private dirty = true;

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'Shader');
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    for (const [i, n] of ['aCorner', 'aA', 'aB', 'aC', 'aD'].entries()) gl.bindAttribLocation(p, i, n);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'Programm');
    this.prog = p;
    this.u = { res: gl.getUniformLocation(p, 'uRes'), m: gl.getUniformLocation(p, 'uM'), px: gl.getUniformLocation(p, 'uPx') };
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.inst = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    const B = STRIDE * 4;
    for (const [loc, n, off] of [[1, 4, 0], [2, 4, 16], [3, 4, 32], [4, 1, 48]] as const) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, B, off);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
  }

  static create(): FxGL | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    try {
      return new FxGL(c, gl);
    } catch {
      return null;
    }
  }

  get ok(): boolean {
    return !this.lost && !this.gl.isContextLost();
  }

  /**
   * Alle Teilchen zeichnen. m: Welt → Gerät (Transformation der 2D-Fläche beim Zeichnen der Welt); W, H: Gerätepixel
   */
  render(list: readonly Particle[], m: DOMMatrix, W: number, H: number): void {
    if (!this.ok) return;
    const gl = this.gl, c = this.canvas;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; this.dirty = true; }
    if (!list.length && !this.dirty) return;
    if (this.data.length < list.length * STRIDE) this.data = new Float32Array(list.length * STRIDE * 2);
    const d = this.data, px = 1 / Math.max(1e-6, Math.hypot(m.a, m.b));
    let n = 0;
    for (const p of list) {
      const f = (p.tx != null ? 1 : 1 - p.life / p.max) * (p.alpha ?? 1);
      if (f <= 0.002) continue;
      const q = p.life / p.max;
      let ex = 0, ey = 0, rot = 0, p1 = 0, p2 = 0;
      switch (p.kind) {
        case 'fire':
        case 'smoke': p1 = Math.max(0.1, p.size * (0.35 + 0.9 * Math.sqrt(Math.max(0, q)))); ex = ey = p1; break;
        case 'ring': { p1 = p.size * (1 + q * 3); p2 = Math.max(2, p.size * 0.12); ex = ey = p1 + p2 / 2 + px; break; }
        case 'spark': {
          const L = Math.hypot(p.vx, p.vy) * 0.03;
          p1 = L / 2; p2 = Math.max(0.8, p.size * 0.5);
          ex = p1 + p2 / 2 + px; ey = p2 / 2 + px;
          rot = Math.atan2(p.vy, p.vx);
          break;
        }
        case 'chunk': p1 = p.size; ex = ey = p.size * 1.05 + px; rot = p.rot; break;
        default: p1 = p.size * (0.6 + 0.4 * f); ex = ey = p1 + px;
      }
      // Funke: Mitte zwischen Kopf und Schweif
      const cx = p.kind === 'spark' ? p.x - p.vx * 0.015 : p.x, cy = p.kind === 'spark' ? p.y - p.vy * 0.015 : p.y;
      const [r, g, b] = rgbOf(p.color), i = n * STRIDE;
      d[i] = cx; d[i + 1] = cy; d[i + 2] = ex; d[i + 3] = ey;
      d[i + 4] = rot; d[i + 5] = p1; d[i + 6] = p2; d[i + 7] = KIND[p.kind];
      d[i + 8] = r; d[i + 9] = g; d[i + 10] = b; d[i + 11] = f; d[i + 12] = p.solid ? 1 : 0;
      n++;
    }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.dirty = n > 0;
    if (!n) return;
    gl.useProgram(this.prog);
    gl.uniform2f(this.u.res, W, H);
    gl.uniformMatrix3fv(this.u.m, false, [m.a, m.b, 0, m.c, m.d, 0, m.e, m.f, 1]);
    gl.uniform1f(this.u.px, px);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * STRIDE), gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    gl.bindVertexArray(null);
  }

  /** Fläche leeren (z. B. wenn der Einsatz wieder in 2D zeichnet) */
  clear(): void {
    if (!this.ok || !this.dirty) return;
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.dirty = false;
  }
}

let shared: FxGL | null | undefined;
/** eine Teilchen-Ebene für alle Kampfeinsätze (iOS begrenzt die Zahl gleichzeitiger WebGL-Kontexte) */
export function fxGL(): FxGL | null {
  if (shared === undefined || (shared && !shared.ok)) shared = FxGL.create();
  return shared;
}
