// Vergleicht den Handelscomputer mit der Wirklichkeit: Ein Lager wird ständig auf halber Füllung gehalten; wie viel musste man dafür
// je Stunde liefern, und was hatte der Computer vorhergesagt? Läuft nur, wenn UMSATZ gesetzt ist (Beispiel: UMSATZ=0,4).
import { it } from 'vitest';
import { SECTOR_MAP } from '../src/data/sectors';
import { WARES } from '../src/data/wares';
import { stepMarkets } from '../src/engine/economy';
import { stepNpcs } from '../src/engine/npc';
import { stepNpcEconomy } from '../src/engine/npcEconomy';
import { newGame } from '../src/engine/state';
import { umsatz } from '../src/engine/umsatz';

declare const process: { env: Record<string, string | undefined> };
const o = process.env.UMSATZ?.split(',').map(Number);
it.skipIf(!o)('Umsatz gegen Messung', () => {
  const vor = newGame(7, 'zhin'), lauf = (s: typeof vor, sek: number, tun?: () => void) => { for (let t = 0; t < sek; t += 5) { s.time += 5; stepNpcs(s, 5); stepNpcEconomy(s, 5); stepMarkets(s, 5); if (tun && t % 300 === 0) tun(); } };
  lauf(vor, 86400 * 0.75);
  const text = JSON.stringify(vor), faelle = Object.keys(vor.markets).filter((k) => !SECTOR_MAP[k]).flatMap((k) => Object.keys(vor.markets[k]).filter((w) => !vor.npcEco?.[k]?.prod[w]).map((w) => [k, w]))
    .concat(['hullparts', 'refinedmetals', 'ore', 'energycells', 'claytronics'].flatMap((w) => ['zhin', 'cascade'].map((k) => [k, w])));
  const aus: string[] = [];
  faelle.forEach(([k, w], i) => {
    if (i % o![1] !== o![0]) return;
    const s = JSON.parse(text) as typeof vor, u0 = umsatz(s, k, w)!, m = s.markets[k][w];
    let n = 0;
    const tun = (): void => { const soll = Math.max(0.5, SECTOR_MAP[k] && !s.npcEco?.[k] && (w === 'energycells' || WARES[w].mined) ? m.eq + 0.15 : 0) * m.cap; if (m.stock < soll) { n += soll - m.stock; m.stock = soll; } };
    tun(); const loch = n; n = 0;
    lauf(s, 6 * 3600, tun);
    aus.push(`${(k + ' ' + w).padEnd(38)} Computer ${String(Math.round(u0.bedarf)).padStart(7)}  gemessen ${String(Math.round(n / 6)).padStart(7)}  erstes Auffüllen ${Math.round(loch)}  ${u0.bremse ? `${u0.bremse.art} ${u0.bremse.ware}, sonst ${Math.round(u0.bedarfFrei)}` : ''}`);
  });
  console.log('\n' + aus.join('\n'));
}, 300_000);
