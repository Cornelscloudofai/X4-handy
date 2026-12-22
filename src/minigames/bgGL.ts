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

interface Grad { lin: boolean; x0: number; y0: number; r0: number; x1: number; y1: number; r1: number; stops: [number, [number, number, number, number]][]; addColorStop(o: number, c: string): void }
type Fill = [number, number, number, number] | Grad;
type Blend = 0 | 1 | 2; // 0 überblenden, 1 Bildschirm (aufhellen), 2 aufaddieren
/** Dreiecke in Zeichenkoordinaten (x, y je Ecke), dazu Transformation, Füllung, Deckkraft, Mischung */
type Cmd =
  | { k: 'img'; img: Img; m: M; x: number; y: number; w: number; h: number; a: number; blend: Blend; bright: number }
  | { k: 'tris'; m: M; pts: number[]; fill: Fill; a: number; blend: Blend }
  | { k: 'band'; m: M; a: number; sky: Img; x: number; y: number; w: number; h: number; u: [number, number, number]; v: [number, number, number]; ab: [number, number, number] };

/**
 * Staubstreifen der Sektor-Szene (weicher Übergang an Bildkanten großer Objekte): Himmel hinter dem Streifen, leicht
 * abgedunkelt, nach oben und unten weich ausgeblendet, seitlich auf die Breite des Objekts begrenzt. Lage des Himmels im
 * Streifen: Verschiebung (tx, ty), Drehung im Hochformat, Maßstab k – wie es die 2D-Fassung auf ihre Zwischenfläche zeichnet
 */
export interface BandSpec { sky: Img; x: number; y: number; w: number; h: number; tx: number; ty: number; turn: boolean; k: number; a: number; b: number; soft: number }

/** Zeichenflächen, deren Inhalt sich innerhalb eines Bilds ändert (werden beim Aufzeichnen abfotografiert) */
const DYNAMIC = new WeakSet<HTMLCanvasElement>();
export function markDynamic(c: HTMLCanvasElement): void { DYNAMIC.add(c); }

/** Zeichenflächen, die neu bemalt wurden: beim nächsten Zeichnen einmal neu hochladen */
const FRESH = new WeakSet<object>();
export function touchTexture(c: HTMLCanvasElement): void { FRESH.add(c); }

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

/**
 * Schreibt die Zeichenbefehle mit, die Kampfhintergrund und Sektor-Szene benutzen: Verschieben, Drehen, Sichern,
 * Deckkraft, Mischung (überblenden, Bildschirm, aufaddieren), Flächen, Kreise, Vielecke, Linien, radiale und lineare
 * Verläufe, Bilder (auch mit Helligkeitsfilter)
 */
export class RecCtx {
  /** für drawGraded: Filter wird hier aufgezeichnet statt vom Browser gerechnet */
  readonly isRecorder = true;
  cmds: Cmd[] = [];
  private m: M = [1, 0, 0, 1, 0, 0];
  private stack: { m: M; a: number; op: string; fs: unknown; ss: unknown; lw: number; f: string }[] = [];
  private path: number[][] = [];
  private snaps: HTMLCanvasElement[] = [];
  private snapN = 0;
  globalAlpha = 1;
  globalCompositeOperation = 'source-over';
  fillStyle: unknown = '#000';
  strokeStyle: unknown = '#000';
  lineWidth = 1;
  lineCap = 'butt';
  lineJoin = 'miter';
  filter = 'none';
  imageSmoothingEnabled = true;
  imageSmoothingQuality = 'high';
  canvas: HTMLCanvasElement | null = null;
  reset(m: DOMMatrix, canvas: HTMLCanvasElement | null = null): void {
    this.cmds = []; this.stack = []; this.path = []; this.snapN = 0; this.canvas = canvas;
    this.m = [m.a, m.b, m.c, m.d, m.e, m.f];
    this.globalAlpha = 1; this.globalCompositeOperation = 'source-over'; this.fillStyle = '#000'; this.strokeStyle = '#000'; this.lineWidth = 1; this.filter = 'none';
  }
  getTransform(): DOMMatrix { const [a, b, c, d, e, f] = this.m; return new DOMMatrix([a, b, c, d, e, f]); }
  setTransform(a: number | DOMMatrix, b = 0, c = 0, d = 1, e = 0, f = 0): void {
    if (typeof a === 'object') this.m = [a.a, a.b, a.c, a.d, a.e, a.f]; else this.m = [a, b, c, d, e, f];
  }
  save(): void { this.stack.push({ m: [...this.m] as M, a: this.globalAlpha, op: this.globalCompositeOperation, fs: this.fillStyle, ss: this.strokeStyle, lw: this.lineWidth, f: this.filter }); }
  restore(): void {
    const s = this.stack.pop();
    if (s) { this.m = s.m; this.globalAlpha = s.a; this.globalCompositeOperation = s.op; this.fillStyle = s.fs; this.strokeStyle = s.ss; this.lineWidth = s.lw; this.filter = s.f; }
  }
  translate(x: number, y: number): void { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  scale(x: number, y: number): void { const m = this.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
  rotate(r: number): void {
    const c = Math.cos(r), s = Math.sin(r), m = this.m, [a, b, cc, d] = m;
    m[0] = a * c + cc * s; m[1] = b * c + d * s; m[2] = -a * s + cc * c; m[3] = -b * s + d * c;
  }
  private blend(): Blend { const o = this.globalCompositeOperation; return o === 'screen' ? 1 : o === 'lighter' ? 2 : 0; }
  private fillOf(st: unknown): Fill { return typeof st === 'string' ? parseColor(st) : (st as Grad); }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): Grad {
    const g: Grad = { lin: false, x0, y0, r0, x1, y1, r1, stops: [], addColorStop(o, c) { g.stops.push([o, parseColor(c)]); } };
    return g;
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): Grad {
    const g: Grad = { lin: true, x0, y0, r0: 0, x1, y1, r1: 0, stops: [], addColorStop(o, c) { g.stops.push([o, parseColor(c)]); } };
    return g;
  }
  fillRect(x: number, y: number, w: number, h: number): void {
    this.cmds.push({ k: 'tris', m: [...this.m] as M, pts: [x, y, x + w, y, x + w, y + h, x, y, x + w, y + h, x, y + h], fill: this.fillOf(this.fillStyle), a: this.globalAlpha, blend: this.blend() });
  }
  beginPath(): void { this.path = []; }
  moveTo(x: number, y: number): void { this.path.push([x, y]); }
  lineTo(x: number, y: number): void { const p = this.path[this.path.length - 1]; if (p) p.push(x, y); else this.path.push([x, y]); }
  closePath(): void { const p = this.path[this.path.length - 1]; if (p && p.length >= 4) p.push(p[0], p[1]); }
  arc(x: number, y: number, r: number, a0: number, a1: number): void {
    const n = Math.max(12, Math.min(64, Math.ceil(r * 1.5))), sub: number[] = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; sub.push(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    this.path.push(sub);
  }
  fill(): void {
    // jede Teilfläche als Fächer (Kreise und die benutzten Vielecke sind konvex)
    const pts: number[] = [];
    for (const p of this.path) for (let i = 2; i + 3 < p.length; i += 2) pts.push(p[0], p[1], p[i], p[i + 1], p[i + 2], p[i + 3]);
    if (pts.length) this.cmds.push({ k: 'tris', m: [...this.m] as M, pts, fill: this.fillOf(this.fillStyle), a: this.globalAlpha, blend: this.blend() });
  }
  stroke(): void {
    const pts: number[] = [], h = this.lineWidth / 2;
    for (const p of this.path) for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = p[i], y0 = p[i + 1], x1 = p[i + 2], y1 = p[i + 3], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / l) * h, ny = ((x1 - x0) / l) * h;
      pts.push(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 + nx, y0 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny);
    }
    if (pts.length) this.cmds.push({ k: 'tris', m: [...this.m] as M, pts, fill: this.fillOf(this.strokeStyle), a: this.globalAlpha, blend: this.blend() });
  }
  /** Staubstreifen ganz auf der Grafikkarte (keine Zwischenfläche, kein Hochladen je Bild) */
  band(s: BandSpec): void {
    const iw = s.sky.width * s.k, ih = s.sky.height * s.k;
    // Ort im Streifen (bx, by) → Texturkoordinate des Himmels
    const u: [number, number, number] = s.turn ? [0, -1 / iw, (s.ty + iw / 2) / iw] : [1 / iw, 0, (-s.tx + iw / 2) / iw];
    const v: [number, number, number] = s.turn ? [1 / ih, 0, (-s.tx + ih / 2) / ih] : [0, 1 / ih, (-s.ty + ih / 2) / ih];
    this.cmds.push({ k: 'band', m: [...this.m] as M, a: 1, sky: s.sky, x: s.x, y: s.y, w: s.w, h: s.h, u, v, ab: [s.a, s.b, s.soft] });
  }
  drawImage(img: Img, x: number, y: number, w?: number, h?: number): void {
    let src = img;
    // Zwischenflächen, die sich im selben Bild noch ändern: Momentaufnahme
    if (img instanceof HTMLCanvasElement && DYNAMIC.has(img)) {
      const c = (this.snaps[this.snapN] ??= document.createElement('canvas'));
      this.snapN++;
      if (c.width !== img.width || c.height !== img.height) { c.width = img.width; c.height = img.height; }
      const g = c.getContext('2d')!;
      g.globalCompositeOperation = 'copy';
      g.drawImage(img, 0, 0);
      src = c;
      SNAP.add(c);
    }
    const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width, ih = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
    const b = this.filter.match(/brightness\(([\d.]+)\)/);
    this.cmds.push({ k: 'img', img: src, m: [...this.m] as M, x, y, w: w ?? iw, h: h ?? ih, a: this.globalAlpha, blend: this.blend(), bright: b ? +b[1] : 1 });
  }
}
/** Momentaufnahmen: Textur jedes Bild neu hochladen */
const SNAP = new WeakSet<HTMLCanvasElement>();

const VS = `#version 300 es
in vec2 aPos;   // Gerätepixel
in vec2 aUv;    // Bild: Texturkoordinate; sonst Ort in Zeichenkoordinaten (für Verläufe)
in vec4 aCol;   // Fläche: vormultiplizierte Farbe; Bild/Verlauf: (Deckkraft, Helligkeit, –, –)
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
uniform int uKind;       // 0 Fläche, 1 Bild, 2 radialer, 3 linearer Verlauf, 4 Staubstreifen
uniform vec3 uBU;        // Staubstreifen: Ort im Streifen → Himmelstextur (u = x·a + y·b + c, ebenso v)
uniform vec3 uBV;
uniform vec4 uBA;        // Staubstreifen: Objektkante links (a), rechts (b), Weichheit, Höhe
uniform sampler2D uTex;
uniform vec4 uG;         // radial: Mitte x, y, r0, r1; linear: x0, y0, x1, y1
uniform vec4 uStopC[8];
uniform float uStopO[8];
uniform int uStopN;
out vec4 o;
void main() {
  if (uKind == 0) { o = vCol; return; }
  if (uKind == 4) {
    vec2 tc = vec2(dot(uBU, vec3(vUv, 1.0)), dot(uBV, vec3(vUv, 1.0)));
    vec4 sk = (tc.x < 0.0 || tc.x > 1.0 || tc.y < 0.0 || tc.y > 1.0) ? vec4(0.0) : texture(uTex, tc);
    // leicht abgedunkelt (schwarz zu 15 % darüber)
    vec4 c = vec4(sk.rgb * 0.85, sk.a * 0.85 + 0.15);
    // senkrecht: zur Kante hin dicht, nach oben und unten auslaufend
    float ty = vUv.y / uBA.w, vm;
    if (ty < 0.38) vm = mix(0.0, 0.85, ty / 0.38);
    else if (ty < 0.5) vm = mix(0.85, 0.97, (ty - 0.38) / 0.12);
    else if (ty < 0.62) vm = mix(0.97, 0.85, (ty - 0.5) / 0.12);
    else vm = mix(0.85, 0.0, (ty - 0.62) / 0.38);
    // waagrecht: über dem Objekt voll, daneben rasch dünner
    float tx = vUv.x / max(1.0, uBA.z), a = uBA.x, b = uBA.y, s = 0.18, hm;
    if (tx < a) hm = clamp((tx - (a - s)) / s, 0.0, 1.0); else if (tx <= b) hm = 1.0; else hm = clamp(1.0 - (tx - b) / s, 0.0, 1.0);
    o = c * vm * hm;
    return;
  }
  if (uKind == 1) { vec4 t = texture(uTex, vUv); o = vec4(t.rgb * vCol.g, t.a) * vCol.r; return; }
  float t;
  if (uKind == 2) t = (distance(vUv, uG.xy) - uG.z) / max(1e-4, uG.w - uG.z);
  else { vec2 d = uG.zw - uG.xy; t = dot(vUv - uG.xy, d) / max(1e-6, dot(d, d)); }
  t = clamp(t, 0.0, 1.0);
  vec4 c = uStopC[0];
  if (t > uStopO[0]) for (int i = 1; i < 8; i++) {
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
    const gl = c.getContext('webgl2', { alpha: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    try { return new BgGL(c, gl); } catch { return null; }
  }

  get ok(): boolean { return !this.lost && !this.gl.isContextLost(); }

  /** Bild bzw. vorberechnete Zeichenfläche als Textur (einmal; neu, wenn sich die Größe ändert) */
  private texture(img: Img): WebGLTexture | null {
    const w = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
    if (!w) return null;
    const have = this.tex.get(img);
    if (have && have.w === w && !FRESH.has(img) && !(img instanceof HTMLCanvasElement && SNAP.has(img))) return have.t;
    // Hochladen über eine eigene Texturstelle: die zum Zeichnen gebundene (Stelle 0) bleibt unberührt, solange noch
    // Vierecke mit der bisherigen Textur auf das Zeichnen warten
    const gl = this.gl, t = have?.t ?? gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE1);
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
    gl.activeTexture(gl.TEXTURE0);
    this.tex.set(img, { t, w });
    FRESH.delete(img);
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
    let n = 0, kind = -1, tex: WebGLTexture | null = null, blend = -1;
    const flush = () => {
      if (!n) return;
      gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, n * 8), gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, n);
      n = 0;
    };
    const vert = (m: M, x: number, y: number, uu: number, vv: number, c0: number, c1: number, c2: number, c3: number) => {
      if ((n + 1) * 8 > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
      const d = this.data, i = n * 8;
      d[i] = m[0] * x + m[2] * y + m[4]; d[i + 1] = m[1] * x + m[3] * y + m[5]; d[i + 2] = uu; d[i + 3] = vv;
      d[i + 4] = c0; d[i + 5] = c1; d[i + 6] = c2; d[i + 7] = c3;
      n++;
    };
    const state = (k: number, t: WebGLTexture | null, bl: number, force = false) => {
      if (!force && k === kind && t === tex && bl === blend) return;
      flush();
      if (k !== kind) gl.uniform1i(u.uKind ?? null, k);
      if (t && t !== tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); }
      if (bl !== blend) gl.blendFunc(gl.ONE, bl === 1 ? gl.ONE_MINUS_SRC_COLOR : bl === 2 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      kind = k; tex = t ?? tex; blend = bl;
    };
    for (const cmd of this.rec.cmds) {
      if (cmd.a <= 0.002) continue;
      if (cmd.k === 'img') {
        const t = this.texture(cmd.img);
        if (!t) continue;
        state(1, t, cmd.blend);
        const { m, x, y, w, h, a, bright } = cmd;
        for (const [px, py, uu, vv] of [[x, y, 0, 0], [x + w, y, 1, 0], [x + w, y + h, 1, 1], [x, y, 0, 0], [x + w, y + h, 1, 1], [x, y + h, 0, 1]]) vert(m, px, py, uu, vv, a, bright, 0, 0);
        continue;
      }
      if (cmd.k === 'band') {
        const t = this.texture(cmd.sky);
        if (!t) continue;
        state(4, t, 0, true);
        gl.uniform3f(u.uBU ?? null, ...cmd.u);
        gl.uniform3f(u.uBV ?? null, ...cmd.v);
        gl.uniform4f(u.uBA ?? null, cmd.ab[0], cmd.ab[1], cmd.w, cmd.h);
        const { m, x, y, w, h } = cmd;
        for (const [px, py, uu, vv] of [[x, y, 0, 0], [x + w, y, w, 0], [x + w, y + h, w, h], [x, y, 0, 0], [x + w, y + h, w, h], [x, y + h, 0, h]]) vert(m, px, py, uu, vv, 1, 0, 0, 0);
        flush();
        continue;
      }
      const f = cmd.fill;
      if (Array.isArray(f)) {
        state(0, tex, cmd.blend);
        const a = f[3] * cmd.a;
        for (let i = 0; i < cmd.pts.length; i += 2) vert(cmd.m, cmd.pts[i], cmd.pts[i + 1], 0, 0, f[0] * a, f[1] * a, f[2] * a, a);
        continue;
      }
      // Verlauf: eigene Werte je Befehl
      state(f.lin ? 3 : 2, tex, cmd.blend, true);
      const st = f.stops.slice(0, 8), sc = new Float32Array(32), so = new Float32Array(8);
      st.forEach(([o, c], i) => { sc.set(c, i * 4); so[i] = o; });
      if (f.lin) gl.uniform4f(u.uG ?? null, f.x0, f.y0, f.x1, f.y1); else gl.uniform4f(u.uG ?? null, f.x1, f.y1, f.r0, f.r1);
      gl.uniform4fv(u.uStopC ?? null, sc);
      gl.uniform1fv(u.uStopO ?? null, so);
      gl.uniform1i(u.uStopN ?? null, st.length);
      for (let i = 0; i < cmd.pts.length; i += 2) vert(cmd.m, cmd.pts[i], cmd.pts[i + 1], cmd.pts[i], cmd.pts[i + 1], cmd.a, 0, 0, 0);
      flush();
    }
    flush();
    gl.bindVertexArray(null);
  }
}

const LAYERS = new WeakMap<HTMLCanvasElement, BgGL | null>();
/**
 * Unter die 2D-Fläche von ctx eine WebGL-Ebene legen und draw dort abspielen (Aufzeichnung); die 2D-Fläche wird
 * durchsichtig gelöscht. false: kein WebGL 2 (dann zeichnet der Aufrufer wie bisher selbst). Je Fläche eine Ebene.
 */
export function drawBelow(ctx: CanvasRenderingContext2D, draw: (rec: CanvasRenderingContext2D) => void): boolean {
  const c2 = ctx.canvas;
  if (!c2.parentElement || typeof document === 'undefined') return false;
  let bg = LAYERS.get(c2);
  if (bg === undefined || (bg && !bg.ok)) { bg = BgGL.create(); LAYERS.set(c2, bg); }
  if (!bg) return false;
  if (bg.canvas.nextSibling !== c2) {
    // deckungsgleich unter der Fläche (beide liegen absolut im selben Elternteil), Berührungen gehen durch
    bg.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    bg.canvas.dataset.gl = 'unten';
    c2.parentElement.insertBefore(bg.canvas, c2);
  }
  bg.canvas.style.visibility = '';
  bg.rec.reset(ctx.getTransform(), c2);
  draw(bg.rec as unknown as CanvasRenderingContext2D);
  bg.render(c2.width, c2.height);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c2.width, c2.height); ctx.restore();
  return true;
}
/** WebGL-Ebene unter dieser Fläche ausblenden (dieses Bild zeichnet ohne sie) */
export function hideBelow(canvas: HTMLCanvasElement): void {
  const bg = LAYERS.get(canvas);
  if (bg) bg.canvas.style.visibility = 'hidden';
}

let shared: BgGL | null | undefined;
/** eine Hintergrund-Ebene für alle Kämpfe */
export function bgGL(): BgGL | null {
  if (shared === undefined || (shared && !shared.ok)) shared = BgGL.create();
  return shared;
}
bgGL.peek = (): BgGL | null => shared ?? null;
