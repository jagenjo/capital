// Manure from livestock farms, phosphate mines, fertilizer factories (two recipes) and farms that use fertilizer (tools/fertilizer.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, listings } from '../shared/engine.js';
import { PRODUCTS } from '../shared/data.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 50_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const c = addCompany(s, { name: 'Agro', playerId: 'a' }); const T = s.world!.tiles;
console.log('fertilizer base price', PRODUCTS.fertilizer.basePrice, '| manure', PRODUCTS.manure.basePrice, '| phosphate', PRODUCTS.phosphate.basePrice, '| phosphate deposit tiles on map:', [...T].filter(x => x === 'v').length, '| hidden v deposits:', s.deposits!.filter(d => d.kind === 'v').length);
const fIdx = [...T].map((x, i) => x === 'f' ? i : -1).filter(i => i >= 0);
const build = (idx: number, btype: any, product: any, grid?: number) => { const r = applyAction(s, c.id, { type: 'build', idx, btype, product, grid }) as any; if (!r.ok) console.log('build fail', btype, r.error); return r.info as string; };
const live = build(fIdx[0], 'farm', 'livestock'), crop = build(fIdx[200], 'farm', 'grain');
const mine = build([...T].findIndex(x => x === 'v'), 'phosmine', 'phosphate');
const gidx = [...T].map((x, i) => x === 'g' ? i : -1).filter(i => i >= 0); const fac = build(gidx[300], 'factory', 'fertilizer', 2), fac2 = build(gidx[900], 'factory', 'fertilizer', 2);
for (const id of [live, crop, mine, fac, fac2]) { const b = s.buildings[id]; b.building = 0; applyAction(s, c.id, { type: 'setStaff', id, workers: 12, wage: 3000 }); if (b.type !== 'factory') b.workers = Math.max(b.workers, 8); else for (const cl of b.layout!) if (cl.m) cl.workers = 6; } // (remote test sites have few people: staff them directly)
processTurn(s);
const setImp = (id: string, product: any, source: string) => { const b = s.buildings[id]; const i = b.layout!.findIndex(x => x.m === 'import'); console.log('set import', product, JSON.stringify(applyAction(s, c.id, { type: 'setCell', id, cell: i, product, source } as any))); };
setImp(fac, 'manure', live + '#by'); { const b = s.buildings[fac]; const i = b.layout!.findIndex((x, k) => x.m === 'import' && x.product === 'phosphate'); console.log('phosphate import cell', i, JSON.stringify(applyAction(s, c.id, { type: 'setCell', id: fac, cell: i, product: 'phosphate', source: mine } as any))); }
for (let i = 0; i < 4; i++) processTurn(s);
const L = s.buildings[live], C = s.buildings[crop];
console.log('livestock produced', L.report.produced, 'workers', L.workers, 'eff note', L.report.note); console.log('livestock farm manure stock', Math.round(L.by?.stock.qty ?? 0), 'price', L.by?.listPrice, '| note:', L.report.note);
for (const id of [fac, fac2]) { const b = s.buildings[id]; const line = b.layout!.find(x => x.m === 'line'); console.log(b.name, 'made', line?.made, 'warnings', b.report.note.slice(0, 120)); }
console.log('crop farm fertilizer stock', Math.round(C.inputs.fertilizer?.qty ?? 0), '| livestock farm fertilizer?', L.inputs.fertilizer ? 'yes' : 'no');
const M = s.buildings[mine]; console.log('mine', M.name, 'produced', M.report.produced, 'stock', Math.round(M.stock.qty), 'workers', M.workers, M.report.note);
console.log('manure listing:', listings(s).filter(l => l.product === 'manure').map(l => l.building).join(','));
