// Construction out of Construction materials: the market price, your own factory's materials, a rival's (tools/construction.ts).
import { createGame, addCompany, applyAction, DEFAULT_SETTINGS, buildCands, buildUnits, quoteBuild } from '../shared/engine.js';
import { PRODUCTS } from '../shared/data.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 50_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const a = addCompany(s, { name: 'Builder', playerId: 'a' }), r = addCompany(s, { name: 'Rival', playerId: 'r' }); const T = s.world!.tiles;
const free = (t: string, n = 0) => [...T].map((x, i) => x === t && !s.lots[String(i)] && !Object.values(s.buildings).some(b => b.idx === i) ? i : -1).filter(i => i >= 0)[n];
console.log('Buildings product gone:', !('buildings' in PRODUCTS), '| materials base price', PRODUCTS.cmaterials.basePrice, '| a $400k factory needs', buildUnits(400000), 't');
const mk = (cid: string, idx: number, product: any) => (applyAction(s, cid, { type: 'build', idx, btype: 'factory', product, grid: 2 }) as any).info as string;
const c0 = a.cash; const f1 = mk(a.id, free('g', 10), 'bread'); console.log('market build, paid', c0 - a.cash, '| materials index', s.market.cmaterials.idx.toFixed(2));
const cm = s.buildings[mk(a.id, free('g', 20), 'cmaterials')]; cm.building = 0;
const ex = cm.layout!.findIndex(c => c.m === 'export'); console.log('materials factory export cell', ex);
cm.layout![ex] = { ...cm.layout![ex], m: 'export', product: 'cmaterials', stock: { qty: 400, q: 60 } } as any;
console.log('candidates:', JSON.stringify(buildCands(s)));
const q = quoteBuild(s.market.cmaterials.idx, a.id, 400000 * 0.6, buildCands(s)); console.log('quote own:', JSON.stringify(q));
const c1 = a.cash; mk(a.id, free('g', 30), 'bread'); console.log('own-materials build, paid', c1 - a.cash, '| export cell left', cm.layout![ex].stock!.qty, '| out', JSON.stringify(cm.out));
// a rival selling materials below the market price
const rf = s.buildings[mk(r.id, free('g', 40), 'cmaterials')]; rf.building = 0; const rex = rf.layout!.findIndex(c => c.m === 'export');
rf.layout![rex] = { ...rf.layout![rex], m: 'export', product: 'cmaterials', stock: { qty: 500, q: 60 }, listPrice: Math.round(PRODUCTS.cmaterials.basePrice * s.market.cmaterials.idx * 0.7) } as any;
cm.layout![ex].stock!.qty = 0; const rc = r.cash, c2 = a.cash; mk(a.id, free('g', 50), 'bread'); console.log('own materials used up, rival sells below market: paid', c2 - a.cash, '| rival got', r.cash - rc, '| rival cell left', rf.layout![rex].stock!.qty, '| news', r.news.at(-1)?.text);
