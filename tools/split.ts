// A line's output shared between its links by percentage, and an export cell's goods shared between the market, other companies and your own facilities (tools/split.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, harbourId, requiredWorkers, outgoing, exportCap } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 30_000_000, targetNetWorth: 0, events: false } as any);
const c = addCompany(s, { name: 'Tester', playerId: 't' }), r = addCompany(s, { name: 'Rival', playerId: 'r' });
const port = s.cities.find(x => x.port)!; port.harbour = ['grain'].map(p => ({ product: p as any, qty: 1e7, mult: 1, since: 0 }));
const tiles = [...s.world!.tiles].map((ch, i) => ch === 'g' ? i : -1).filter(i => i >= 0);
const A = (a: any, who = c.id) => { const x = applyAction(s, who, a) as any; if (x.error) console.log('ERR', JSON.stringify(a).slice(0, 120), x.error); return x; };
const b = s.buildings[A({ type: 'build', idx: tiles[100], btype: 'factory', product: 'bread', grid: 3 }).info]; b.building = 0;
let L = b.layout!; console.log('layout:', L.map((x, i) => i + ':' + (x.m ?? '-')).join(' '));
const line = L.findIndex(x => x.m === 'line'), imp = L.findIndex(x => x.m === 'import');
A({ type: 'setCell', id: b.id, cell: imp, product: 'grain', source: harbourId(port.id) });
const free = [0, 1, 2, 3, 5, 6, 7, 8].filter(k => !L[k].m && Math.abs((k % 3) - (line % 3)) + Math.abs(Math.floor(k / 3) - Math.floor(line / 3)) === 1);
const [e1, e2] = free; for (const e of [e1, e2]) { A({ type: 'setModule', id: b.id, cell: e, module: 'export' }); A({ type: 'setLink', id: b.id, a: line, b: e, on: true }); }
for (const k of L.keys()) if (L[k].m) A({ type: 'setCellStaff', id: b.id, cell: k, workers: 20 });
import('../shared/engine.js').then(({ incoming }) => console.log([1, 4, 5, 7].map(k => k + ': in ' + JSON.stringify(incoming(b, k))).join(' | ')));
console.log('line', line, 'feeds', JSON.stringify(outgoing(b, line)), '| exports', e1, e2);
const month = (label: string) => { b.strikeUntil = undefined; b.wage = 6000; processTurn(s); L = b.layout!; console.log(`${label.padEnd(30)} made ${(L[line].made ?? 0).toFixed(0)} | moved ${[1, 5, 7].map(k => '#' + (k + 1) + ' ' + (L[k].moved ?? 0).toFixed(0) + '/' + exportCap(b, k).toFixed(0)).join(' ')} | factory stock ${b.stock.qty.toFixed(0)} | split ${JSON.stringify(L[line].split)} | note ${b.report.note.slice(0, 120)} strike ${b.strikeUntil}`); for (const e of [e1, e2]) L[e].stock = { qty: 0, q: 50 }; };
month('no split (equal)');
console.log('split 75/25:', JSON.stringify(A({ type: 'setCell', id: b.id, cell: line, split: { [e1]: 75, [e2]: 25 } })), JSON.stringify(L[line].split)); month('75 / 25');
A({ type: 'setCell', id: b.id, cell: line, split: { [e1]: 100, [e2]: 0 } }); month('100 / 0');
A({ type: 'setCell', id: b.id, cell: line, split: null }); month('split removed');
// export cell shares: market 50 / others 0 / own 50
A({ type: 'setWorldSell', id: b.id, cell: e1, on: true }); A({ type: 'setCell', id: b.id, cell: e1, price: 3 });
console.log('alloc:', JSON.stringify(A({ type: 'setCell', id: b.id, cell: e1, alloc: { market: 1, others: 0, own: 1 } })), JSON.stringify(L[e1].alloc));
const shop = s.buildings[A({ type: 'build', idx: [...s.world!.tiles].findIndex((x, i) => x === 's' && !s.lots[String(i)]), btype: 'store' }).info]; shop.building = 0; shop.workers = 10;
A({ type: 'setSlot', id: shop.id, slot: 0, product: 'bread', source: b.id + '#' + e1, price: 6, order: 500 });
const rshop = s.buildings[A({ type: 'build', idx: [...s.world!.tiles].map((x, i) => x === 's' && !s.lots[String(i)] ? i : -1).filter(i => i >= 0)[5], btype: 'store' }, r.id).info]; rshop.building = 0; rshop.workers = 10;
A({ type: 'setSlot', id: rshop.id, slot: 0, product: 'bread', source: b.id + '#' + e1, price: 6, order: 500 }, r.id);
A({ type: 'setCell', id: b.id, cell: line, split: { [e1]: 100 } }); L = b.layout!;
for (let t = 0; t < 2; t++) { b.strikeUntil = undefined; b.wage = 6000; processTurn(s); L = b.layout!; const d = L[e1].drawn; console.log(`month ${t + 1}: export #${e1 + 1} drawn market ${d?.market.toFixed(0)} others ${d?.others.toFixed(0)} own ${d?.own.toFixed(0)} | left ${L[e1].stock?.qty.toFixed(0)} | rival shop got ${(rshop.slots[0].stock.qty).toFixed(0)}`); }
A({ type: 'setCell', id: b.id, cell: e1, alloc: { market: 0, others: 70, own: 30 } }); L = b.layout!;
for (let t = 0; t < 2; t++) { b.strikeUntil = undefined; b.wage = 6000; const r0 = rshop.slots[0].stock.qty; processTurn(s); L = b.layout!; const d = L[e1].drawn; console.log(`0/70/30 month ${t + 1}: market ${d?.market.toFixed(0)} others ${d?.others.toFixed(0)} own ${d?.own.toFixed(0)} | left ${L[e1].stock?.qty.toFixed(0)}`); }
