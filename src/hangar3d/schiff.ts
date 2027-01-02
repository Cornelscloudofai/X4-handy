// Ein Schiff samt seiner Drehscheibe: Form, Bemalung, Halteklauen und das dafür eingerechnete Licht.
import { FrontSide, Group, MathUtils, Mesh, MeshStandardMaterial, Color, type BufferGeometry, type Material, type Object3D, type Texture, type WebGLRenderer } from 'three';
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
/** M-Schiffe stehen auf der Plattform, L- und XL-Schiffe liegen im großen Dock (mit dem Namen ihrer Dateien), alle anderen in der Jägerbucht */
const PLATTFORM: ReadonlySet<string> = new Set(['dragon', 'cobra']);
const DOCKSCHIFFE: Record<string, string> = { sturmfregatte: 'waran', klapperschlange: 'klapperschlange', raptor: 'raptor' };
export const dockname = (schiff: string): string => DOCKSCHIFFE[schiff] ?? '';
export const ortFuer = (schiff: string): OrtName => (DOCKSCHIFFE[schiff] ? 'dock' : PLATTFORM.has(schiff) ? 'plattform' : 'bucht');
/** Zahl der Dateien je Schiff (Ladeanzeige): Der Raptor ist in drei Teilen bemalt */
export const schiffsDateien = (schiff: string): number => (schiff === 'raptor' ? 13 : DOCKSCHIFFE[schiff] ? 5 : 7);
/** wie viel feiner Kratzer und Walzspuren auf den verkleinerten großen Schiffen sind */
const FEIN: Record<string, number> = { waran: 4, klapperschlange: 6, raptor: 9 };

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
  /** Türme auf den Sockeln; alle Schiffe ab Größe M */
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
  return { name, tuerme, nah: 3.2, echt, gespiegelt, schale, rumpf: haut, huelle, radius, hoch, lang, weg: () => { tuerme?.weg(); for (const g of [echt, gespiegelt]) (g as Object3D).removeFromParent(); for (const w of weg) w.dispose(); } };
}

/**
 * Großes Schiff fürs Dock: ohne Scheibe, der Raptor in drei Teilen mit je eigener Bemalung. Ablage: schiff.py <name> 32 mitte.
 * Die Normalen liegen mit zwei Kanälen auf der Grafikkarte, das spart beim Raptor 130 MB, ohne dass man es sieht.
 */
export async function ladeGross(name: string, r: WebGLRenderer, feinRelief: Texture, mit: <T>(p: Promise<T>) => Promise<T>, platz: Promise<void>, lager: Turmlager): Promise<Schiff> {
  const datei = dockname(name), saetze = datei === 'raptor' ? ['raptor-1', 'raptor-2', 'raptor-3'] : [datei], scharf = Math.min(16, r.capabilities.getMaxAnisotropy());
  const S = (s: string, n: string, farbe: boolean) => mit(ladeBild(bild(`${s}-${n}.webp`), { drehen: false, schaerfe: scharf, farbraum: farbe ? SRGBColorSpace : undefined, zwei: n === 'normal' }));
  const [{ teile, kopf }, ...bilder] = await Promise.all([mit(ladeKoerper(form(`${datei}-form`))), ...saetze.map((s) => Promise.all([S(s, 'farbe', true), S(s, 'normal', false), S(s, 'orm', false), S(s, 'licht', true)]))]);
  await platz; for (const t of bilder.flat()) { r.initTexture(t); await pause(); await pause(); }
  const glas = new MeshStandardMaterial({ color: new Color(0.05, 0.022, 0.01), roughness: 0.05, metalness: 0, transparent: true, opacity: 0.42, side: FrontSide }), lacke = new Map(saetze.map((s, i) => { const [f, n, o, l] = bilder[i]; return [s, schiffsstoff(f, n, o, l, feinRelief, FEIN[datei], false)]; }));
  const echt = new Group(), schale = new Group(), haut: Mesh[] = []; let radius = 1, hoch = 1, lang = 0; echt.add(schale);
  for (const t of teile) {
    const g = t.name === 'glas', a = new Mesh(t.form, g ? glas : lacke.get(t.name)); a.castShadow = a.receiveShadow = !g; schale.add(a); if (!g) haut.push(a);
    t.form.computeBoundingBox(); const b = t.form.boundingBox!; radius = Math.max(radius, Math.hypot(b.max.x, b.max.y)); hoch = Math.max(hoch, b.max.z); lang = Math.max(lang, 2 * b.max.y, -2 * b.min.y);
  }
  await pause(); const huelle = new Huelle(teile.map((t) => t.form), -99), sockel = kopf.sockel ?? [], tuerme = new Tuerme(lager, sockel, schale, true);
  return { name, tuerme, echt, gespiegelt: new Group(), schale, rumpf: haut, huelle, radius: Math.min(radius, 16.5), hoch, lang, nah: MathUtils.clamp(Math.min(...sockel.map((s) => s[3])) * 8, 0.6, 3.2), weg: () => { tuerme.weg(); echt.removeFromParent(); glas.dispose(); for (const l of lacke.values()) l.dispose(); for (const t of bilder.flat()) t.dispose(); for (const t of teile) t.form.dispose(); } };
}
