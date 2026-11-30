// Logistics: carriers per supply link and truck depots (tools/logistics.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, haulPath } from '../shared/engine.js';
import { routeIssue, unitCost, fleetCap } from '../shared/logistics.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 50_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const c = addCompany(s, { name: 'Agro', playerId: 'a' }); const T = s.world!.tiles;
const build = (idx: number, btype: any, product?: any, grid?: number) => { const r = applyAction(s, c.id, { type: 'build', idx, btype, product, grid }) as any; if (!r.ok) console.log('build fail', btype, r.error); return r.info as string; };
const fIdx = [...T].map((x, i) => x === 'f' ? i : -1).filter(i => i >= 0), gidx = [...T].map((x, i) => x === 'g' ? i : -1).filter(i => i >= 0);
const live = build(fIdx[0], 'farm', 'livestock'), mine = build([...T].findIndex(x => x === 'v'), 'phosmine', 'phosphate'), fac = build(gidx[300], 'factory', 'fertilizer', 2);
for (const id of [live, mine, fac]) { const b = s.buildings[id]; b.building = 0; b.workers = 12; b.wage = 3000; for (const cl of b.layout ?? []) if (cl.m) cl.workers = 6; }
const F = s.buildings[fac];
const cells = F.layout!.map((x, i) => [x, i] as const).filter(([x]) => x.m === 'import');
applyAction(s, c.id, { type: 'setCell', id: fac, cell: cells[0][1], product: 'manure', source: live + '#by' } as any);
applyAction(s, c.id, { type: 'setCell', id: fac, cell: cells[1][1], product: 'phosphate', source: mine } as any);
cells[0][0].source = live + '#by'; const M = s.buildings[mine];
console.log('route phosphate mine -> factory:', haulPath(s, M.idx, F.idx), 'points; manure farm -> factory:', haulPath(s, s.buildings[live].idx, F.idx), 'points');
for (const m of ['haulier', 'truck', 'rail', 'sea'] as const) console.log(`  ${m.padEnd(8)} unit cost ${unitCost(s, F, 'phosphate', M.idx, m).toFixed(2)}  ${routeIssue(s, F, M.idx, m) ?? 'available'}`);
const month = (label: string) => { for (const [x] of cells) if (x.stock) x.stock.qty = 0; const L = s.buildings[live]; if (L.by) L.by.stock.qty = 400; processTurn(s); for (const p of ['phosphate', 'manure'] as const) { const h = F.haul?.[p]; console.log(`${label.padEnd(26)} ${p.padEnd(9)} ${h ? `${h.mode.padEnd(7)} qty ${h.qty.toFixed(1).padStart(6)}  cost ${h.cost.toFixed(0).padStart(5)}  lost ${h.lost.toFixed(2)}  ${h.note ?? ''}` : 'nothing shipped'}`); } };
month('haulier (default)');
console.log('set rail:', JSON.stringify(applyAction(s, c.id, { type: 'setCarrier', id: fac, product: 'phosphate', carrier: 'rail' }))); month('rail chosen');
applyAction(s, c.id, { type: 'setCarrier', id: fac, product: 'phosphate', carrier: 'sea' }); month('sea chosen');
applyAction(s, c.id, { type: 'setCarrier', id: fac, product: 'phosphate', carrier: 'truck' }); applyAction(s, c.id, { type: 'setCarrier', id: fac, product: 'manure', carrier: 'truck' }); month('truck, no depot');
const dIdx = gidx.find(i => Math.abs(i % s.world!.w - F.idx % s.world!.w) < 6 && Math.abs(Math.floor(i / s.world!.w) - Math.floor(F.idx / s.world!.w)) < 6 && !Object.values(s.buildings).some(b => b.idx === i) && !s.lots[String(i)])!;
const dep = build(dIdx, 'depot'); const D = s.buildings[dep]; D.building = 0;
console.log('depot built', D.name, 'workers', D.workers, '| trucks issue:', routeIssue(s, F, M.idx, 'truck'));
const cash0 = c.cash; console.log('buy 1 truck:', JSON.stringify(applyAction(s, c.id, { type: 'buyTrucks', id: dep, kind: 'truck', n: 1, from: 'used:' + s.usedTrucks![0].id })), 'paid', cash0 - c.cash, '| drivers', D.workers, '| invested', D.invested);
month('1 truck');
console.log('  depot used', Math.round(D.fleet!.used), 'of', fleetCap(D).std, '| served', D.fleet!.served?.toFixed(1), '| depot wages', D.report.wages, 'maint', D.report.maint);
applyAction(s, c.id, { type: 'buyTrucks', id: dep, kind: 'reefer', n: 1, from: 'used:' + s.usedTrucks![0].id }); month('1 truck + 1 reefer');
console.log('  reefer used', Math.round(D.fleet!.usedR), 'of', fleetCap(D).reefer);
console.log('too many:', JSON.stringify(applyAction(s, c.id, { type: 'buyTrucks', id: dep, kind: 'truck', n: 50 })));
const c1 = c.cash; console.log('sell 1 truck:', JSON.stringify(applyAction(s, c.id, { type: 'buyTrucks', id: dep, kind: 'truck', n: -1 })), 'got', c.cash - c1, '| trucks', D.fleet!.trucks, 'drivers', D.workers);
console.log('bad carrier:', JSON.stringify(applyAction(s, c.id, { type: 'setCarrier', id: fac, product: 'phosphate', carrier: 'teleport' as any })));
// valid rail and sea routes, priced with a stand-in buyer
import('../shared/engine.js').then(({ railLink, cityTile }) => {
  const ports = s.cities.filter(x => x.port); const a = cityTile(s, ports[0]), b = cityTile(s, ports[ports.length - 1]);
  const fake = { idx: b, owner: c.id } as any;
  console.log(`sea ${ports[0].name} -> ${ports[ports.length - 1].name}: haulier ${unitCost(s, fake, 'phosphate', a, 'haulier').toFixed(2)}  sea ${unitCost(s, fake, 'phosphate', a, 'sea').toFixed(2)}  issue: ${routeIssue(s, fake, a, 'sea')}`);
  const cs = s.cities.map(x => cityTile(s, x)); let pair: [number, number] | null = null; for (const x of cs) for (const y of cs) if (x !== y && railLink(s, x, y) && !pair) pair = [x, y];
  if (pair) { const f2 = { idx: pair[1], owner: c.id } as any; console.log(`rail-linked cities: haulier ${unitCost(s, f2, 'phosphate', pair[0], 'haulier').toFixed(2)}  rail ${unitCost(s, f2, 'phosphate', pair[0], 'rail').toFixed(2)}  issue: ${routeIssue(s, f2, pair[0], 'rail')}`); }
  console.log('manure cell:', JSON.stringify(cells.map(([x]) => [x.product, x.source])));
});

// trucks for depots: own factory, a shop on the map, the second-hand market
import('../shared/logistics.js').then(({ truckValue, ownTrucks, truckShops, fleetCap }) => {
  const D2 = Object.values(s.buildings).find(b => b.type === 'depot')!; const f = D2.fleet!; f.trucks = 0; f.reefers = 0; f.q = 100; f.qR = 100;
  console.log('second-hand offers:', s.usedTrucks!.map(o => `q${o.q} $${o.price}`).join(', '), '| new value', truckValue(s.market));
  const cell = F.layout!.find(x => x.m === 'export') ?? (F.layout![0] = { m: 'export' } as any, F.layout![0]); cell.product = 'trucks'; cell.stock = { qty: 3, q: 80 };
  console.log('own ready', JSON.stringify(ownTrucks(Object.values(s.buildings), c.id)));
  let c0 = c.cash; console.log('take 2 own:', JSON.stringify(applyAction(s, c.id, { type: 'buyTrucks', id: D2.id, kind: 'truck', n: 2, from: 'own' })), 'paid', c0 - c.cash, '| fleet q', f.q, 'trucks', f.trucks);
  const o = s.usedTrucks![s.usedTrucks!.length - 1]; c0 = c.cash; console.log(`buy used q${o.q}:`, JSON.stringify(applyAction(s, c.id, { type: 'buyTrucks', id: D2.id, kind: 'truck', n: 1, from: 'used:' + o.id })), 'paid', c0 - c.cash, '| fleet q', f.q, '| offer gone', !s.usedTrucks!.some(x => x.id === o.id));
  console.log('buy it again:', JSON.stringify(applyAction(s, c.id, { type: 'buyTrucks', id: D2.id, kind: 'truck', n: 1, from: 'used:' + o.id })));
  const r = addCompany(s, { name: 'Dealer', playerId: 'r' }); const sIdx = [...T].findIndex((x, i) => x === 's' && !s.lots[String(i)] && !Object.values(s.buildings).some(b => b.idx === i));
  const st = s.buildings[(applyAction(s, r.id, { type: 'build', idx: sIdx, btype: 'store' }) as any).info]; st.building = 0; st.slots[0].product = 'trucks'; st.slots[0].price = 21000; st.slots[0].stock = { qty: 4, q: 90 };
  console.log('shops:', JSON.stringify(truckShops(s)));
  const rc = r.cash; c0 = c.cash; console.log('buy 2 from shop as refrigerated:', JSON.stringify(applyAction(s, c.id, { type: 'buyTrucks', id: D2.id, kind: 'reefer', n: 2, from: 'shop:' + st.id + '#0' })), 'paid', c0 - c.cash, '| shop owner got', r.cash - rc, '| shelf left', st.slots[0].stock.qty, '| reefers', f.reefers, 'qR', f.qR);
  console.log('capacity', JSON.stringify(fleetCap(D2)));
  c0 = c.cash; applyAction(s, c.id, { type: 'buyTrucks', id: D2.id, kind: 'truck', n: -1 }); console.log('sell 1 truck ->', c.cash - c0);
});
