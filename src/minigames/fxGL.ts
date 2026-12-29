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

const KIND: Record<Particle['kind'], number> = { dot: 0, fire: 1, smoke: 2, ring: 3, spark: 4, chunk: 5, flash: 6, ember: 7 };
/** Gleitkommazahlen je Teilchen: x, y, Halbmaße (ex, ey), Drehung, p1, p2, Art, Farbe (r, g, b), f, deckend, Zufall, Alter 0–1 */
const STRIDE = 15;

const VS = `#version 300 es
in vec2 aCorner;
in vec4 aA;   // x, y, ex, ey
in vec4 aB;   // Drehung, p1, p2, Art
in vec4 aC;   // r, g, b, f
in vec3 aD;   // deckend, Zufall, Alter
uniform vec2 uRes;
uniform mat3 uM; // Welt → Gerät
out vec2 vL;
flat out vec4 vB;
flat out vec4 vC;
flat out vec3 vD;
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
flat in vec3 vD;
uniform float uPx; // Weltpunkte je Gerätepixel
uniform sampler2D uCrystal; // Kristallbilder nebeneinander (Hive-Kristalle)
uniform float uCrystalN;    // Anzahl (0: noch nicht geladen)
out vec4 o;
float cover(float d) { return clamp(d / uPx + 0.5, 0.0, 1.0); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), u.x), u.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return s;
}
// Glut: von der dunklen Farbe des Feuers über seine Farbe und eine helle Stufe zu Weiß (je Fraktion eigene Farbe)
vec3 heatRamp(float h, vec3 col) {
  vec3 hi = mix(col, vec3(1.0, 0.95, 0.85), 0.55);
  if (h > 0.75) return mix(hi, vec3(1.0, 0.97, 0.92), (h - 0.75) / 0.25);
  if (h > 0.45) return mix(col, hi, (h - 0.45) / 0.3);
  return mix(col * vec3(0.32, 0.18, 0.2), col, h / 0.45);
}
void main() {
  int k = int(vB.w + 0.5);
  vec3 col = vC.rgb;
  float f = vC.a, seed = vD.y, q = vD.z;
  float d = length(vL);
  bool solid = vD.x > 0.5;
  vec3 c = col;
  float a = 0.0;
  // Punkt; große Punkte (Mündungsblitze) sind weiche Lichtkugeln statt flacher Scheiben
  if (k == 0) { float g = d / max(vB.y, 1e-3); a = f * mix(0.9 * cover(vB.y - d), exp(-g * g * 4.5) * cover(vB.y - d), smoothstep(3.0, 7.0, vB.y)); }
  else if (k == 1) {
    // Feuerball: brodelnde Flammen (Rauschen), heißer Kern, Rand löst sich mit der Zeit auf
    vec2 uv = vL / vB.y;
    float t = d / vB.y;
    float n = fbm(uv * 2.2 + seed * 31.0 + vec2(0.0, -q * 1.4)), n2 = fbm(uv * 5.0 + seed * 17.0 - q * 2.2);
    float edge = t + (n - 0.5) * 0.6 + (n2 - 0.5) * 0.22 + q * 0.3;
    float mask = 1.0 - smoothstep(0.6, 1.0, edge);
    if (mask <= 0.0) discard;
    float heat = clamp((1.0 - edge) * 1.6 * (1.0 - q * 0.85) + 0.08, 0.0, 1.0);
    c = heatRamp(heat, col);
    a = mask * f * (0.5 + 0.65 * heat);
  }
  else if (k == 2) {
    // Rauch: wogende Wolke mit Struktur, anfangs vom Feuer angeleuchtet
    vec2 uv = vL / vB.y;
    float t = d / vB.y;
    float n = fbm(uv * 1.8 + seed * 13.0 + q * 0.7), n2 = fbm(uv * 4.2 + seed * 7.0 - q * 0.4);
    float edge = t + (n - 0.5) * 0.75 + (n2 - 0.5) * 0.25;
    float dens = (1.0 - smoothstep(0.3, 1.0, edge)) * (0.55 + 0.45 * n2);
    if (dens <= 0.0) discard;
    vec3 lit = vB.z > 0.5 ? vec3(0.7, 0.35, 1.0) : vec3(1.0, 0.45, 0.15);
    c = col * (0.7 + 0.6 * n) + lit * max(0.0, 0.35 - q) * 1.4 * (1.0 - t);
    a = 0.55 * f * dens;
  }
  else if (k == 3) {
    // Druckwelle: weicher, flimmernder Ring mit schwachem Schein nach innen
    float dd = (d - vB.y) / max(vB.z, uPx), ang = atan(vL.y, vL.x);
    float ripple = 0.8 + 0.2 * sin(ang * 11.0 + seed * 40.0) * sin(ang * 5.0 - seed * 13.0);
    a = 0.6 * f * (exp(-dd * dd * 2.5) * ripple + 0.12 * (1.0 - smoothstep(0.0, vB.y, d)));
  }
  else if (k == 4) {
    // Funke: weißglühender Kern, farbiger Schein
    float dx = max(abs(vL.x) - vB.y, 0.0), r = length(vec2(dx, vL.y)), w = vB.z;
    float core = cover(w * 0.5 - r), halo = exp(-r / max(w * 1.3, uPx)) * 0.45;
    c = (mix(col, vec3(1.0), 0.6) * core + col * halo) / max(core + halo, 1e-3);
    a = 0.9 * f * (core + halo);
  }
  else if (k == 5 && int(vB.z + 0.5) == 1 && uCrystalN > 0.5) {
    // Kristallsplitter (Kha'ak): echtes Kristallbild, zufällig gewählt und gedreht, glüht nach und kühlt ab
    vec2 uv = vL / (vB.y * 1.5) * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
    float idx = floor(seed * uCrystalN * 0.999);
    vec4 tx = texture(uCrystal, vec2((idx + uv.x) / uCrystalN, uv.y));
    if (tx.a <= 0.01) discard;
    float heat = pow(max(0.0, 1.0 - q * 1.3), 1.5);
    vec3 base = tx.rgb / max(tx.a, 1e-3);
    float lum = dot(base, vec3(0.299, 0.587, 0.114));
    c = mix(base, base * col / max(1e-3, max(col.r, max(col.g, col.b))), 0.3) * (0.85 + 0.9 * heat) + mix(col, vec3(1.0), 0.5) * pow(lum, 2.0) * heat * 1.2;
    a = tx.a * min(1.0, f * 3.0);
    solid = true;
  }
  else if (k == 5) {
    // Splitter: kantiges Metall (Dreieck je Zufall), Licht- und Schattenseite, Glanzkante, glühende Ränder, die abkühlen
    float s = vB.y, a0 = seed * 6.283, h1 = fract(seed * 7.13), h2 = fract(seed * 3.71);
    int tone = int(vB.z + 0.5);
    vec2 v0 = vec2(cos(a0), sin(a0)) * (0.8 + 0.4 * h1);
    vec2 v1 = vec2(cos(a0 + 2.1 + h1 * 0.7), sin(a0 + 2.1 + h1 * 0.7)) * (0.55 + 0.35 * h2);
    vec2 v2 = vec2(cos(a0 + 4.1 + h2 * 0.6), sin(a0 + 4.1 + h2 * 0.6)) * (0.5 + 0.4 * h1);
    if (tone == 1) {
      // Kristall: lange, schmale Nadel
      vec2 ax = vec2(cos(a0), sin(a0)), nx = vec2(-ax.y, ax.x);
      v0 = ax * (1.15 + 0.3 * h1); v1 = -ax * (0.75 + 0.2 * h2) + nx * (0.22 + 0.12 * h2); v2 = -ax * (0.7 + 0.2 * h1) - nx * (0.2 + 0.1 * h1);
    }
    vec2 p = vL / s;
    vec2 V[3] = vec2[3](v0, v1, v2);
    float m = 1e9;
    float cr = (v1.x - v0.x) * (v2.y - v0.y) - (v1.y - v0.y) * (v2.x - v0.x);
    for (int i = 0; i < 3; i++) {
      vec2 A = V[i], B = V[(i + 1) % 3], e = normalize(B - A);
      float dist = ((p - A).x * e.y - (p - A).y * e.x) * (cr > 0.0 ? -1.0 : 1.0);
      m = min(m, dist);
    }
    float inside = cover(m * s);
    if (inside <= 0.0) discard;
    vec2 ctr = (v0 + v1 + v2) / 3.0, rd = ctr - v0;
    float side = sign(rd.x * (p - v0).y - rd.y * (p - v0).x);
    float shade = side > 0.0 ? 0.62 + 0.33 * cos(vB.x + seed * 5.0) : 0.5 + 0.3 * cos(vB.x + seed * 5.0 + 2.4);
    float rim = 1.0 - smoothstep(0.0, 0.16, m);
    vec3 metal = mix(vec3(0.45, 0.43, 0.41), col, 0.45) * shade + vec3(0.9, 0.9, 1.0) * rim * 0.25 * max(0.0, cos(vB.x * 1.3 + seed * 9.0));
    float heat = pow(max(0.0, 1.0 - q * 1.5), 2.0);
    vec3 glowC = tone == 2 ? vec3(1.0, 0.16, 0.1) : tone == 3 ? vec3(0.75, 0.88, 1.0) : vec3(1.0, 0.45, 0.12);
    vec3 emis = glowC * heat * (0.3 + rim * 1.3);
    c = metal + emis;
    a = inside * min(1.0, f * 3.0);
    if (tone == 1) {
      // Kristall: durchscheinend, leuchtet von innen (Mittellinie) und an den Kanten, glimmt lange nach
      float core = exp(-abs(dot(p - (v1 + v2) * 0.5, normalize(vec2(-(v0 - (v1 + v2) * 0.5).y, (v0 - (v1 + v2) * 0.5).x)))) * 7.0);
      c = col * (0.45 + 0.35 * shade) + mix(col, vec3(1.0), 0.5) * (core * 0.8 + rim * 0.9) * (0.5 + 0.5 * pow(max(0.0, 1.0 - q), 1.5));
      a *= 0.78;
    }
    solid = true;
  }
  else if (k == 6) {
    // Lichtblitz beim Zünden
    float t = d / vB.y;
    if (t >= 1.0) discard;
    c = mix(vec3(1.0, 0.98, 0.92), col, t);
    a = f * f * pow(1.0 - t, 2.2);
  }
  else {
    // Glut: kleiner heller Kern mit Schein, flackert
    float core = cover(vB.y - d), halo = exp(-d / max(vB.y * 1.2, uPx)) * 0.4;
    float fl = 0.6 + 0.4 * sin(q * 70.0 + seed * 40.0) * sin(q * 23.0 + seed * 11.0);
    c = mix(vec3(1.0, 0.88, 0.55), col, 0.45);
    a = f * fl * (0.95 * core + halo);
  }
  if (a <= 0.002) discard;
  o = vec4(c * a, solid ? a : 0.0);
}`;

/** Dunkelheit im Hive (Weltkoordinaten), je Bild */
export interface DarkFrame {
  /** Grundfarbe und Deckkraft der Dunkelheit */
  base: [number, number, number, number];
  /** Scheinwerfer: x, y, Richtung; Reichweite des Lichtkegels und des Dunsts darin */
  light: [number, number, number];
  coneR: number;
  hazeR: number;
  /** halber Öffnungswinkel des Kegels */
  coneHalf: number;
  /** Schein ums Schiff und Licht des Kerns: x, y, Radius, Stärke */
  glow: [number, number, number, number][];
  /** Schließmuskeln in der Nähe: Mitte x, Höhe, Seite (1/−1), Halbbreite des Rings, Höhe des Rings, Öffnung 0–1, halbe Weite */
  gates: { cx: number; y: number; sd: number; rx: number; ry: number; open: number; hw: number }[];
  /** Wandkanten (wie die Hive-Ebene): xL, xR je Stützstelle; n = 0: unbekannt */
  edgeY0: number;
  edgeStep: number;
  edgeN: number;
  edges: Float32Array;
  /** Unruhe-Rand (Gerätepixel): Mitte, Innen- und Außenradius, Deckkraft außen */
  vig: [number, number, number, number, number];
}

/** Nebel (Gerätepixel, ohne Wackeln wie bisher), je Bild */
export interface FogFrame {
  /** Gerät → Welt: w = cam + d / s */
  s: number;
  camX: number;
  /** Kameradrehung (Winkel) und Drehpunkt in Gerätepixeln */
  rot?: number;
  piv?: [number, number];
  camY: number;
  /** Dunst: Farbe (0–1) und Deckkraft, Sichtweite um die Hülle (Welt) */
  haze: [number, number, number, number];
  hazeR: number;
  /** Schwaden dünner nahe der Hülle (Welt) */
  veilR: number;
  /** Abstand zur Außenhülle je Rasterzelle (Welt), Zellgröße in Gerätepixeln */
  dist: Float32Array;
  gw: number;
  gh: number;
  cell: number;
  /** Schutzziele mit Sichtkreis (Welt) */
  wards: [number, number][];
  wardR: number;
  /** Schwaden: Bild, Mitte, Breite, Höhe, Drehung, Deckkraft (Gerätepixel) */
  veils: { img: HTMLCanvasElement; x: number; y: number; w: number; h: number; rot: number; a: number }[];
  /** Licht auf den Schwaden (Gerätepixel): x, y, Radius, Farbe 0–1, Stärke */
  lights: [number, number, number, number, number, number, number][];
  /**
   * Lichtquellen, deren Licht der Nebel streut (Geschosse, Raketen, Explosionen, Triebwerke, Strahlen), je 7 Zahlen:
   * x, y, Reichweite (Gerätepixel), Farbe 0–1, Stärke. Sichtbar wird es nur so weit, wie am Ort Nebel ist
   */
  emit: Float32Array;
  emitN: number;
}

const VS_FULL = `#version 300 es
in vec2 aCorner;
void main() { gl_Position = vec4(aCorner, 0.0, 1.0); }`;

const MAX_GATES = 4, MAX_LIGHTS = 64, MAX_WARDS = 8;

const FS_DARK = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uS;
uniform vec2 uO;
uniform vec4 uBase;
uniform vec3 uLight;
uniform vec3 uCone; // Reichweite Kegel, Reichweite Dunst, halber Winkel
uniform vec4 uGlow[2];
uniform int uGateN;
uniform vec4 uGateA[${MAX_GATES}]; // cx, y, sd, rx
uniform vec4 uGateB[${MAX_GATES}]; // ry, open, hw, 0
uniform highp sampler2D uEdge;
uniform float uEdgeY0;
uniform float uEdgeStep;
uniform int uEdgeN;
uniform vec4 uVig;
uniform float uVigA;
out vec4 o;
const vec3 GATE = vec3(2.0, 0.0, 5.0) / 255.0;
vec2 edgeAt(float y, out bool ok) {
  ok = uEdgeN > 1 && y >= uEdgeY0 && y <= uEdgeY0 + uEdgeStep * float(uEdgeN - 1);
  if (!ok) return vec2(0.0);
  float f = (y - uEdgeY0) / uEdgeStep, n = float(uEdgeN - 1);
  float i0 = clamp(floor(f), 0.0, n), i1 = min(i0 + 1.0, n);
  return mix(texelFetch(uEdge, ivec2(int(i0), 0), 0).xy, texelFetch(uEdge, ivec2(int(i1), 0), 0).xy, clamp(f - i0, 0.0, 1.0));
}
// Lichtkegel (wie das frühere Lichtbild): x = Stärke, y = Entfernung 0–1
vec2 cone(vec2 w, float L) {
  vec2 d = w - uLight.xy;
  float r = length(d) / L;
  float q = atan(d.y, d.x) - uLight.z, ang = abs(atan(sin(q), cos(q)));
  if (r >= 1.0 || ang >= uCone.z) return vec2(0.0, r);
  float fa = pow(1.0 - pow(ang / uCone.z, 2.0), 1.3), fr = pow(1.0 - r, 0.75) * min(1.0, (1.0 - r) * 4.0);
  return vec2(fa * fr, r);
}
float glow(vec2 w, vec4 g) {
  float t = distance(w, g.xy) / g.z;
  if (t >= 1.0 || g.w <= 0.0) return 0.0;
  return t < 0.45 ? g.w * mix(1.0, 0.7, t / 0.45) : g.w * 0.7 * (1.0 - (t - 0.45) / 0.55);
}
// hinter dem Tor: 1 innerhalb der Schattenfläche (um grow verbreitert, um shift weiter weg), s = Abstand hinter dem Tor
float behind(vec2 w, int i, float grow, float shift, out float s) {
  vec4 a = uGateA[i], b = uGateB[i];
  s = (a.y - w.y) * a.z - shift;
  float rx = a.w + grow, dx = w.x - a.x;
  float arc = abs(dx) < rx ? b.x * 0.6 * sqrt(1.0 - (dx / rx) * (dx / rx)) : 0.0;
  if (s <= arc || s > 1400.0) return 0.0;
  bool ok;
  vec2 e = edgeAt(w.y, ok);
  if (ok && (w.x < e.x - 60.0 - grow || w.x > e.y + 60.0 + grow)) return 0.0;
  return 1.0;
}
void main() {
  vec2 dev = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), w = (dev - uO) / uS;
  float A = uBase.a;
  vec3 C = uBase.rgb * A;
  // Licht nimmt Dunkelheit weg
  float k = 1.0 - min(1.0, cone(w, uCone.x).x * 1.25);
  k *= 1.0 - glow(w, uGlow[0]);
  k *= 1.0 - glow(w, uGlow[1]);
  A *= k; C *= k;
  float hazeCut = 1.0;
  for (int i = 0; i < ${MAX_GATES}; i++) {
    if (i >= uGateN) break;
    vec4 b = uGateB[i];
    float s;
    // Dunkelheit folgt dem Gang hinter dem Tor, drei Lagen nach außen breiter und blasser
    float ry = b.x, r0 = ry * 0.6, r1 = ry + 160.0;
    for (int l = 0; l < 3; l++) {
      float grow = l == 0 ? 220.0 : l == 1 ? 110.0 : 0.0, al = l == 0 ? 0.35 : l == 1 ? 0.5 : 1.0;
      float inside = behind(w, i, grow, 0.0, s);
      float g = inside * al * clamp((s - r0) / (r1 - r0), 0.0, 1.0);
      C = GATE * g + C * (1.0 - g); A = g + A * (1.0 - g);
    }
    // Blick durch die Öffnung
    if (b.y > 0.15) {
      vec4 a = uGateA[i];
      float t = distance(w, vec2(a.x, a.y - a.z * 160.0)) / (b.z * 1.1);
      float h = t < 1.0 ? 0.55 * b.y * (1.0 - t) : 0.0;
      A *= 1.0 - h; C *= 1.0 - h;
    }
    hazeCut *= 1.0 - behind(w, i, 0.0, 110.0, s);
  }
  // Unruhe: Ränder dunkelrot
  if (uVigA > 0.0) {
    float t = clamp((distance(dev, uVig.xy) - uVig.z) / (uVig.w - uVig.z), 0.0, 1.0), v = uVigA * t;
    C = vec3(70.0, 0.0, 14.0) / 255.0 * v + C * (1.0 - v); A = v + A * (1.0 - v);
  }
  // Streulicht im Kegel: der Dunst wird vom Scheinwerfer angestrahlt (aufaddiert)
  vec2 hz = cone(w, uCone.y);
  vec3 haze = vec3(0.769, 0.749, 0.941) * hz.x * (0.5 + 0.5 * (1.0 - hz.y)) * 0.32 * hazeCut;
  o = vec4(C + haze, A);
}`;

/** Schwaden in eine eigene Fläche mischen (Bildschirm-Mischung, Reihenfolge egal) */
const VS_VEIL = `#version 300 es
in vec2 aCorner;
in vec4 aA; // x, y, w, h
in vec2 aB; // Drehung, Deckkraft
uniform vec2 uRes;
out vec2 vUv;
out float vA;
void main() {
  vec2 l = aCorner * aA.zw * 0.5;
  float c = cos(aB.x), s = sin(aB.x);
  vec2 d = aA.xy + vec2(l.x * c - l.y * s, l.x * s + l.y * c);
  gl_Position = vec4(d.x / uRes.x * 2.0 - 1.0, 1.0 - d.y / uRes.y * 2.0, 0.0, 1.0);
  vUv = aCorner * 0.5 + 0.5; vA = aB.y;
}`;
const FS_VEIL = `#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec2 vUv;
in float vA;
out vec4 o;
void main() { o = texture(uTex, vUv) * vA; }`;

/**
 * Lichtquellen in zwei Lichtspeicher addieren: nah (enger Abfall um die Quelle) und weit (breiter Abfall). Der Nebel
 * mischt sie je nach Dichte – im dichten Nebel kommt das Licht nicht weit (Auslöschung), im dünnen reicht es weit, wird
 * aber kaum gestreut
 */
const VS_EMIT = `#version 300 es
in vec2 aCorner;
in vec3 aA; // x, y, Reichweite
in vec4 aB; // Farbe, Stärke
uniform vec2 uRes;
out vec2 vL;
flat out vec4 vB;
void main() {
  vec2 d = aA.xy + aCorner * aA.z;
  gl_Position = vec4(d.x / uRes.x * 2.0 - 1.0, 1.0 - d.y / uRes.y * 2.0, 0.0, 1.0);
  vL = aCorner; vB = aB;
}`;
const FS_EMIT = `#version 300 es
precision highp float;
in vec2 vL;
flat in vec4 vB;
layout(location = 0) out vec4 oNear;
layout(location = 1) out vec4 oFar;
void main() {
  float q = dot(vL, vL);
  if (q >= 1.0) discard;
  float qn = q / 0.12;
  float wn = qn < 1.0 ? (1.0 - qn) * (1.0 - qn) / (1.0 + 10.0 * qn) : 0.0;
  float wf = (1.0 - q) * (1.0 - q) / (1.0 + 8.0 * q);
  vec3 c = vB.rgb * vB.a;
  oNear = vec4(c * wn, 0.0);
  oFar = vec4(c * wf, 0.0);
}`;

const FS_FOG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uS;
uniform vec2 uCam;
uniform vec3 uRot; // Kameradrehung: Winkel, Drehpunkt (Gerätepixel)
uniform vec4 uHaze;
uniform vec2 uR; // Dunst, Schwaden
uniform sampler2D uDist;
uniform vec2 uGrid; // Rastergröße in Gerätepixeln (gw · Zelle, gh · Zelle)
uniform sampler2D uVeil;
uniform int uWardN;
uniform vec2 uWard[${MAX_WARDS}];
uniform float uWardR;
uniform int uLightN;
uniform vec4 uLightA[${MAX_LIGHTS}]; // x, y, r, Stärke
uniform vec3 uLightC[${MAX_LIGHTS}];
uniform sampler2D uEmit;
uniform sampler2D uEmitFar;
uniform float uEmitOn;
uniform float uK;
out vec4 o;
float hazeCut(float q) {
  if (q >= 1.0) return 0.0;
  return q < 0.4 ? mix(0.9, 0.85, q / 0.4) : q < 0.75 ? mix(0.85, 0.3, (q - 0.4) / 0.35) : mix(0.3, 0.0, (q - 0.75) / 0.25);
}
float veilCut(float q) { return q >= 1.0 ? 0.0 : q < 0.5 ? mix(0.55, 0.4, q / 0.5) : mix(0.4, 0.0, (q - 0.5) / 0.5); }
void main() {
  vec2 dev = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  if (uRot.x != 0.0) { float c = cos(-uRot.x), s = sin(-uRot.x); vec2 q = dev - uRot.yz; dev = uRot.yz + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }
  vec2 w = uCam + dev / uS;
  float d = texture(uDist, dev / uGrid).r;
  // Dunst: schluckt Licht mit der Entfernung von dir und von den Schutzzielen
  float Ah = uHaze.a * (1.0 - hazeCut(d / uR.x));
  for (int i = 0; i < ${MAX_WARDS}; i++) { if (i >= uWardN) break; Ah *= 1.0 - hazeCut(distance(w, uWard[i]) / uWardR); }
  vec3 H = uHaze.rgb * Ah;
  // Schwaden mit Licht von Gewittern, Explosionen und Strahlen (nur wo Gas ist)
  vec4 v = texelFetch(uVeil, ivec2(gl_FragCoord.xy), 0);
  vec3 V = v.rgb;
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightN) break;
    vec4 L = uLightA[i];
    float t = distance(dev, L.xy) / L.z;
    if (t >= 1.0) continue;
    float al = L.w * (t < 0.45 ? mix(1.0, 0.45, t / 0.45) : mix(0.45, 0.0, (t - 0.45) / 0.55));
    V = uLightC[i] * al * v.a + V * (1.0 - al);
  }
  V *= 1.0 - veilCut(d / uR.y);
  // Dunst deckt ab, Schwaden hellen auf (Bildschirm-Mischung)
  vec3 P = H * (1.0 - V) + V;
  float A = 1.0 - (1.0 - Ah) * (1.0 - (V.r + V.g + V.b) / 3.0);
  // Streulicht: Licht der Quellen, so stark wie der Nebel am Ort dicht ist (Dunst und Gas der Schwaden); im dünnen
  // Nebel ein schwacher Hof, im dichten ein heller, weiter Schein
  if (uEmitOn > 0.5) {
    vec2 luv = gl_FragCoord.xy / uRes;
    vec3 Ln = texture(uEmit, luv).rgb, Lf = texture(uEmitFar, luv).rgb;
    // Dichte am Ort: streut (hellt auf) und schluckt (das Licht kommt nicht weit)
    float sig = min(2.0, Ah * 1.3 + dot(v.rgb, vec3(0.299, 0.587, 0.114)) * 2.6);
    vec3 S = sig * (Ln + Lf * 0.9 * exp(-sig * 2.4));
    // beleuchtetes Gas: das Streulicht nimmt zum Teil die Farbe des Nebels an
    vec3 tint = uHaze.rgb / max(1e-3, max(uHaze.r, max(uHaze.g, uHaze.b)));
    S *= mix(vec3(1.0), tint, 0.45);
    // weiche Sättigung wie bei einer Belichtung (Farbton bleibt, nichts brennt weiß aus)
    float lum = dot(S, vec3(0.299, 0.587, 0.114));
    P += S * uK * (lum > 1e-4 ? 0.3 * (1.0 - exp(-lum * 1.9)) / lum : 0.57);
  }
  o = vec4(P, A);
}`;

/**
 * Geschosse und Strahlen: je Instanz Kopf (x, y), Richtung, Spurlänge, Kern- und Hofbreite, Art, Zufall, Farbe, Stärke.
 * Arten: 0 Leuchtspur (weißglühender Kern, farbiger Hof, Spur verblasst nach hinten), 1 Flammenzunge, 2 Plasmakugel,
 * 5 Plasmaball (kochende Oberfläche, Fetzen, kurzer Schweif; Kern = Radius),
 * 3 Strahl (gleichmäßig über die Länge, flackert), 4 Ionenschleier (wabernde Wolke mit feinen Entladungen, Radius = Hof)
 */
export const BOLT_STRIDE = 12;

const VS_BOLT = `#version 300 es
in vec2 aCorner;
in vec4 aA; // x, y, Richtung, Länge
in vec4 aB; // Kern, Hof, Art, Zufall
in vec4 aC; // Farbe, Stärke
uniform vec2 uRes;
uniform mat3 uM;
out vec2 vL;
flat out vec4 vA;
flat out vec4 vB;
flat out vec4 vC;
void main() {
  float ext = abs(aB.z - 4.0) < 0.5 ? aB.y : aB.y * 3.5 + aB.x * 2.5;
  vec2 l = vec2(mix(-aA.w - ext, ext, aCorner.x * 0.5 + 0.5), aCorner.y * ext);
  float c = cos(aA.z), s = sin(aA.z);
  vec2 w = aA.xy + vec2(l.x * c - l.y * s, l.x * s + l.y * c);
  vec2 d = (uM * vec3(w, 1.0)).xy;
  gl_Position = vec4(d.x / uRes.x * 2.0 - 1.0, 1.0 - d.y / uRes.y * 2.0, 0.0, 1.0);
  vL = l; vA = aA; vB = aB; vC = aC;
}`;
const FS_BOLT = `#version 300 es
precision highp float;
in vec2 vL;
flat in vec4 vA;
flat in vec4 vB;
flat in vec4 vC;
uniform float uTime;
layout(location = 0) out vec4 o;    // Kern
layout(location = 1) out vec4 oGlow; // Hof (wird eigens begrenzt, siehe FS_EXPO)
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
void main() {
  float L = vA.w, cw = max(vB.x, 1e-3), hw = max(vB.y, 1e-3), seed = vB.w, al = vC.a;
  int k = int(vB.z + 0.5);
  vec3 col = vC.rgb, hot = vec3(1.0, 0.97, 0.9);
  float x = vL.x, y = vL.y;
  if (k == 4) {
    // Ionenschleier: langsam wabernde, türkise Wolke; feine helle Adern ziehen hindurch
    float r = length(vL) / hw;
    if (r > 1.0) { o = vec4(0.0); oGlow = vec4(0.0); return; }
    vec2 q = vL / hw * 2.2;
    float n = fbm(q + vec2(uTime * 0.35 + seed * 7.0, -uTime * 0.28));
    float n2 = fbm(q * 1.7 - vec2(uTime * 0.5, seed * 3.0));
    float body = smoothstep(1.0, 0.25, r) * (0.35 + 0.9 * n);
    float vein = pow(1.0 - abs(n2 - 0.5) * 2.0, 18.0) * smoothstep(1.0, 0.4, r);
    o = vec4(mix(col, hot, 0.5) * vein * 0.6 * al, 0.0);
    oGlow = vec4(col * body * 0.6 * al, 0.0);
    return;
  }
  if (k == 2) {
    // Plasmakugel: heißer Kern, wabernder Hof
    float r = length(vL), ang = atan(y, x);
    float n = fbm(vec2(ang * 1.6 + uTime * 2.2 + seed * 10.0, r / hw * 3.0 - uTime * 1.7));
    float core = exp(-pow(r / (cw * (0.85 + 0.35 * n)), 2.0) * 1.4);
    float halo = exp(-r / (hw * 0.55)) * (0.55 + 0.55 * n);
    o = vec4(mix(col, hot, core * 0.9) * core * 1.2 * al, 0.0);
    oGlow = vec4(col * halo * 0.45 * al, 0.0);
    return;
  }
  float t = x >= 0.0 ? 0.0 : clamp(-x / max(L, 1e-3), 0.0, 1.0);
  float d = x > 0.0 ? length(vec2(x, y)) : (x < -L ? length(vec2(x + L, y)) : abs(y));
  if (k == 5) {
    // Plasmaball: kochende Kugel mit weißglühenden Rissen, lodernden Fetzen am Rand und kurzem, zerrissenem Schweif
    float r = length(vL), ang = atan(y, x);
    vec2 q = vL / cw;
    float boil = fbm(q * 1.5 + vec2(uTime * 2.6 + seed * 17.0, -uTime * 1.9));
    float lick = fbm(vec2(cos(ang), sin(ang)) * 2.3 + vec2(seed * 9.0 - uTime * 3.4, uTime * 2.7));
    float R = cw * (0.86 + 0.42 * lick);
    float ball = smoothstep(R * 1.08, R * 0.72, r);
    float vein = pow(1.0 - abs(boil - 0.47) * 2.0, 9.0);
    float heart = exp(-pow(r / (cw * 0.62), 2.0) * 1.3);
    vec3 body = mix(col * (0.45 + 0.75 * boil), hot, clamp(heart * 0.95 + vein * 0.45, 0.0, 1.0));
    // heller Saum, damit die Kugel als Körper steht
    float rim = exp(-pow((r - R * 0.88) / (cw * 0.16), 2.0));
    // Schweif: hinter der Kugel zerfasernde Glut
    float tw = cw * (1.0 - t * 0.75), tn = fbm(vec2(x / cw * 0.7 + uTime * 7.0, y / cw * 1.3 + seed * 11.0));
    float tail = x < 0.0 && x > -L ? exp(-pow(abs(y) / (tw * (0.55 + 0.8 * tn)), 2.0) * 1.6) * pow(1.0 - t, 1.3) * smoothstep(0.25, 0.65, tn + 0.35 * (1.0 - t)) : 0.0;
    vec3 c = body * ball * 1.15 + col * rim * 0.75 + col * tail * (1.0 - ball) * 0.8;
    o = vec4(c * al, 0.0);
    oGlow = vec4(col * exp(-max(0.0, r - R * 0.8) / hw) * 0.5 * al, 0.0);
    return;
  }
  if (k == 1) {
    // Speergeschoss: gleißender, tropfenförmiger Kopf, dahinter die Flammenzunge (über die Farbe zu Rot, flackernd, gewellt)
    float n = fbm(vec2(x / cw * 0.35 - uTime * 9.0, y / cw * 0.6 + seed * 13.0));
    float w = cw * (0.85 - t * 0.6) * (0.75 + 0.6 * n);
    // vorn rund abgeschlossen, hinten spitz auslaufend
    float side = x > 0.0 ? length(vec2(x * 1.5, y)) : abs(y);
    float body = x < -L ? 0.0 : exp(-pow(side / max(w, 1e-3), 2.0) * 1.5) * pow(1.0 - t, 1.2);
    vec3 ramp = t < 0.2 ? mix(hot, col, t / 0.2) : t < 0.6 ? mix(col, vec3(1.0, 0.29, 0.11), (t - 0.2) / 0.4) : mix(vec3(1.0, 0.29, 0.11), vec3(0.4, 0.05, 0.02), (t - 0.6) / 0.4);
    // Kopf: Tropfen mit Spitze nach vorn (Mitte etwas hinter dem Nullpunkt)
    float hx = (x + cw * 0.9) / (cw * (x > -cw * 0.9 ? 1.5 : 2.6)), hy = y / (cw * 0.62);
    float hd = hx * hx + hy * hy;
    vec3 c = ramp * body * 0.95 + mix(col, hot, exp(-hd * 1.1)) * exp(-pow(hd, 1.4) * 0.9) * 1.25;
    o = vec4(c * al, 0.0);
    oGlow = vec4(col * exp(-d / hw) * pow(1.0 - t, 1.5) * 0.4 * al, 0.0);
    return;
  }
  float fade = k == 3 ? 1.0 : pow(1.0 - t, 1.5);
  float flick = k == 3 ? 0.88 + 0.12 * sin(uTime * 37.0 + seed * 20.0 + x * 0.05) : 1.0;
  float core = exp(-pow(d / cw, 2.0) * 1.5) * pow(fade, 0.6);
  float halo = exp(-d / hw) * fade;
  float head = k == 3 ? 0.0 : exp(-pow(length(vL) / (cw * 2.2), 2.0));
  vec3 c = mix(col, hot, clamp(core * 0.85 + head * 0.6, 0.0, 1.0)) * (core * 1.2 + head * 0.7);
  o = vec4(c * al * flick, 0.0);
  oGlow = vec4(col * halo * 0.42 * al * flick, 0.0);
}`;

/**
 * Belichtung: Teilchen und Geschosse werden erst mit voller Genauigkeit gesammelt und dann wie auf einem Film begrenzt.
 * Kerne laufen weich auf volle Helligkeit zu, die Höfe zusammen nie über GLOW_MAX – auch hundert Geschosse nebeneinander
 * verdecken also kein Schiff. Der Farbton bleibt dabei erhalten (nichts brennt durch bloßes Aufaddieren weiß aus)
 */
const GLOW_MAX = 0.38;
const FS_EXPO = `#version 300 es
precision highp float;
uniform sampler2D uCore;
uniform sampler2D uGlow;
uniform float uK; // Leuchtkraft (Einstellung)
out vec4 o;
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 c = texelFetch(uCore, ip, 0);
  vec3 g = texelFetch(uGlow, ip, 0).rgb;
  float m = max(c.r, max(c.g, c.b));
  if (m > 0.6) c.rgb *= (0.6 + 0.4 * (1.0 - exp(-(m - 0.6) / 0.7))) / m;
  float h = max(g.r, max(g.g, g.b));
  if (h > 1e-4) g *= uK * ${GLOW_MAX} * (1.0 - exp(-h / ${GLOW_MAX})) / h;
  // wo schon ein heller Kern sitzt, braucht es keinen Hof mehr
  o = vec4(c.rgb + g * (1.0 - min(1.0, max(c.r, max(c.g, c.b)))), min(1.0, c.a));
}`;

/** Rumpflicht: Licht der Quellen auf den Schiffsrümpfen (Rumpfmaske × Licht, aufaddiert) */
const FS_HULL = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uHull;
uniform sampler2D uEmit;
uniform sampler2D uEmitFar;
uniform float uGain;
uniform float uK;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec4 h = texture(uHull, vec2(uv.x, 1.0 - uv.y));
  if (h.a < 0.01) discard;
  vec2 luv = gl_FragCoord.xy / uRes;
  vec3 L = texture(uEmit, luv).rgb + texture(uEmitFar, luv).rgb * 0.45;
  // Belichtung: viele Schüsse zugleich schaukeln sich nicht hoch, der Rumpf wird höchstens gut halb so hell dazu
  float m = max(L.r, max(L.g, L.b));
  if (m > 1e-4) L *= uK * 0.42 * (1.0 - exp(-m / 0.42)) / m;
  // Albedo des Rumpfs (aus der Maske) mal Licht; helle Stellen glänzen etwas mehr
  vec3 alb = h.rgb / h.a;
  vec3 c = alb * L * uGain * h.a + L * pow(max(alb.r, max(alb.g, alb.b)), 3.0) * 0.35 * h.a;
  o = vec4(c, 0.0);
}`;

const rgbCache = new Map<string, [number, number, number]>();
export function rgbOf(c: string): [number, number, number] {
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
  private u: { res: WebGLUniformLocation | null; m: WebGLUniformLocation | null; px: WebGLUniformLocation | null; cry: WebGLUniformLocation | null; cryN: WebGLUniformLocation | null };
  private vao: WebGLVertexArrayObject;
  private inst: WebGLBuffer;
  private data = new Float32Array(4000 * STRIDE);
  private lost = false;
  private crystalTex: WebGLTexture | null = null;
  private crystalN = 0;
  private darkP: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
  private veilP: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
  private fogP: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
  private fullVao: WebGLVertexArrayObject;
  private veilVao: WebGLVertexArrayObject;
  private veilBuf: WebGLBuffer;
  private veilFb: WebGLFramebuffer;
  private emitP: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
  private emitVao: WebGLVertexArrayObject;
  private emitBuf: WebGLBuffer;
  private emitFb: WebGLFramebuffer;
  private emitTex: WebGLTexture;
  private emitFarTex: WebGLTexture;
  private emitSize = [0, 0];
  private lightN = 0;
  private boltP: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
  private boltVao: WebGLVertexArrayObject;
  private boltBuf: WebGLBuffer;
  private hullP: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
  private hullTex: WebGLTexture;
  /** Sammelflächen für Teilchen und Geschosse (Kerne, Höfe), danach Belichtung */
  private expoP: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
  private expoFb: WebGLFramebuffer;
  private expoTex: [WebGLTexture, WebGLTexture];
  private expoSize = [0, 0];
  private glowK = 1;
  /** Lichtspeicher mit Gleitkomma (überlagerte Lichter laufen nicht bei 1 an), sonst 8 Bit */
  private hdr: boolean;
  private veilTex: WebGLTexture;
  private veilSize = [0, 0];
  private edgeTex: WebGLTexture;
  private distTex: WebGLTexture;
  private distBuf = new Float32Array(0);
  private imgTex = new Map<HTMLCanvasElement, WebGLTexture>();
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
    this.u = { res: gl.getUniformLocation(p, 'uRes'), m: gl.getUniformLocation(p, 'uM'), px: gl.getUniformLocation(p, 'uPx'), cry: gl.getUniformLocation(p, 'uCrystal'), cryN: gl.getUniformLocation(p, 'uCrystalN') };
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const corners = gl.createBuffer()!; // auch für die Schwaden
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.inst = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    const B = STRIDE * 4;
    for (const [loc, n, off] of [[1, 4, 0], [2, 4, 16], [3, 4, 32], [4, 3, 48]] as const) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, B, off);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
    this.darkP = this.program(VS_FULL, FS_DARK, ['aCorner']);
    this.veilP = this.program(VS_VEIL, FS_VEIL, ['aCorner', 'aA', 'aB']);
    this.fogP = this.program(VS_FULL, FS_FOG, ['aCorner']);
    // Vollbild-Dreieck
    this.fullVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.fullVao);
    const fb = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, fb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // Schwaden: Ecken + je Schwade x, y, w, h, Drehung, Deckkraft
    this.veilVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.veilVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.veilBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.veilBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16);
    gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    const tex = (filter: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.edgeTex = tex(gl.NEAREST);
    this.distTex = tex(gl.LINEAR);
    this.veilTex = tex(gl.NEAREST);
    this.veilFb = gl.createFramebuffer()!;
    this.emitP = this.program(VS_EMIT, FS_EMIT, ['aCorner', 'aA', 'aB']);
    this.emitVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.emitVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.emitBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.emitBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 28, 12);
    gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    // Licht ist weich: halbe Auflösung, beim Lesen geglättet – sieht gleich aus, kostet ein Viertel
    this.emitTex = tex(gl.LINEAR);
    this.emitFarTex = tex(gl.LINEAR);
    this.emitFb = gl.createFramebuffer()!;
    this.hdr = !!gl.getExtension('EXT_color_buffer_float');
    this.boltP = this.program(VS_BOLT, FS_BOLT, ['aCorner', 'aA', 'aB', 'aC']);
    this.boltVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.boltVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.boltBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boltBuf);
    for (const [loc, off] of [[1, 0], [2, 16], [3, 32]] as const) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, BOLT_STRIDE * 4, off);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
    this.hullP = this.program(VS_FULL, FS_HULL, ['aCorner']);
    this.hullTex = tex(gl.LINEAR); this.hullW = this.hullH = 0;
    this.expoP = this.program(VS_FULL, FS_EXPO, ['aCorner']);
    this.expoTex = [tex(gl.NEAREST), tex(gl.NEAREST)];
    this.expoFb = gl.createFramebuffer()!;
  }

  /** gebundene Textur als Lichtspeicher anlegen: Gleitkomma ohne Deckkraft (4 statt 8 Byte je Punkt), sonst 8 Bit */
  private lightFormat(w: number, h: number): void {
    const gl = this.gl;
    if (this.hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, w, h, 0, gl.RGB, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
  /** ab hier in die Sammelflächen zeichnen */
  private beginExpo(W: number, H: number): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.expoFb);
    if (this.expoSize[0] !== W || this.expoSize[1] !== H) {
      gl.activeTexture(gl.TEXTURE0);
      for (const [i, t] of this.expoTex.entries()) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        // Höfe brauchen keine Deckkraft: schlankes Format
        if (i === 1) this.lightFormat(W, H);
        else if (this.hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
      }
      this.expoSize = [W, H];
    }
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  /** gesammeltes Licht belichtet auf den Bildschirm */
  private endExpo(W: number, H: number): void {
    const gl = this.gl, { p, u } = this.expoP;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.expoTex[0]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.expoTex[1]);
    gl.uniform1i(u.uCore ?? null, 0);
    gl.uniform1i(u.uGlow ?? null, 1);
    gl.uniform1f(u.uK ?? null, this.glowK);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.fullVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Geschosse und Strahlen zeichnen (aufaddiert) */
  private drawBolts(data: Float32Array, n: number, m: DOMMatrix, W: number, H: number, time: number): void {
    const gl = this.gl, { p, u } = this.boltP;
    gl.useProgram(p);
    gl.uniform2f(u.uRes ?? null, W, H);
    gl.uniformMatrix3fv(u.uM ?? null, false, [m.a, m.b, 0, m.c, m.d, 0, m.e, m.f, 1]);
    gl.uniform1f(u.uTime ?? null, time);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.boltVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boltBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * BOLT_STRIDE), gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
  }

  private hullW = 0;
  private hullH = 0;
  /** Rumpflicht: Maske der Schiffe (dieses Bild, geringe Auflösung) mal Licht */
  private drawHull(hull: HTMLCanvasElement, W: number, H: number, gain: number): void {
    const gl = this.gl, { p, u } = this.hullP;
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.hullTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    // gleiche Größe: nur den Inhalt tauschen, statt jedes Bild neuen Speicher auf dem Grafikchip anzufordern
    if (this.hullW === hull.width && this.hullH === hull.height) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, hull);
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, hull); this.hullW = hull.width; this.hullH = hull.height; }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.emitTex);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.emitFarTex);
    gl.useProgram(p);
    gl.uniform2f(u.uRes ?? null, W, H);
    gl.uniform1i(u.uHull ?? null, 5);
    gl.uniform1i(u.uEmit ?? null, 2);
    gl.uniform1i(u.uEmitFar ?? null, 3);
    gl.uniform1f(u.uGain ?? null, gain);
    gl.uniform1f(u.uK ?? null, this.glowK);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.fullVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private program(vs: string, fs: string, attrs: string[]): { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> } {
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
    attrs.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'Programm');
    const u: Record<string, WebGLUniformLocation | null> = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i)!.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }

  /** Kristallbilder für die Splitter der Kha'ak (einmal, sobald geladen; nebeneinander in voller Auflösung) */
  setCrystals(imgs: (HTMLImageElement | null)[]): void {
    if (this.crystalN || !this.ok || imgs.some((i) => !i || !i.complete || !i.naturalWidth) || typeof document === 'undefined') return;
    const list = imgs as HTMLImageElement[], S = Math.max(...list.map((i) => i.naturalWidth));
    const c = document.createElement('canvas');
    c.width = S * list.length; c.height = S;
    const g = c.getContext('2d')!;
    list.forEach((im, i) => g.drawImage(im, i * S, 0, S, S));
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.crystalTex = t;
    this.crystalN = list.length;
  }

  /** Bild (Zeichenfläche) als Textur, einmal hochgeladen, mit Mipmaps */
  private image(c: HTMLCanvasElement): WebGLTexture {
    let t = this.imgTex.get(c);
    if (t) return t;
    const gl = this.gl;
    t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.imgTex.set(c, t);
    return t;
  }

  /** Dunkelheit im Hive (vor den Teilchen) */
  private drawDark(f: DarkFrame, m: DOMMatrix, W: number, H: number): void {
    const gl = this.gl, { p, u } = this.darkP;
    gl.useProgram(p);
    gl.uniform2f(u.uRes ?? null, W, H);
    gl.uniform1f(u.uS ?? null, Math.hypot(m.a, m.b));
    gl.uniform2f(u.uO ?? null, m.e, m.f);
    gl.uniform4f(u.uBase ?? null, ...f.base);
    gl.uniform3f(u.uLight ?? null, ...f.light);
    gl.uniform3f(u.uCone ?? null, f.coneR, f.hazeR, f.coneHalf);
    const g = new Float32Array(8);
    f.glow.slice(0, 2).forEach((q, i) => g.set(q, i * 4));
    gl.uniform4fv(u.uGlow ?? null, g);
    const ga = new Float32Array(MAX_GATES * 4), gb = new Float32Array(MAX_GATES * 4), gates = f.gates.slice(0, MAX_GATES);
    gates.forEach((q, i) => { ga.set([q.cx, q.y, q.sd, q.rx], i * 4); gb.set([q.ry, q.open, q.hw, 0], i * 4); });
    gl.uniform1i(u.uGateN ?? null, gates.length);
    gl.uniform4fv(u.uGateA ?? null, ga);
    gl.uniform4fv(u.uGateB ?? null, gb);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.edgeTex);
    const n = Math.max(1, f.edgeN);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 1, 0, gl.RGBA, gl.FLOAT, f.edgeN ? f.edges.subarray(0, n * 4) : new Float32Array(4));
    gl.uniform1i(u.uEdge ?? null, 0);
    gl.uniform1f(u.uEdgeY0 ?? null, f.edgeY0);
    gl.uniform1f(u.uEdgeStep ?? null, f.edgeStep);
    gl.uniform1i(u.uEdgeN ?? null, f.edgeN);
    gl.uniform4f(u.uVig ?? null, f.vig[0], f.vig[1], f.vig[2], f.vig[3]);
    gl.uniform1f(u.uVigA ?? null, f.vig[4]);
    gl.bindVertexArray(this.fullVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Nebel (nach den Teilchen): Schwaden in eigene Fläche mischen, dann Dunst und Schwaden über alles legen */
  /** Lichtspeicher füllen (nah und weit), für Rumpflicht und Nebel */
  private drawLights(emit: Float32Array, n: number, W: number, H: number): void {
    const gl = this.gl, lw = Math.ceil(W / 2), lh = Math.ceil(H / 2);
    this.lightN = n;
    if (n > 0) {
      if (this.emitSize[0] !== W || this.emitSize[1] !== H) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.emitFb);
        for (const [i, t] of [this.emitTex, this.emitFarTex].entries()) {
          gl.bindTexture(gl.TEXTURE_2D, t);
          this.lightFormat(lw, lh);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
        }
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        this.emitSize = [W, H];
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.emitFb);
      gl.viewport(0, 0, lw, lh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE);
      const { p: ep, u: eu } = this.emitP;
      gl.useProgram(ep);
      gl.uniform2f(eu.uRes ?? null, W, H);
      gl.bindVertexArray(this.emitVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.emitBuf);
      gl.bufferData(gl.ARRAY_BUFFER, emit.subarray(0, n * 7), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
    }
  }

  private drawFog(f: FogFrame, W: number, H: number): void {
    const gl = this.gl;
    // 1. Schwaden
    gl.bindTexture(gl.TEXTURE_2D, this.veilTex);
    if (this.veilSize[0] !== W || this.veilSize[1] !== H) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.veilFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.veilTex, 0);
      this.veilSize = [W, H];
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.veilFb);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const { p: vp, u: vu } = this.veilP;
    gl.useProgram(vp);
    gl.uniform2f(vu.uRes ?? null, W, H);
    gl.uniform1i(vu.uTex ?? null, 0);
    gl.bindVertexArray(this.veilVao);
    const groups = new Map<HTMLCanvasElement, number[]>();
    for (const v of f.veils) { if (v.a <= 0.003) continue; const g = groups.get(v.img) ?? []; g.push(v.x, v.y, v.w, v.h, v.rot, v.a); groups.set(v.img, g); }
    gl.activeTexture(gl.TEXTURE0);
    for (const [img, data] of groups) {
      gl.bindTexture(gl.TEXTURE_2D, this.image(img));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.veilBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, data.length / 6);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    // 2. Lichtspeicher: im selben Bild schon gefüllt (render → drawLights)
    const emitOn = this.lightN > 0;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.emitTex);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.emitFarTex);
    // 3. Abstand zur Hülle als Textur (Halbgenauigkeit, linear gefiltert)
    if (this.distBuf.length !== f.dist.length) this.distBuf = new Float32Array(f.dist.length);
    for (let i = 0; i < f.dist.length; i++) this.distBuf[i] = Math.min(60000, f.dist[i]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.distTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, f.gw, f.gh, 0, gl.RED, gl.FLOAT, this.distBuf);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.veilTex);
    // 4. Zusammensetzen
    const { p, u } = this.fogP;
    gl.useProgram(p);
    gl.uniform2f(u.uRes ?? null, W, H);
    gl.uniform1f(u.uS ?? null, f.s);
    gl.uniform2f(u.uCam ?? null, f.camX, f.camY);
    gl.uniform3f(u.uRot ?? null, f.rot ?? 0, f.piv?.[0] ?? 0, f.piv?.[1] ?? 0);
    gl.uniform4f(u.uHaze ?? null, ...f.haze);
    gl.uniform2f(u.uR ?? null, f.hazeR, f.veilR);
    gl.uniform1i(u.uVeil ?? null, 0);
    gl.uniform1i(u.uDist ?? null, 1);
    gl.uniform1i(u.uEmit ?? null, 2);
    gl.uniform1i(u.uEmitFar ?? null, 3);
    gl.uniform1f(u.uEmitOn ?? null, emitOn ? 1 : 0);
    gl.uniform1f(u.uK ?? null, this.glowK);
    gl.uniform2f(u.uGrid ?? null, f.gw * f.cell, f.gh * f.cell);
    const wards = f.wards.slice(0, MAX_WARDS), wd = new Float32Array(MAX_WARDS * 2);
    wards.forEach((q, i) => wd.set(q, i * 2));
    gl.uniform1i(u.uWardN ?? null, wards.length);
    gl.uniform2fv(u.uWard ?? null, wd);
    gl.uniform1f(u.uWardR ?? null, f.wardR);
    const lights = f.lights.slice(0, MAX_LIGHTS), la = new Float32Array(MAX_LIGHTS * 4), lc = new Float32Array(MAX_LIGHTS * 3);
    lights.forEach((q, i) => { la.set([q[0], q[1], q[2], q[6]], i * 4); lc.set([q[3], q[4], q[5]], i * 3); });
    gl.uniform1i(u.uLightN ?? null, lights.length);
    gl.uniform4fv(u.uLightA ?? null, la);
    gl.uniform3fv(u.uLightC ?? null, lc);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.fullVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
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
  render(list: readonly Particle[], m: DOMMatrix, W: number, H: number, extra: { dark?: DarkFrame | null; fog?: FogFrame | null; lights?: { emit: Float32Array; n: number } | null; hull?: HTMLCanvasElement | null; hullGain?: number; bolts?: { data: Float32Array; n: number } | null; time?: number; /** Leuchtkraft (1 = Standard) */ glow?: number } = {}): void {
    if (!this.ok) return;
    this.glowK = extra.glow ?? 1;
    const gl = this.gl, c = this.canvas;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; this.dirty = true; }
    const { dark, fog, lights, hull, bolts } = extra;
    if (!list.length && !this.dirty && !dark && !fog && !bolts?.n && !lights?.n) return;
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
        case 'smoke': p1 = Math.max(0.1, p.size * (0.35 + 0.9 * Math.sqrt(Math.max(0, q)))); p2 = p.kind === 'smoke' ? (p.tone ?? 0) : 0; ex = ey = p1 * 1.05; break;
        case 'flash': p1 = Math.max(0.1, p.size * (0.5 + 0.8 * Math.sqrt(Math.max(0, q)))); ex = ey = p1; break;
        case 'ember': p1 = p.size; ex = ey = p.size * 4 + px; break;
        case 'ring': { p1 = p.size * (1 + q * 3); p2 = Math.max(2, p.size * 0.12); ex = ey = p1 + p2 * 2 + px; break; }
        case 'spark': {
          const L = Math.hypot(p.vx, p.vy) * 0.03;
          p1 = L / 2; p2 = Math.max(0.8, p.size * 0.5);
          ex = p1 + p2 * 2.5 + px; ey = p2 * 2.5 + px;
          rot = Math.atan2(p.vy, p.vx);
          break;
        }
        case 'chunk': p1 = p.size; p2 = p.tone ?? 0; ex = ey = p.size * 1.5 + px; rot = p.rot; break;
        default: p1 = p.size * (0.6 + 0.4 * f); ex = ey = p1 + px;
      }
      // Funke: Mitte zwischen Kopf und Schweif
      const cx = p.kind === 'spark' ? p.x - p.vx * 0.015 : p.x, cy = p.kind === 'spark' ? p.y - p.vy * 0.015 : p.y;
      const [r, g, b] = rgbOf(p.color), i = n * STRIDE;
      d[i] = cx; d[i + 1] = cy; d[i + 2] = ex; d[i + 3] = ey;
      d[i + 4] = rot; d[i + 5] = p1; d[i + 6] = p2; d[i + 7] = KIND[p.kind];
      d[i + 8] = r; d[i + 9] = g; d[i + 10] = b; d[i + 11] = f; d[i + 12] = p.solid ? 1 : 0;
      d[i + 13] = p.seed ?? 0.5; d[i + 14] = Math.min(1, Math.max(0, q));
      n++;
    }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // Licht sammeln (Rumpflicht und Nebel), dann Dunkelheit, Rumpflicht, Teilchen, Geschosse, Nebel
    this.drawLights(lights?.emit ?? new Float32Array(0), lights?.n ?? 0, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (dark) this.drawDark(dark, m, W, H);
    if (hull && this.lightN > 0) this.drawHull(hull, W, H, extra.hullGain ?? 1.3);
    this.dirty = n > 0 || !!dark || !!fog || !!bolts?.n || this.lightN > 0;
    if (n || bolts?.n) {
      this.beginExpo(W, H);
      if (n) { gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); this.drawParticles(m, W, H, px, n); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
      if (bolts?.n) this.drawBolts(bolts.data, bolts.n, m, W, H, extra.time ?? 0);
      this.endExpo(W, H);
    }
    if (fog) this.drawFog(fog, W, H);
    gl.bindVertexArray(null);
  }

  private drawParticles(m: DOMMatrix, W: number, H: number, px: number, n: number): void {
    const gl = this.gl, d = this.data;
    gl.useProgram(this.prog);
    gl.uniform2f(this.u.res, W, H);
    gl.uniformMatrix3fv(this.u.m, false, [m.a, m.b, 0, m.c, m.d, 0, m.e, m.f, 1]);
    gl.uniform1f(this.u.px, px);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.crystalTex);
    gl.uniform1i(this.u.cry, 4);
    gl.uniform1f(this.u.cryN, this.crystalN);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * STRIDE), gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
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
