import { newGame } from '../src/engine/state';
import { step } from '../src/engine/sim';
import * as A from '../src/engine/actions';
import { geschaefte, ortZiel, abnehmer, rechne } from '../src/engine/fahrt';
import { currentMission, missionComplete, claimMission } from '../src/engine/story';
import { zweiteTuatara, huetteOhneGraphen, saeAuftrag } from '../src/engine/anfang';
import { marketPrice } from '../src/engine/economy';
import { WARES } from '../src/data/wares';
const min = (s: any) => (s.time / 60).toFixed(0) + ' min';
for (const seed of [3, 7, 21]) {
  const s = newGame(seed, 'zhin'); const log: string[] = [];
  const bis = (f: () => boolean, max = 7200) => { for (let t = 0; t < max && !f(); t += 5) step(s, 5); return f(); };
  const plan = (ship: any, ware: string, von: string, nach: string[], oft = true) => A.setFlugplan(s, ship.id, { ware, von: ortZiel(von), nach: nach.map(ortZiel), oft, pct: 10, low: 'pause' });
  const a = s.ships[0]; let g = geschaefte(s, a)[0]; log.push(`${g.ware} ${g.von}->${g.nach} ${Math.round(g.r.gewinn)}`);
  plan(a, g.ware, g.von, [g.nach], false); bis(() => missionComplete(s)); log.push(min(s) + ' erste ' + a.fahrten); claimMission(s);
  g = geschaefte(s, a)[0]; plan(a, g.ware, g.von, [g.nach]); bis(() => missionComplete(s)); log.push(min(s) + ' immer ' + a.fahrten); claimMission(s);
  const b = zweiteTuatara(s)!; const g2 = geschaefte(s, b).find((x) => x.ware === 'hullparts')!; plan(b, g2.ware, g2.von, [g2.nach]); bis(() => missionComplete(s)); log.push(min(s) + ' zwei a=' + a.fahrten + ' b=' + b.fahrten + ' cr ' + Math.round(s.credits)); claimMission(s);
  bis(() => a.fahrten!.at(-1)! < 0.65 * Math.max(...a.fahrten!) || !!a.routeNote); log.push(min(s) + ' gefallen ' + a.fahrten + ' ' + (a.routeNote ?? ''));
  const v = abnehmer(s, a, 'energycells', 'zhin').filter((x: any) => !x.eigen && x.ort !== g.nach); plan(a, 'energycells', 'zhin', [g.nach, v[0].ort]); step(s, 5); log.push(currentMission(s)!.id + ' ' + missionComplete(s)); claimMission(s);
  huetteOhneGraphen(s); const h0 = marketPrice(s, 'zhin-huette', 'hullparts');
  step(s, 60); const m = s.markets['zhin-huette']; log.push(min(s) + ' hütte ' + Object.entries(m).map(([k, x]: any) => k + ' ' + Math.round(x.stock) + '/' + Math.round(x.cap)).join(', '));
  bis(() => !b.job && !b.cargo, 900); const r = rechne(s, b, { ware: 'graphene', von: 'zhin', nach: ['zhin-huette'] } as any); log.push('graphen ' + r?.n + ' gewinn ' + Math.round(r?.gewinn ?? 0) + ' kosten ' + Math.round(r?.kosten ?? 0));
  plan(b, 'graphene', 'zhin', ['zhin-huette'], false); const ok = bis(() => missionComplete(s), 3600); log.push(min(s) + ' hütte läuft ' + ok + ' hüllen ' + Math.round(h0) + ' -> ' + Math.round(marketPrice(s, 'zhin-huette', 'hullparts')) + ' made ' + JSON.stringify(s.npcEco!['zhin-huette'].made)); claimMission(s);
  const c = saeAuftrag(s); A.acceptContract?.(s, c.id); const q = rechne(s, b, { ware: 'hullparts', von: 'zhin-huette', nach: ['zhin-werft'], auftrag: c.id } as any); log.push('auftrag ' + c.reward + ' gewinn ' + Math.round(q?.gewinn ?? 0));
  const rr = A.setFlugplan(s, b.id, { ware: 'hullparts', von: ortZiel('zhin-huette'), nach: [ortZiel('zhin-werft')], oft: false, pct: 10, low: 'pause', auftrag: c.id }); if (!rr.ok) log.push(rr.msg); bis(() => missionComplete(s), 3600); log.push(min(s) + ' auftrag ' + s.totals.couriers); claimMission(s);
  // allein: alle 10 Minuten nimmt jedes ruhende Schiff das beste Geschäft
  const t0 = s.time; bis(() => { for (const x of s.ships) if (!x.job && !x.cargo && !(x.orders?.length)) { const w = geschaefte(s, x)[0]; if (w && w.r.gewinn > 500) plan(x, w.ware, w.von, [w.nach], false); } return missionComplete(s); }, 4 * 3600);
  log.push(min(s) + ' allein dauerte ' + ((s.time - t0) / 60).toFixed(0) + ' min, cr ' + Math.round(s.credits) + ' ' + currentMission(s)!.id);
  console.log('Seed', seed, '\n ' + log.join('\n '));
}
