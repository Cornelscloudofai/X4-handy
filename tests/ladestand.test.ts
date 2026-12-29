import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { begin, finish, late, later, loading, partly, progress, ready, release, track, want } from '../src/render/ladestand';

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

describe('Entpackte Bilder', () => {
  afterEach(() => { release(); vi.useRealTimers(); vi.unstubAllGlobals(); });
  /** geladenes Bild; das Entpacken endet erst auf Zuruf */
  function stub() {
    const offen: (() => void)[] = [], zu = vi.fn();
    vi.stubGlobal('createImageBitmap', () => new Promise((ok) => { offen.push(() => ok({ close: zu })); }));
    const da = (src: string) => ({ src: `data:${src}`, currentSrc: '', complete: true, naturalWidth: 1024, addEventListener: () => undefined }) as unknown as HTMLImageElement;
    return { offen, zu, da };
  }
  const ruhe = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

  it('der Ladebalken wartet, bis ein geladenes Bild auch entpackt ist', async () => {
    const { offen, da } = stub();
    begin();
    const a = da('a');
    expect(ready(a)).toBe(false);
    expect(progress().all).toBe(1);
    expect(progress().done).toBeLessThan(1);
    offen[0]();
    await ruhe();
    expect(ready(a)).toBe(true);
    expect(progress()).toEqual({ done: 1, all: 1 });
    // jedes Bild wird nur einmal entpackt
    expect(offen.length).toBe(1);
  });

  it('nach dem Spiel wird der Speicher frei, beim nächsten Start der Teil, den niemand mehr braucht', async () => {
    vi.useFakeTimers();
    const { offen, zu, da } = stub();
    begin();
    const a = da('a'), b = da('b');
    ready(a); ready(b);
    offen.forEach((f) => f());
    await ruhe();
    finish();
    expect(zu).not.toHaveBeenCalled();
    release();
    begin(); ready(a); finish();
    expect(zu).toHaveBeenCalledTimes(1);
    release();
    vi.advanceTimersByTime(21000);
    expect(zu).toHaveBeenCalledTimes(2);
  });
});
