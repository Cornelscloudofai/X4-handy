// Funk und Anzeigen des spielbaren Anfangs: Funkfeld mit Bild, Antworten zum Antippen, Nahfunk neben den Sprechern, Aufgabe,
// Kontakte, Fortschritt, Lampe, Risse im Helmglas. Weiß nichts vom Ablauf – das Drehbuch (prolog.ts) setzt nur Werte.
import { FIGURES } from '../data/scenes';
import { sfx } from '../ui/sound';
import { drawButton } from './common';
import { clamp01, FACE, faceTile, glow, wrapText, type PrologHost } from './prologStage';

interface Say { who: string; /** Eintrag in FACE, mit Stimmung */ face: string; text: string; t: number; dur: number; lines?: string[]; key?: string; typed: number }
export interface Title { big?: string; small?: string; t: number; dur: number; low?: boolean }
interface Near { at: () => [number, number]; who: string; text: string; t: number; dur: number; lines?: string[]; w?: number }
export interface Ask { opts: readonly string[]; t: number; dur: number; done: number | null; rects: [number, number, number, number][] }
export interface Goal { x: number; y: number; label: string }

/** Zeile eines Gesprächs; mit Ort spricht jemand aus der Nähe (kleine Zeile dort) statt im Funkfeld */
export type Line = [who: string, text: string, at?: () => [number, number]];
/** so lange braucht man, um eine Zeile beim Fliegen in Ruhe zu lesen (s): 15 Zeichen je Sekunde und ein Augenblick zum Hinsehen */
export const lesen = (text: string): number => text.length / 15 + 1.2;
/** Buchstaben je Sekunde, mit denen eine Zeile erscheint */
const TIPP = 46;

/** Funkpartner ohne Bild */
const RADIO: Record<string, { name: string; color: string }> = {
  dren: { name: 'Dren · Wache Eins', color: '#8fd8ff' }, vesh: { name: 'Vesh · Karrak', color: '#b9e08a' },
  ilva: { name: 'Ilva · Bordschreiber', color: '#b8c0cc' },
};
const HEAD = '600 11px "Chakra Petch", Barlow, sans-serif';

export class PrologHud {
  say: Say | null = null;
  title: Title | null = null;
  near: Near[] = [];
  ask: Ask | null = null;
  goal: Goal | null = null;
  /** kurze Aufgabe links oben, dazu die Bordzeit */
  task = '';
  clock = '';
  /** Fortschritt mit Namen (Rumpf 31 fährt hoch) */
  bar: { label: string; v: number; hold: boolean } | null = null;
  /** Rettungskapseln: gestartet, insgesamt */
  pods: [number, number] | null = null;
  /** gezählte Schläge am Tor, Zeit seit dem letzten */
  tally = 0;
  tallyT = 99;
  /** Lampentaste: da, und gerade gefragt */
  lamp = false;
  lampHint = false;
  /** Steuerungshilfe: Restzeit, je Daumen schon benutzt */
  ghost = 0;
  usedL = false;
  usedR = false;
  /** gesprungenes Helmglas 0 … 1, Atem 0 … 1 (beschlägt das Glas) */
  helm = 0;
  fog = 0;
  black = 1;
  white = 0;
  bars = 0;
  private t = 0;

  constructor(private h: PrologHost) {}

  private queue: Line[] = [];
  private gap = 0;
  /** alles Gesagte zum Nachlesen im Pausenmenü: Name, Farbe, Text */
  readonly log: [name: string, color: string, text: string][] = [];
  private note(name: string, color: string, text: string): void { this.log.push([name, color, text]); if (this.log.length > 60) this.log.shift(); }
  /** Gespräch: die Zeilen kommen nacheinander, jede hat Zeit zum Lesen. Wer dazukommt, wartet, bis die Zeile davor gelesen ist */
  talk(...lines: Line[]): void { this.queue.push(...lines); if (this.gap <= 0 && !this.ask) this.next(); }
  /** Gespräch zu Ende und gelesen? */
  get idle(): boolean { return !this.queue.length && this.gap <= 0; }
  speak(who: string, text: string): void { this.talk([who, text]); }
  /** Zuruf, der keinen Augenblick warten kann: Was noch kommen sollte, fällt weg */
  shout(who: string, text: string): void { this.clear(); this.line(who, text); }
  /** Funk aus */
  clear(): void { this.queue = []; this.gap = 0; this.say = null; }
  private next(): void {
    const q = this.queue.shift();
    if (!q) return;
    const [who, text, at] = q;
    if (at) { this.call(at, who, text); this.gap = lesen(text); } else this.line(who, text);
  }
  private line(wer: string, text: string): void {
    const who = wer.split(':')[0];
    this.gap = lesen(text);
    // ohne Nachfolger bleibt die Zeile noch etwas stehen
    this.say = { who, face: wer, text, t: 0, dur: this.gap + 1.8, typed: 0 };
    const r = RADIO[who], f = FIGURES[who];
    this.note(r?.name ?? f?.name ?? who, r?.color ?? f?.color ?? '#ffbe82', text);
    if (r) sfx.ping(); else sfx.valve();
  }
  /** weiter im Gespräch: erst die ganze Zeile zeigen, beim zweiten Mal die nächste */
  private skim(): void {
    const s = this.say!;
    if (s.typed < s.text.length) { s.t = Math.max(s.t, s.text.length / TIPP); return; }
    this.gap = 0;
    if (!this.queue.length) s.dur = Math.min(s.dur, s.t + 0.33);
  }
  /** Zuruf aus der Nähe: kleine Zeile neben dem, der spricht */
  call(at: Near['at'], who: string, text: string): void {
    this.near = this.near.filter((n) => n.who !== who).slice(-1);
    this.near.push({ at, who, text, t: 0, dur: lesen(text) + 1 });
    this.note(who, '#ffbe82', text);
    sfx.tick();
  }
  /** Titel und Erzähltext; Erzähltext (low) steht mindestens so lange, wie man zum Lesen braucht */
  show(t: Omit<Title, 't' | 'dur'>, dur: number): void { this.title = { ...t, t: 0, dur: t.low && t.small ? Math.max(dur, lesen(t.small) + 0.8) : dur }; }
  answer(i: number): boolean {
    const a = this.ask;
    if (!a || a.done !== null || i < 0 || i >= a.opts.length || a.t < 0.35) return false;
    a.done = i; a.t = 0;
    this.gap = 0; // Frage gelesen: Die Erwiderung kommt gleich
    this.note('Du', '#8ff0e0', a.opts[i]);
    sfx.accept();
    return true;
  }
  /** Finger auf eine Antwort oder auf das Funkfeld (weiter)? */
  tap(x: number, y: number): boolean {
    const [sx, sy, sw] = this.sayRect;
    if (this.say && !this.ask && x >= sx && x <= sx + sw && y >= sy && y <= sy + this.sayH) { this.skim(); return true; }
    const i = this.ask?.rects.findIndex(([rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh) ?? -1;
    return i >= 0 && (this.answer(i) || true);
  }

  update(dt: number): void {
    this.t += dt;
    this.gap = Math.max(0, this.gap - dt);
    if (this.queue.length && this.gap <= 0 && !this.ask) this.next();
    if (this.say) {
      const s = this.say;
      s.t += dt;
      const n = Math.min(s.text.length, Math.floor(s.t * TIPP));
      if (n > s.typed) { if (Math.floor(n / 4) > Math.floor(s.typed / 4) && /\S/.test(s.text[n - 1])) sfx.voice(s.who); s.typed = n; }
      if (s.t > s.dur && !(this.ask && this.ask.done === null)) this.say = null;
    }
    if (this.title) { this.title.t += dt; if (this.title.t > this.title.dur) this.title = null; }
    for (const n of this.near) n.t += dt;
    this.near = this.near.filter((n) => n.t < n.dur);
    if (this.ask) this.ask.t += dt;
    this.tallyT += dt;
    if (this.ghost > 0) {
      this.usedL ||= this.h.joy; this.usedR ||= this.h.aim;
      this.ghost = Math.max(0, this.ghost - dt * (this.usedL && (this.usedR || this.h.ctrl === 'eins') ? 4 : 1));
    }
  }

  // ---------- Zeichnen ----------

  /** hudA: Deckkraft der Kampfanzeigen; contacts/down: angekommene und abgeschossene Schiffe */
  draw(ctx: CanvasRenderingContext2D, hudA: number, contacts: number, down: number): void {
    const { w, h } = this.h;
    if (this.helm > 0.01) this.drawHelm(ctx);
    if (hudA > 0.02) {
      if (this.goal) this.drawGoal(ctx, this.goal, hudA);
      this.drawLeft(ctx, hudA, contacts, down);
      if (this.lamp) this.drawLamp(ctx, hudA);
      if (this.ghost > 0) this.drawGhost(ctx, Math.min(1, this.ghost) * hudA);
    }
    this.drawTally(ctx);
    if (this.bars > 0.01) {
      const b = Math.round(h * (this.h.quer ? 0.1 : 0.115) * this.bars);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, b); ctx.fillRect(0, h - b, w, b);
    }
    if (this.white > 0.004) { ctx.fillStyle = `rgba(255,246,232,${this.white.toFixed(3)})`; ctx.fillRect(0, 0, w, h); }
    if (this.black > 0.004) { ctx.fillStyle = `rgba(0,0,0,${this.black.toFixed(3)})`; ctx.fillRect(0, 0, w, h); }
    if (this.near.length) this.drawNear(ctx);
    if (this.title) this.drawTitle(ctx, this.title);
    if (this.say) this.drawSay(ctx, this.say);
    if (this.ask) this.drawAsk(ctx, this.ask);
  }

  /** Lage des Funkfelds: hochkant volle Breite unter der Kopfzeile, quer mittig oben */
  get sayRect(): [number, number, number] {
    const { w, top, quer } = this.h;
    return quer ? [w / 2 - 200, 64, 400] : [12, top - 32, Math.min(w - 24, 440)];
  }
  private sayH = 0;
  /** Höhe der Zeilen links (gleitet unter das Funkfeld, wenn jemand spricht) */
  private leftY = 0;
  private get sayBottom(): number { return this.sayRect[1] + (this.say ? this.sayH : 0); }

  private drawSay(ctx: CanvasRenderingContext2D, s: Say): void {
    const [x, y, W] = this.sayRect, a = Math.min(1, s.t * 5) * (this.ask && this.ask.done === null ? 1 : Math.min(1, Math.max(0, (s.dur - s.t) * 3)));
    if (a <= 0) return;
    const fig = FIGURES[s.who], name = fig?.name ?? RADIO[s.who].name, col = fig?.color ?? RADIO[s.who].color;
    const P = 54, k = ctx.getTransform().a, bild = FACE[s.face] ?? FACE[s.who], img = bild ? faceTile(bild, P * k) : null, tx = x + P + 20, tw = W - P - 32;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '500 14px Barlow, sans-serif';
    const key = `${Math.round(tw)}`;
    if (s.key !== key) { s.key = key; s.lines = wrapText(ctx, s.text, tw); }
    const lines = s.lines!, H = Math.max(P + 14, 30 + lines.length * 18);
    this.sayH = H;
    ctx.fillStyle = 'rgba(6,14,20,0.86)';
    ctx.strokeStyle = 'rgba(130,190,190,0.28)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, W, H, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y + 10, 2.5, H - 20, 1.5); ctx.fill();
    // Bild (Ausschnitt um das Gesicht) oder Funkwelle
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x + 8, y + 7, P, P, 7); ctx.clip();
    if (img) {
      ctx.drawImage(img, x + 8, y + 7, P, P);
    } else {
      ctx.fillStyle = 'rgba(20,40,52,0.9)'; ctx.fillRect(x + 8, y + 7, P, P);
      ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath();
      const live = s.typed < s.text.length ? 1 : 0.12;
      for (let i = 0; i <= 26; i++) { const u = i / 26, v = Math.sin(u * 21 + this.t * 19) * Math.sin(u * Math.PI) * (6 + 9 * Math.abs(Math.sin(this.t * 11 + u * 4))) * live; const X = x + 14 + u * (P - 12), Y = y + 7 + P / 2 + v; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = col; ctx.font = HEAD;
    ctx.fillText(name.toUpperCase(), tx, y + 19);
    ctx.fillStyle = 'rgba(236,244,242,0.96)'; ctx.font = '500 14px Barlow, sans-serif';
    let left = s.typed;
    // ganz erschienen: Ein kleiner Winkel sagt, dass Antippen weiterführt
    if (left >= s.text.length && !this.ask) { ctx.save(); ctx.globalAlpha = a * (0.4 + 0.25 * Math.sin(this.t * 4)); ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + W - 17, y + H - 14); ctx.lineTo(x + W - 12, y + H - 9); ctx.lineTo(x + W - 7, y + H - 14); ctx.stroke(); ctx.restore(); }
    lines.forEach((l, i) => { if (left > 0) ctx.fillText(l.slice(0, left), tx, y + 37 + i * 18); left -= l.length + 1; });
    ctx.restore();
  }

  /** Antworten unter dem Funkfeld: antippen; wer nichts sagt, schweigt (dünner Balken zeigt die Zeit) */
  private drawAsk(ctx: CanvasRenderingContext2D, q: Ask): void {
    const [x, , W] = this.sayRect, quer = this.h.quer, H = quer ? 36 : 44, gap = quer ? 5 : 6;
    let y = this.sayBottom + 8;
    q.rects = [];
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const inA = clamp01(q.t * 4), out = q.done === null ? 1 : clamp01(1 - (q.t - 0.35) * 4);
    q.opts.forEach((o, i) => {
      const on = q.done === i;
      ctx.globalAlpha = q.done === null ? inA : on ? out : Math.min(out, clamp01(1 - q.t * 5));
      if (q.done === null) q.rects.push([x, y, W, H]);
      ctx.fillStyle = on ? 'rgba(20,58,56,0.96)' : 'rgba(8,20,28,0.9)';
      ctx.strokeStyle = on ? '#8ff0e0' : 'rgba(143,240,224,0.42)'; ctx.lineWidth = on ? 1.8 : 1.2;
      ctx.beginPath(); ctx.roundRect(x + (1 - inA) * 12, y, W, H, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(143,240,224,0.8)'; ctx.font = '600 12px "Chakra Petch", Barlow, sans-serif';
      ctx.fillText(String(i + 1), x + 14, y + H / 2 + 1);
      ctx.fillStyle = 'rgba(238,246,244,0.98)'; ctx.font = `600 ${quer ? 14 : 15}px Barlow, sans-serif`;
      ctx.fillText(o, x + 34, y + H / 2 + 1);
      y += H + gap;
    });
    if (q.done === null) {
      ctx.globalAlpha = inA * 0.8;
      ctx.fillStyle = 'rgba(143,240,224,0.16)'; ctx.fillRect(x, y, W, 2);
      ctx.fillStyle = 'rgba(143,240,224,0.7)'; ctx.fillRect(x, y, W * clamp01(1 - q.t / q.dur), 2);
    }
    ctx.restore();
  }

  private drawNear(ctx: CanvasRenderingContext2D): void {
    const { w, h, top, quer } = this.h;
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const minY = Math.max(this.ask ? 0 : this.sayBottom + 8, quer ? 70 : top + 56);
    const taken: [number, number, number, number][] = [];
    for (const n of this.near) {
      const a = Math.min(1, n.t * 6) * Math.min(1, (n.dur - n.t) * 3), [sx, sy] = this.h.screen(...n.at());
      ctx.font = '500 13.5px Barlow, sans-serif';
      n.lines ??= wrapText(ctx, n.text, 212);
      ctx.font = HEAD; const hw = ctx.measureText(n.who.toUpperCase()).width; ctx.font = '500 13.5px Barlow, sans-serif';
      const W = Math.max(hw, ...n.lines.map((l) => ctx.measureText(l).width)) + 20, H = 26 + n.lines.length * 17;
      const side = quer ? 222 : 8, x = Math.max(side, Math.min(w - W - side, sx - W / 2));
      let y = Math.max(minY, Math.min(h * (quer ? 0.52 : 0.485) - H, sy - H - 34)); // über den Daumen bleiben, sonst liest man es nicht
      for (const [ax, ay, aw, ah] of taken) if (x < ax + aw && x + W > ax && y < ay + ah + 6 && y + H > ay) y = ay + ah + 6;
      taken.push([x, y, W, H]);
      ctx.globalAlpha = a * 0.94;
      // Strich zum Sprecher, wenn er im Bild ist
      if (sx > 0 && sx < w && sy > y + H + 6 && sy < h) { ctx.strokeStyle = 'rgba(255,190,130,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Math.max(x + 10, Math.min(x + W - 10, sx)), y + H); ctx.lineTo(sx, sy - 6); ctx.stroke(); }
      ctx.fillStyle = 'rgba(12,16,20,0.8)'; ctx.beginPath(); ctx.roundRect(x, y, W, H, 7); ctx.fill();
      ctx.fillStyle = '#ffbe82'; ctx.font = HEAD; ctx.fillText(n.who.toUpperCase(), x + 10, y + 16);
      ctx.fillStyle = 'rgba(236,240,238,0.95)'; ctx.font = '500 13.5px Barlow, sans-serif';
      n.lines.forEach((l, i) => ctx.fillText(l, x + 10, y + 34 + i * 17));
    }
    ctx.restore();
  }

  /** Ziel: im Bild ein ruhiger Winkel um die Stelle, außerhalb ein Pfeil am Rand mit Namen */
  private drawGoal(ctx: CanvasRenderingContext2D, g: Goal, a: number): void {
    const { w, h, top, quer } = this.h, [sx, sy] = this.h.screen(g.x, g.y), m = 34, y0 = (quer ? 64 : top + 60), y1 = h * (quer ? 0.78 : 0.7);
    ctx.save();
    ctx.globalAlpha = a; ctx.strokeStyle = ctx.fillStyle = '#ffd27a'; ctx.lineWidth = 1.8;
    ctx.font = HEAD; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4;
    if (sx > 10 && sx < w - 10 && sy > y0 - 20 && sy < h - 10) {
      const r = 24 + 3 * Math.sin(this.t * 3);
      for (let k = 0; k < 4; k++) { const cx = k % 3 ? 1 : -1, cy = k < 2 ? -1 : 1; ctx.beginPath(); ctx.moveTo(sx + cx * r, sy + cy * (r - 9)); ctx.lineTo(sx + cx * r, sy + cy * r); ctx.lineTo(sx + cx * (r - 9), sy + cy * r); ctx.stroke(); }
      ctx.fillText(g.label.toUpperCase(), sx, sy - r - 9);
    } else {
      const cx = w / 2, cy = (y0 + y1) / 2, dx = sx - cx, dy = sy - cy, k = Math.min((w / 2 - m) / Math.max(1, Math.abs(dx)), (y1 - y0) / 2 / Math.max(1, Math.abs(dy)));
      const X = cx + dx * k, Y = cy + dy * k, an = Math.atan2(dy, dx);
      ctx.save(); ctx.translate(X, Y); ctx.rotate(an);
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-5, -8); ctx.lineTo(-1, 0); ctx.lineTo(-5, 8); ctx.closePath(); ctx.fill();
      ctx.restore();
      const half = ctx.measureText(g.label.toUpperCase()).width / 2;
      ctx.fillText(g.label.toUpperCase(), Math.max(half + 8, Math.min(w - half - 8, X)), Y + (dy > 0 ? -18 : 26));
    }
    ctx.restore();
  }

  /** links oben: Bordzeit und Aufgabe, Kontakte, Fortschritt */
  private drawLeft(ctx: CanvasRenderingContext2D, a: number, contacts: number, down: number): void {
    const { top, quer } = this.h, x = 14;
    const goalY = quer ? 78 : Math.max(top + 66, this.say ? this.sayBottom + 24 : 0);
    this.leftY += (goalY - this.leftY) * (this.leftY ? 0.12 : 1);
    let y = this.leftY;
    ctx.save();
    ctx.globalAlpha = a * (this.ask && !quer ? 0 : 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 4;
    ctx.font = HEAD;
    ctx.fillStyle = 'rgba(200,214,214,0.8)'; ctx.fillText(this.clock, x, y);
    if (this.task) { ctx.fillStyle = '#ffd27a'; ctx.font = '600 13px Barlow, sans-serif'; ctx.fillText(this.task, x + 46, y); }
    // Kontakte: je angekommenem Schiff eine Raute, abgeschossene nur noch als Umriss
    if (contacts) {
      y += 21;
      ctx.font = HEAD; ctx.fillStyle = 'rgba(200,214,214,0.85)';
      ctx.fillText(`KONTAKTE ${contacts}`, x, y);
      for (let i = 0; i < contacts; i++) {
        const big = i === 10, cx = x + 5 + i * 13 + (big ? 4 : 0), cy = y + 14, r = big ? 7 : 4.6;
        ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath();
        if (i < down) { ctx.strokeStyle = 'rgba(180,196,196,0.45)'; ctx.lineWidth = 1; ctx.stroke(); } else { ctx.fillStyle = '#ff5c6c'; ctx.fill(); }
      }
      y += 20;
    }
    if (this.bar) {
      const b = this.bar;
      y += 20;
      ctx.font = HEAD; ctx.fillStyle = b.hold ? '#ff9a8a' : '#ffd27a';
      ctx.fillText(`${b.label.toUpperCase()}  ${Math.floor(b.v * 100)} %`, x, y);
      ctx.fillStyle = 'rgba(255,210,122,0.18)'; ctx.fillRect(x, y + 6, 150, 5);
      ctx.fillStyle = b.hold ? '#ff7a68' : '#ffd27a'; ctx.fillRect(x, y + 6, 150 * b.v, 5);
      y += 12;
    }
    if (this.pods) {
      const [n, of] = this.pods;
      y += 20;
      ctx.font = HEAD; ctx.fillStyle = '#9fe6ff'; ctx.fillText(`KAPSELN ${n} VON ${of}`, x, y);
      for (let i = 0; i < of; i++) { ctx.beginPath(); ctx.roundRect(x + i * 14, y + 8, 9, 13, 4.5); if (i < n) { ctx.fillStyle = '#9fe6ff'; ctx.fill(); } else { ctx.strokeStyle = 'rgba(159,230,255,0.5)'; ctx.lineWidth = 1; ctx.stroke(); } }
    }
    ctx.restore();
  }

  /** Lampe am eigenen Jäger (auf dem Platz der Raketentaste) */
  private drawLamp(ctx: CanvasRenderingContext2D, a: number): void {
    const [x, y, r] = this.h.btnLamp;
    ctx.save();
    ctx.globalAlpha = a;
    if (this.lampHint) {
      const q = (this.t * 0.9) % 1;
      ctx.strokeStyle = `rgba(255,236,190,${(0.85 * (1 - q)).toFixed(3)})`; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(x, y, r + 26 * q, 0, Math.PI * 2); ctx.stroke();
    }
    drawButton(ctx, x, y, r, 1, '#ffe6b0', (lx, ly, s, col) => {
      ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      const u = s * 0.5;
      ctx.beginPath(); ctx.moveTo(lx - u * 0.9, ly - u * 0.45); ctx.lineTo(lx - u * 0.2, ly - u * 0.8); ctx.lineTo(lx - u * 0.2, ly + u * 0.8); ctx.lineTo(lx - u * 0.9, ly + u * 0.45); ctx.closePath(); ctx.fill();
      for (const k of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(lx + u * 0.15, ly + k * u * 0.55); ctx.lineTo(lx + u, ly + k * u * 0.95); ctx.stroke(); }
    }, this.t);
    ctx.font = HEAD; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(255,236,190,0.9)';
    ctx.fillText('LAMPE', x, y - r - 7);
    ctx.restore();
  }

  /** gezählte Schläge: Striche wie auf einer Wand, zu fünft gebündelt */
  private drawTally(ctx: CanvasRenderingContext2D): void {
    const a = clamp01((4.2 - this.tallyT) / 1.2);
    if (!this.tally || a <= 0) return;
    const { w, h, quer } = this.h, n = this.tally, X = (i: number) => i * 13 + Math.floor(i / 5) * 12;
    const x0 = w / 2 - X(10) / 2, y = h * (quer ? 0.7 : 0.6);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 8;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1 ? clamp01(1 - this.tallyT * 1.6) : 0;
      ctx.globalAlpha = a * (0.62 + 0.38 * last); ctx.strokeStyle = last > 0 ? '#ffffff' : '#c9d6e6';
      const l = 13 + 5 * last;
      ctx.beginPath(); ctx.moveTo(x0 + X(i) + 1.5, y - l); ctx.lineTo(x0 + X(i) - 1, y + l); ctx.stroke();
    }
    ctx.restore();
  }

  /** Einzige Hilfe: wohin die Daumen gehören, verschwindet beim ersten Benutzen */
  private drawGhost(ctx: CanvasRenderingContext2D, a: number): void {
    const { w, h, ctrl, pc, quer } = this.h;
    if (a <= 0.01 || pc) return;
    const spots: [number, number, string][] = [];
    const y = quer ? h * 0.66 : h * 0.77;
    if (!this.usedL) spots.push([w * (quer ? 0.15 : 0.25), y, 'FLIEGEN']);
    if (!this.usedR && ctrl !== 'eins') spots.push([w * (quer ? 0.85 : 0.74), quer ? h * 0.5 : h * 0.62, ctrl === 'lenk' ? 'LENKEN' : 'ZIELEN UND FEUERN']);
    if (!this.usedR && ctrl === 'eins') { const [bx, by, br] = this.h.btnFire; ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(214,236,232,0.9)'; ctx.font = HEAD; ctx.textAlign = 'center'; ctx.fillText('FEUERN', bx, by - br - 14); ctx.restore(); }
    ctx.save();
    ctx.textAlign = 'center'; ctx.font = HEAD;
    const p = 0.5 + 0.5 * Math.sin(this.t * 3);
    for (const [x, Y, label] of spots) {
      ctx.globalAlpha = a * (0.55 + 0.3 * p);
      ctx.strokeStyle = '#8ff0e0'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.arc(x, Y, 46, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(143,240,224,0.35)'; ctx.beginPath(); ctx.arc(x, Y - 10 * p, 17, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(224,240,236,0.95)';
      ctx.fillText(label, x, Y + 66);
    }
    ctx.restore();
  }

  private drawTitle(ctx: CanvasRenderingContext2D, q: Title): void {
    const { w, h, quer } = this.h, a = Math.min(1, q.t / 0.8) * Math.min(1, Math.max(0, (q.dur - q.t) / 0.9));
    ctx.save();
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 14;
    let y = q.low ? h * (quer ? 0.84 : 0.82) : h * 0.47;
    if (q.big) {
      ctx.fillStyle = '#f2ece0'; ctx.font = `600 ${quer ? 34 : 32}px "Chakra Petch", Barlow, sans-serif`;
      ctx.fillText(q.big, w / 2, y); y += 28;
    }
    if (q.small) {
      ctx.fillStyle = q.low ? 'rgba(240,238,230,0.96)' : 'rgba(208,216,214,0.92)'; ctx.font = `500 ${q.low ? 17 : 15}px Barlow, sans-serif`;
      for (const l of wrapText(ctx, q.small, Math.min(w - 48, 560))) { ctx.fillText(l, w / 2, y); y += 23; }
    }
    ctx.restore();
  }

  // ---------- Helm ----------

  private crackCv: HTMLCanvasElement | null = null;
  private crackKey = '';
  /** Sprünge im Helmglas: ein Einschlag oben rechts, davon Strahlen und Ringe (einmal je Bildgröße gemalt) */
  private cracks(): HTMLCanvasElement | null {
    const { w, h } = this.h, key = `${w}x${h}`;
    if (this.crackKey === key) return this.crackCv;
    if (typeof document === 'undefined') return null;
    this.crackKey = key;
    const c = this.crackCv ??= document.createElement('canvas'), dpr = Math.min(3, globalThis.devicePixelRatio || 1);
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d')!; g.scale(dpr, dpr);
    let s = 20714; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    const X = w * 0.8, Y = h * 0.21, R = Math.hypot(w, h) * 0.62, rays: [number, number][][] = [];
    for (let i = 0; i < 13; i++) {
      let a = (i / 13) * Math.PI * 2 + (rnd() - 0.5) * 0.35, x = X, y = Y; const len = R * (0.16 + 0.84 * Math.pow(rnd(), 1.7)), pts: [number, number][] = [[x, y]];
      for (let d = 0; d < len;) { const q = 14 + rnd() * 34; a += (rnd() - 0.5) * 0.36; x += Math.cos(a) * q; y += Math.sin(a) * q; d += q; pts.push([x, y]); }
      rays.push(pts);
    }
    const line = (p: [number, number][], lw: number, al: number) => {
      for (const [dx, col] of [[0.9, `rgba(0,0,0,${al * 0.7})`], [0, `rgba(225,240,255,${al})`]] as const) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a + dx, b + dx) : g.moveTo(a + dx, b + dx))); g.stroke(); }
    };
    for (const p of rays) for (let i = 1; i < p.length; i++) line([p[i - 1], p[i]], 1.5 * (1 - i / p.length) + 0.35, 0.5 * (1 - i / p.length) + 0.1);
    for (const f of [1, 2, 4]) rays.forEach((p, i) => { const q = rays[(i + 1) % rays.length]; if (p[f] && q[f] && rnd() < 0.72) line([p[f], [(p[f][0] + q[f][0]) / 2 + (rnd() - 0.5) * 6, (p[f][1] + q[f][1]) / 2 + (rnd() - 0.5) * 6], q[f]], 0.8, 0.28); });
    const q = g.createRadialGradient(X, Y, 0, X, Y, 46); q.addColorStop(0, 'rgba(235,245,255,0.5)'); q.addColorStop(0.3, 'rgba(225,240,255,0.16)'); q.addColorStop(1, 'rgba(225,240,255,0)');
    g.fillStyle = q; g.fillRect(X - 46, Y - 46, 92, 92);
    return c;
  }
  private drawHelm(ctx: CanvasRenderingContext2D): void {
    const { w, h } = this.h, c = this.cracks(), g = glow('196,214,226');
    ctx.save();
    // beschlagenes Glas unten, im Takt des Atems
    if (g && this.fog > 0.01) { ctx.globalAlpha = this.helm * this.fog * 0.34; ctx.drawImage(g, w * 0.5 - w * 0.75, h * 0.74, w * 1.5, h * 0.62); }
    if (c) { ctx.globalAlpha = this.helm; ctx.drawImage(c, 0, 0, w, h); }
    ctx.restore();
  }
}
