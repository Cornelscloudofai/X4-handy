/**
 * Hive-Umgebung in WebGL 2: Boden, Kernboden, Kernschein, Herz, Wände (Gewebe, Glanz im Scheinwerfer, Aderwellen),
 * Schatten am Wandfuß, Saum und Nebengänge. Eine eigene Zeichenfläche unmittelbar unter der 2D-Fläche des Spiels; alles
 * Kleine (Tore, Schmuck, Gegner, Licht, Dunkelheit, Anzeigen) bleibt in 2D darüber.
 *
 * Warum: Safari zeichnet Canvas 2D über CoreGraphics weitgehend auf dem Prozessor. Großflächige Musterfüllungen unter
 * Zuschnitten (Wände, Glanzstufen, Aderwellen, Böden) kosten bei dreifacher Pixeldichte so viel, dass es im Kernraum bis
 * zum Stillstand ruckelt. Auf der Grafikkarte sind das wenige Durchgänge – Texturen in Originalgröße mit Mipmaps und
 * anisotroper Filterung.
 */

export interface HiveTexSet {
  wand: TexImageSource;
  boden: TexImageSource;
  glanz: TexImageSource;
  adern: TexImageSource;
  adernRot: TexImageSource;
  saum: TexImageSource;
  kernboden: TexImageSource | null;
  heart: TexImageSource | null;
}

/** Ein Bild der Umgebung (Weltkoordinaten in Spielpunkten) */
export interface HiveGLFrame {
  /** Größe in Gerätepixeln */
  W: number;
  H: number;
  /** Welt → Gerät: d = w · s + o */
  s: number;
  ox: number;
  oy: number;
  /** gezeichneter Ausschnitt (Welt): x0, y0, x1, y1 – außerhalb dunkel */
  box: [number, number, number, number];
  camX: number;
  camY: number;
  entryY: number;
  coreY: number;
  capY: number;
  /** Wandkanten: je Stützstelle (ab edgeY0 im Abstand edgeStep) xL, xR, Fußschatten links/rechts (0–1) */
  edgeY0: number;
  edgeStep: number;
  edgeN: number;
  edges: Float32Array;
  /** Scheinwerfer: x, y, Richtung, Reichweite */
  light: [number, number, number, number];
  /** Aderwellen: je x, y, Außen-, Innenradius und Deckkraft (lila, rot) */
  waveN: number;
  waves: Float32Array;
  waveA: Float32Array;
  /** Kernschein: x, y, Radius, Deckkraft der Mitte */
  glow: [number, number, number, number];
  /** Herz: x, y, Größe */
  heart: [number, number, number] | null;
  /** Nebengänge (Boden), Dreiecke: x, y, u, v, a */
  floor: Float32Array;
  floorN: number;
  /** Saum der Hauptwände bzw. der Nebengänge (nur außerhalb des Hauptschlauchs), Dreiecke: x, y, u, v, a */
  saum: Float32Array;
  saumN: number;
  saumOut: Float32Array;
  saumOutN: number;
}

export const HIVE_GL_WAVES = 16;

const VS_SCREEN = `#version 300 es
in vec2 aPos;
out vec2 vW;
out vec3 vUva;
void main() { vW = vec2(0.0); vUva = vec3(0.0); gl_Position = vec4(aPos, 0.0, 1.0); }`;

const VS_WORLD = `#version 300 es
in vec2 aPos;
in vec3 aUva;
uniform vec2 uRes;
uniform float uS;
uniform vec2 uO;
out vec2 vW;
out vec3 vUva;
void main() {
  vW = aPos; vUva = aUva;
  vec2 d = aPos * uS + uO;
  gl_Position = vec4(d.x / uRes.x * 2.0 - 1.0, 1.0 - d.y / uRes.y * 2.0, 0.0, 1.0);
}`;

const FS_HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uS;
uniform vec2 uO;
uniform vec4 uBox;
uniform vec2 uCam;
uniform highp sampler2D uEdge;
uniform float uEdgeY0;
uniform float uEdgeStep;
uniform int uEdgeN;
in vec2 vW;
in vec3 vUva;
out vec4 o;
const vec3 BG = vec3(4.0, 1.0, 9.0) / 255.0;
vec2 worldAt() { return (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uO) / uS; }
bool inBox(vec2 w) { return w.x >= uBox.x && w.x <= uBox.z && w.y >= uBox.y && w.y <= uBox.w; }
bool inEdges(float y) { return y >= uEdgeY0 && y <= uEdgeY0 + uEdgeStep * float(uEdgeN - 1); }
vec4 edgeAt(float y) {
  float f = (y - uEdgeY0) / uEdgeStep, n = float(uEdgeN - 1);
  float i0 = clamp(floor(f), 0.0, n), i1 = min(i0 + 1.0, n);
  return mix(texelFetch(uEdge, ivec2(int(i0), 0), 0), texelFetch(uEdge, ivec2(int(i1), 0), 0), clamp(f - i0, 0.0, 1.0));
}
`;

/** Boden: Vollbild (mit Kernboden, Kernschein und Ausblendung zur Öffnung) oder Gangfläche (nur Boden) */
const FS_FLOOR = `${FS_HEAD}
uniform sampler2D uBoden;
uniform sampler2D uKern;
uniform float uHasKern;
uniform float uCoreY;
uniform float uEntryY;
uniform vec4 uGlow;
uniform int uMode;
void main() {
  vec2 w = uMode == 0 ? worldAt() : vW;
  if (uMode == 0 && !inBox(w)) { o = vec4(BG, 1.0); return; }
  vec2 p = w - uCam * 0.15;
  vec3 c = texture(uBoden, p / 760.0).rgb;
  if (uMode == 0) {
    float yF = uEntryY - 300.0;
    c = mix(BG, c, w.y <= yF ? 1.0 : clamp(1.0 - (w.y - yF) / 342.0, 0.0, 1.0));
    float r = distance(w, uGlow.xy) / uGlow.z;
    if (r < 1.0) {
      vec3 a = vec3(0.706, 0.361, 1.0) * uGlow.w, b = vec3(0.416, 0.169, 0.690) * 0.05;
      c += r < 0.35 ? mix(a, b, r / 0.35) : mix(b, vec3(0.0), (r - 0.35) / 0.65);
    }
    if (uHasKern > 0.5) {
      float k = clamp(1.0 - (w.y - (uCoreY + 120.0)) / 400.0, 0.0, 1.0);
      if (k > 0.0) c = mix(c, texture(uKern, p / 760.0).rgb, k);
    }
  }
  o = vec4(c, 1.0);
}`;

/** Wände (außerhalb der Kanten) und Schatten am Wandfuß (innen, halbdurchsichtig) */
const FS_WALL = `${FS_HEAD}
uniform sampler2D uWand;
uniform sampler2D uGlanz;
uniform sampler2D uAdern;
uniform sampler2D uRot;
uniform vec4 uLight;
uniform vec4 uWave[${HIVE_GL_WAVES}];
uniform vec2 uWaveA[${HIVE_GL_WAVES}];
uniform int uWaveN;
uniform float uCapY;
uniform float uEntryY;
float stroke(float d, float half_) { return 1.0 - smoothstep(half_ - 3.0, half_ + 3.0, d); }
float foot(float d) {
  return 1.0 - (1.0 - 0.22 * stroke(d, 85.0)) * (1.0 - 0.25 * stroke(d, 45.0)) * (1.0 - 0.3 * stroke(d, 18.0));
}
void main() {
  vec2 w = worldAt();
  if (!inBox(w) || !inEdges(w.y)) discard;
  vec4 e = edgeAt(w.y);
  if (w.x > e.x && w.x < e.y) {
    if (w.y < uCapY || w.y > uEntryY) discard;
    float a = max(foot(w.x - e.x) * e.z, foot(e.y - w.x) * e.w);
    if (a < 0.003) discard;
    o = vec4(vec3(2.0, 0.0, 6.0) / 255.0 * a, a);
    return;
  }
  vec2 uv = w / 620.0;
  vec3 c = texture(uWand, uv).rgb;
  vec2 d = w - uLight.xy;
  float dist = length(d);
  if (dist < uLight.w) {
    float q = atan(d.y, d.x) - uLight.z, da = abs(atan(sin(q), cos(q)));
    float s = 0.07 * (1.0 - smoothstep(0.49, 0.51, da)) + 0.08 * (1.0 - smoothstep(0.35, 0.37, da))
      + 0.09 * (1.0 - smoothstep(0.21, 0.23, da)) + 0.09 * (1.0 - smoothstep(0.09, 0.11, da));
    if (s > 0.0) c += texture(uGlanz, uv).rgb * s;
  }
  for (int i = 0; i < ${HIVE_GL_WAVES}; i++) {
    if (i >= uWaveN) break;
    vec4 wv = uWave[i];
    float r = distance(w, wv.xy);
    if (r < wv.z && r > wv.w) c += texture(uAdern, uv).rgb * uWaveA[i].x + texture(uRot, uv).rgb * uWaveA[i].y;
  }
  o = vec4(c, 1.0);
}`;

/** Bildstreifen und Herz: vormultipliziert, mit Deckkraft je Ecke; uOuter: nur außerhalb des Hauptschlauchs */
const FS_SPRITE = `${FS_HEAD}
uniform sampler2D uTex;
uniform float uOuter;
void main() {
  if (uOuter > 0.5 && inEdges(vW.y)) { vec4 e = edgeAt(vW.y); if (vW.x > e.x && vW.x < e.y) discard; }
  o = texture(uTex, vUva.xy) * vUva.z;
}`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

export class HiveGL {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private lost = false;
  private floorP: Prog;
  private floorWP: Prog;
  private wallP: Prog;
  private spriteP: Prog;
  private screenVao: WebGLVertexArrayObject;
  private worldVao: WebGLVertexArrayObject;
  private worldBuf: WebGLBuffer;
  private edgeTex: WebGLTexture;
  private tex = new Map<string, { src: TexImageSource; t: WebGLTexture }>();
  private aniso: number;
  private anisoExt: EXT_texture_filter_anisotropic | null;

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    this.anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
    this.aniso = this.anisoExt ? gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 0;
    this.floorP = this.prog(VS_SCREEN, FS_FLOOR);
    this.floorWP = this.prog(VS_WORLD, FS_FLOOR);
    this.wallP = this.prog(VS_SCREEN, FS_WALL);
    this.spriteP = this.prog(VS_WORLD, FS_SPRITE);
    // Vollbild-Dreieck
    this.screenVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.screenVao);
    const sb = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, sb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // Weltgeometrie: x, y, u, v, a
    this.worldVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.worldVao);
    this.worldBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.worldBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
    gl.bindVertexArray(null);
    this.edgeTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.edgeTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** WebGL 2 verfügbar? Sonst null (dann zeichnet das Spiel wie bisher in 2D) */
  static create(): HiveGL | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { alpha: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    try {
      return new HiveGL(c, gl);
    } catch {
      return null;
    }
  }

  get ok(): boolean {
    return !this.lost && !this.gl.isContextLost();
  }

  private prog(vs: string, fs: string): Prog {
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
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.bindAttribLocation(p, 1, 'aUva');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'Programm');
    const u: Prog['u'] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  /** Textur je Name; neu hochgeladen nur, wenn sich das Bild ändert (andere Variante) */
  private texture(name: string, src: TexImageSource, repeat: boolean): WebGLTexture {
    const have = this.tex.get(name);
    if (have && have.src === src) return have.t;
    const gl = this.gl;
    if (have) gl.deleteTexture(have.t);
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (this.anisoExt && this.aniso > 1) gl.texParameterf(gl.TEXTURE_2D, this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, this.aniso);
    this.tex.set(name, { src, t });
    return t;
  }

  private bind(prog: Prog, unit: number, name: string, t: WebGLTexture): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(prog.u[name] ?? null, unit);
  }

  private common(prog: Prog, f: HiveGLFrame): void {
    const gl = this.gl, u = prog.u;
    gl.useProgram(prog.p);
    gl.uniform2f(u.uRes ?? null, f.W, f.H);
    gl.uniform1f(u.uS ?? null, f.s);
    gl.uniform2f(u.uO ?? null, f.ox, f.oy);
    gl.uniform4f(u.uBox ?? null, f.box[0], f.box[1], f.box[2], f.box[3]);
    gl.uniform2f(u.uCam ?? null, f.camX, f.camY);
    gl.uniform1f(u.uEdgeY0 ?? null, f.edgeY0);
    gl.uniform1f(u.uEdgeStep ?? null, f.edgeStep);
    gl.uniform1i(u.uEdgeN ?? null, f.edgeN);
    if (u.uEdge) this.bind(prog, 7, 'uEdge', this.edgeTex);
  }

  private tris(data: Float32Array, n: number): void {
    if (n <= 0) return;
    const gl = this.gl;
    gl.bindVertexArray(this.worldVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.worldBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 5), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, n);
  }

  render(f: HiveGLFrame, tx: HiveTexSet): void {
    if (!this.ok) return;
    const gl = this.gl, c = this.canvas;
    if (c.width !== f.W || c.height !== f.H) { c.width = f.W; c.height = f.H; }
    gl.viewport(0, 0, f.W, f.H);
    const T = {
      wand: this.texture('wand', tx.wand, true),
      boden: this.texture('boden', tx.boden, true),
      glanz: this.texture('glanz', tx.glanz, true),
      adern: this.texture('adern', tx.adern, true),
      rot: this.texture('adernRot', tx.adernRot, true),
      saum: this.texture('saum', tx.saum, false),
      kern: tx.kernboden ? this.texture('kernboden', tx.kernboden, true) : null,
      heart: tx.heart ? this.texture('heart', tx.heart, false) : null,
    };
    // Wandkanten als Datentextur
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, this.edgeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, Math.max(1, f.edgeN), 1, 0, gl.RGBA, gl.FLOAT, f.edges.subarray(0, Math.max(1, f.edgeN) * 4));

    // 1. Boden mit Kernboden und Kernschein (deckend, ganzes Bild)
    gl.disable(gl.BLEND);
    let P = this.floorP;
    this.common(P, f);
    this.bind(P, 0, 'uBoden', T.boden);
    this.bind(P, 1, 'uKern', T.kern ?? T.boden);
    gl.uniform1f(P.u.uHasKern ?? null, T.kern ? 1 : 0);
    gl.uniform1f(P.u.uCoreY ?? null, f.coreY);
    gl.uniform1f(P.u.uEntryY ?? null, f.entryY);
    gl.uniform4f(P.u.uGlow ?? null, f.glow[0], f.glow[1], f.glow[2], f.glow[3]);
    gl.uniform1i(P.u.uMode ?? null, 0);
    gl.bindVertexArray(this.screenVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // 2. Herz mit Adernkranz (unter den Wänden)
    if (f.heart && T.heart) {
      P = this.spriteP;
      this.common(P, f);
      this.bind(P, 0, 'uTex', T.heart);
      gl.uniform1f(P.u.uOuter ?? null, 0);
      const [x, y, s] = f.heart, h = s / 2;
      this.tris(new Float32Array([x - h, y - h, 0, 0, 1, x + h, y - h, 1, 0, 1, x + h, y + h, 1, 1, 1, x - h, y - h, 0, 0, 1, x + h, y + h, 1, 1, 1, x - h, y + h, 0, 1, 1]), 6);
    }
    // 3. Wände und Fußschatten
    P = this.wallP;
    this.common(P, f);
    this.bind(P, 0, 'uWand', T.wand);
    this.bind(P, 1, 'uGlanz', T.glanz);
    this.bind(P, 2, 'uAdern', T.adern);
    this.bind(P, 3, 'uRot', T.rot);
    gl.uniform4f(P.u.uLight ?? null, f.light[0], f.light[1], f.light[2], f.light[3]);
    gl.uniform4fv(P.u.uWave ?? null, f.waves);
    gl.uniform2fv(P.u.uWaveA ?? null, f.waveA);
    gl.uniform1i(P.u.uWaveN ?? null, f.waveN);
    gl.uniform1f(P.u.uCapY ?? null, f.capY);
    gl.uniform1f(P.u.uEntryY ?? null, f.entryY);
    gl.bindVertexArray(this.screenVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // 4. Saum der Hauptwände
    P = this.spriteP;
    this.common(P, f);
    this.bind(P, 0, 'uTex', T.saum);
    gl.uniform1f(P.u.uOuter ?? null, 0);
    this.tris(f.saum, f.saumN);
    // 5. Böden der Nebengänge (schneiden hineinragende Saumstücke ab)
    if (f.floorN > 0) {
      gl.disable(gl.BLEND);
      P = this.floorWP;
      this.common(P, f);
      this.bind(P, 0, 'uBoden', T.boden);
      this.bind(P, 1, 'uKern', T.kern ?? T.boden);
      gl.uniform1i(P.u.uMode ?? null, 1);
      this.tris(f.floor, f.floorN);
      gl.enable(gl.BLEND);
    }
    // 6. Saum der Nebengänge, nur außerhalb des Hauptschlauchs
    P = this.spriteP;
    this.common(P, f);
    this.bind(P, 0, 'uTex', T.saum);
    gl.uniform1f(P.u.uOuter ?? null, 1);
    this.tris(f.saumOut, f.saumOutN);
    gl.bindVertexArray(null);
  }
}

/** Wachsende Ablage für Dreiecke (x, y, u, v, a je Ecke), wird jedes Bild neu befüllt */
export class TriBuf {
  data = new Float32Array(6000);
  n = 0;
  reset(): void { this.n = 0; }
  private grow(k: number): void {
    if ((this.n + k) * 5 <= this.data.length) return;
    const d = new Float32Array(Math.max(this.data.length * 2, (this.n + k) * 5));
    d.set(this.data);
    this.data = d;
  }
  /** Viereck aus vier Ecken (a, b, c, d im Umlauf) */
  quad(ax: number, ay: number, au: number, av: number, bx: number, by: number, bu: number, bv: number, cx: number, cy: number, cu: number, cv: number, dx: number, dy: number, du: number, dv: number, al: number): void {
    this.grow(6);
    const d = this.data;
    let i = this.n * 5;
    for (const [x, y, u, v] of [[ax, ay, au, av], [bx, by, bu, bv], [cx, cy, cu, cv], [ax, ay, au, av], [cx, cy, cu, cv], [dx, dy, du, dv]]) {
      d[i++] = x; d[i++] = y; d[i++] = u; d[i++] = v; d[i++] = al;
    }
    this.n += 6;
  }
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
    this.grow(3);
    const d = this.data;
    let i = this.n * 5;
    for (const [x, y] of [[ax, ay], [bx, by], [cx, cy]]) { d[i++] = x; d[i++] = y; d[i++] = 0; d[i++] = 0; d[i++] = 1; }
    this.n += 3;
  }
  /** gefüllter Kreis als Fächer */
  disc(x: number, y: number, r: number, seg: number): void {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      this.tri(x, y, x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r);
    }
  }
}

let shared: HiveGL | null | undefined;
/** eine Zeichenfläche für alle Hive-Flüge (iOS begrenzt die Zahl gleichzeitiger WebGL-Kontexte) */
export function hiveGL(): HiveGL | null {
  if (shared === undefined || (shared && !shared.ok)) shared = HiveGL.create();
  return shared;
}
/** vorhandene Ebene, ohne eine anzulegen */
hiveGL.peek = (): HiveGL | null => shared ?? null;
