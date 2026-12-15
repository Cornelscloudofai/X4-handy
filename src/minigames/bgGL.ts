/**
 * Kampfhintergründe in WebGL 2: eine eigene Zeichenfläche unter der Spielwelt. Die Hintergrund-Logik (battleBg.ts:
 * Himmel, Sterne, fernes Objekt, Nebel, Tiefenebenen, Staub) bleibt unverändert und zeichnet in eine Aufzeichnungs-Fläche
 * (`RecCtx`), die nur die Befehle mitschreibt; hier werden sie auf der Grafikkarte abgespielt: Farbverläufe im Shader,
 * Bilder als Texturen (einmal hochgeladen, mit Mipmaps), Bildschirm-Mischung exakt als Mischfunktion.
 *
 * Warum: bildschirmfüllende Nebelbilder und große Ebenen-Bilder in Canvas 2D sind in Safari (Prozessor) teuer.
 */

type Img = HTMLImageElement | HTMLCanvasElement;
type M = [number, number, number, number, number, number];

interface Grad { x0: number; y0: number; r0: number; x1: number; y1: number; r1: number; stops: [number, [number, number, number, number]][]; addColorStop(o: number, c: string): void }
type Cmd =
  | { k: 'img'; img: Img; m: M; x: number; y: number; w: number; h: number; a: number; screen: boolean }
  | { k: 'rect'; m: M; x: number; y: number; w: number; h: number; c: [number, number, number, number]; a: number; screen: boolean }
  | { k: 'grad'; m: M; x: number; y: number; w: number; h: number; g: Grad; a: number; screen: boolean };

const colCache = new Map<string, [number, number, number, number]>();
/** CSS-Farbe (#rgb, #rrggbb, rgb(), rgba()) → 0–1 mit Deckkraft */
function parseColor(s: string): [number, number, number, number] {
  let v = colCache.get(s);
  if (v) return v;
  const t = s.trim();
  if (t[0] === '#') {
    const x = t.length === 4 ? t.slice(1).split('').map((q) => q + q).join('') : t.slice(1, 7);
    v = [parseInt(x.slice(0, 2), 16) / 255, parseInt(x.slice(2, 4), 16) / 255, parseInt(x.slice(4, 6), 16) / 255, 1];
  } else {
    const m = t.match(/[\d.]+/g) ?? ['0', '0', '0'];
    v = [+m[0] / 255, +m[1] / 255, +m[2] / 255, m.length > 3 ? +m[3] : 1];
  }
  if (colCache.size < 4000) colCache.set(s, v);
  return v;
}

/** schreibt die Zeichenbefehle der Hintergrund-Logik mit (nur was sie benutzt) */
export class RecCtx {
  cmds: Cmd[] = [];
  private m: M = [1, 0, 0, 1, 0, 0];
  private stack: { m: M; a: number; op: string; fs: unknown }[] = [];
  globalAlpha = 1;
  globalCompositeOperation = 'source-over';
  fillStyle: unknown = '#000';
  reset(m: DOMMatrix): void {
    this.cmds = []; this.stack = [];
    this.m = [m.a, m.b, m.c, m.d, m.e, m.f];
    this.globalAlpha = 1; this.globalCompositeOperation = 'source-over'; this.fillStyle = '#000';
  }
  save(): void { this.stack.push({ m: [...this.m] as M, a: this.globalAlpha, op: this.globalCompositeOperation, fs: this.fillStyle }); }
  restore(): void { const s = this.stack.pop(); if (s) { this.m = s.m; this.globalAlpha = s.a; this.globalCompositeOperation = s.op; this.fillStyle = s.fs; } }
  translate(x: number, y: number): void { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  rotate(r: number): void {
    const c = Math.cos(r), s = Math.sin(r), m = this.m, [a, b, cc, d] = m;
    m[0] = a * c + cc * s; m[1] = b * c + d * s; m[2] = -a * s + cc * c; m[3] = -b * s + d * c;
  }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): Grad {
    const g: Grad = { x0, y0, r0, x1, y1, r1, stops: [], addColorStop(o, c) { g.stops.push([o, parseColor(c)]); } };
    return g;
  }
  fillRect(x: number, y: number, w: number, h: number): void {
    const screen = this.globalCompositeOperation === 'screen', m = [...this.m] as M;
    if (typeof this.fillStyle === 'string') this.cmds.push({ k: 'rect', m, x, y, w, h, c: parseColor(this.fillStyle), a: this.globalAlpha, screen });
    else this.cmds.push({ k: 'grad', m, x, y, w, h, g: this.fillStyle as Grad, a: this.globalAlpha, screen });
  }
  drawImage(img: Img, x: number, y: number, w: number, h: number): void {
    this.cmds.push({ k: 'img', img, m: [...this.m] as M, x, y, w, h, a: this.globalAlpha, screen: this.globalCompositeOperation === 'screen' });
  }
}

const VS = `#version 300 es
in vec2 aPos;   // Gerätepixel
in vec2 aUv;    // Bild: Texturkoordinate; Verlauf: Ort im Rechteck (Zeichenkoordinaten)
in vec4 aCol;   // vormultiplizierte Farbe bzw. (Deckkraft, –, –, –)
uniform vec2 uRes;
out vec2 vUv;
out vec4 vCol;
void main() {
  gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0, 0.0, 1.0);
  vUv = aUv; vCol = aCol;
}`;
const FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vCol;
uniform int uKind;       // 0 Fläche, 1 Bild, 2 radialer Verlauf
uniform sampler2D uTex;
uniform vec4 uG;         // Mitte x, y, r0, r1 (Zeichenkoordinaten; beide Kreise gleiche Mitte)
uniform vec4 uStopC[6];
uniform float uStopO[6];
uniform int uStopN;
out vec4 o;
void main() {
  if (uKind == 0) { o = vCol; return; }
  if (uKind == 1) { o = texture(uTex, vUv) * vCol.r; return; }
  float t = clamp((distance(vUv, uG.xy) - uG.z) / max(1e-4, uG.w - uG.z), 0.0, 1.0);
  vec4 c = uStopC[0];
  for (int i = 1; i < 6; i++) {
    if (i >= uStopN) break;
    if (t <= uStopO[i]) { c = mix(uStopC[i - 1], uStopC[i], (t - uStopO[i - 1]) / max(1e-4, uStopO[i] - uStopO[i - 1])); break; }
    c = uStopC[i];
  }
  o = vec4(c.rgb * c.a, c.a) * vCol.r;
}`;

export class BgGL {
  readonly canvas: HTMLCanvasElement;
  readonly rec = new RecCtx();
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private vao: WebGLVertexArrayObject;
  private buf: WebGLBuffer;
  private data = new Float32Array(8 * 6 * 2048);
  private tex = new WeakMap<Img, { t: WebGLTexture; w: number }>();
  private aniso: number;
  private anisoExt: EXT_texture_filter_anisotropic | null;
  private lost = false;

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    this.anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
    this.aniso = this.anisoExt ? gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 0;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'Shader');
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aUv'); gl.bindAttribLocation(p, 2, 'aCol');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'Programm');
    this.prog = p;
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i)!.name.replace(/\[0\]$/, ''); this.u[name] = gl.getUniformLocation(p, name); }
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    this.buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
  }

  static create(): BgGL | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    try { return new BgGL(c, gl); } catch { return null; }
  }

  get ok(): boolean { return !this.lost && !this.gl.isContextLost(); }

  /** Bild bzw. vorberechnete Zeichenfläche als Textur (einmal; neu, wenn sich die Größe ändert) */
  private texture(img: Img): WebGLTexture | null {
    const w = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
    if (!w) return null;
    const have = this.tex.get(img);
    if (have && have.w === w) return have.t;
    const gl = this.gl, t = have?.t ?? gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.anisoExt && this.aniso > 1) gl.texParameterf(gl.TEXTURE_2D, this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, this.aniso);
    this.tex.set(img, { t, w });
    return t;
  }

  /** aufgezeichnete Befehle zeichnen (W, H: Gerätepixel) */
  render(W: number, H: number): void {
    if (!this.ok) return;
    const gl = this.gl, c = this.canvas, u = this.u;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform2f(u.uRes ?? null, W, H);
    gl.uniform1i(u.uTex ?? null, 0);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enable(gl.BLEND);
    let n = 0, kind = -1, tex: WebGLTexture | null = null, screen = false;
    const flush = () => {
      if (!n) return;
      gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, n * 8), gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, n);
      n = 0;
    };
    const quad = (m: M, x: number, y: number, w: number, h: number, u0: number, v0: number, u1: number, v1: number, col: [number, number, number, number]) => {
      if ((n + 6) * 8 > this.data.length) { flush(); }
      const P = (px: number, py: number) => [m[0] * px + m[2] * py + m[4], m[1] * px + m[3] * py + m[5]];
      const [ax, ay] = P(x, y), [bx, by] = P(x + w, y), [cx, cy] = P(x + w, y + h), [dx, dy] = P(x, y + h);
      const d = this.data;
      for (const [px, py, uu, vv] of [[ax, ay, u0, v0], [bx, by, u1, v0], [cx, cy, u1, v1], [ax, ay, u0, v0], [cx, cy, u1, v1], [dx, dy, u0, v1]]) {
        const i = n * 8;
        d[i] = px; d[i + 1] = py; d[i + 2] = uu; d[i + 3] = vv; d[i + 4] = col[0]; d[i + 5] = col[1]; d[i + 6] = col[2]; d[i + 7] = col[3];
        n++;
      }
    };
    const state = (k: number, t: WebGLTexture | null, sc: boolean) => {
      if (k === kind && t === tex && sc === screen && k !== 2) return;
      flush();
      if (k !== kind) gl.uniform1i(u.uKind ?? null, k);
      if (t !== tex && t) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); }
      if (sc !== screen || kind === -1) gl.blendFunc(gl.ONE, sc ? gl.ONE_MINUS_SRC_COLOR : gl.ONE_MINUS_SRC_ALPHA);
      kind = k; tex = t; screen = sc;
    };
    for (const cmd of this.rec.cmds) {
      if (cmd.a <= 0.002) continue;
      if (cmd.k === 'img') {
        const t = this.texture(cmd.img);
        if (!t) continue;
        state(1, t, cmd.screen);
        quad(cmd.m, cmd.x, cmd.y, cmd.w, cmd.h, 0, 0, 1, 1, [cmd.a, 0, 0, 0]);
      } else if (cmd.k === 'rect') {
        state(0, tex, cmd.screen);
        const a = cmd.c[3] * cmd.a;
        quad(cmd.m, cmd.x, cmd.y, cmd.w, cmd.h, 0, 0, 1, 1, [cmd.c[0] * a, cmd.c[1] * a, cmd.c[2] * a, a]);
      } else {
        state(2, tex, cmd.screen);
        const g = cmd.g, st = g.stops.slice(0, 6), sc = new Float32Array(24), so = new Float32Array(6);
        st.forEach(([o, c], i) => { sc.set(c, i * 4); so[i] = o; });
        gl.uniform4f(u.uG ?? null, g.x1, g.y1, g.r0, g.r1);
        gl.uniform4fv(u.uStopC ?? null, sc);
        gl.uniform1fv(u.uStopO ?? null, so);
        gl.uniform1i(u.uStopN ?? null, st.length);
        // Ort im Rechteck als Texturkoordinate (Zeichenkoordinaten)
        quad(cmd.m, cmd.x, cmd.y, cmd.w, cmd.h, cmd.x, cmd.y, cmd.x + cmd.w, cmd.y + cmd.h, [cmd.a, 0, 0, 0]);
        flush();
      }
    }
    flush();
    gl.bindVertexArray(null);
  }
}

let shared: BgGL | null | undefined;
/** eine Hintergrund-Ebene für alle Kämpfe */
export function bgGL(): BgGL | null {
  if (shared === undefined || (shared && !shared.ok)) shared = BgGL.create();
  return shared;
}
bgGL.peek = (): BgGL | null => shared ?? null;
