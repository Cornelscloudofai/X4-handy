// Nachbearbeitung: helle Stellen überstrahlen weich (Kette aus kleiner werdenden Bildern), dann Filmkurve, Randabdunklung, feines Korn.
import { Camera, HalfFloatType, LinearFilter, Mesh, NoBlending, PlaneGeometry, RGBAFormat, Scene, ShaderChunk, ShaderMaterial, Vector2, WebGLRenderTarget, type Texture, type WebGLRenderer } from 'three';

const ECKEN = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const ziel = (b: number, h: number) => new WebGLRenderTarget(b, h, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });

export class Nachbild {
  private szene = new Scene();
  private kamera = new Camera();
  private flaeche: Mesh;
  private stufen: WebGLRenderTarget[] = [];
  haupt: WebGLRenderTarget;
  private runter = new ShaderMaterial({ blending: NoBlending, depthTest: false, depthWrite: false, uniforms: { b: { value: null }, s: { value: new Vector2() }, erst: { value: 0 } }, vertexShader: ECKEN, fragmentShader: `
    varying vec2 u; uniform sampler2D b; uniform vec2 s; uniform float erst;
    vec3 h(vec2 o) { vec3 c = min(texture2D(b, u + o * s).rgb, vec3(24.0)); if (erst > 0.5) { float l = max(c.r, max(c.g, c.b)); if (!(l >= 0.0 && l <= 24.0)) return vec3(0.0); /* ungültige Werte nie überstrahlen lassen */ c *= smoothstep(0.55, 1.9, l); c /= 1.0 + l * 0.06; } return c; }
    void main() { vec3 c = h(vec2(0.0)) * 0.125 + (h(vec2(-1., -1.)) + h(vec2(1., -1.)) + h(vec2(-1., 1.)) + h(vec2(1., 1.))) * 0.125 + (h(vec2(-2., 0.)) + h(vec2(2., 0.)) + h(vec2(0., -2.)) + h(vec2(0., 2.))) * 0.0625 + (h(vec2(-2., -2.)) + h(vec2(2., -2.)) + h(vec2(-2., 2.)) + h(vec2(2., 2.))) * 0.03125; gl_FragColor = vec4(c, 1.0); }` });
  private rauf = new ShaderMaterial({ transparent: true, blending: 2, depthTest: false, depthWrite: false, uniforms: { b: { value: null }, s: { value: new Vector2() }, k: { value: 1 } }, vertexShader: ECKEN, fragmentShader: `
    varying vec2 u; uniform sampler2D b; uniform vec2 s; uniform float k;
    void main() { vec3 c = texture2D(b, u).rgb * 4.0; c += (texture2D(b, u + s * vec2(1, 0)).rgb + texture2D(b, u - s * vec2(1, 0)).rgb + texture2D(b, u + s * vec2(0, 1)).rgb + texture2D(b, u - s * vec2(0, 1)).rgb) * 2.0; c += texture2D(b, u + s).rgb + texture2D(b, u - s).rgb + texture2D(b, u + s * vec2(1, -1)).rgb + texture2D(b, u + s * vec2(-1, 1)).rgb; gl_FragColor = vec4(c / 16.0 * k, 1.0); }` });
  private fertig = new ShaderMaterial({ blending: NoBlending, depthTest: false, depthWrite: false, uniforms: { b: { value: null }, g: { value: null }, toneMappingExposure: { value: 1 }, zeit: { value: 0 }, schwarz: { value: 0 } }, vertexShader: ECKEN, fragmentShader: `
    varying vec2 u; uniform sampler2D b, g; uniform float zeit, schwarz;
    ${ShaderChunk.tonemapping_pars_fragment}
    float korn(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + zeit) * 43758.5453); }
    void main() { vec3 c = texture2D(b, u).rgb + texture2D(g, u).rgb * 0.10; vec2 q = u - vec2(0.5, 0.56); c *= 1.0 - 0.75 * smoothstep(0.25, 0.95, dot(q, q) * 2.1);
      c = AgXToneMapping(c); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(vec3(0.0), mix(vec3(l), c, 1.28)); c = pow(c, vec3(1.22)) * 1.14;
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); c += (korn(u * 917.0) - 0.5) * 0.014; gl_FragColor = vec4(mix(c, vec3(0.020, 0.055, 0.068), schwarz), 1.0); }` });

  constructor(private r: WebGLRenderer) {
    this.flaeche = new Mesh(new PlaneGeometry(2, 2), this.runter); this.flaeche.frustumCulled = false; this.szene.add(this.flaeche);
    this.haupt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter });
  }

  groesse(b: number, h: number): void {
    this.haupt.setSize(b, h); for (const s of this.stufen) s.dispose(); this.stufen = [];
    for (let i = 0; i < 7; i++) { b = Math.max(2, b >> 1); h = Math.max(2, h >> 1); this.stufen.push(ziel(b, h)); }
  }

  private zeichne(m: ShaderMaterial, wohin: WebGLRenderTarget | null): void {
    this.flaeche.material = m; this.r.setRenderTarget(wohin); this.r.render(this.szene, this.kamera);
  }

  zeige(belichtung: number, zeit: number, schwarz: number): void {
    const auto = this.r.autoClear; this.r.autoClear = false; let q: Texture = this.haupt.texture, b = this.haupt.width, h = this.haupt.height;
    this.stufen.forEach((s, i) => { const w = this.runter.uniforms; w.b.value = q; w.s.value.set(1 / b, 1 / h); w.erst.value = i ? 0 : 1; this.zeichne(this.runter, s); q = s.texture; b = s.width; h = s.height; });
    for (let i = this.stufen.length - 1; i > 0; i--) { const s = this.stufen[i], w = this.rauf.uniforms; w.b.value = s.texture; w.s.value.set(1 / s.width, 1 / s.height); w.k.value = 0.9; this.zeichne(this.rauf, this.stufen[i - 1]); }
    const w = this.fertig.uniforms; w.b.value = this.haupt.texture; w.g.value = this.stufen[0].texture; w.toneMappingExposure.value = belichtung; w.zeit.value = zeit % 7; w.schwarz.value = schwarz; this.zeichne(this.fertig, null);
    this.r.autoClear = auto;
  }

  weg(): void { this.haupt.dispose(); for (const s of this.stufen) s.dispose(); this.flaeche.geometry.dispose(); this.runter.dispose(); this.rauf.dispose(); this.fertig.dispose(); }
}
