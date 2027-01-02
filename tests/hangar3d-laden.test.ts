// Laden im 3D-Hangar: Jede Datei wird nur einmal geholt, Aussetzer werden überstanden, der Wunsch des Spielers geht vor,
// und im Schiffslager bleiben das sichtbare Schiff, das vorige und die Nachbarn liegen.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let gelegt: string[] = [], weg: string[] = [], tor: Promise<void> = Promise.resolve();
vi.mock('../src/hangar3d/laden', () => ({
  lege: async (_r: unknown, bilder: string[], gilt: () => boolean, nach: () => void) => { let n = 0; for (const b of bilder) { await tor; if (!gilt()) return n; gelegt.push(b); nach(); n++; } return n; },
  nimmWeg: (b: string) => { weg.push(b); },
}));
vi.mock('../src/hangar3d/schiff', () => ({ schiffsgewicht: (n: string) => (n === 'raptor' ? 534 : 195) }));
import { Schiffslager } from '../src/hangar3d/lager';
import { Fehlt, fortschritt, hole, holeLeise, liegtBereit, vorrang } from '../src/hangar3d/dateien';

const warte = (ms = 0) => new Promise((f) => setTimeout(f, ms));
describe('Dateien der 3D-Halle', () => {
  let anfragen: string[] = [], antwort: (url: string, n: number) => Response | Error | null = () => new Response('abc');
  beforeEach(() => { anfragen = []; vi.stubGlobal('fetch', (url: string, o: RequestInit) => new Promise<Response>((da, nein) => { anfragen.push(url); const a = antwort(url, anfragen.filter((u) => u === url).length); o.signal?.addEventListener('abort', () => nein(new DOMException('weg', 'AbortError'))); if (a instanceof Error) nein(a); else if (a) da(a); })); });
  afterEach(() => { vi.unstubAllGlobals(); antwort = () => new Response('abc'); });

  it('holt jede Datei nur einmal, auch wenn mehrere sie zugleich wollen', async () => {
    await Promise.all([hole('a.bin'), hole('a.bin'), hole('a.bin', true)]); await hole('a.bin'); expect(anfragen).toEqual(['a.bin']); expect(liegtBereit(['a.bin'])).toBe(true); expect(fortschritt(['a.bin'])).toBe(1);
  });
  it('übersteht Aussetzer der Verbindung, solange der Spieler wartet', async () => {
    antwort = (_u, n) => (n < 3 ? new TypeError('Failed to fetch') : new Response('abc')); await hole('b.bin'); expect(anfragen.length).toBe(3);
  });
  it('gibt bei einer fehlenden Datei nach drei Versuchen auf', async () => {
    antwort = () => new Response('', { status: 404 }); await expect(hole('c.bin')).rejects.toBeInstanceOf(Fehlt); expect(anfragen.length).toBe(3);
  });
  it('unterbricht das stille Laden für den Wunsch des Spielers, aber nicht, was er gerade braucht', async () => {
    antwort = () => null; const still = holeLeise(['d1.bin', 'd2.bin', 'd3.bin'], () => true).catch(() => 'unterbrochen'); await warte(); expect(anfragen).toEqual(['d1.bin', 'd2.bin']);
    vorrang(['d2.bin']); expect(await still).toBe('unterbrochen'); antwort = () => new Response('abc'); await hole('d1.bin'); expect(anfragen).toEqual(['d1.bin', 'd2.bin', 'd1.bin']); // d2 läuft weiter, d1 beginnt neu
  });
});

describe('Schiffslager', () => {
  const gebaut: string[] = [], bau = (name: string) => { gebaut.push(name); return Promise.resolve({ name, bilder: [`${name}1`, `${name}2`], raus: () => undefined, weg: () => undefined, tuerme: null } as never); }; let L: Schiffslager;
  beforeEach(() => { gelegt = []; weg = []; gebaut.length = 0; tor = Promise.resolve(); L = new Schiffslager(null as never, bau); });
  const zeige = async (n: string) => { expect(await L.hole(n, () => true)).not.toBeNull(); L.zeigt(n); };

  it('hin und her wechseln baut und lädt nichts noch einmal', async () => {
    await zeige('mamba'); await zeige('asp'); await zeige('mamba'); await zeige('asp'); expect(gebaut).toEqual(['mamba', 'asp']); expect(gelegt).toEqual(['mamba1', 'mamba2', 'asp1', 'asp2']); expect(weg).toEqual([]);
  });
  it('wirft zuerst hinaus, was weder sichtbar noch nebenan ist', async () => {
    await zeige('mamba'); await zeige('jaguar'); await zeige('asp'); L.nah = ['asp', 'balaur']; await zeige('chimera'); expect(L.liegen).toEqual(['jaguar', 'asp', 'chimera']); // mamba war am längsten nicht zu sehen
  });
  it('im Hintergrund verdrängt es keinen Nachbarn', async () => {
    await zeige('mamba'); L.nah = ['jaguar', 'asp']; await L.hole('jaguar', () => true, true); await L.hole('asp', () => true, true); expect(await L.hole('wolf', () => true, true)).toBeNull(); expect(L.liegen).toEqual(['mamba', 'jaguar', 'asp']);
  });
  it('der Raptor wartet, bis das vorige Schiff aus dem Bild ist', async () => {
    await zeige('klapperschlange'); let da = false; const p = L.hole('raptor', () => true).then((s) => { da = !!s; }); await warte(5); expect(da).toBe(false); L.zeigt(''); await p; expect(L.liegen).toEqual(['raptor']);
  });
  it('ein überholtes Schiff hält das nächste nicht auf', async () => {
    let auf!: () => void, wunsch = 'wolf'; tor = new Promise((f) => { auf = f; }); const alt = L.hole('wolf', () => wunsch === 'wolf'); await warte(5); wunsch = 'asp'; L.melde(); const neu = L.hole('asp', () => wunsch === 'asp'); auf(); expect(await alt).toBeNull(); expect(await neu).not.toBeNull(); expect(gelegt).toEqual(['asp1', 'asp2']);
  });
});
