// Musik im Inneren des Hives: kein Stück aus einer Datei, sondern live erzeugt – ein tiefer, langsam atmender Grundton,
// vereinzelte gläserne Glockentöne mit unreinen Teiltönen, Atemzüge aus gefiltertem Rauschen und ein fernes Ächzen.
// Kein Takt, keine Melodie: die Abstände sind zufällig, damit man nie weiß, wann der nächste Ton kommt.
import { bell, graph, liveContext, noise, settings, tone, voiceOut } from './engine';
import { setTrackActive } from './ambience';
import type { GameTrack } from './music';

type G = NonNullable<ReturnType<typeof graph>>;

/** Tonvorrat: A-phrygisch mit verminderter Quinte (Es) – dunkel und ohne Auflösung */
const BELLS = [220, 233.08, 261.63, 311.13, 329.63, 440, 466.16, 523.25, 622.25];

export interface HiveTrack extends GameTrack {
  /** Anspannung 0–1 (Unruhe im Hive): der Grundton öffnet sich, die Glocken werden dichter und tiefer */
  tension(v: number): void;
}

export function playHiveMusic(level = 0.8): HiveTrack {
  let out: GainNode | null = null, flt: BiquadFilterNode | null = null;
  let nodes: AudioScheduledSourceNode[] = [];
  let timer: ReturnType<typeof setInterval> | null = null;
  let tense = 0, paused = false, stopped = false, elapsed = 0, startedAt = 0;
  let nextBell = 0, nextBreath = 0, nextGroan = 0, nextPad = 0, nextMotif = 0;
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);

  const begin = () => {
    const g = graph();
    if (!g || stopped || !settings.on) return;
    const c = g.ctx, t = c.currentTime + 0.05;
    startedAt = t;
    out = voiceOut(g, 'music', { verb: 0.55 });
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(level, t + 5);
    // Grundton: zwei leicht verstimmte Sägezähne auf A1 und ein leiser Halbton darüber, durch einen dunklen Filter,
    // dessen Öffnung sehr langsam schwankt (wie Atmen)
    flt = c.createBiquadFilter();
    flt.type = 'lowpass'; flt.Q.value = 3; flt.frequency.value = 160 + tense * 420;
    const drone = c.createGain(); drone.gain.value = 0.22;
    flt.connect(drone).connect(out);
    for (const [f, type, gain] of [[55, 'sawtooth', 0.5], [55.35, 'sawtooth', 0.5], [58.27, 'sawtooth', 0.18], [27.5, 'sine', 0.9]] as const) {
      const o = c.createOscillator(), og = c.createGain();
      o.type = type; o.frequency.value = f; og.gain.value = gain;
      o.connect(og).connect(flt);
      o.start(t); nodes.push(o);
    }
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 0.045; lg.gain.value = 70;
    lfo.connect(lg).connect(flt.frequency);
    lfo.start(t); nodes.push(lfo);
    nextBell = t + rnd(2, 4); nextBreath = t + rnd(6, 10); nextGroan = t + rnd(12, 20); nextPad = t + rnd(1, 3); nextMotif = t + rnd(8, 12);
    timer = setInterval(() => plan(g), 250);
  };

  // Einzelne Ereignisse etwa eine Sekunde im Voraus einplanen
  const plan = (g: G) => {
    if (!out || paused || stopped) return;
    const now = g.ctx.currentTime, ahead = now + 1;
    if (nextBell < ahead) {
      // tiefere Glocken, wenn der Hive unruhig wird; manchmal ein zweiter Ton als Echo
      const pool = tense > 0.5 ? BELLS.slice(0, 6) : BELLS;
      const f = pool[Math.floor(Math.random() * pool.length)];
      bell(g, out, { f, t: nextBell, ratio: 2.76, index: 1.2, dur: rnd(5, 8), gain: 0.045, a: 0.02 });
      if (Math.random() < 0.35) bell(g, out, { f: f * (Math.random() < 0.5 ? 1.0595 : 0.9439), t: nextBell + rnd(0.7, 1.6), ratio: 2.76, index: 1, dur: 6, gain: 0.028, a: 0.02 });
      nextBell += rnd(3.5, 7) * (1 - tense * 0.4);
    }
    if (nextBreath < ahead) {
      // ein Atemzug: Rauschen, dessen Band langsam steigt und wieder fällt
      noise(g, out, { t: nextBreath, type: 'bandpass', f: 260, to: 720, q: 4, a: 2.4, d: 0.8, sus: 0.6, hold: 0.6, r: 3, gain: 0.05, glide: 3 });
      nextBreath += rnd(9, 16);
    }
    if (nextGroan < ahead) {
      // fernes Ächzen: ein tiefer Ton, der langsam absinkt
      const f = rnd(92, 104) * (1 + tense * 0.12);
      tone(g, out, { f, to: f * 0.92, t: nextGroan, type: 'triangle', a: 2.5, d: 1.5, sus: 0.7, hold: 1, r: 4, gain: 0.07, glide: 6 });
      tone(g, out, { f: f * 1.414, to: f * 1.3, t: nextGroan + 0.8, type: 'sine', a: 3, d: 1, sus: 0.6, hold: 0.5, r: 4, gain: 0.025, glide: 6 });
      nextGroan += rnd(16, 28);
    }
    if (nextPad < ahead) {
      // Fläche: ein dunkler Akkord schwillt langsam an und ab (a-Moll mit kleiner None, mal mit Tritonus)
      const chord = Math.random() < 0.5 ? [110, 130.81, 164.81, 233.08] : [110, 130.81, 155.56, 207.65];
      for (const [i, f] of chord.entries()) tone(g, out, { f, t: nextPad + i * 0.15, type: 'sawtooth', a: 4, d: 2, sus: 0.7, hold: 3, r: 5, gain: 0.022, detune: (Math.random() - 0.5) * 14 });
      for (const f of chord.slice(0, 2)) tone(g, out, { f: f * 2, t: nextPad + 1, type: 'sine', a: 4, d: 2, sus: 0.6, hold: 2, r: 5, gain: 0.02 });
      nextPad += rnd(13, 19);
    }
    if (nextMotif < ahead) {
      // Bruchstück einer Melodie: drei bis fünf leise Töne mit Echo, nie ganz gleich
      const n = 3 + Math.floor(Math.random() * 3), step = rnd(0.45, 0.7);
      let k = Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) {
        k = Math.max(0, Math.min(BELLS.length - 1, k + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2))));
        const f = BELLS[k] * (tense > 0.5 ? 0.5 : 1), at = nextMotif + i * step;
        tone(g, out, { f, t: at, type: 'triangle', a: 0.02, d: 1.2, sus: 0.0001, r: 0.4, gain: 0.07 });
        tone(g, out, { f, t: at + 0.42, type: 'sine', a: 0.02, d: 1, sus: 0.0001, r: 0.4, gain: 0.03 });
      }
      nextMotif += rnd(11, 18);
    }
  };

  const halt = (fade: number) => {
    const c = liveContext();
    if (timer) { clearInterval(timer); timer = null; }
    if (!out || !c) return;
    elapsed += c.currentTime - startedAt;
    out.gain.cancelScheduledValues(c.currentTime);
    out.gain.setTargetAtTime(0, c.currentTime, fade / 3);
    for (const n of nodes) n.stop(c.currentTime + fade + 0.2);
    const o = out;
    setTimeout(() => o.disconnect(), (fade + 9) * 1000);
    nodes = []; out = null; flt = null;
  };

  const track: HiveTrack = {
    time: () => { const c = liveContext(); return out && c ? elapsed + c.currentTime - startedAt : paused ? elapsed : null; },
    pause: () => { paused = true; halt(0.4); },
    resume: () => { if (!paused) return; paused = false; begin(); },
    stop: (fade = 1.5) => { stopped = true; halt(fade); setTrackActive(false); },
    tension: (v) => {
      tense = Math.max(0, Math.min(1, v));
      const c = liveContext();
      if (flt && c) flt.frequency.setTargetAtTime(160 + tense * 420, c.currentTime, 1.5);
    },
  };
  if (settings.on && liveContext()) { setTrackActive(true); begin(); }
  return track;
}
