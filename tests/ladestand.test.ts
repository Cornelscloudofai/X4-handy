import { beforeEach, describe, expect, it } from 'vitest';
import { begin, finish, late, later, loading, partly, progress, track, want } from '../src/render/ladestand';

/** Bild ohne Browser: meldet auf Zuruf, dass es geladen oder fehlgeschlagen ist */
function bild(src = 'a.webp') {
  const on: Record<string, () => void> = {};
  const img = { src, currentSrc: '', addEventListener: (k: string, f: () => void) => { on[k] = f; } } as unknown as HTMLImageElement;
  return { img: track(img), da: () => on.load(), fehlt: () => on.error() };
}

describe('Ladestand der Bilder', () => {
  beforeEach(() => { begin(); finish(); });

  it('zählt nur Bilder, die im Start gebraucht werden, jedes einmal', () => {
    begin();
    const a = bild(), b = bild(), c = bild();
    want(a.img); want(a.img); want(b.img);
    expect(progress()).toEqual({ done: 0, all: 2 });
    a.da(); c.da();
    expect(progress()).toEqual({ done: 1, all: 2 });
    b.da();
    expect(progress()).toEqual({ done: 2, all: 2 });
    finish();
    expect(loading()).toBe(false);
  });

  it('ein Paket zählt schon während der Übertragung, aber nie als fertig', () => {
    begin();
    const a = bild(); let q = 0.5; partly(a.img, () => q); want(a.img);
    expect(progress()).toEqual({ done: 0.5, all: 1 });
    q = 1;
    expect(progress().done).toBeLessThan(1);
    a.da();
    expect(progress()).toEqual({ done: 1, all: 1 });
  });

  it('ein fehlgeschlagenes Bild hält den Start nicht auf', () => {
    begin();
    const a = bild(); want(a.img); a.fehlt();
    expect(progress()).toEqual({ done: 1, all: 1 });
  });

  it('merkt sich Bilder, die erst mitten im Spiel fehlen', () => {
    begin(); finish();
    want(bild('spaet.webp').img);
    expect(late).toEqual(['spaet.webp']);
    begin();
    expect(late).toEqual([]);
  });

  it('Übriges wartet, bis der Start fertig ist, dann höchstens vier zugleich, Vorgezogenes zuerst', () => {
    begin();
    const geholt: string[] = [], alle: ReturnType<typeof bild>[] = [];
    const job = (n: string) => () => { geholt.push(n); const b = bild(n); alle.push(b); return b.img; };
    later(['1', '2', '3', '4', '5'].map(job));
    later([job('zuerst')], true);
    expect(geholt).toEqual([]);
    finish();
    expect(geholt).toEqual(['zuerst', '1', '2', '3']);
    alle[0].da();
    expect(geholt).toEqual(['zuerst', '1', '2', '3', '4']);
    alle[1].fehlt();
    expect(geholt).toEqual(['zuerst', '1', '2', '3', '4', '5']);
    alle.forEach((b) => b.da());
  });
});
