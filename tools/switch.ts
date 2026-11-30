// Changing what a farm or a factory line makes: replanting, machinery, months without output (tools/switch.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, changeQuote, areaInfo, expansionIssue } from '../shared/engine.js';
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
const cashB = c.cash; const nf = A({ type: 'build', idx: [...T].map((x, i) => x === 'f' && !s.lots[String(i)] && new Set([-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => T[i + dy * s.world!.w + dx]))).size >= 4 ? i : -1).filter(i => i >= 0)[0], btype: 'farm', product: 'fruits' }); const NF = s.buildings[nf.info];
console.log('new fruit farm:', JSON.stringify(nf), '| building', NF.building, '| growUntil', NF.growUntil, 'turn', s.turn, '| planting booked as purchases', Math.round(NF.report.purchases), '| cash paid', Math.round(cashB - c.cash));
// a farm on grassland next to one of your own farms yields half
const near = (i: number, j: number) => Math.abs((i % s.world!.w) - (j % s.world!.w)) <= 1 && Math.abs(Math.floor(i / s.world!.w) - Math.floor(j / s.world!.w)) <= 1;
const gTile = (cond: (i: number) => boolean) => [...T].map((x, i) => x === 'g' && !s.lots[String(i)] && cond(i) ? i : -1).find(i => i >= 0)!;
const far = gTile(i => !Object.values(s.buildings).some(b => b.type === 'farm' && near(b.idx, i)));
console.log('grass far from any farm:', JSON.stringify(A({ type: 'build', idx: far, btype: 'farm', product: 'grain' })));
const g1 = [...T].map((x, i) => x === 'g' && !s.lots[String(i)] && near(i, farm.idx) ? i : -1).find(i => i >= 0);
console.log('grass next to my farm (tile', g1, '):', g1 == null ? 'none exists here' : JSON.stringify(A({ type: 'build', idx: g1, btype: 'farm', product: 'grain' })));
const gf = s.buildings['b166']; const ff = s.buildings['b165']; console.log('area factor grass farm', areaInfo(s as any, gf).factor.toFixed(3), '(fertility', (areaInfo(s as any, gf).quality ?? 0).toFixed(2) + ') | farmland farm', areaInfo(s as any, ff).factor.toFixed(3), '(fertility', (areaInfo(s as any, ff).quality ?? 0).toFixed(2) + ')');
// a farm expands over farmland and grassland only
const fm = s.buildings[A({ type: 'build', idx: [...T].map((x, i) => x === 'f' && !s.lots[String(i)] && new Set([-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => T[i + dy * s.world!.w + dx]))).size >= 4 ? i : -1).filter(i => i >= 0)[0], btype: 'farm', product: 'grain' }).info]; fm.building = 0;
const w = s.world!.w; const res: Record<string, string> = {};
for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = fm.idx + dy * w + dx; if (i === fm.idx) continue; res[T[i]] ??= String(expansionIssue(s as any, fm, i)); }
console.log('expansion check by terrain next to the farm:', JSON.stringify(res));
