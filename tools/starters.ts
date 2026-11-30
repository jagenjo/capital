// Different starter chains for the companies of one game (tools/starters.ts).
import { createGame, addCompany, processTurn, seedStarter, STARTER_CHAINS, DEFAULT_SETTINGS } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 12, aiCompanies: 2, startCash: 3_000_000, targetNetWorth: 0, events: false, starter: true } as any);
const humans = Array.from({ length: 7 }, (_, i) => { const c = addCompany(s, { name: 'P' + (i + 1), playerId: 'p' + i }); seedStarter(s, c); return c; });
console.log('chains available:', STARTER_CHAINS.join(', '));
console.log('assigned:', humans.map(c => c.name + '=' + c.starter).join('  '));
for (let t = 0; t < 4; t++) processTurn(s);
for (const c of humans) {
  const bs = Object.values(s.buildings).filter(b => b.owner === c.id);
  const line = bs.map(b => `${b.type}${b.product ? '(' + b.product + ')' : b.slots?.find(x => x.product) ? '(' + b.slots.find(x => x.product)!.product + ')' : ''}${b.type === 'store' ? ' sold ' + Math.round(b.report.sold) : ' made ' + Math.round(b.report.produced)}`).join(' → ');
  console.log(`${c.name} [${c.starter}] cash ${Math.round(c.cash / 1000)}k profit ${Math.round(c.ledger.profit / 1000)}k | ${line}`);
}
