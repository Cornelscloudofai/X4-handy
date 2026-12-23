import { beforeEach, describe, expect, it } from 'vitest';
import { funkMode, funkPanel, setFunkMode } from '../src/minigames/funk';

const mem = new Map<string, string>();
beforeEach(() => { mem.clear(); (globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) }; });
describe('Funk im Gefecht', () => {
  it('ist klein voreingestellt und merkt sich die Wahl', () => { expect(funkMode()).toBe('klein'); setFunkMode('wichtig'); expect(funkMode()).toBe('wichtig'); mem.set('x4-sektorbau-funk', 'unsinn'); expect(funkMode()).toBe('klein'); });
  it('Pausenmenü: die letzten sechs Meldungen, neueste zuerst, Text maskiert', () => {
    const h = funkPanel(Array.from({ length: 9 }, (_, i) => ({ who: `P${i}`, text: `<b>${i}</b>`, color: '#fff' })));
    expect((h.match(/<p><b style/g) ?? []).length).toBe(6); expect(h.indexOf('P8')).toBeLessThan(h.indexOf('P3')); expect(h).not.toContain('P2<'); expect(h).toContain('&lt;b&gt;8');
  });
});
