// Oil rigs at sea (dearer to build and to run) and the AI friendliness value (tools/rigfriend.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 3, startCash: 30_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const c = addCompany(s, { name: 'Tester', playerId: 't' });
const tiles = s.world!.tiles;
const at = (ch: string) => [...tiles].findIndex((x, i) => x === ch && [i + 1, i - 1, i + 400, i - 400].every(j => tiles[j] === ch));
const land = [...tiles].findIndex(x => x === 'o'), shallow = [...tiles].findIndex(x => x === 'k'), deep = -1;
for (const [name, idx] of [['oil field', land], ['offshore oil field', shallow]] as [string, number][]) {
  const before = c.cash; const r = applyAction(s, c.id, { type: 'build', idx, btype: 'oil', product: 'oil' }) as any;
  const b = Object.values(s.buildings).find(x => x.idx === idx);
  console.log(name, JSON.stringify(r).slice(0, 60), 'paid', Math.round(before - c.cash), b?.name, 'off', b?.off, 'wage', b?.wage);
}
for (let i = 0; i < 4; i++) processTurn(s);
for (const b of Object.values(s.buildings).filter(b => b.owner === c.id)) console.log(b.name, 'workers', b.workers, 'stock', Math.round(b.stock.qty), 'maint', b.report.maint, 'wages', b.report.wages);
// friendliness: the AI companies start neutral; rivalry lowers it, contracts raise it
const ais = s.companies.filter(x => x.isAI);
console.log('friend after 4 turns', ais.map(a => a.name + ':' + (a.friend?.[c.id] ?? 0)).join(' '));
