// Metropolis docks and consultant supply search (tools/docks.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS } from '../shared/engine.js';
import { PRODUCTS, PRODUCT_LIST } from '../shared/data.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 12, aiCompanies: 0, startCash: 5_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const c = addCompany(s, { name: 'Trader', playerId: 'a' }); const A = (a: any) => applyAction(s, c.id, a) as any;
const m = s.cities[0]; const T = s.world!.tiles; const docks = [...T].map((x, i) => x === 'p' ? i : -1).filter(i => i >= 0);
const near = docks.filter(i => Math.hypot((i % s.world!.w) - m.x / 4, ((i / s.world!.w) | 0) - m.y / 4) < 60);
console.log('port', m.port, 'rawDock', m.rawDock, 'dock tiles near city 0', near.length, 'rev', s.world!.rev);
const split = () => ({ raw: m.harbour!.filter(g => PRODUCTS[g.product].kind === 'raw').length, man: m.harbour!.filter(g => PRODUCTS[g.product].kind !== 'raw').length });
console.log('stock', JSON.stringify(split()), 'other port', JSON.stringify(s.cities.filter(x => x.port && x.id).map(x => x.harbour!.length)));
console.log('no consultant:', JSON.stringify(A({ type: 'searchSupply', product: 'grain' })));
c.staff = [{ id: 'pz', name: 'Z', portrait: 1, age: 40, kind: 'advisor', spec: 'production', eff: 0, prod: 0, exp: 0, skill: 8, salary: 3000, assigned: null, hiredTurn: 0, contractEnd: 99 } as any];
const want = PRODUCT_LIST.find(p => p.kind !== 'raw' && !m.harbour!.some(g => g.product === p.id))!.id; const cash0 = c.cash;
console.log('search', want, JSON.stringify(A({ type: 'searchSupply', product: want })), 'paid', cash0 - c.cash);
console.log('second search:', JSON.stringify(A({ type: 'searchSupply', product: want })));
processTurn(s); const g = m.harbour!.find(x => x.product === want);
console.log('arrived', !!g, g && g.mult, 'split', JSON.stringify(split()), 'orders left', s.supplyOrders?.length);
