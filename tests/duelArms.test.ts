import { describe, expect, it } from 'vitest';
import { DuelSim, wrap } from '../src/minigames/duelSim';
import { START } from '../src/minigames/duelGear';
import { NO_PAST } from '../src/minigames/duelMemory';
import { FOES, FOE_IDS, wingSetup, type FoeId } from '../src/minigames/duelFoe';
import { ARMS, bears, mountAng, muzzle, newMounts, turnMounts, type ArmId } from '../src/minigames/duelArms';
import { bot } from './duelBot';

/** alle Mündungen eines Schiffs mit der Richtung, in die sie gerade zeigen */
type Port = { x: number; y: number; ang: number; arm: ArmId; free: number };
function ports(s: DuelSim, who: 'e' | 'a'): Port[] {
  const q = who === 'e' ? s.e : s.ally?.s, F = who === 'e' ? s.foe : s.ally?.F; if (!q || !F) return [];
  return [...F.guns.map(([u, v]) => { const [x, y] = s.world(q, v * q.size, u * q.size); return { x, y, ang: q.ang, arm: F.bow.arm, free: 0.4 }; }), ...s.mounts[who].flatMap((m) => ARMS[m.def.arm].lat.map((_, b) => { const g = mountAng(q, m), [x, y] = muzzle(q, m.def, g, b); return { x, y, ang: g, arm: m.def.arm, free: 0.16 }; }))];
}
const wingPorts = (s: DuelSim): Port[] => s.wings.flatMap((w) => (w.mounts ?? []).flatMap((m) => ARMS[m.def.arm].lat.map((_, b) => { const g = mountAng(w, m), [x, y] = muzzle(w, m.def, g, b); return { x, y, ang: g, arm: m.def.arm, free: 0.3 }; })));

describe('Echte Waffen: jeder Schuss verlässt eine Mündung in Rohrrichtung', () => {
  const kinds: Record<string, Set<string>> = {};
  for (const foe of FOE_IDS) it(FOES[foe].name, () => {
    const seen = (kinds[foe] = new Set<string>()); let shots = 0;
    for (let g = 0; g < 6; g++) {
      const s = new DuelSim(3, 11 + g * 7, NO_PAST, START.dragon, { foe, ...wingSetup(g % 2 ? 9 : 0, foe), ally: g % 3 === 0 ? { id: 'richtmass', hull: 1, xp: 0 } : null }), b = bot(11 + g * 7, 0.6);
      for (let i = 0; i < 150 * 60 && !s.done; i++) {
        const was = [...ports(s, 'e'), ...ports(s, 'a'), ...wingPorts(s)]; s.p.hull = Math.max(s.p.hull, s.p.hullMax * 0.5); s.update(1 / 60, b(s));
        const now = [...was, ...ports(s, 'e'), ...ports(s, 'a'), ...wingPorts(s)];
        for (const q of s.events.splice(0)) {
          if (q.t !== 'shot' || q.who === 'p' || q.kind === 'jaeger') continue;
          expect(q.arm, `${foe} ${q.kind}`).toBeTruthy(); shots++; seen.add(q.arm!);
          const near = now.filter((k) => k.arm === q.arm && Math.hypot(k.x - q.x, k.y - q.y) < 9);
          expect(near.length, `${foe}: ${q.arm} ${q.kind} ohne Mündung`).toBeGreaterThan(0);
          expect(Math.min(...near.map((k) => Math.abs(wrap(k.ang - q.ang)) - k.free)), `${foe}: ${q.arm} ${q.kind} schräg zum Rohr`).toBeLessThan(0.02);
        }
      }
    }
    expect(shots).toBeGreaterThan(foe === 'khaak' ? 2 : 60);
    // jede Waffe, die am Schiff sitzt, wird auch benutzt
    if (foe !== 'khaak') for (const id of new Set([FOES[foe].bow.arm, ...FOES[foe].turrets.map((t) => t.arm)])) expect([...seen], foe).toContain(id);
  });
  it('Bestückung wie im Welleneinsatz: Senkblei mit Gatlings und L-Türmen, Xenon P mit Repeatern', () => {
    const arms = (id: FoeId) => FOES[id].turrets.map((t) => t.arm).sort();
    expect(arms('senkblei')).toEqual(['lkanone', 'lkanone', 'zwilling', 'zwilling', 'zwilling', 'zwilling']); expect(FOES.senkblei.bow.arm).toBe('gatling');
    expect(arms('richtmass')).toEqual(Array(4).fill('zwilling')); expect(FOES.richtmass.guns).toHaveLength(4); expect(arms('xenon')).toEqual(['repeater', 'repeater']); expect(arms('rate')).toEqual(Array(3).fill('drehturm'));
  });
  it('seitliche Türme drehen außen herum und nie durch den eigenen Rumpf', () => {
    const M = newMounts(FOES.richtmass.turrets), s = { ang: 0.4 }, L = M[0];
    for (let k = 0; k < 400; k++) { for (const m of M) m.want = s.ang + (k < 200 ? 1.5 : -1.5); turnMounts(s, M, 1 / 60); for (const m of M) expect(bears(s, m.def, mountAng(s, m)) || Math.abs(Math.abs(wrap(m.rel - Math.sign(m.def.u) * 1.571)) - 1.95) < 0.01).toBe(true); }
    expect(L.rel).toBeLessThan(-1.4); expect(M[2].rel).toBeLessThan(0);
  });
  it('Breitseite: zerstörte Türme fehlen, der Rest übernimmt den Fächer', () => {
    const s = new DuelSim(3, 5, NO_PAST, START.dragon, { foe: 'rate' }), a = { kind: 'breitseite', aim: s.e.ang + Math.PI / 2, side: 1 } as never;
    const all = [...s.planFan(a, 0)]; expect(all.map(([i]) => i).sort()).toEqual([1, 2]); expect(all.flatMap(([, q]) => q)).toHaveLength(5);
    s.e.sys.find((q) => q.id === 'turmR')!.hp = 0; expect([...s.planFan(a, 0)]).toHaveLength(0);
  });
});
