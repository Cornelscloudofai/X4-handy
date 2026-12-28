// Klänge des spielbaren Anfangs „Der Angriff auf Zhin“: das Klopfen am Tor, die Lampe am eigenen Jäger, Sirene und Jubel
// der Werft, der eigene Atem im Helm. Alles gerechnet, keine Aufnahmen.
import { gate, graph, noise, settings, tone, vary, voiceOut, type Bus } from './engine';

type G = NonNullable<ReturnType<typeof graph>>;
function play(bus: Bus, opts: { pan?: number; verb?: number; gain?: number }, fn: (g: G, out: GainNode, t: number) => void): void {
  const g = graph();
  if (g) fn(g, voiceOut(g, bus, opts), g.ctx.currentTime + 0.004);
}

/** Ein Schlag gegen das Tor, von der anderen Seite: tief, metallisch, mit langem Nachhall; level 0 … 1 */
export function knock(level = 1): void {
  play('sfx', { verb: 0.75, gain: level }, (g, o, t) => {
    noise(g, o, { t, type: 'lowpass', f: 900, to: 120, a: 0.002, d: 0.09, gain: 0.5 });
    tone(g, o, { f: 74, to: 41, t, type: 'sine', a: 0.003, d: 1.5, gain: 0.62, glide: 0.16 });
    // der Ring schwingt nach: krumme Verhältnisse wie bei einer großen Glocke
    for (const [k, v, d] of [[1, 0.13, 2.6], [1.47, 0.085, 2.2], [2.09, 0.06, 1.7], [2.76, 0.035, 1.3], [4.1, 0.018, 0.8]]) tone(g, o, { f: vary(96, 0.012) * k, t: t + 0.004, type: 'sine', a: 0.004, d, gain: v });
  });
}

/** Relais der eigenen Lampe: an und aus */
export function lampClick(on: boolean): void {
  play('ui', { gain: 2, verb: 0.05 }, (g, o, t) => {
    noise(g, o, { t, type: 'bandpass', f: on ? 2600 : 1900, q: 3, a: 0.001, d: 0.02, gain: 0.34 });
    tone(g, o, { f: on ? 320 : 240, to: 170, t, type: 'triangle', a: 0.001, d: 0.05, gain: 0.13 });
    if (on) tone(g, o, { f: 118, t: t + 0.01, type: 'sawtooth', a: 0.02, d: 0.2, gain: 0.014 });
  });
}

/** Sirene der Werft: drei Bögen, weit weg */
export function siren(level = 0.7): void {
  if (!gate('sirene', 2500)) return;
  play('sfx', { verb: 0.6, gain: level }, (g, o, t) => {
    for (let i = 0; i < 3; i++) for (const [f, v] of [[311, 0.075], [466, 0.03]]) tone(g, o, { f, to: f * 1.42, t: t + i * 1.05, type: 'sawtooth', a: 0.1, d: 0.2, sus: 0.8, hold: 0.45, r: 0.25, gain: v, glide: 0.6 });
  });
}

/** Viele Stimmen über Funk zugleich */
export function cheer(): void {
  if (!gate('jubel', 3000)) return;
  play('sfx', { verb: 0.4, gain: 0.9 }, (g, o, t) => {
    for (let i = 0; i < 34; i++) {
      const at = t + Math.pow(Math.random(), 1.6) * 2.6, f = 130 + Math.random() * 210, flt = g.ctx.createBiquadFilter();
      flt.type = 'bandpass'; flt.frequency.value = 700 + Math.random() * 900; flt.Q.value = 3; flt.connect(o);
      tone(g, flt, { f, to: f * (1.15 + Math.random() * 0.4), t: at, type: 'sawtooth', a: 0.03, d: 0.18, sus: 0.7, hold: 0.12 + Math.random() * 0.3, r: 0.2, gain: 0.05, glide: 0.25 });
    }
    noise(g, o, { t, type: 'bandpass', f: 1500, q: 0.8, a: 0.2, d: 1, sus: 0.5, hold: 0.8, r: 0.8, gain: 0.05 });
  });
}

/** Der eigene Atem im Helm: geht am Dämpfer (muffle) vorbei, denn man hört ihn innen */
export function breath(inn: boolean, sec: number, level = 1): void {
  const g = graph();
  if (!g) return;
  const v = g.ctx.createGain(), t = g.ctx.currentTime + 0.01;
  v.gain.value = settings.master * settings.sfx * level;
  v.connect(g.out);
  noise(g, v, { t, type: 'bandpass', f: inn ? 900 : 620, to: inn ? 1500 : 380, q: 0.9, a: sec * 0.4, d: sec * 0.3, sus: 0.5, hold: 0, r: sec * 0.35, gain: inn ? 0.05 : 0.07, glide: sec });
  // Ventil am Ende des Einatmens
  if (inn) noise(g, v, { t: t + sec, type: 'bandpass', f: 2800, q: 4, a: 0.002, d: 0.02, gain: 0.05 });
}
