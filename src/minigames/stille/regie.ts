/**
 * „Stille Fahrt“: die Regie. Sorgt dafür, dass während der Suche etwas zu entscheiden ist: schwache Signale abseits vom Weg
 * (Wracks, Relais, Rettungsboote, Behälter, Fallen), abgefangene Funksprüche, die Strecken verraten, und Ereignisse, sobald es
 * länger ruhig bleibt. Alles hängt am Startwert, zwei gleiche Starts verlaufen also gleich. Kein Bild, kein Ton.
 */
import { clamp, rng } from '../common';
import { CLASSES, type Class4 } from './ships';
import { armed, dist, speedOf, type P2, type Sim, type Unit } from './sim';

export type FindKind = 'wrack' | 'falle' | 'relais' | 'boot' | 'vorrat';
export interface Find { id: number; kind: FindKind; /** offen, gefragt, bei der Arbeit, erledigt */ state: 'offen' | 'gefragt' | 'arbeit' | 'fertig'; /** genauer angesehen: Man weiß, ob es eine Falle ist */ checked: boolean; look: number }
export interface Work { find: Find; text: string; t: number; max: number; far: boolean; done: (s: Sim, u: Unit) => void }
type EventId = 'funk' | 'signal' | 'sturm' | 'haendler' | 'umweg' | 'lauscht' | 'fetzen';

const LOOK: Record<FindKind, Partial<Class4>> = {
  wrack: { name: 'Treibendes Wrack', kind: 'Verlassener Frachter', text: 'Ein alter Rumpf. Vielleicht ist noch etwas zu holen' }, falle: { name: 'Treibendes Wrack', kind: 'Verlassener Frachter', art: 'wrack-frachter-4', text: 'Ein alter Rumpf. Irgendwo an Bord ist noch Strom' },
  relais: { name: 'Relais', kind: 'Funkrelais der Hegemonie', art: 'split-pier-ki', tint: 'stahl', m: 90, L: 420, w: 0.4, hl: 0.46, text: 'Hier laufen die Meldungen der ganzen Gegend durch' }, boot: { name: 'Rettungsboot', kind: 'Rettungsboot eines Frachters', art: 'split-drohne-ki', m: 24, L: 150, w: 0.3, hl: 0.46, text: 'Sendet ein schwaches Notsignal' }, vorrat: { name: 'Behälter', kind: 'Treibender Behälter', art: 'split-lager-container-ki', m: 60, L: 260, w: 0.3, hl: 0.47, text: 'Fracht, die jemand verloren hat' },
};
const NEAR = 1500, KEEP = 1900, SLOW = 70;
/** Funkverkehr ohne Folgen: hält die Leute auf der anderen Seite lebendig */
const CHAT = ['„Depot 8 an alle. Wer die Messschieber aus Dock zwei hat, bringt sie zurück. Namentlich.“ Das fragen sie jetzt den vierten Tag.', '„Zentrale, hier Lot. Wir melden: nichts.“ Pause. „Das ist kein Wert, Lot. Bitte in Kilometern.“', 'Zwei Wachen unterhalten sich darüber, ob Split ihre Schiffe wirklich nach Schlangen benennen. Der eine hält es für eine Kriegslist.', '„HG-1 an alle Posten: Meldungen über zwanzig Wörter werden nicht mehr gelesen.“ Er hat dafür dreiundzwanzig gebraucht.', 'Auf einem ihrer Schiffe hat jemand Geburtstag. Sie singen. Der Funker hat vergessen, die Taste loszulassen.', '„Wer hat im Tagesbericht ‚gemütlich‘ geschrieben?“ Seitdem meldet sich keiner mehr freiwillig.'];

const es = (q: Unit): string => (q.cls.id === 'wachboot' ? 'es' : 'sie');

export class Regie {
  finds: Find[] = []; work: Work | null = null; /** abgefangene Strecken: Schiff → seit wann */ readonly intel = new Map<number, number>(); /** lauscht gleich oder gerade: Schiff, Beginn, Ende */ keen: { id: number; from: number; to: number; said: boolean } | null = null; stormAt = 0; quiet = 0;
  private r: () => number; private wait = 30; private last: EventId | null = null; private n: Record<string, number> = {}; private readonly kinds: FindKind[]; private seen: unknown = null; private tip = false;
  constructor(private readonly s: Sim, seed: number, start: number) {
    this.r = rng(seed ^ 0x2f6e2b1); const K: FindKind[] = ['wrack', 'relais', 'vorrat', 'boot', 'falle', 'wrack']; for (let i = K.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [K[i], K[j]] = [K[j], K[i]]; } this.kinds = K; this.wait = 25 + this.r() * 12; for (let i = 0; i < start; i++) this.place(9000, false);
  }
  findOf(id: number | null | undefined): Find | undefined { return id == null ? undefined : this.finds.find((f) => f.id === id); }
  /** nach so vielen Sekunden Ruhe passiert spätestens etwas */
  private pickR(a: number, b: number): number { return a + (b - a) * this.r(); }

  /** Fundstelle setzen: abseits vom Weg, nicht zu nah an Gegnern, möglichst in einem Feld oder daneben */
  private place(far: number, tell: boolean): boolean {
    const s = this.s, kind = this.kinds.shift(); if (!kind) return false; const L = s.own[0] ?? s.units[0]; let best: P2 | null = null, bs = -1e9;
    for (let k = 0; k < 70; k++) { const z = s.zones[Math.floor(this.r() * s.zones.length)], a = this.r() * 6.283, d = this.pickR(3800, far + 3500), q = this.r() < 0.6 && z && z.kind !== 'mond' ? { x: z.x + Math.cos(a) * z.r * 0.8 * this.r(), y: z.y + Math.sin(a) * z.r * 0.8 * this.r() } : { x: L.x + Math.cos(a) * d, y: L.y + Math.sin(a) * d }; q.x = clamp(q.x, -s.H * 0.9, s.H * 0.9); q.y = clamp(q.y, -s.H * 0.9, s.H * 0.9); s.clear(q, 1500);
      const e = dist(q, L), foe = Math.min(...s.units.filter((u) => u.side === 'heg').map((u) => dist(u, q)), 20000), oth = Math.min(...s.units.filter((u) => u.cls.v === 0).map((u) => dist(u, q)), 20000); if (e < 3400 || foe < 3600 || oth < 3000) continue; const v = -Math.abs(e - far * 0.75) + Math.min(foe, 7000) * 0.3; if (v > bs) { bs = v; best = q; } }
    if (!best) return false; const o = LOOK[kind], art = o.art ?? ['wrack-frachter-1', 'wrack-frachter-3', 'wrack-frachter-5'][Math.floor(this.r() * 3)], u = s.add('wrack', 'frei', o.name!, best.x, best.y, { ang: this.r() * 6.283 }); u.cls = { ...CLASSES.wrack, ...o, art, id: 'wrack' }; u.tag = 'fund'; this.finds.push({ id: u.id, kind, state: 'offen', checked: kind !== 'wrack' && kind !== 'falle', look: 0 }); if (tell) this.reveal(u); return true;
  }
  /** schwaches Signal erscheint auf der Karte, der Ort ist ungenau */
  private reveal(u: Unit): void { if (!this.s.contacts.has(u.id)) this.s.learn(u, 1, 1500 + this.r() * 900); }

  tick(dt: number): void {
    const s = this.s; if (s.outcome) return;
    const E = s.events; this.heard(E.slice(E.lastIndexOf(this.seen as (typeof E)[number]) + 1)); if (E.length) this.seen = E[E.length - 1];
    this.quiet += dt; this.sites(dt); this.running(dt);
    if (this.stormAt && s.t >= this.stormAt) { this.stormAt = 0; s.storm = 45; s.say('funk', 'Jetzt ist der Sturm da! Für die nächsten 45 Sekunden empfängt hier keiner mehr etwas, wir leider auch nicht.', true); }
    const calm = ((!s.hunted && !s.fighting) || this.quiet > 50) && !s.question && !s.flags.won && !this.work && !s.torps.length && s.t > s.mission.quiet; if (calm && this.quiet > this.wait) { const hot = s.hunted; if (this.event()) { this.wait = this.pickR(25, 40); this.quiet = 0; } else this.quiet = hot ? 40 : this.wait - 6; }
    // abgefangene Strecken bleiben aktuell, solange sich das Schiff daran hält
    for (const id of this.intel.keys()) { const q = s.get(id); if (!q || q.dead || q.gone || q.beaten) this.intel.delete(id); else if ((q.mood === 'runde' || q.mood === 'faehrt') && Math.floor(s.t / 15) !== Math.floor((s.t - dt) / 15)) { const c = s.contacts.get(id); if (!c || !c.now) s.learn(q, 2, 650); } }
  }

  // ---------- Fundstellen ----------

  private sites(dt: number): void {
    const s = this.s; if (s.question) return; for (const f of this.finds) {
      if (f.state === 'fertig' || f.state === 'arbeit') continue; const u = s.get(f.id); if (!u) continue; const L = s.own.filter(armed).sort((a, b) => dist(a, u) - dist(b, u))[0]; if (!L) return; const d = dist(L, u), c = s.contacts.get(f.id); if (!c) { if (d < 5200 && s.los(L, u)) this.reveal(u); continue; }
      // genauer ansehen: Sonde in der Nähe, Scan oder mit kaltem Antrieb davor liegen
      if (!f.checked && f.state === 'offen') { if (s.probes.some((p) => dist(p, u) < 4200) || c.k >= 4) f.look = 99; else if (d < 3000 && L.lever === 0) f.look += dt; if (f.look > 9) { f.checked = true; s.learn(u, 4, 0); this.inspect(f, u); continue; } }
      if (d < NEAR && speedOf(L) < SLOW + 40 && f.state === 'offen' && !L.battle && !s.hunted) { s.learn(u, 4, 0); if (f.kind === 'falle' && !f.checked) this.spring(f, u); else this.offer(f); }
    }
  }
  private inspect(f: Find, u: Unit): void {
    const s = this.s; if (f.kind !== 'falle') { s.say('funk', 'Das Wrack ist sauber, kein Sender an Bord. In den Halterungen stecken noch Torpedos. Wir müssten bis auf anderthalb Kilometer heran.'); return; }
    f.state = 'gefragt'; s.ask({ who: 'funk', text: 'Vorsicht bei dem Wrack. An Bord wartet ein Meldesender der Hegemonie. Wer näher als anderthalb Kilometer herankommt, löst ihn aus. Ich könnte das auch von hier aus tun.', opts: [
      { label: 'Auslösen und sie herlocken', sub: 'Das nächste Kriegsschiff fährt zum Wrack und sucht dort. Wir wissen es vorher', go: (z) => { f.state = 'fertig'; const q = this.lure(u); z.say('funk', q ? `Der Sender läuft. ${q.name} hat gewendet und fährt zum Wrack. Wo wollen wir warten?` : 'Der Sender läuft, aber niemand kommt.', true); } }, { label: 'In Ruhe lassen', go: () => { f.state = 'fertig'; } }] });
  }
  /** das nächste Kriegsschiff ohne feste Aufgabe fährt dorthin und sucht */
  private lure(at: P2): Unit | null { const s = this.s, q = s.foes.filter((u) => armed(u) && u.cls.v > 0 && u.cls.id !== 'staffel' && (u.mood === 'runde' || u.mood === 'horcht' || (u.mood === 'wache' && u.role !== 'dock' && !/senk|ur|sig/.test(u.tag)))).sort((a, b) => dist(a, at) - dist(b, at))[0]; if (!q) return null; s.tracks.set(-2, { x: at.x, y: at.y, vx: 0, vy: 0, t: s.t }); s.go(q, 'sucht', { x: at.x + 500, y: at.y }, 3); q.battle = false; this.intel.set(q.id, s.t); s.learn(q, 2, 500); return q; }
  private spring(f: Find, u: Unit): void { const s = this.s; f.state = 'fertig'; f.checked = true; const q = this.lure(u); s.say('maschine', `Eine Falle! An Bord des Wracks springt ein Meldesender an.${q ? ` ${q.name} dreht schon auf uns zu.` : ''} Weg von hier, solange sie nur den Ort kennen und nicht uns.`, true); }
  private offer(f: Find): void {
    const s = this.s, own = s.own.filter(armed), T = own.filter((q) => q.cls.torps > 0), hurt = [...own].sort((a, b) => a.hull / a.hullMax - b.hull / b.hullMax)[0], worn = hurt.hull < hurt.hullMax * 0.92; f.state = 'gefragt'; const leave = { label: 'Weiterfahren', go: (): void => { f.state = 'fertig'; } }, job = (text: string, max: number, done: Work['done']) => (): void => { f.state = 'arbeit'; this.work = { find: f, text, t: 0, max, far: false, done }; };
    if (f.kind === 'wrack' || f.kind === 'falle') {
      const o = []; if (T.length) o.push({ label: 'Zwei Torpedos bergen', sub: '35 Sekunden in der Nähe bleiben', go: job('Torpedos bergen', 35, (z) => { const q = [...T].filter((k) => !k.dead).sort((a, b) => a.torps / a.cls.torps - b.torps / b.cls.torps)[0]; if (q) { q.torps += 2; z.say('geschuetz', `Zwei Torpedos sind in den Rohren${own.length > 1 ? `, ${q.name}` : ''}. Der Vorbesitzer braucht sie nicht mehr.`); } }) });
      o.push(worn ? { label: 'Panzerplatten abschneiden', sub: `40 Sekunden. ${hurt.name} bekommt 15 % Rumpf zurück`, go: job('Platten abschneiden', 40, (z) => { hurt.hull = Math.min(hurt.hullMax, hurt.hull + hurt.hullMax * 0.15); z.say('maschine', 'So, die Platten sitzen. Schön sieht das nicht aus, aber es hält dicht.'); }) } : { label: 'Rechner auslesen', sub: '25 Sekunden. Verrät vielleicht eine Strecke der Hegemonie', go: job('Bordrechner auslesen', 25, () => { if (!this.intercept(true)) s.say('funk', 'Nur alte Frachtlisten. Nichts, was uns weiterhilft.'); }) }); s.ask({ who: 'maschine', text: 'Der Frachter ist seit Wochen tot, aber nicht leer. In den Halterungen klemmen Torpedos, und der Rumpf ist an der Seite noch gut. Für beides reicht die Zeit nicht.', opts: [...o, leave] });
    } else if (f.kind === 'relais') s.ask({ who: 'funk', text: 'Ein Relais der Hegemonie, unbemannt. Hier laufen alle Meldungen aus der Gegend durch. Ein Eingriff geht, danach sperrt sich das Ding.', opts: [
      { label: 'Mitlesen', sub: '25 Sekunden in der Nähe bleiben. Danach kennen wir die Strecken aller Schiffe', go: job('Relais mitlesen', 25, (z) => { let n = 0; for (const q of z.foes) if (q.role === 'runde' || q.role === 'faehrt') { this.intel.set(q.id, z.t); z.learn(q, 2, 700); n++; } z.say('funk', n ? 'Wir lesen mit. Alle Strecken sind auf der Karte, mit Uhrzeit.' : 'Wir lesen mit, aber niemand fährt hier nach Plan. Das ist auch eine Auskunft.'); }) },
      { label: 'Falsche Meldung einspielen', sub: '15 Sekunden. Alle Schiffe auf Rundfahrt suchen am anderen Ende des Raums', go: job('Falsche Meldung einspielen', 15, (z) => { const L = z.own[0], a = Math.atan2(-L.y, -L.x), at = { x: Math.cos(a) * z.H * 0.75, y: Math.sin(a) * z.H * 0.75 }; z.clear(at, 1500); z.tracks.set(-2, { ...at, vx: 0, vy: 0, t: z.t }); for (const q of z.foes) if (q.role === 'runde' && armed(q) && q.mood !== 'kampf') z.go(q, 'sucht', { x: at.x + this.pickR(-2500, 2500), y: at.y + this.pickR(-2500, 2500) }, 3); z.say('funk', 'Meldung ist raus: „Split-Schiff gesichtet“, und zwar genau auf der anderen Seite. Sie fahren alle hin.', true); }) }, leave] });
    else if (f.kind === 'boot') s.ask({ who: 'frachter', text: 'Hallo, ist da jemand? Wir sind zu zweit in einem Rettungsboot, vom Frachter Dreikant. Die Hegemonie hat einfach auf uns geschossen, ohne ein Wort. Die Luft reicht noch für einen Tag.', opts: [
      { label: '„Kommt an Bord.“', sub: '20 Sekunden warten. Die Maschinistin hilft: Löschen und Reparieren gehen schneller', go: job('Rettungsboot aufnehmen', 20, (z) => { for (const q of own) { q.mod.fire *= 1.5; q.cls = { ...q.cls, crews: q.cls.crews + 0.6 }; } z.flags.gerettet = 1; z.say('maschine', 'Die beiden sind an Bord. Eine von ihnen hat sich meinen Maschinenraum angesehen und laut gelacht. Und jetzt schraubt sie da herum, und ich muss sagen, sie hat recht.'); }) },
      { label: '„Wo sind die, die euch beschossen haben?“', sub: 'Wir geben euren Ort an Tevka weiter. Ihr zeigt uns das nächste große Schiff', go: (z) => { f.state = 'fertig'; const L = z.own[0], q = z.foes.filter((k) => armed(k) && k.cls.L > 400 && (z.contacts.get(k.id)?.k ?? 0) < 3).sort((a, b) => dist(a, L) - dist(b, L))[0]; if (q) { z.learn(q, 3, 500); z.say('frachter', 'Das war dort drüben, wartet, ich zeichne es euch ein. Und sagt bitte jemandem Bescheid, dass wir hier sind.'); } else z.say('frachter', 'Ach, das wisst ihr ja schon alles. Sagt ihr trotzdem jemandem Bescheid, dass wir hier sind?'); z.flags.gerettet = 1; } }] });
    else s.ask({ who: 'maschine', text: 'Der Behälter hat eine Kennung der Familie Rhy. Drin liegen Sonden und Täuschkörper. Platz haben wir nur für das eine oder das andere.', opts: [
      { label: 'Zwei Sonden mitnehmen', sub: '12 Sekunden in der Nähe bleiben', go: job('Sonden umladen', 12, (z) => { z.probesLeft += 2; z.say('maschine', 'Zwei Sonden mehr. Auf einer steht mit Kreide „nicht werfen“.'); }) }, { label: 'Zwei Täuschkörper mitnehmen', sub: '12 Sekunden in der Nähe bleiben', go: job('Täuschkörper umladen', 12, (z) => { z.decoysLeft += 2; z.say('maschine', 'Zwei Täuschkörper mehr.'); }) }, leave] });
  }
  /** es passiert gerade etwas: Das nächste Zufallsereignis wartet */
  heard(L: Sim['events']): void { for (const e of L) if (!['da', 'bereit', 'tarn', 'heil', 'geloescht', 'neuziel', 'stufe', 'weg'].includes(e.t) || (e.t === 'stufe' && e.k >= 2)) this.quiet = 0; }
  /** Arbeit an einer Fundstelle: läuft nur, solange ein Schiff in der Nähe bleibt */
  private running(dt: number): void {
    const s = this.s, W = this.work; if (!W) return; const u = s.get(W.find.id), L = !u ? null : s.own.filter(armed).sort((a, b) => dist(a, u) - dist(b, u))[0]; if (!L || !u) { this.work = null; return; } W.far = dist(L, u) > KEEP; if (W.far && dist(L, u) > 6500) { this.work = null; W.find.state = 'offen'; s.say('maschine', 'Wir sind zu weit weg, ich muss abbrechen. Den Rest müssen wir leider dalassen.'); return; } if (!W.far) W.t += dt; if (W.t >= W.max) { this.work = null; W.find.state = 'fertig'; W.done(s, L); this.quiet = 0; }
  }

  // ---------- Ereignisse ----------

  private count(k: EventId): number { return this.n[k] ?? 0; }
  /** ein passendes Ereignis auslösen; false: gerade passt nichts */
  private event(): boolean {
    const s = this.s, me = s.own.find(armed); if (!me) return false; const P = s.foes.filter((q) => q.mood === 'runde' && q.loop.length > 1 && armed(q)), W: [EventId, number][] = [];
    if (P.some((q) => !this.intel.has(q.id)) && this.count('funk') < 3) W.push(['funk', this.count('funk') ? 2 : 4]); if (this.kinds.length && this.count('signal') < 3) W.push(['signal', 3 - this.count('signal') * 0.6]); if (this.count('sturm') < 2 && !s.storm && !this.stormAt) W.push(['sturm', this.count('sturm') ? 0.5 : 1.6]); if (this.count('haendler') < 2 && !s.own.some((u) => u.cls.id === 'frachter')) W.push(['haendler', 1.4]);
    const A = P.filter((q) => (s.contacts.get(q.id)?.k ?? 0) >= 2); if (A.some((q) => dist(q, me) < 16000 && dist(q, me) > 4500) && this.count('lauscht') < 3 && !this.keen) W.push(['lauscht', 2.2]); if (s.level >= 2 && s.mission.id !== 'keinschuss' && this.count('umweg') < 2 && P.some((q) => dist(q, me) > 9500)) W.push(['umweg', 0.9]); W.push(['fetzen', this.count('fetzen') < 2 ? 0.8 : 0.25]); if (s.folk !== 'heg') { const ok: EventId[] = ['sturm', 'haendler']; for (let i = W.length - 1; i >= 0; i--) if (!ok.includes(W[i][0]) || this.count(W[i][0])) W.splice(i, 1); if (!W.length) return false; }
    const L = W.length > 1 ? W.filter(([k]) => k !== this.last) : W, sum = L.reduce((a, [, w]) => a + w, 0); let x = this.r() * sum; for (const [k, w] of L) { x -= w; if (x > 0) continue; this.last = k; this.n[k] = this.count(k) + 1; return this.fire(k, me, P, A); } return false;
  }
  private fire(k: EventId, me: Unit, P: Unit[], A: Unit[]): boolean {
    const s = this.s; switch (k) {
      case 'funk': return this.intercept(false);
      case 'signal': return this.place(6500, true);
      case 'sturm': this.stormAt = s.t + 10; s.say('funk', 'Die Sonne wirft einen Sturm aus. In zehn Sekunden sind alle Empfänger gestört: 45 Sekunden lang bemerkt uns kaum jemand, aber wir sehen selbst auch weniger. Gute Zeit für volle Fahrt.', true); return true;
      case 'haendler': { const T = s.foes.filter((q) => q.cls.L > 400).sort((a, b) => dist(a, me) - dist(b, me))[0], to = T ?? { x: 0, y: 0 }, a = Math.atan2(to.y - me.y, to.x - me.x), side = this.r() < 0.5 ? 1 : -1, n = a + (Math.PI / 2) * side, p = { x: me.x - Math.cos(a) * 5200 + Math.cos(n) * 1100, y: me.y - Math.sin(a) * 5200 + Math.sin(n) * 1100 }; p.x = clamp(p.x, -s.H, s.H); p.y = clamp(p.y, -s.H, s.H); s.clear(p, 900); const F = s.add('frachter', 'frei', ['Frachter Abendgruß', 'Frachter Halbmond'][this.count('haendler') % 2], p.x, p.y, { role: 'faehrt', mood: 'faehrt', lever: 2, ang: a }); F.thr = 0.62; F.vx = Math.cos(a) * 75; F.vy = Math.sin(a) * 75; F.to = { x: clamp(me.x + Math.cos(a) * 42000 + Math.cos(n) * 1100, -s.H * 1.5, s.H * 1.5), y: clamp(me.y + Math.sin(a) * 42000 + Math.sin(n) * 1100, -s.H * 1.5, s.H * 1.5) }; s.learn(F, 3, 0); s.say('funk', `${F.name}, ein Händler, fährt an uns vorbei. In seinem Signal fallen wir nicht auf: Wer näher als anderthalb Kilometer bei ihm bleibt, ist kaum zu bemerken. Mit halber Fahrt halten wir mit.`); return true; }
      case 'umweg': { const q = P.filter((u) => dist(u, me) > 9500).sort((a, b) => dist(a, me) - dist(b, me))[0], a = Math.atan2(q.y - me.y, q.x - me.x), c = { x: me.x + Math.cos(a) * 9000, y: me.y + Math.sin(a) * 9000 }, b0 = this.r() * 6.28; q.loop = [0, 1, 2].map((i) => { const g = { x: clamp(c.x + Math.cos(b0 + i * 2.094) * 4600, -s.H * 0.95, s.H * 0.95), y: clamp(c.y + Math.sin(b0 + i * 2.094) * 4600, -s.H * 0.95, s.H * 0.95) }; s.clear(g, 900); return g; }); q.leg = 0; q.to = q.loop[0]; this.intel.set(q.id, s.t); s.learn(q, 2, 700); s.say('funk', `Aufgefangen: „Hier ${q.name}. Weiche vom Plan ab und sehe mir den ${place(me, s.H)} an.“ Das ist unsere Ecke. Die neue Strecke ist auf der Karte.`, true); return true; }
      case 'lauscht': { const q = A.filter((u) => dist(u, me) < 16000 && dist(u, me) > 4500).sort((a, b) => dist(a, me) - dist(b, me))[0]; this.keen = { id: q.id, from: s.t + 9, to: s.t + 34, said: false }; s.say('steuer', `${q.name} nimmt Fahrt weg. Gleich schaltet ${es(q)} den Antrieb ab und richtet alle Empfänger aus: Eine knappe halbe Minute lang bemerkt ${es(q)} uns fast doppelt so weit. Am besten Antrieb aus und treiben lassen.`, true); return true; }
      default: s.say('funk', CHAT[(this.count('fetzen') + Math.floor(this.r() * 97)) % CHAT.length]); return true;
    }
  }
  /** Funkspruch abfangen: Strecke des nächsten Schiffs auf Rundfahrt wird bekannt */
  intercept(quiet: boolean): boolean {
    const s = this.s, me = s.own[0], q = s.foes.filter((u) => u.mood === 'runde' && u.loop.length > 1 && !this.intel.has(u.id)).sort((a, b) => dist(a, me) - dist(b, me))[0]; if (!q || !me) return false; this.intel.set(q.id, s.t); s.learn(q, 2, 700);
    const T = [`Aufgefangen: „${q.name} an Zentrale. Punkt zwei ohne Befund, weiter nach drei.“ Damit kennen wir die Runde. Ich zeichne sie ein.`, `„Hier ${q.name}. Wir fahren die Runde noch einmal, der Kapitän hat sich verzählt.“ Die Kontrollpunkte haben sie gleich mitgeschickt. Die Strecke ist auf der Karte.`, `${q.name} meldet der Zentrale jede Wende, auf die Sekunde genau. Sehr ordentlich. Die Strecke ist jetzt auf unserer Karte.`]; s.say('funk', quiet ? `Im Rechner steckt ein Fahrplan: die Runde von ${q.name}. Sie ist auf der Karte.` : T[this.intel.size % T.length]);
    if (!this.tip) { this.tip = true; s.say('steuer', 'Wir könnten uns mit kaltem Antrieb neben die Strecke legen und warten, bis das Schiff vorbeikommt.'); } return true;
  }
  /** so viel weiter bemerkt dieses Schiff gerade etwas; es liegt dabei still */
  ear(q: Unit): number { const K = this.keen; if (!K || K.id !== q.id) return 1; const s = this.s; if (s.t > K.to || q.mood !== 'runde') { if (s.t > K.to && q.mood === 'runde') s.say('steuer', `${q.name} fährt weiter. Nichts bemerkt.`); this.keen = null; return 1; } if (s.t > K.from - 4) q.lever = 0; return s.t > K.from ? 1.8 : 1; }
}
/** Himmelsrichtung einer Gegend, für Funksprüche */
function place(p: P2, H: number): string { const v = p.y < -H * 0.25 ? 'Nord' : p.y > H * 0.25 ? 'Süd' : '', h = p.x < -H * 0.25 ? 'west' : p.x > H * 0.25 ? 'ost' : ''; return v || h ? `${v ? v + h : h[0].toUpperCase() + h.slice(1)}rand` : 'mittleren Teil'; }
