// Musikstücke als Dateien (src/assets/music): werden erst bei Bedarf geladen und laufen über den Musik-Kanal.
// Die Titelmusik erklingt einmal zu Beginn jeder Sitzung und geht danach weich in den generativen Klangteppich über.
import { graph, liveContext, settings, voiceOut } from './engine';
import { currentScene, onSoundscapeStart, setTrackActive } from './ambience';
import titelUrl from '../assets/music/titel-galactic-horizons.mp3';

const cache = new Map<string, Promise<AudioBuffer | null>>();
function load(url: string): Promise<AudioBuffer | null> {
  let p = cache.get(url);
  if (!p) {
    const c = liveContext();
    p = c ? fetch(url).then((r) => r.arrayBuffer()).then((d) => c.decodeAudioData(d)).catch(() => null) : Promise.resolve(null);
    cache.set(url, p);
  }
  return p;
}

let playing: { src: AudioBufferSourceNode; out: GainNode } | null = null;

/** Laufendes Stück ausblenden */
export function stopTrack(fade = 1.5): void {
  const c = liveContext();
  if (!playing || !c) return;
  const { src, out } = playing;
  playing = null;
  out.gain.cancelScheduledValues(c.currentTime);
  out.gain.setTargetAtTime(0, c.currentTime, fade / 3);
  src.stop(c.currentTime + fade + 0.2);
  setTrackActive(false);
}

/** Titelmusik abspielen (einmal, weiches Ein- und Ausblenden) */
export async function playTitle(): Promise<void> {
  if (!settings.on) return;
  const g = graph();
  if (!g) return;
  stopTrack(0.8);
  setTrackActive(true);
  const buf = await load(titelUrl);
  // bei langsamem Netz kann inzwischen ein Spiel begonnen haben: Dort hat die Titelmusik nichts zu suchen
  if (!buf || !liveContext() || currentScene() === 'minigame') { setTrackActive(false); return; }
  const c = g.ctx;
  const out = voiceOut(g, 'music', {});
  const src = c.createBufferSource();
  src.buffer = buf;
  src.connect(out);
  const t = c.currentTime + 0.05;
  // etwas leiser als Effekte: die Musik bleibt im Hintergrund
  const level = 0.85;
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(level, t + 2.5);
  out.gain.setValueAtTime(level, t + Math.max(3, buf.duration - 6));
  out.gain.linearRampToValueAtTime(0.0001, t + buf.duration);
  src.start(t);
  const me = { src, out };
  playing = me;
  src.onended = () => { if (playing === me) { playing = null; setTrackActive(false); } };
}

// Beim Start der Klangwelt einmal pro Sitzung die Titelmusik (nicht mitten im Minispiel). Während des Intros wartet
// sie und setzt erst danach ein – zur Karrierewahl bzw. beim Wiedereinstieg.
let titlePlayed = false;
let titleHeld = false;
let titlePending = false;
onSoundscapeStart(() => {
  if (titlePlayed || currentScene() === 'minigame') return;
  if (titleHeld) { titlePending = true; return; }
  // kurz warten: Startet dieselbe Berührung ein Spiel, wird die Titelmusik (6 MB) gar nicht erst geladen
  setTimeout(() => { if (!titlePlayed) { titlePlayed = true; void playTitle(); } }, 400);
});

/** Es geht gleich in ein Spiel: Titelmusik in dieser Sitzung auslassen, falls sie noch nicht begonnen hat */
export function skipTitle(): void { titlePlayed = true; }

/** Titelmusik zurückhalten (Intro läuft) */
export function holdTitle(): void {
  titleHeld = true;
}

/** Intro vorbei: Titelmusik jetzt starten, falls die Klangwelt schon läuft */
export function releaseTitle(): void {
  titleHeld = false;
  if (titlePending && !titlePlayed) { titlePending = false; titlePlayed = true; void playTitle(); }
}

/** Im Minispiel tritt die Titelmusik zurück; außerhalb endet die Minispielmusik */
export function sceneChanged(scene: string): void {
  if (scene === 'minigame') stopTrack(2);
  else gameTrack?.stop(2);
}

/** Musik eines Minispiels: läuft in Schleife, lässt sich anhalten und fortsetzen und kennt ihre Position im Stück */
export interface GameTrack {
  /** Position im Stück (s) – null, solange es noch lädt oder der Ton aus ist */
  time(): number | null;
  pause(): void;
  resume(): void;
  /** Lautstärke langsam ändern (0 … 1) */
  level?(v: number, fade?: number): void;
  stop(fade?: number): void;
}

let gameTrack: GameTrack | null = null;

/**
 * Schleife mit fließendem Übergang: das Stück läuft bis kurz vor loopEnd, dort blendet es über fade Sekunden (gleiche
 * Leistung, auf Taktgrenzen) in die Stelle vor loopStart über – Einleitung und Ausklang hört man so nur beim ersten Mal
 * bzw. nie. Ohne Angabe läuft das ganze Stück in einfacher Schleife.
 */
export interface LoopPoints { loopStart: number; loopEnd: number; fade: number }

export function playGameTrack(url: string, level = 0.8, loop?: LoopPoints): GameTrack {
  gameTrack?.stop(0.5);
  let out: GainNode | null = null, buf: AudioBuffer | null = null;
  // laufende Quellen (beim Überblenden zwei): Startzeit im Kontext, Startposition im Stück, eigener Regler
  let voices: { src: AudioBufferSourceNode; gain: GainNode; at: number; from: number }[] = [];
  let timer: ReturnType<typeof setInterval> | null = null;
  let offset = 0, paused = false, stopped = false;
  const c = liveContext();
  // Position im Stück zur Kontextzeit t (die zuletzt schon angelaufene Quelle zählt, nicht die vorausgeplante)
  const pos = (t: number): number | null => { const v = [...voices].reverse().find((q) => q.at <= t) ?? voices[0]; if (!v || !buf) return null; const p = v.from + (t - v.at); return loop ? p : p % buf.duration; };
  const curve = (up: boolean) => { const n = 64, a = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1); a[i] = up ? Math.sin((x * Math.PI) / 2) : Math.cos((x * Math.PI) / 2); } return a; };
  const voice = (ctx: BaseAudioContext, at: number, from: number, fadeIn: number) => {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; src.loop = !loop;
    src.connect(gain); gain.connect(out!);
    // Einblendkurve beginnt bei 0 (kein zusätzlicher Wert zur selben Zeit – Kurven dürfen sich mit nichts überschneiden)
    if (fadeIn > 0) { gain.gain.value = 0; gain.gain.setValueCurveAtTime(curve(true), at, fadeIn); } else gain.gain.setValueAtTime(1, at);
    src.start(at, Math.max(0, from));
    voices.push({ src, gain, at, from });
  };
  // nächsten Übergang rechtzeitig einplanen (Kontextzeit, sample-genau)
  const plan = () => {
    const g = liveContext();
    if (!loop || !g || !buf || paused || stopped) return;
    const v = voices[voices.length - 1];
    if (!v) return;
    const xStart = v.at + (loop.loopEnd - loop.fade - v.from);
    if (xStart - g.currentTime > 2) return;
    // alte Quelle ausblenden, neue an der Stelle vor loopStart einblenden
    v.gain.gain.setValueCurveAtTime(curve(false), Math.max(g.currentTime, xStart), loop.fade);
    v.src.stop(xStart + loop.fade + 0.05);
    voice(g, Math.max(g.currentTime, xStart), loop.loopStart - loop.fade, loop.fade);
    voices = voices.slice(-2);
  };
  const begin = (from: number) => {
    const g = graph();
    if (!g || !buf || stopped) return;
    out = voiceOut(g, 'music', {});
    const t = g.ctx.currentTime + 0.05;
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(level, t + 1.2);
    voices = [];
    // nach einer Pause nie hinter dem Schleifenende fortsetzen
    voice(g.ctx, t, loop && from >= loop.loopEnd - loop.fade ? loop.loopStart - loop.fade + (from - (loop.loopEnd - loop.fade)) : from % buf.duration, 0);
    if (loop && !timer) timer = setInterval(plan, 500);
  };
  const halt = (fade: number) => {
    const g = liveContext();
    if (timer) { clearInterval(timer); timer = null; }
    if (!out || !g) return;
    out.gain.cancelScheduledValues(g.currentTime);
    out.gain.setTargetAtTime(0, g.currentTime, fade / 3);
    for (const v of voices) v.src.stop(g.currentTime + fade + 0.2);
    voices = [];
    out = null;
  };
  const track: GameTrack = {
    time: () => (c && voices.length ? pos(c.currentTime) : paused ? offset : null),
    pause: () => { if (!voices.length || !c || !buf) { paused = true; return; } offset = pos(c.currentTime) ?? 0; paused = true; halt(0.3); },
    resume: () => { if (!paused) return; paused = false; begin(offset); },
    level: (v, fade = 3) => { if (v === level) return; level = v; if (out && c) { out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(Math.max(0.0001, v), c.currentTime, fade / 3); } },
    stop: (fade = 1.5) => { stopped = true; halt(fade); if (gameTrack === track) { gameTrack = null; setTrackActive(false); } },
  };
  gameTrack = track;
  if (settings.on && c) {
    setTrackActive(true);
    void load(url).then((b) => { buf = b; if (b && !paused) begin(0); });
  }
  return track;
}

/** Mehrere Lieder für ein Minispiel: jede Runde eines davon, möglichst nicht dasselbe wie in der Runde davor */
const lastPick = new Map<string, string>();
export function playOneOf(key: string, urls: string[], level = 0.8, loops?: Record<string, LoopPoints>): GameTrack {
  const prev = lastPick.get(key);
  const pool = urls.length > 1 ? urls.filter((u) => u !== prev) : urls;
  const url = pool[Math.floor(Math.random() * pool.length)];
  lastPick.set(key, url);
  return playGameTrack(url, level, loops?.[url]);
}
