// Ein Schiff samt seiner Drehscheibe: Form, Bemalung, Halteklauen und das dafür eingerechnete Licht.
// Dreigeteilt, damit ein Wechsel nichts doppelt tut: rohling() packt die Dateien aus und misst sie (bleibt im Speicher, auch wenn
// die Halle abgebaut wird), baueSchiff() setzt daraus das Schiff zusammen, und lager.ts legt seine Bilder auf die Grafikkarte.
import { FrontSide, Group, MathUtils, Mesh, MeshStandardMaterial, Color, type BufferGeometry, type Material, type Texture, type WebGLRenderer } from 'three';
import { ladeFormen, ladeKoerper, nimmWeg, SRGBColorSpace, textur, type Teil } from './laden';
import { Huelle } from './huelle';
import { luft, voll } from './ruhe';
import { schiffsstoff } from './stoffe';
import type { OrtName } from './ort';
import type { Tuerme } from './tuerme';

const BILD = import.meta.glob<string>('../assets/hangar3d/*.{webp,jpg}', { eager: true, query: '?url', import: 'default' });
const FORM = import.meta.glob<string>('../assets/hangar3d/*.bin', { eager: true, query: '?url', import: 'default' });
export const bild = (n: string): string => BILD[`../assets/hangar3d/${n}`];
export const form = (n: string): string => FORM[`../assets/hangar3d/${n}.bin`];
/** M-Schiffe stehen auf der Plattform, L- und XL-Schiffe liegen im großen Dock (mit dem Namen ihrer Dateien), alle anderen in der Jägerbucht */
const PLATTFORM: ReadonlySet<string> = new Set(['dragon', 'cobra']);
const DOCKSCHIFFE: Record<string, string> = { sturmfregatte: 'waran', klapperschlange: 'klapperschlange', raptor: 'raptor' };
export const dockname = (schiff: string): string => DOCKSCHIFFE[schiff] ?? '';
export const ortFuer = (schiff: string): OrtName => (DOCKSCHIFFE[schiff] ? 'dock' : PLATTFORM.has(schiff) ? 'plattform' : 'bucht');
/** wie viel feiner Kratzer und Walzspuren auf den verkleinerten großen Schiffen sind */
const FEIN: Record<string, number> = { waran: 4, klapperschlange: 6, raptor: 9 };

const ARTEN = ['farbe', 'normal', 'orm', 'licht'] as const;
/** Bilddateien eines Schiffs, je Satz in der Reihenfolge ARTEN: Der Raptor ist in drei Teilen bemalt */
const saetze = (name: string): string[] => { const d = dockname(name); return d === 'raptor' ? ['raptor-1', 'raptor-2', 'raptor-3'] : [d || name]; };
const bilddatei = (satz: string, art: string): string => bild(`${satz}-${art}.webp`) ?? bild(`${satz}-${art}.jpg`);
/** alle Dateien, die ein Schiff braucht */
export const schiffsdateien = (name: string): string[] => [form(`${dockname(name) || name}-form`), ...(dockname(name) ? [] : [form(`${name}-teller`), bild(`${name}-boden.webp`)]), ...saetze(name).flatMap((s) => ARTEN.map((a) => bilddatei(s, a)))];
/** So viel Platz nehmen die Bilder auf der Grafikkarte ein (MB) */
export const schiffsgewicht = (name: string): number => 178 * saetze(name).length + (dockname(name) ? 0 : 17);

export interface Schiff {
  name: string;
  /** sichtbares Schiff mit Scheibe; gespiegelt: dasselbe für das Bild im Boden */
  echt: Group; gespiegelt: Group;
  /** nur das Schiff, ohne Scheibe */
  schale: Group; rumpf: Mesh[]; huelle: Huelle;
  /** Halbmesser von oben gesehen, größte Höhe, Länge (m) */
  radius: number; hoch: number; lang: number;
  /** so nah darf die Kamera heran */
  nah: number;
  /** Bilder in der Reihenfolge, in der sie auf die Grafikkarte kommen */
  bilder: Texture[];
  /** Turmplätze; alle Schiffe ab Größe M. Die Türme selbst sind nur da, solange das Schiff steht */
  sockel: number[][]; tuerme: Tuerme | null; geruestet: Promise<void> | null;
  /** Schiff aus der Halle nehmen; es bleibt fertig zusammengebaut */
  raus(): void;
  weg(): void;
}

interface Rohling { teile: Teil[]; teller: Teil[]; sockel: number[][] | null; huelle: Huelle; radius: number; hoch: number; lang: number }
const rohlinge = new Map<string, Promise<Rohling>>();
/** Formen ausgepackt und vermessen; die Dateien dazu kommen aus dem Arbeitsspeicher oder werden geholt */
export function rohling(name: string): Promise<Rohling> {
  let p = rohlinge.get(name); if (!p) { rohlinge.set(name, (p = messeAus(name))); p.catch(() => rohlinge.delete(name)); } return p;
}
async function messeAus(name: string): Promise<Rohling> {
  const datei = dockname(name), [{ teile, kopf }, teller] = await Promise.all([ladeKoerper(form(`${datei || name}-form`)), datei ? [] : ladeFormen(form(`${name}-teller`))]); let radius = 1, hoch = 1, lang = 0;
  for (const { form: f } of teile) {
    f.computeBoundingBox(); if (voll()) await luft(); const b = f.boundingBox!, p = f.getAttribute('position').array; hoch = Math.max(hoch, b.max.z); lang = Math.max(lang, 2 * b.max.y, -2 * b.min.y);
    if (datei) radius = Math.max(radius, Math.hypot(b.max.x, b.max.y)); else for (let i = 0; i < p.length; i += 3) { radius = Math.max(radius, Math.hypot(p[i], p[i + 1])); if (i % 30_000 === 0 && voll()) await luft(); }
    f.computeBoundingSphere(); if (voll()) await luft();
  }
  const huelle = new Huelle(); await huelle.fuelle([...teile, ...teller].map((t) => t.form), datei ? -99 : 0.8);
  return { teile, teller, sockel: kopf.sockel ?? null, huelle, radius: datei ? Math.min(radius, 16.5) : radius, hoch, lang };
}

/** Bilder eines Satzes. Die Normalen liegen mit zwei Kanälen auf der Grafikkarte: halber Speicher, ohne dass man es sieht */
const satz = (s: string, scharf: number): Texture[] => ARTEN.map((a) => textur(bilddatei(s, a), { drehen: false, schaerfe: scharf, farbraum: a === 'farbe' || a === 'licht' ? SRGBColorSpace : undefined, zwei: a === 'normal' }));

/**
 * Schiff zusammensetzen, rechnet kaum. stoffFuer: gebackener Stoff der Scheibe zu einem Teilenamen. Im Dock gibt es keine Scheibe,
 * dort liegen die großen Schiffe (Ablage: schiff.py <name> 32 mitte)
 */
export function baueSchiff(name: string, roh: Rohling, r: WebGLRenderer, feinRelief: Texture, stoffFuer: (teil: string, karte: Texture, form: BufferGeometry) => Material): Schiff {
  const datei = dockname(name), { teile, teller, sockel, huelle, radius, hoch, lang } = roh, scharf = Math.min(16, r.capabilities.getMaxAnisotropy());
  const glas = new MeshStandardMaterial({ color: new Color(0.05, 0.022, 0.01), roughness: 0.05, metalness: 0, transparent: true, opacity: 0.42, side: FrontSide });
  const echt = new Group(), gespiegelt = new Group(), schale = new Group(), haut: Mesh[] = [], bilder: Texture[] = [], stoffe: Material[] = [glas], lacke = new Map<string, Material>();
  for (const s of saetze(name)) { const [farbe, normal, orm, licht] = satz(s, scharf); bilder.push(farbe, normal, orm, licht); const m = schiffsstoff(farbe, normal, orm, licht, feinRelief, datei ? FEIN[datei] : sockel ? 2.4 : 1, !datei); lacke.set(s, m); stoffe.push(m); }
  const lack = lacke.get(name) as MeshStandardMaterial | undefined, lackS = lack?.clone(); if (lack && lackS) { lackS.onBeforeCompile = lack.onBeforeCompile; lackS.customProgramCacheKey = lack.customProgramCacheKey; stoffe.push(lackS); }
  if (!datei) {
    const karte = textur(bild(`${name}-boden.webp`), { stufen: false }); bilder.unshift(karte);
    for (const t of teller) { const m = stoffFuer(t.name, karte, t.form); if (!t.name.startsWith('licht')) stoffe.push(m); echt.add(new Mesh(t.form, m)); if (!t.name.startsWith('boden')) gespiegelt.add(new Mesh(t.form, m)); } // Böden selbst spiegeln sich nicht
  }
  for (const t of teile) { const g = t.name === 'glas', a = new Mesh(t.form, g ? glas : lack ?? lacke.get(t.name) ?? [...lacke.values()][0]); a.castShadow = a.receiveShadow = !g; schale.add(a); if (!g) { haut.push(a); if (lackS) gespiegelt.add(new Mesh(t.form, lackS)); } }
  echt.add(schale);
  const s: Schiff = {
    name, echt, gespiegelt, schale, rumpf: haut, huelle, radius, hoch, lang, bilder, sockel: sockel ?? [], tuerme: null, geruestet: null, nah: datei ? MathUtils.clamp(Math.min(...(sockel ?? []).map((q) => q[3])) * 8, 0.6, 3.2) : 3.2,
    raus: () => { s.tuerme?.weg(); s.tuerme = s.geruestet = null; echt.removeFromParent(); gespiegelt.removeFromParent(); },
    weg: () => { s.raus(); for (const m of stoffe) m.dispose(); for (const t of bilder) nimmWeg(t); for (const t of [...teile, ...teller]) t.form.dispose(); },
  };
  return s;
}
