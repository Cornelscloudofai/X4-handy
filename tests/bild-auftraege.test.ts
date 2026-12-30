import { describe, expect, it } from 'vitest';
import { PERSONEN } from '../src/data/personen';
import { NAMES } from '../src/minigames/duelCrew';
import { CHIEFS4 } from '../src/minigames/stille/kommandanten';
import { readFileSync, readdirSync } from 'node:fs';
import { HOCH, faceUrl, slug } from '../src/render/portraits';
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
  it('hohe Porträts stehen in HOCH, damit der Ausschnitt im Funk stimmt', () => {
    // Breite und Höhe stehen am Anfang jeder WebP-Datei („VP8 “: ab Stelle 26 und 28)
    const hoch = readdirSync('src/assets/crew').filter((n) => n.endsWith('.webp')).filter((n) => { const b = readFileSync(`src/assets/crew/${n}`), x = b.toString('latin1', 12, 16) === 'VP8X' ? 24 : 26, w = x === 24 ? b.readUIntLE(24, 3) + 1 : b.readUInt16LE(26) & 0x3fff, h = x === 24 ? b.readUIntLE(27, 3) + 1 : b.readUInt16LE(28) & 0x3fff; return h > w * 1.2; }).map((n) => n.slice(0, -5));
    expect(hoch.sort()).toEqual([...HOCH].sort());
  });
});
