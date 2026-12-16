// Sektorenkarte auf der Grafikkarte: Hintergrund (mit Überblendung und Sternen in Tiefe), Glas-Sechsecke mit Nebelschimmer,
// echte Leuchtränder statt shadowBlur, Sprungtor-Verbindungen mit fließendem Verkehr. Schrift und Symbole bleiben 2D.
// Eigene WebGL-2-Fläche unter der 2D-Fläche; ohne WebGL 2 zeichnet galaxyView alles wie bisher in 2D.

/** Sechseck je Instanz: Mitte (px), Radius, Schimmer-Ursprung (px), Farbe, Zustand, Zufall */
export const HEX_STRIDE = 16;
/** Linien, Ringe, Lichtpunkte, Schatten je Instanz */
export const LINE_STRIDE = 16;

const VS_FULL = `#version 300 es
in vec2 aCorner;
void main() { gl_Position = vec4(aCorner, 0.0, 1.0); }`;

const HASH = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
`;

const FS_BG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMix;
uniform vec2 uOff;
uniform float uTime;
uniform float uDpr;
out vec4 o;
${HASH}
// feine Sterne in einer Tiefenebene: verschieben sich beim Bewegen langsamer als die Karte
float stars(vec2 p, float cell, float seed) {
  vec2 c = floor(p / cell), f = fract(p / cell);
  float h = h21(c + seed);
  if (h < 0.86) return 0.0;
  vec2 at = vec2(h21(c + seed + 3.1), h21(c + seed + 7.7)) * 0.8 + 0.1;
  float r = length((f - at) * cell) / uDpr;
  float s = 0.35 + 0.9 * pow(h21(c + seed + 1.3), 4.0);
  float tw = 0.65 + 0.35 * sin(uTime * (0.6 + 2.0 * h) + h * 40.0);
  return exp(-r * r / (s * s)) * (0.25 + 0.6 * h21(c + seed + 5.2)) * tw;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  uv.y = 1.0 - uv.y;
  vec3 c = texture(uA, uv).rgb;
  if (uMix > 0.0) c = mix(c, texture(uB, uv).rgb, uMix);
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float s = stars(p + uOff * 0.35, 46.0 * uDpr, 1.0) + stars(p + uOff * 0.6, 70.0 * uDpr, 9.0);
  c += vec3(0.8, 0.88, 1.0) * s;
  o = vec4(c, 1.0);
}`;

const VS_HEX = `#version 300 es
in vec2 aCorner;
in vec4 aA; // Mitte x, y, Radius, Rand (Ausdehnung für Leuchten)
in vec4 aB; // Schimmer-Ursprung x, y, Schimmer-Stärke, Zufall
in vec4 aC; // Farbe, Zustand (Bits: 1 sichtbar, 2 eigen, 4 Warnung, 8 ausgewählt, 16 hier)
in vec4 aD; // Randfarbe, frei
uniform vec2 uRes;
out vec2 vP;
flat out vec4 vA;
flat out vec4 vB;
flat out vec4 vC;
flat out vec4 vD;
void main() {
  float ext = aA.z + aA.w;
  vec2 d = aA.xy + aCorner * ext;
  gl_Position = vec4(d.x / uRes.x * 2.0 - 1.0, 1.0 - d.y / uRes.y * 2.0, 0.0, 1.0);
  vP = aCorner * ext; vA = aA; vB = aB; vC = aC; vD = aD;
}`;

const FS_HEX = `#version 300 es
precision highp float;
in vec2 vP;
flat in vec4 vA;
flat in vec4 vB;
flat in vec4 vC;
flat in vec4 vD;
uniform float uTime;
uniform float uDpr;
out vec4 o;
${HASH}
// Sechseck mit flacher Ober- und Unterkante (Ecken auf der x-Achse), r = Innenradius; negativ innen
float sdHex(vec2 p, float r) {
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
vec4 over(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }
void main() {
  float R = vA.z, seed = vB.w;
  int st = int(vC.a + 0.5);
  bool vis = (st & 1) != 0, own = (st & 2) != 0, warn = (st & 4) != 0, sel = (st & 8) != 0, here = (st & 16) != 0;
  vec3 tint = vC.rgb;
  float d = sdHex(vP, R * 0.866025);
  float aa = 0.8 * uDpr;
  float inside = smoothstep(aa, -aa, d);
  vec4 col = vec4(0.0);
  float yN = vP.y / R; // -1 oben … 1 unten
  if (!vis) {
    col = vec4(vec3(8.0, 14.0, 22.0) / 255.0, 1.0) * 0.35 * inside;
  } else if (inside > 0.0) {
    vec4 base = vec4(vec3(6.0, 14.0, 22.0) / 255.0, 1.0) * 0.82;
    // Farbschimmer aus einer festen Richtung, langsam atmend
    float breath = 0.85 + 0.15 * sin(uTime / 3.0 + seed * 20.0);
    float t = clamp(length(vP - vB.xy) / (R * 1.1), 0.0, 1.0);
    float sh = vB.z * breath * (1.0 - t);
    // Nebelschleier im Sektor (nur eine Ahnung, langsam ziehend)
    vec2 q = vP / R * 1.6 + seed * 17.0;
    float n = fbm(q + vec2(uTime * 0.02, -uTime * 0.015));
    float n2 = fbm(q * 2.3 - vec2(uTime * 0.03, seed));
    float neb = smoothstep(0.38, 0.85, n) * (0.55 + 0.45 * n2);
    vec3 glow = tint * (sh + neb * (own ? 0.22 : 0.15) * (0.6 + 0.4 * (1.0 - t)));
    // Sternenstaub, funkelnd
    float cell = R * 0.11;
    vec2 cc = floor(vP / cell), cf = fract(vP / cell);
    float h = h21(cc + seed * 31.0);
    float star = 0.0;
    if (h > 0.8) {
      vec2 at = vec2(h21(cc + 4.1 + seed), h21(cc + 8.3 + seed)) * 0.7 + 0.15;
      float rr = length((cf - at) * cell) / uDpr, sz = 0.3 + 0.8 * h21(cc + 2.2);
      star = exp(-rr * rr / (sz * sz)) * (0.12 + 0.3 * h) * (0.6 + 0.4 * sin(uTime * 1.4 + h * 60.0));
    }
    // Glas: Lichtkante oben, dunkler unten; heller Saum innen an der Kante
    float gy = (yN + 1.0) * 0.5;
    vec4 glass = gy < 0.4 ? vec4(vec3(1.0), 1.0) * 0.07 * (1.0 - gy / 0.4) : vec4(0.0, 0.0, 0.0, 1.0) * 0.35 * (gy - 0.4) / 0.6;
    float rim = exp(d / (3.0 * uDpr)) * (0.10 - 0.06 * gy);
    col = base;
    col.rgb += glow + vec3(0.9, 0.94, 1.0) * star + vec3(rim);
    col = over(glass, col);
    // hier bist du: ruhiges Licht in der Mitte
    if (here) col.rgb += vec3(0.75, 1.0, 0.95) * 0.08 * exp(-dot(vP, vP) / (R * R * 0.12));
    col *= inside;
  }
  // Rand
  float line = smoothstep(1.4 * uDpr, 0.2 * uDpr, abs(d));
  if (own) {
    float pulse = warn ? 0.75 + 0.25 * sin(uTime * 3.2) : 1.0;
    vec3 rc = vD.rgb;
    float halo = exp(-abs(d) / (6.0 * uDpr)) * (d > 0.0 ? 0.55 : 0.3) * pulse;
    col.rgb += rc * (line * 0.95 + halo);
    col.rgb += vec3(0.9, 1.0, 0.98) * line * 0.25;
  } else {
    float gy = clamp((yN + 1.0) * 0.5, 0.0, 1.0);
    float a = vis ? mix(0.5, 0.12, gy) : mix(0.26, 0.06, gy);
    vec3 rc = vis ? vec3(230.0, 240.0, 250.0) / 255.0 : vec3(170.0, 190.0, 210.0) / 255.0;
    col = over(vec4(rc, 1.0) * line * a, col);
  }
  // ausgewählt: Welle läuft nach außen
  if (sel) {
    float p = fract(uTime / 1.8);
    float ds = sdHex(vP, (R + p * 12.0 * uDpr) * 0.866025);
    float w = smoothstep(1.5 * uDpr, 0.2 * uDpr, abs(ds)) * 0.6 * (1.0 - p);
    col.rgb += vec3(0.9, 1.0, 0.98) * (w + exp(-abs(ds) / (4.0 * uDpr)) * 0.2 * (1.0 - p));
  }
  o = col;
}`;

const VS_LINE = `#version 300 es
in vec2 aCorner;
in vec4 aA; // x1, y1, x2, y2 (Ring/Punkt/Schatten: Mitte x, y, Radius bzw. Halbachsen)
in vec4 aB; // Breite, Leuchtweite, Art, Stil
in vec4 aC; // Farbe (vormultipliziert ohne Deckkraft), Deckkraft
in vec4 aD; // Weg bis hier, Gesamtlänge, Ende-Faktor, Zufall
uniform vec2 uRes;
out vec2 vL;
flat out vec4 vA;
flat out vec4 vB;
flat out vec4 vC;
flat out vec4 vD;
flat out float vLen;
void main() {
  int k = int(aB.z + 0.5);
  float pad = aB.x + aB.y * 4.0 + 2.0;
  vec2 w;
  if (k == 0) {
    vec2 d = aA.zw - aA.xy;
    float len = max(length(d), 1e-3);
    vec2 u = d / len, n = vec2(-u.y, u.x);
    vec2 l = vec2(mix(-pad, len + pad, aCorner.x * 0.5 + 0.5), aCorner.y * pad);
    w = aA.xy + u * l.x + n * l.y;
    vL = l; vLen = len;
  } else {
    vec2 r = k == 3 ? aA.zw * 1.8 : vec2(aA.z + pad);
    vL = aCorner * r;
    w = aA.xy + vL; vLen = 0.0;
  }
  gl_Position = vec4(w.x / uRes.x * 2.0 - 1.0, 1.0 - w.y / uRes.y * 2.0, 0.0, 1.0);
  vA = aA; vB = aB; vC = aC; vD = aD;
}`;

const FS_LINE = `#version 300 es
precision highp float;
in vec2 vL;
flat in vec4 vA;
flat in vec4 vB;
flat in vec4 vC;
flat in vec4 vD;
flat in float vLen;
uniform float uTime;
uniform float uDpr;
out vec4 o;
void main() {
  int k = int(vB.z + 0.5), style = int(vB.w + 0.5);
  float w = vB.x, gw = max(vB.y, 1e-3), a = vC.a;
  vec3 c = vC.rgb;
  if (k == 3) {
    // weicher dunkler Schatten (unter Schrift): deckt ab statt aufzuhellen
    float q = length(vL / vA.zw);
    float s = exp(-q * q * 1.6) * a;
    o = vec4(0.0, 0.0, 0.0, s);
    return;
  }
  if (k == 1 || k == 2) {
    float r = length(vL);
    if (k == 1) {
      float line = smoothstep(w * 0.5 + 0.7 * uDpr, w * 0.5 - 0.5 * uDpr, abs(r - vA.z));
      o = vec4(c * (line + exp(-abs(r - vA.z) / gw) * 0.35) * a, 0.0);
    } else {
      float core = exp(-r * r / (vA.z * vA.z));
      o = vec4((mix(c, vec3(1.0), core * 0.7) * core + c * exp(-r / gw) * 0.5) * a, 0.0);
    }
    return;
  }
  // Linienstück: Ende flach (die Stücke einer Kurve schließen lückenlos aneinander)
  if (vL.x < 0.0 || vL.x > vLen) discard;
  float s = vD.x + vL.x, L = max(vD.y, 1e-3), t = s / L;
  float dist = abs(vL.y);
  float core = smoothstep(w * 0.5 + 0.7 * uDpr, max(0.0, w * 0.5 - 0.5 * uDpr), dist);
  float glow = exp(-dist / gw);
  a *= mix(1.0, vD.z, t);
  if (style == 1) {
    // gestrichelt (2 an, 4 aus)
    if (fract(s / (6.0 * uDpr)) > 0.34) core = 0.0;
    glow = 0.0;
  } else if (style == 3) {
    // wandernde Striche (3 an, 5 aus), zum Unbekannten hin
    if (fract((s - uTime * 16.7 * uDpr) / (8.0 * uDpr)) > 0.375) core = 0.0;
    glow = 0.0;
  }
  vec3 col = c * (core + glow * 0.45);
  if (style == 2) {
    // Verkehr: Lichtpulse laufen in beide Richtungen durchs Tor
    float gap = 150.0 * uDpr, len = 9.0 * uDpr;
    float f1 = (fract((s - uTime * 55.0 * uDpr) / gap + vD.w) - 0.5) * gap;
    float f2 = (fract((s + uTime * 38.0 * uDpr) / (gap * 1.37) + vD.w * 2.3) - 0.5) * gap * 1.37;
    float p = exp(-f1 * f1 / (len * len)) + 0.6 * exp(-f2 * f2 / (len * len));
    col += (vec3(0.92, 1.0, 0.98) * exp(-dist * dist / (w * w * 1.2)) + c * glow * 0.9) * p;
  }
  o = vec4(col * a, 0.0);
}`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

export class GalaxyGL {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private bgP: Prog;
  private hexP: Prog;
  private lineP: Prog;
  private fullVao: WebGLVertexArrayObject;
  private hexVao: WebGLVertexArrayObject;
  private lineVao: WebGLVertexArrayObject;
  private hexBuf: WebGLBuffer;
  private lineBuf: WebGLBuffer;
  private tex = new WeakMap<HTMLCanvasElement, WebGLTexture>();
  private blank: WebGLTexture;
  hexes = new Float32Array(HEX_STRIDE * 64);
  hexN = 0;
  lines = new Float32Array(LINE_STRIDE * 1024);
  lineN = 0;
  /** Linien, die über den Sechsecken liegen (Verbindungen und Signale liegen darunter) */
  topN = 0;
  tops = new Float32Array(LINE_STRIDE * 128);

  static create(): GalaxyGL | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { premultipliedAlpha: true, alpha: false, antialias: false });
    if (!gl) return null;
    try { return new GalaxyGL(c, gl); } catch { return null; }
  }

  private constructor(c: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = c;
    this.gl = gl;
    this.bgP = this.program(VS_FULL, FS_BG, ['aCorner']);
    this.hexP = this.program(VS_HEX, FS_HEX, ['aCorner', 'aA', 'aB', 'aC', 'aD']);
    this.lineP = this.program(VS_LINE, FS_LINE, ['aCorner', 'aA', 'aB', 'aC', 'aD']);
    const quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    this.fullVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.fullVao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const inst = (stride: number): [WebGLVertexArrayObject, WebGLBuffer] => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const buf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(1 + i);
        gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, stride * 4, i * 16);
        gl.vertexAttribDivisor(1 + i, 1);
      }
      return [vao, buf];
    };
    [this.hexVao, this.hexBuf] = inst(HEX_STRIDE);
    [this.lineVao, this.lineBuf] = inst(LINE_STRIDE);
    gl.bindVertexArray(null);
    this.blank = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([1, 4, 10, 255]));
  }

  private program(vs: string, fs: string, attrs: string[]): Prog {
    const gl = this.gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'Shader');
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'Link');
    const u: Record<string, WebGLUniformLocation | null> = {};
    for (const n of ['uRes', 'uA', 'uB', 'uMix', 'uOff', 'uTime', 'uDpr']) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  }

  get ok(): boolean { return !this.gl.isContextLost(); }

  private texOf(c: HTMLCanvasElement | null): WebGLTexture {
    if (!c) return this.blank;
    const gl = this.gl;
    let t = this.tex.get(c);
    if (t) return t;
    t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.tex.set(c, t);
    return t;
  }

  begin(): void { this.hexN = 0; this.lineN = 0; this.topN = 0; }

  hex(v: number[]): void {
    if (this.hexes.length < (this.hexN + 1) * HEX_STRIDE) { const b = new Float32Array(this.hexes.length * 2); b.set(this.hexes); this.hexes = b; }
    this.hexes.set(v, this.hexN++ * HEX_STRIDE);
  }

  line(v: number[], top = false): void {
    if (top) {
      if (this.tops.length < (this.topN + 1) * LINE_STRIDE) { const b = new Float32Array(this.tops.length * 2); b.set(this.tops); this.tops = b; }
      this.tops.set(v, this.topN++ * LINE_STRIDE);
      return;
    }
    if (this.lines.length < (this.lineN + 1) * LINE_STRIDE) { const b = new Float32Array(this.lines.length * 2); b.set(this.lines); this.lines = b; }
    this.lines.set(v, this.lineN++ * LINE_STRIDE);
  }

  /** Alles zeichnen: Hintergrund (a, b mit Überblendung mix), Verbindungen, Sechsecke, obere Linien */
  render(W: number, H: number, dpr: number, a: HTMLCanvasElement | null, b: HTMLCanvasElement | null, mix: number, offX: number, offY: number, time: number): void {
    const gl = this.gl;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    let { p, u } = this.bgP;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texOf(a));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texOf(b));
    gl.uniform1i(u.uA ?? null, 0); gl.uniform1i(u.uB ?? null, 1);
    gl.uniform1f(u.uMix ?? null, b ? mix : 0);
    gl.uniform2f(u.uRes ?? null, W, H);
    gl.uniform2f(u.uOff ?? null, offX, offY);
    gl.uniform1f(u.uTime ?? null, time);
    gl.uniform1f(u.uDpr ?? null, dpr);
    gl.bindVertexArray(this.fullVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const lines = (data: Float32Array, n: number) => {
      if (!n) return;
      ({ p, u } = this.lineP);
      gl.useProgram(p);
      gl.uniform2f(u.uRes ?? null, W, H);
      gl.uniform1f(u.uTime ?? null, time);
      gl.uniform1f(u.uDpr ?? null, dpr);
      gl.bindVertexArray(this.lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * LINE_STRIDE), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    };
    lines(this.lines, this.lineN);
    if (this.hexN) {
      ({ p, u } = this.hexP);
      gl.useProgram(p);
      gl.uniform2f(u.uRes ?? null, W, H);
      gl.uniform1f(u.uTime ?? null, time);
      gl.uniform1f(u.uDpr ?? null, dpr);
      gl.bindVertexArray(this.hexVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.hexBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.hexes.subarray(0, this.hexN * HEX_STRIDE), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.hexN);
    }
    lines(this.tops, this.topN);
    gl.bindVertexArray(null);
  }
}

const LAYERS = new WeakMap<HTMLCanvasElement, GalaxyGL | null>();

/** Grafikkarten-Ebene der Sektorenkarte unter dieser 2D-Fläche (null: kein WebGL 2) */
export function galaxyLayer(c2: HTMLCanvasElement): GalaxyGL | null {
  const parent = c2.parentElement;
  if (!parent || typeof document === 'undefined') return null;
  let g = LAYERS.get(c2);
  if (g === undefined || (g && !g.ok)) { g = GalaxyGL.create(); LAYERS.set(c2, g); }
  if (!g) return null;
  if (g.canvas.parentElement !== parent) {
    g.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    g.canvas.dataset.gl = 'karte';
    // vor der Hintergrund-Ebene der Sektoransicht einreihen (die liegt direkt vor der 2D-Fläche)
    const prev = c2.previousSibling as HTMLElement | null;
    parent.insertBefore(g.canvas, prev?.dataset?.gl === 'unten' ? prev : c2);
  }
  g.canvas.style.visibility = '';
  return g;
}

export function hideGalaxyLayer(c2: HTMLCanvasElement): void {
  const g = LAYERS.get(c2);
  if (g) g.canvas.style.visibility = 'hidden';
}
