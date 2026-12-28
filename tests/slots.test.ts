import { describe, expect, it } from 'vitest';
import { newGame, SAVE_KEY, serialize } from '../src/engine/state';
import { collect } from '../src/ui/backup';
import { applyProgress, DEVICE_KEYS, deviceOf, fileName, fileText, freeName, identOf, infoOf, nextName, progressOf, readFile, SLOT_KEY, type Slot } from '../src/ui/slots';
import { whenText } from '../src/ui/format';

function mem(init: Record<string, string> = {}, limit = Infinity) {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { if (v.length > limit) throw new Error('voll'); m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    all: () => Object.fromEntries(m),
  };
}
const save = (credits: number): string => { const s = newGame(5, 'mining'); s.credits = credits; return serialize(s); };
const slot = (o: Partial<Slot> = {}): Slot => {
  const s = newGame(5, 'mining');
  return { id: 'a', name: 'Spiel 1', created: 1, saved: 1000, info: infoOf(s), keys: { [SAVE_KEY]: serialize(s), 'x4-sektorbau-mods': '{"parts":4}', [SLOT_KEY]: '{"id":"a","name":"Spiel 1","created":1}' }, ...o };
};

describe('Spielstände', () => {
  it('Wechseln tauscht den Fortschritt und lässt Einstellungen und Fremdes stehen', () => {
    const s = mem({ [SAVE_KEY]: 'eins', 'x4-sektorbau-mods': 'eins', 'x4-sektorbau-audio': 'leise', anderes: 'bleibt' });
    applyProgress(s, { [SAVE_KEY]: 'zwei', 'x4-sektorbau-audio': 'laut', 'x4-sektorbau-hud': '1.2', fremd: 'x' });
    // Modteile des ersten Spiels sind weg, die vorhandene Lautstärke bleibt, eine fehlende Einstellung wird ergänzt
    expect(s.all()).toEqual({ [SAVE_KEY]: 'zwei', 'x4-sektorbau-audio': 'leise', 'x4-sektorbau-hud': '1.2', anderes: 'bleibt' });
    expect(progressOf(s)).toEqual({ [SAVE_KEY]: 'zwei' });
    expect(Object.keys(deviceOf(s)).sort()).toEqual(['x4-sektorbau-audio', 'x4-sektorbau-hud']);
  });

  it('Reicht der Speicher nicht, steht danach alles wie vorher', () => {
    const s = mem({ [SAVE_KEY]: 'eins', 'x4-sektorbau-mods': 'eins' }, 10);
    expect(() => applyProgress(s, { 'x4-sektorbau-flugbuch': 'kurz', [SAVE_KEY]: 'viel zu lang für den Speicher' })).toThrow();
    expect(s.all()).toEqual({ [SAVE_KEY]: 'eins', 'x4-sektorbau-mods': 'eins' });
  });

  it('Speicherdatei hin und zurück: eigener Platz, freier Name, Bild und Fortschritt', () => {
    const q = slot({ pic: 'data:image/jpeg;base64,AAAA' }), text = fileText(q, { 'x4-sektorbau-audio': 'leise' }, 'Tag 1');
    const r = readFile(text, ['Spiel 1'], 5000)!;
    expect(r.name).toBe('Spiel 1 (2)');
    expect(r.id).not.toBe('a');
    expect(identOf(r.keys)).toMatchObject({ id: r.id, name: r.name });
    expect(r.pic).toBe(q.pic);
    expect(r.saved).toBe(1000);
    expect(r.keys['x4-sektorbau-mods']).toBe('{"parts":4}');
    expect(r.info.day).toBe(q.info.day);
  });

  it('liest auch ältere Sicherungen und einen alten Spielstand allein, aber nichts anderes', () => {
    const old = JSON.stringify(collect(mem({ [SAVE_KEY]: save(777), 'x4-sektorbau-mods': 'm' }), 'Tag 3', 1000));
    expect(readFile(old, [])!.info.credits).toBe(777);
    expect(readFile(save(888), [])!.info.credits).toBe(888);
    for (const bad of ['', 'kein json', '{"a":1}', '{"format":"x4-sektorbau-sicherung","keys":{}}', JSON.stringify({ format: 'x4-sektorbau-sicherung', keys: { [SAVE_KEY]: 'kaputt' } })]) expect(readFile(bad, [])).toBeNull();
    // ein untergeschobenes „Bild“ kommt nicht in die Seite
    const b = JSON.parse(fileText(slot(), {}, 'x')) as Record<string, unknown>;
    expect(readFile(JSON.stringify({ ...b, pic: "x') url('https://fremd" }), [])!.pic).toBeUndefined();
  });

  it('Namen und Dateinamen', () => {
    expect(nextName([])).toBe('Spiel 1');
    expect(nextName(['Spiel 1', 'Spiel 3'])).toBe('Spiel 2');
    expect(freeName('Händler', ['Händler', 'Händler (2)'])).toBe('Händler (3)');
    expect(freeName('   ', [])).toBe('Spiel');
    expect(fileName(slot({ name: 'Mein Spiel – Größe', info: { day: 22, credits: 1, chapter: 1, stations: 1, ships: 1 } }))).toBe('X4-Sektorbau_Mein-Spiel-Groesse_Tag-22.json');
    expect(fileName(slot({ name: '★' }))).toMatch(/^X4-Sektorbau_Spiel_Tag-\d+\.json$/);
  });

  it('Zeitangaben sind alltäglich', () => {
    const now = new Date(2026, 11, 28, 21, 5).getTime();
    expect(whenText(now - 3600e3, now)).toBe('heute, 20:05');
    expect(whenText(now - 86400e3, now)).toBe('gestern, 21:05');
    expect(whenText(new Date(2026, 11, 3, 8, 0).getTime(), now)).toBe('03.12., 08:00');
  });

  // Wer einen neuen Speichereintrag einführt, muss entscheiden: Einstellung des Geräts oder Fortschritt des Spiels?
  it('jeder Speichereintrag im Code ist als Einstellung oder Fortschritt eingeordnet', () => {
    const PROGRESS = ['save-v1', 'spielstand', 'planer-v1', 'mg2', 'mods', 'loadouts', 'ausruestung', 'ausruestung-je-schiff', 'bemalung', 'flugbuch', 'flugschule', 'jagd', 'jagd-beste', 'aufgaben', 'richtmass',
      'duell-beute', 'duell-schiff', 'duell-waffen', 'duell-verband', 'duell-zeichnen', 'stille-feldzug', 'stille-weiter', 'turmbefehle'].map((k) => `x4-sektorbau-${k}`);
    const NAMES = ['x4-sektorbau-sicherung', 'x4-sektorbau-sicherungen', 'x4-sektorbau-spielstaende'];
    const found = new Set<string>();
    const code = import.meta.glob('../src/**/*.ts', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
    for (const t of Object.values(code)) for (const m of t.matchAll(/'(x4-sektorbau-[a-z0-9-]+)'/g)) found.add(m[1]);
    const known = new Set([...PROGRESS, ...DEVICE_KEYS, ...NAMES]);
    expect([...found].filter((k) => !known.has(k))).toEqual([]);
    expect(PROGRESS.filter((k) => DEVICE_KEYS.includes(k))).toEqual([]);
    expect(DEVICE_KEYS.filter((k) => !found.has(k))).toEqual([]);
  });
});
