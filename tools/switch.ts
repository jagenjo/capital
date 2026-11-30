// Changing what a farm or a factory line makes: replanting, machinery, months without output (tools/switch.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, changeQuote } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 50_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const c = addCompany(s, { name: 'Agro', playerId: 'a' }); const T = s.world!.tiles; const A = (a: any) => applyAction(s, c.id, a) as any;
const f = [...T].findIndex(x => x === 'f'), g = [...T].map((x, i) => x === 'g' ? i : -1).filter(i => i >= 0)[300];
const farm = s.buildings[A({ type: 'build', idx: f, btype: 'farm', product: 'grain' }).info]; const fac = s.buildings[A({ type: 'build', idx: g, btype: 'factory', product: 'bread', grid: 2 }).info];
for (const b of [farm, fac]) { b.building = 0; b.workers = 12; b.wage = 4000; for (const cl of b.layout ?? []) if (cl.m) cl.workers = 6; }
processTurn(s); console.log('grain farm made', Math.round(farm.report.produced), 't (harvest month)');
const cash0 = c.cash; const q = changeQuote({ market: s.market, buildings: Object.values(s.buildings) }, farm, 'vegetables');
console.log('quote farm grain -> vegetables:', JSON.stringify(q));
console.log('switch:', JSON.stringify(A({ type: 'setProduct', id: farm.id, product: 'vegetables' })), '| paid', Math.round(cash0 - c.cash), '| growUntil', farm.growUntil, 'turn', s.turn);
for (let i = 0; i < 3; i++) { processTurn(s); console.log(`  month ${s.turn}: farm made ${Math.round(farm.report.produced)} | ${farm.report.note.slice(0, 70)}`); }
console.log('same crop again is free:', JSON.stringify(A({ type: 'setProduct', id: farm.id, product: 'vegetables' })));
const poor = addCompany(s, { name: 'Poor', playerId: 'p' }); poor.cash = 1000; const pf = s.buildings[(applyAction(s, poor.id, { type: 'build', idx: [...T].findIndex((x, i) => x === 'f' && i !== f), btype: 'farm', product: 'grain' }) as any).info ?? ''];
if (pf) { pf.building = 0; poor.cash = 1000; console.log('a company with no money cannot replant:', JSON.stringify(applyAction(s, poor.id, { type: 'setProduct', id: pf.id, product: 'cotton' }))); }
// factory line
const line = fac.layout!.findIndex(x => x.m === 'line');
const qf = changeQuote({ market: s.market, buildings: Object.values(s.buildings) }, fac, 'pastry', 1, 'bread'); const qc = changeQuote({ market: s.market, buildings: Object.values(s.buildings) }, fac, 'furniture', 1, 'bread'); const qh = changeQuote({ market: s.market, buildings: Object.values(s.buildings) }, fac, 'computers', 1, 'bread');
console.log('bread -> pastry (same category):', JSON.stringify(qf)); console.log('bread -> furniture (other category):', JSON.stringify(qc)); console.log('bread -> computers (other category, hi-tech):', JSON.stringify(qh));
const c1 = c.cash; console.log('line to furniture:', JSON.stringify(A({ type: 'setCell', id: fac.id, cell: line, product: 'furniture' })), '| paid', Math.round(c1 - c.cash), '| idleUntil', fac.layout![line].idleUntil, 'turn', s.turn);
processTurn(s); console.log('  month', s.turn, 'factory made', Math.round(fac.report.produced), '|', fac.report.note.slice(0, 90));
// own machinery is used first (a stock of 7 sits in an export cell of one of the company's factories)
const ex = fac.layout!.findIndex(x => x.m === 'export'); const keep = fac.layout![ex].product; fac.layout![ex].product = 'machinery'; fac.layout![ex].stock = { qty: 7, q: 50 };
const c2 = c.cash; const qm = changeQuote({ market: s.market, buildings: Object.values(s.buildings) }, fac, 'dairy', 1, 'furniture'); console.log('own machinery in stock 7:', JSON.stringify(qm));
console.log('line to dairy:', JSON.stringify(A({ type: 'setCell', id: fac.id, cell: line, product: 'dairy' })), '| paid', Math.round(c2 - c.cash), '| machinery left in the cell', fac.layout![ex].stock!.qty); void keep;
// a new farm is planted when built
const cashB = c.cash; const nf = A({ type: 'build', idx: [...T].map((x, i) => x === 'f' && !s.lots[String(i)] ? i : -1).filter(i => i >= 0)[40], btype: 'farm', product: 'fruits' }); const NF = s.buildings[nf.info];
console.log('new fruit farm:', JSON.stringify(nf), '| building', NF.building, '| growUntil', NF.growUntil, 'turn', s.turn, '| planting booked as purchases', Math.round(NF.report.purchases), '| cash paid', Math.round(cashB - c.cash));
