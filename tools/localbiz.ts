// Local businesses: independent farms and workshops that belong to nobody (tools/localbiz.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, localInfo, rankings } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 2, startCash: 5_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const c = addCompany(s, { name: 'Buyer', playerId: 'a' });
const locals = Object.values(s.buildings).filter(b => s.companies.find(x => x.id === b.owner)?.local);
console.log('local businesses:', locals.length, '| farms', locals.filter(b => b.type === 'farm').length, '| workshops', locals.filter(b => b.type === 'factory').length);
console.log('hidden from rankings:', !rankings(s).some(r => r.name === 'Local business'));
for (let i = 0; i < 4; i++) processTurn(s);
for (const b of locals.slice(0, 5)) console.log(b.name, '|', b.product, JSON.stringify(localInfo(s, b)));
const pick = locals.find(b => b.type === 'farm')!; const info = localInfo(s, pick); const before = c.cash;
console.log('buy', pick.name, JSON.stringify(applyAction(s, c.id, { type: 'buyLocal', id: pick.id })), '| paid', before - c.cash, '| ask was', info.ask, '| owner is buyer', pick.owner === c.id, '| brand', c.brand[pick.product!].toFixed(1), '| workers', pick.workers);
for (let i = 0; i < 2; i++) processTurn(s); console.log('after 2 turns, bought farm produced', pick.report.produced, 'stock', Math.round(pick.stock.qty), 'q', pick.stock.q.toFixed(0));
console.log('buy again fails:', JSON.stringify(applyAction(s, c.id, { type: 'buyLocal', id: pick.id })));
