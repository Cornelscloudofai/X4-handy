import { describe, expect, it } from 'vitest';
import { PERSONEN } from '../src/data/personen';
import { NAMES } from '../src/minigames/duelCrew';
import { CHIEFS4 } from '../src/minigames/stille/kommandanten';
import { faceUrl, slug } from '../src/render/portraits';
// @ts-expect-error reine Datenliste ohne Typen
import { STUFEN } from '../bild-auftraege/liste.mjs';

const PROFILE = import.meta.glob('../bild-auftraege/figuren/*/profil.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
interface Auftrag { datei: string; ziel: string; aussehen?: string }
const ALLE = (STUFEN as { bilder: Auftrag[] }[]).flatMap((s) => s.bilder), offen = new Set(ALLE.map((a) => a.datei));
const hat = (id: string) => offen.has(id) || !!faceUrl(id);

describe('Bildaufträge', () => {
  it('jede Person im Spiel hat ein Bild oder einen Auftrag', () => {
    const doppelt: Record<string, string> = { vierling: 'richtmass', tals: 'senkblei' };
    const ids = [
      ...Object.values(PERSONEN).filter((p) => p.name !== 'Sae Zhin').map((p) => slug(p.name)),
      ...Object.values(NAMES).flat().map(slug),
      ...CHIEFS4.map((c) => slug(c.last)).map((n) => `kommandant-${doppelt[n] ?? n}`),
    ];
    expect(ids.filter((id) => !hat(id))).toEqual([]);
  });
  it('Namen kommen nur einmal vor, sonst teilen sich zwei Leute ein Gesicht', () => {
    const namen = [...Object.values(PERSONEN).map((p) => slug(p.name)), ...Object.values(NAMES).flat().map(slug)];
    expect(namen.filter((n, i) => namen.indexOf(n) !== i)).toEqual([]);
    expect(offen.size).toBe(ALLE.length);
  });
  it('jede Figur mit Ordner hat ein Profil mit Aussehen', () => {
    for (const a of ALLE) if (a.aussehen?.startsWith('@')) expect(PROFILE[`../bild-auftraege/figuren/${a.aussehen.slice(1)}/profil.md`]).toMatch(/## Aussehen\s+\S/);
  });
});
