// Formen und Bilder der 3D-Halle auspacken. Das Ablageformat der Formen schreibt scripts/modelle/hangar/packen.py:
// gzip( Länge, JSON-Kopf, Felder ) – je Feld byteweise umsortiert, ganze Zahlen als Unterschied zum Vorgänger.
// Bilder liegen gepackt im Arbeitsspeicher (dateien.ts); erst auf dem Weg zur Grafikkarte entpackt der Browser sie nebenher
// (createImageBitmap), und hochgeladen werden sie in schmalen Streifen: Ein Bild mit 4096 Punkten am Stück hielte alles an.
import { Box2, BufferAttribute, BufferGeometry, NoColorSpace, LinearFilter, RGFormat, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, Texture, Vector2, type ColorSpace, type WebGLRenderer } from 'three';
import { hole, type Quelle } from './dateien';
import { luft, pause, voll } from './ruhe';

interface Feld { art: string; zahl: number; breit: number; ort: number; lang: number; min?: number[]; spanne?: number[] }
interface Kopf { teile: { name: string; felder: Record<string, Feld> }[]; sockel?: number[][]; radius?: number; achse?: number[]; gelenke?: Record<string, number[]> }
export interface Teil { name: string; form: BufferGeometry }
export interface Koerper { teile: Teil[]; kopf: Omit<Kopf, 'teile'> }

const FELDER = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array, uint32: Uint32Array, float32: Float32Array } as const;
type Zahlen = Uint8Array | Int8Array | Uint16Array | Int16Array | Uint32Array | Float32Array;
/** so viele Werte am Stück, dann nachsehen, ob das Zeitstück um ist */
const STUECK = 24_000;

async function lies(roh: Uint8Array, start: number, f: Feld): Promise<{ a: Zahlen; f: Feld }> {
  const w = f.lang / f.zahl, aus = new Uint8Array(f.lang), n = f.zahl, o = start + f.ort;
  for (let k = 0; k < w; k++) for (let von = 0; von < n; von += STUECK) { const bis = Math.min(n, von + STUECK); for (let i = von, p = o + k * n + von, q = k + von * w; i < bis; i++, p++, q += w) aus[q] = roh[p]; if (voll()) await luft(); }
  const a = new FELDER[f.art as keyof typeof FELDER](aus.buffer);
  if (a.BYTES_PER_ELEMENT > 1 && !(a instanceof Float32Array)) for (let von = f.breit; von < a.length; von += STUECK) { const bis = Math.min(a.length, von + STUECK); for (let i = von; i < bis; i++) a[i] += a[i - f.breit]; if (voll()) await luft(); }
  return { a, f };
}

/** ganze Zahlen zurück auf echte Maße */
async function mass({ a, f }: { a: Zahlen; f: Feld }): Promise<Float32Array> {
  const aus = new Float32Array(a.length), m = a instanceof Uint16Array ? 65535 : 255;
  for (let von = 0; von < a.length; von += STUECK) { const bis = Math.min(a.length, von + STUECK); for (let i = von; i < bis; i++) { const k = i % f.breit; aus[i] = f.min![k] + (a[i] / m) * f.spanne![k]; } if (voll()) await luft(); }
  return aus;
}

const koerper = new Map<string, Promise<Koerper>>();
/** Formen samt Angaben aus dem Kopf: Turmsockel eines Schiffs, Gelenke eines Turms. Bleiben ausgepackt im Speicher */
export function ladeKoerper(url: string): Promise<Koerper> {
  let p = koerper.get(url); if (!p) { koerper.set(url, (p = packeAus(url))); p.catch(() => koerper.delete(url)); } return p;
}
async function packeAus(url: string): Promise<Koerper> {
  const roh = new Uint8Array(await new Response(((await hole(url)) as Blob).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const lang = new DataView(roh.buffer).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(roh.subarray(4, 4 + lang))) as Kopf, start = 4 + lang, teile: Teil[] = [];
  for (const { name, felder } of kopf.teile) {
    const g = new BufferGeometry(), h = async (n: string) => (felder[n] ? lies(roh, start, felder[n]) : null);
    g.setAttribute('position', new BufferAttribute(await mass((await h('lage'))!), 3));
    g.setAttribute('normal', new BufferAttribute((await h('normale'))!.a, 3, true));
    const uv = await h('uv'), uv2 = await h('uv2'), ton = await h('ton');
    if (uv) g.setAttribute('uv', new BufferAttribute(await mass(uv), 2));
    if (uv2) g.setAttribute('uv1', new BufferAttribute(await mass(uv2), 2));
    if (ton) g.setAttribute('color', new BufferAttribute(ton.a, 3, !(ton.a instanceof Float32Array)));
    g.setIndex(new BufferAttribute((await h('ecken'))!.a as Uint32Array, 1)); teile.push({ name, form: g });
  }
  return { teile, kopf };
}
export const ladeFormen = async (url: string): Promise<Teil[]> => (await ladeKoerper(url)).teile;

// ---------- Bilder ----------
interface Bildart { farbraum?: ColorSpace; kachel?: boolean; stufen?: boolean; drehen?: boolean; schaerfe?: number; /** nur Rot und Grün ablegen (Normalen): halber Speicher */ zwei?: boolean }
const HER = new WeakMap<Texture, { url: string; drehen: boolean; stufen: boolean }>();
/** Textur zu einer Bilddatei. Sie bleibt leer, bis lege() sie auf die Grafikkarte bringt */
export function textur(url: string, o: Bildart = {}): Texture {
  const t = new Texture(); t.colorSpace = o.farbraum ?? NoColorSpace; t.flipY = false; t.anisotropy = o.schaerfe ?? 1; if (o.kachel) t.wrapS = t.wrapT = RepeatWrapping;
  const stufen = o.stufen !== false; t.generateMipmaps = stufen; t.minFilter = stufen ? LinearMipmapLinearFilter : LinearFilter; if (o.zwei) t.format = RGFormat;
  HER.set(t, { url, drehen: o.drehen ?? true, stufen }); return t;
}
/** wie textur(), die Datei ist danach schon im Arbeitsspeicher */
export async function ladeBild(url: string, o: Bildart = {}): Promise<Texture> { await hole(url); return textur(url, o); }

/** Wird gerufen, wenn der Speicher zum Entpacken nicht reicht: Ersatz freigeben */
export const not = { eng: (): void => undefined };

const entpackt = async (q: Quelle, drehen: boolean): Promise<ImageBitmap | HTMLImageElement> => {
  try { return await createImageBitmap(q, { imageOrientation: drehen ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
  catch (e) {
    not.eng(); await pause(500); if (typeof Image === 'undefined') throw e; if (q instanceof HTMLImageElement) return q; // dann eben über das Bildelement, am Stück
    const i = new Image(), u = URL.createObjectURL(q); i.src = u; try { await i.decode(); } finally { URL.revokeObjectURL(u); } return i;
  }
};
const hoehe = (B: number) => Math.max(128, Math.floor(2_200_000 / B / 4) * 4), BEREICH = new Box2(), ORT = new Vector2();

/** Bilder nacheinander auf die Grafikkarte legen; das nächste wird schon entpackt, während das vorige hochlädt. gilt: noch gebraucht? Gibt zurück, wie viele liegen */
export async function lege(r: WebGLRenderer, bilder: readonly Texture[], gilt: () => boolean = () => true, nach: () => void = () => undefined): Promise<number> {
  const hol = async (t: Texture) => { const h = HER.get(t)!, q = await hole(h.url); return gilt() ? entpackt(q, h.drehen) : null; }, zu = (b: ImageBitmap | HTMLImageElement | null) => { if (b && 'close' in b) b.close(); };
  let vor = bilder.length ? hol(bilder[0]) : null;
  for (const [i, t] of bilder.entries()) {
    const jetzt = vor!; vor = i + 1 < bilder.length ? jetzt.then(() => hol(bilder[i + 1])) : null; vor?.catch(() => undefined); const b = await jetzt;
    if (!b || !gilt() || !(await streifen(r, t, b, gilt))) { zu(b); vor?.then(zu, () => undefined); return i; }
    zu(b); nach();
  }
  return bilder.length;
}
async function streifen(r: WebGLRenderer, t: Texture, b: ImageBitmap | HTMLImageElement, gilt: () => boolean): Promise<boolean> {
  const { drehen, stufen } = HER.get(t)!, B = b.width, H = b.height, ganz = b instanceof HTMLImageElement; if (voll()) await luft();
  t.generateMipmaps = stufen; t.flipY = ganz && drehen; t.image = b; t.source.dataReady = ganz; t.needsUpdate = true; r.initTexture(t); // ein Bitmap bekommt hier erst seinen Platz, gefüllt wird in Streifen
  if (!ganz) {
    const von = new Texture(b), S = hoehe(B);
    for (let y = 0; y < H; y += S) {
      if (voll()) { await luft(); if (!gilt()) { nimmWeg(t); return false; } }
      const h = Math.min(S, H - y); t.generateMipmaps = stufen && y + h === H; BEREICH.min.set(0, y); BEREICH.max.set(B, y + h); r.copyTextureToTexture(von, t, BEREICH, ORT.set(0, y)); // kleinere Stufen erst, wenn alles da ist
    }
    t.generateMipmaps = stufen;
  }
  t.image = { width: B, height: H }; return true;
}
/** Platz auf der Grafikkarte freigeben; lege() holt das Bild aus dem Arbeitsspeicher zurück */
export function nimmWeg(t: Texture): void { t.dispose(); t.version = 0; }
export { SRGBColorSpace };
