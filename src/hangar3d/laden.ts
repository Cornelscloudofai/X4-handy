// Formen und Bilder der 3D-Halle laden. Das Ablageformat schreibt scripts/modelle/hangar/packen.py:
// gzip( Länge, JSON-Kopf, Felder ) – je Feld byteweise umsortiert, ganze Zahlen als Unterschied zum Vorgänger.
import { BufferAttribute, BufferGeometry, NoColorSpace, LinearFilter, RGFormat, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, Texture, type ColorSpace } from 'three';

interface Feld { art: string; zahl: number; breit: number; ort: number; lang: number; min?: number[]; spanne?: number[] }
interface Kopf { teile: { name: string; felder: Record<string, Feld> }[]; sockel?: number[][]; radius?: number; achse?: number[]; gelenke?: Record<string, number[]> }
export interface Teil { name: string; form: BufferGeometry }

const FELDER = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array, uint32: Uint32Array, float32: Float32Array } as const;

function lies(roh: Uint8Array, start: number, f: Feld): { a: Uint8Array | Int8Array | Uint16Array | Int16Array | Uint32Array | Float32Array; f: Feld } {
  const w = f.lang / f.zahl, aus = new Uint8Array(f.lang), n = f.zahl, o = start + f.ort;
  for (let k = 0; k < w; k++) for (let i = 0, p = o + k * n, q = k; i < n; i++, p++, q += w) aus[q] = roh[p];
  const a = new FELDER[f.art as keyof typeof FELDER](aus.buffer);
  if (a.BYTES_PER_ELEMENT > 1 && !(a instanceof Float32Array)) for (let i = f.breit; i < a.length; i++) a[i] += a[i - f.breit];
  return { a, f };
}

/** ganze Zahlen zurück auf echte Maße */
function mass({ a, f }: ReturnType<typeof lies>): Float32Array {
  const aus = new Float32Array(a.length), m = a instanceof Uint16Array ? 65535 : 255;
  for (let i = 0; i < a.length; i++) { const k = i % f.breit; aus[i] = f.min![k] + (a[i] / m) * f.spanne![k]; }
  return aus;
}

/** Formen samt Angaben aus dem Kopf: Turmsockel eines Schiffs, Gelenke eines Turms */
export async function ladeKoerper(url: string): Promise<{ teile: Teil[]; kopf: Omit<Kopf, 'teile'> }> {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`Form nicht geladen (${r.status})`);
  const roh = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const lang = new DataView(roh.buffer).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(roh.subarray(4, 4 + lang))) as Kopf, start = 4 + lang;
  const teile = kopf.teile.map(({ name, felder }) => {
    const g = new BufferGeometry(), h = (n: string) => (felder[n] ? lies(roh, start, felder[n]) : null);
    g.setAttribute('position', new BufferAttribute(mass(h('lage')!), 3));
    g.setAttribute('normal', new BufferAttribute(h('normale')!.a, 3, true));
    const uv = h('uv'), uv2 = h('uv2'), ton = h('ton');
    if (uv) g.setAttribute('uv', new BufferAttribute(mass(uv), 2));
    if (uv2) g.setAttribute('uv1', new BufferAttribute(mass(uv2), 2));
    if (ton) g.setAttribute('color', new BufferAttribute(ton.a, 3, !(ton.a instanceof Float32Array)));
    g.setIndex(new BufferAttribute(h('ecken')!.a as Uint32Array, 1));
    return { name, form: g };
  });
  return { teile, kopf };
}
export const ladeFormen = async (url: string): Promise<Teil[]> => (await ladeKoerper(url)).teile;

/** Bild als Textur; wird vor dem ersten Zeichnen fertig entpackt, damit nichts ruckelt */
export async function ladeBild(url: string, o: { farbraum?: ColorSpace; kachel?: boolean; stufen?: boolean; drehen?: boolean; schaerfe?: number; /** nur Rot und Grün ablegen (Normalen): halber Speicher */ zwei?: boolean } = {}): Promise<Texture> {
  const hole = async () => { const i = new Image(); i.decoding = 'async'; i.crossOrigin = 'anonymous'; i.src = url; await i.decode(); return i; };
  const img = await hole().catch(hole); // ein Aussetzer der Verbindung soll nicht gleich die ganze Halle kosten
  const t = new Texture(img);
  t.colorSpace = o.farbraum ?? NoColorSpace; t.flipY = o.drehen ?? true; t.anisotropy = o.schaerfe ?? 1;
  if (o.kachel) t.wrapS = t.wrapT = RepeatWrapping;
  if (o.stufen === false) { t.generateMipmaps = false; t.minFilter = LinearFilter; } else t.minFilter = LinearMipmapLinearFilter;
  if (o.zwei) t.format = RGFormat;
  t.needsUpdate = true;
  return t;
}
export { SRGBColorSpace };
