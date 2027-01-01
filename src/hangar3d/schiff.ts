// Ein Schiff samt seiner Drehscheibe: Form, Bemalung, Halteklauen und das dafür eingerechnete Licht.
import { FrontSide, Group, Mesh, MeshStandardMaterial, Color, type BufferGeometry, type Material, type Object3D, type Texture, type WebGLRenderer } from 'three';
import { ladeBild, ladeFormen, ladeKoerper, SRGBColorSpace } from './laden';
import { Huelle } from './huelle';
import { schiffsstoff } from './stoffe';
import type { OrtName } from './ort';
import { Tuerme, type Turmlager } from './tuerme';

const BILD = import.meta.glob<string>('../assets/hangar3d/*.{webp,jpg}', { eager: true, query: '?url', import: 'default' });
const FORM = import.meta.glob<string>('../assets/hangar3d/*.bin', { eager: true, query: '?url', import: 'default' });
export const bild = (n: string): string => BILD[`../assets/hangar3d/${n}`];
export const form = (n: string): string => FORM[`../assets/hangar3d/${n}.bin`];
export const pause = () => new Promise<void>((f) => { setTimeout(f, 0); });
/** Zahl der Dateien je Schiff (Ladeanzeige) */
export const SCHIFF_DATEIEN = 7;
/** M-Schiffe stehen auf der Plattform, alle anderen in der Jägerbucht */
const PLATTFORM: ReadonlySet<string> = new Set(['dragon', 'cobra']);
export const ortFuer = (schiff: string): OrtName => (PLATTFORM.has(schiff) ? 'plattform' : 'bucht');

export interface Schiff {
  name: string;
  /** Licht auf der Drehscheibe, gehört zu den Klauen dieses Schiffs */
  karte: Texture;
  /** sichtbares Schiff mit Scheibe; gespiegelt: dasselbe für das Bild im Boden */
  echt: Group; gespiegelt: Group;
  /** nur das Schiff, ohne Scheibe */
  schale: Group; rumpf: Mesh[]; huelle: Huelle;
  /** Halbmesser von oben gesehen, größte Höhe, Länge (m) */
  radius: number; hoch: number; lang: number;
  /** Türme auf den Sockeln; nur M-Schiffe */
  tuerme: Tuerme | null;
  weg(): void;
}

/**
 * stoffFuer: gebackener Stoff der Scheibe zu einem Teilenamen; mit: zählt fertige Dateien; platz: erst danach geht etwas auf
 * die Grafikkarte (beim Wechsel wird vorher das alte Schiff freigegeben, damit nie zwei Schiffe zugleich den Speicher füllen)
 */
export async function ladeSchiff(name: string, r: WebGLRenderer, feinRelief: Texture, stoffFuer: (teil: string, karte: Texture, form: BufferGeometry) => Material, mit: <T>(p: Promise<T>) => Promise<T> = (p) => p, platz: Promise<void> = Promise.resolve(), lager?: Turmlager): Promise<Schiff> {
  const scharf = Math.min(16, r.capabilities.getMaxAnisotropy()), S = (n: string, farbe: boolean) => mit(ladeBild(bild(`${name}-${n}.jpg`), { drehen: false, schaerfe: scharf, farbraum: farbe ? SRGBColorSpace : undefined }));
  const [{ teile: rumpf, kopf }, teller, karte, farbe, normal, orm, licht] = await Promise.all([mit(ladeKoerper(form(`${name}-form`))), mit(ladeFormen(form(`${name}-teller`))), mit(ladeBild(bild(`${name}-boden.webp`), { stufen: false })), S('farbe', true), S('normal', false), S('orm', false), S('licht', true)]);
  await platz; for (const t of [karte, farbe, normal, orm, licht]) { r.initTexture(t); await pause(); } // nacheinander, damit das Fenster bedienbar bleibt
  const lack = schiffsstoff(farbe, normal, orm, licht, feinRelief, kopf.sockel ? 2.4 : 1), lackS = lack.clone(); lackS.onBeforeCompile = lack.onBeforeCompile; lackS.customProgramCacheKey = lack.customProgramCacheKey;
  const glas = new MeshStandardMaterial({ color: new Color(0.05, 0.022, 0.01), roughness: 0.05, metalness: 0, transparent: true, opacity: 0.42, side: FrontSide });
  const echt = new Group(), gespiegelt = new Group(), schale = new Group(), haut: Mesh[] = [], weg: { dispose(): void }[] = [karte, farbe, normal, orm, licht, lack, lackS, glas];
  for (const t of teller) {
    const m = stoffFuer(t.name, karte, t.form); weg.push(t.form); if (!t.name.startsWith('licht')) weg.push(m); echt.add(new Mesh(t.form, m)); if (!t.name.startsWith('boden')) gespiegelt.add(new Mesh(t.form, m)); // Böden selbst spiegeln sich nicht
  }
  for (const t of rumpf) {
    const g = t.name === 'glas', a = new Mesh(t.form, g ? glas : lack); a.castShadow = a.receiveShadow = !g; schale.add(a); weg.push(t.form); if (!g) { haut.push(a); gespiegelt.add(new Mesh(t.form, lackS)); }
  }
  echt.add(schale); let radius = 1, hoch = 1, lang = 0; for (const t of rumpf) { t.form.computeBoundingBox(); const b = t.form.boundingBox!; const p = t.form.getAttribute('position').array; for (let i = 0; i < p.length; i += 3) radius = Math.max(radius, Math.hypot(p[i], p[i + 1])); hoch = Math.max(hoch, b.max.z); lang = Math.max(lang, 2 * b.max.y, -2 * b.min.y); }
  await pause(); const huelle = new Huelle([...rumpf, ...teller].map((t) => t.form), 0.8);
  const tuerme = kopf.sockel && lager ? new Tuerme(lager, kopf.sockel, schale) : null;
  return { name, tuerme, karte, echt, gespiegelt, schale, rumpf: haut, huelle, radius, hoch, lang, weg: () => { tuerme?.weg(); for (const g of [echt, gespiegelt]) (g as Object3D).removeFromParent(); for (const w of weg) w.dispose(); } };
}
