// Schilder auf der Karte verteilen, ohne dass sich je zwei überdecken. Reicht der Platz nicht für Name und Preis, bleibt nur der
// Preis, reicht auch der nicht, ein Punkt an der Station. Reine Rechnung (kein DOM), siehe tests/flugplanListen.test.ts.

export type Form = 'gross' | 'klein' | 'punkt' | 'weg';
export interface Schildmass { gross: [w: number, h: number]; klein: [w: number, h: number] }
export interface PlatzSchild {
  id: string;
  /** Station auf dem Bildschirm */
  x: number; y: number;
  mass: Schildmass;
  /** Kleine Zahl = wichtiger, bekommt zuerst Platz. Unter 0: gerade angetippt, darf zum Lesen auch andere Stationen zudecken */
  rang: number;
  /** Station und Preisschild: wird nie ganz weggelassen. Namen und Tore dürfen verschwinden */
  muss: boolean;
  /** Abstand zur Station */
  abstand: number;
}
export interface Platz { form: Form; x: number; y: number; w: number; h: number; seite: number }
export interface Bereich { l: number; o: number; r: number; u: number }

/** Mögliche Plätze: unter oder über der Station, mittig oder versetzt, zuletzt links und rechts daneben */
export const SEITEN: { unten?: boolean; anteil?: number; neben?: -1 | 1 }[] = [
  { unten: true, anteil: 0.5 }, { unten: false, anteil: 0.5 }, { unten: true, anteil: 0.16 }, { unten: true, anteil: 0.84 }, { unten: false, anteil: 0.16 }, { unten: false, anteil: 0.84 }, { neben: 1 }, { neben: -1 },
];
const LUFT = 4, STATION = 9;
type Kasten = [x: number, y: number, w: number, h: number];
const trifft = (a: Kasten, b: Kasten, luft: number): boolean => a[0] < b[0] + b[2] + luft && a[0] + a[2] + luft > b[0] && a[1] < b[1] + b[3] + luft && a[1] + a[3] + luft > b[1];

/**
 * `alt`: Ergebnis des letzten Bilds. Ein Schild behält seinen Platz, solange er frei ist, sonst springt es beim Verschieben der Karte.
 */
export function verteile(list: PlatzSchild[], b: Bereich, alt?: Map<string, Platz>): Map<string, Platz> {
  const reihe = [...list].sort((p, q) => p.rang - q.rang), out = new Map<string, Platz>();
  const sicht = (s: PlatzSchild): boolean => s.x > b.l - 12 && s.x < b.r + 12 && s.y > b.o - 12 && s.y < b.u + 12;
  const da = reihe.filter(sicht), belegt = new Map<string, Kasten>();
  for (const s of reihe) out.set(s.id, { form: 'weg', x: s.x, y: s.y, w: 0, h: 0, seite: 0 });
  const kasten = (s: PlatzSchild, form: 'gross' | 'klein', i: number): Kasten => {
    const [w, h] = s.mass[form], q = SEITEN[i], a = s.abstand;
    const x = q.neben ? (q.neben > 0 ? s.x + a : s.x - a - w) : s.x - w * q.anteil!, y = q.neben ? s.y - h / 2 : q.unten ? s.y + a : s.y - a - h;
    // Am Bildrand hereinrücken
    return [Math.max(b.l + LUFT, Math.min(b.r - w - LUFT, x)), Math.max(b.o + LUFT, Math.min(b.u - h - LUFT, y)), w, h];
  };
  const frei = (s: PlatzSchild, k: Kasten, fest: boolean): boolean => {
    if (k[0] < b.l || k[1] < b.o || k[0] + k[2] > b.r || k[1] + k[3] > b.u) return false;
    for (const [id, o] of belegt) if (id !== s.id && trifft(k, o, fest ? 1 : LUFT)) return false;
    // Keine Station zudecken, auch nicht die eigene; bloße Namen meiden auch Stationen ohne Schild
    for (const p of da) if ((p.muss || !s.muss) && (s.rang >= 0 || p.id === s.id) && trifft(k, [p.x - STATION, p.y - STATION, STATION * 2, STATION * 2], fest ? -2 : 0)) return false;
    return true;
  };
  const setze = (s: PlatzSchild, form: 'gross' | 'klein'): boolean => {
    const v = alt?.get(s.id);
    if (v && v.form === form) { const k = kasten(s, form, v.seite); if (frei(s, k, true)) { nimm(s, form, k, v.seite); return true; } }
    for (let i = 0; i < SEITEN.length; i++) { const k = kasten(s, form, i); if (frei(s, k, false)) { nimm(s, form, k, i); return true; } }
    return false;
  };
  const nimm = (s: PlatzSchild, form: 'gross' | 'klein', k: Kasten, seite: number): void => { belegt.set(s.id, k); out.set(s.id, { form, x: k[0], y: k[1], w: k[2], h: k[3], seite }); };
  // Erst das Wichtigste ganz, dann für alle anderen der Preis, dann wächst nach Rang, was noch Platz hat, zuletzt Namen und Tore
  const erste = da.filter((s) => s.muss && s.rang <= 1), rest = da.filter((s) => s.muss && s.rang > 1);
  for (const s of erste) if (!setze(s, 'gross')) setze(s, 'klein');
  for (const s of rest) setze(s, 'klein');
  for (const s of rest) if (belegt.has(s.id)) { const [k, p] = [belegt.get(s.id)!, out.get(s.id)!]; belegt.delete(s.id); if (!setze(s, 'gross')) { belegt.set(s.id, k); out.set(s.id, p); } }
  for (const s of da) if (s.muss && !belegt.has(s.id)) out.set(s.id, { form: 'punkt', x: s.x, y: s.y, w: 0, h: 0, seite: 0 });
  for (const s of da) if (!s.muss && !setze(s, 'gross')) setze(s, 'klein');
  return out;
}
