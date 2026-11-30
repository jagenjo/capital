// The economy config: defaults change nothing, changes reach the engine (tools/config.ts).
import '../shared/tuning.js';
import { applyConfig, CFG, PARAMS, DEFAULTS } from '../shared/config.js';
import { TABLE_DEFS, TABLE_DEFAULTS, normalizeTables } from '../shared/tuning.js';
import { PRODUCTS, BUILDINGS, TERRAIN_INFO, LENDERS, BASE_WAGE, IMPORT_MARKUP, STORE_SLOTS } from '../shared/data.js';
import { createGame, addCompany, processTurn, seedStarter, retailRef, importPrice, cityWage, overdraftLimit, DEFAULT_SETTINGS, TASTE, GROW, HAUL_RAIL } from '../shared/engine.js';

const probe = () => { const s = createGame({ ...DEFAULT_SETTINGS, seed: 12, aiCompanies: 2, startCash: 3_000_000, targetNetWorth: 0, events: false, starter: true } as any); const c = addCompany(s, { name: 'P', playerId: 'p' }); seedStarter(s, c); for (let i = 0; i < 6; i++) processTurn(s); return { s, c }; };
const snap = () => ({ bread: PRODUCTS.bread.basePrice, furniture: PRODUCTS.furniture.basePrice, cars: PRODUCTS.cars.basePrice, farm: BUILDINGS.farm.cost, grass: TERRAIN_INFO.g.price, fnb: LENDERS[0].rate, wage: BASE_WAGE, imp: IMPORT_MARKUP, slots: STORE_SLOTS, tasteBread: TASTE.bread, grow: GROW.base, rail: HAUL_RAIL });
console.log('parameters:', PARAMS.length, '| tables:', TABLE_DEFS.map(t => t.id + ' ' + t.rows.length).join(', '));
const before = snap(); console.log('defaults :', JSON.stringify(before));
const { s: s0, c: c0 } = probe(); const base = { cash: Math.round(c0.cash), tax: Math.round(c0.ledger.tax), retail: retailRef(s0, 0, 'bread'), imp: importPrice(s0, 'bread'), wage: cityWage(s0, 0), over: overdraftLimit(s0, c0) };
console.log('baseline :', JSON.stringify(base));

// a change in params and tables
applyConfig({ params: { BASE_WAGE: 4800, IMPORT_MARKUP: 2, CORP_TAX: 0.5, RETAIL_MARKUP: 2, STORE_SLOTS: 6, GROW_BASE: 0.003, HAUL_RAIL: 3, OVERDRAFT_BASE: 1_000_000, MARKET_REVERT: 5000 /* out of range: clamped */ },
  tables: { products: { bread: { cap: 600 }, furniture: { demandPerK: 3 } }, buildings: { farm: { cost: 300000 } }, terrain: { g: { price: 99999 } }, lenders: { fnb: { rate: 0.02 } }, taste: { bread: { downtown: 2 } }, bogus: { x: { y: 1 } } } as any });
const after = snap(); console.log('changed  :', JSON.stringify(after));
console.log('clamped MARKET_REVERT:', CFG.MARKET_REVERT, '(max', PARAMS.find(p => p.key === 'MARKET_REVERT')!.max + ')');
const ok = (what: string, cond: boolean) => console.log((cond ? '  ✓ ' : '  ✗ FAILED ') + what);
ok('BASE_WAGE reprices made goods (cars)', after.cars > before.cars); ok('IMPORT_MARKUP follows', after.imp === 2);
ok('table values reach the data (farm cost, grass price, lender rate, taste)', after.farm === 300000 && after.grass === 99999 && after.fnb === 0.02 && after.tasteBread![0] === 2);
ok('STORE_SLOTS / GROW / HAUL follow', after.slots === 6 && after.grow === 0.003 && after.rail === 3);
const { s: s1, c: c1 } = probe(); ok('the engine uses them: retail price, import price, wage, overdraft, tax', retailRef(s1, 0, 'bread') !== base.retail && importPrice(s1, 'bread') !== base.imp && cityWage(s1, 0) > base.wage * 1.5 && overdraftLimit(s1, c1) > base.over);
console.log('  cash', base.cash, '->', Math.round(c1.cash), '| company tax', base.tax, '->', Math.round(c1.ledger.tax));
// back to the defaults
applyConfig(null);
const back = snap(); ok('applying nothing returns every default', JSON.stringify(back) === JSON.stringify(before));
const { s: s2, c: c2 } = probe(); ok('and the game plays exactly as before', Math.round(c2.cash) === base.cash && Math.round(c2.ledger.tax) === base.tax);
applyConfig({ tables: { products: { bread: { cap: 600 } } } }); ok('doubling the output of bread alone makes it cheaper', PRODUCTS.bread.basePrice < before.bread); applyConfig(null); ok('and removing the change brings the price back', PRODUCTS.bread.basePrice === before.bread);
// normalisation
const n = normalizeTables({ products: { bread: { cap: -5, nonsense: 3 }, ghost: { cap: 1 } }, terrain: { g: { price: 1e12 } } } as any);
ok('tables are cleaned: bad rows and columns dropped, numbers clamped', JSON.stringify(n) === JSON.stringify({ products: { bread: { cap: 1 } }, terrain: { g: { price: 10000000 } } }));
ok('every table default is inside the limits of its column (else saving would change it)', TABLE_DEFS.every(t => t.rows.every(r => Object.entries(TABLE_DEFAULTS[t.id][r.id]).every(([c, v]) => { const cd = t.cols.find(x => x.key === c)!; return v >= cd.min && v <= cd.max; }))));
ok('every parameter default is inside its limits and every table default is a number', PARAMS.every(p => p.def >= p.min && p.def <= p.max && DEFAULTS[p.key] === p.def) && Object.values(TABLE_DEFAULTS).every(t => Object.values(t).every(r => Object.values(r).every(v => Number.isFinite(v)))));
void s2;
