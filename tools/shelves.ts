// Shop shelves (2 to start, 4 after paying) and what a supermarket may sell (tools/shelves.ts).
import { createGame, addCompany, applyAction, processTurn, harbourId, DEFAULT_SETTINGS } from '../shared/engine.js';
import { SUPER_PRODUCTS, STORE_SLOTS, START_SLOTS, SUPER_SLOTS, SHELF_UPGRADE_COST, PRODUCTS } from '../shared/data.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 3, startCash: 30_000_000, targetNetWorth: 0, events: false } as any);
const c = addCompany(s, { name: 'Tester', playerId: 't' }); const port = s.cities.find(x => x.port)!; port.harbour = ['sugar', 'bread', 'furniture'].map(p => ({ product: p as any, qty: 1e7, mult: 1, since: 0 }));
const A = (a: any) => { const x = applyAction(s, c.id, a) as any; return x; };
const urb = [...s.world!.tiles].map((ch, i) => ch === 's' && !s.lots[String(i)] && !Object.values(s.buildings).some(b => b.idx === i) ? i : -1).filter(i => i >= 0);
console.log('constants: start', START_SLOTS, 'max', STORE_SLOTS, 'supermarket', SUPER_SLOTS, 'upgrade', SHELF_UPGRADE_COST, '| supermarket goods:', SUPER_PRODUCTS.join(','), '| sugar kind', PRODUCTS.sugar.kind);
const st = s.buildings[A({ type: 'build', idx: urb[10], btype: 'store' }).info]; st.building = 0;
console.log('new shop shelves:', st.slots.length, '| 3rd shelf:', JSON.stringify(A({ type: 'setSlot', id: st.id, slot: 2, product: 'bread', price: 5, order: 10, source: '' })));
let cash = c.cash; console.log('upgrade:', JSON.stringify(A({ type: 'upgradeShelves', id: st.id })), 'paid', cash - c.cash, '| shelves', st.slots.length, '| again:', JSON.stringify(A({ type: 'upgradeShelves', id: st.id })));
console.log('4th shelf with sugar (a shop may sell any consumer good):', JSON.stringify(A({ type: 'setSlot', id: st.id, slot: 3, product: 'sugar', price: 400, order: 100, source: 'harbour:' + port.id })));
const sm = s.buildings[A({ type: 'build', idx: urb[40], btype: 'supermarket' }).info]; sm.building = 0;
console.log('supermarket shelves:', sm.slots.length, sm.slots.map(x => x.product).join(','), '| upgrade:', JSON.stringify(A({ type: 'upgradeShelves', id: sm.id })));
console.log('supermarket + furniture:', JSON.stringify(A({ type: 'setSlot', id: sm.id, slot: 0, product: 'furniture', price: 5, order: 10, source: '' })));
console.log('supermarket + sugar:', JSON.stringify(A({ type: 'setSlot', id: sm.id, slot: 0, product: 'sugar', price: 400, order: 100, source: 'harbour:' + port.id })), '| hygiene:', JSON.stringify(A({ type: 'setSlot', id: sm.id, slot: 1, product: 'hygiene', price: 20, order: 100, source: '' })));
A({ type: 'setStaff', id: st.id, workers: 10, wage: st.wage }); A({ type: 'setStaff', id: sm.id, workers: 20, wage: sm.wage });
for (let i = 0; i < 3; i++) processTurn(s);
console.log('sugar shelf after 3 months: sold', st.slots[3].sold.toFixed(1), 'revenue', Math.round(st.slots[3].revenue));
const ais = Object.values(s.buildings).filter(b => b.type === 'store' && b.owner !== c.id);
console.log('AI shops', ais.length, 'shelves', ais.map(b => b.slots.length + '/' + b.slots.filter(x => x.product).length).join(' '), '| any shelf without stock record:', ais.some(b => b.slots.some(x => !x.stock)));

// one category per shop; goods shops cannot sell
const sh = s.buildings[A({ type: 'build', idx: urb[70], btype: 'store' }).info]; sh.building = 0;
const put = (slot: number, product: string) => JSON.stringify(A({ type: 'setSlot', id: sh.id, slot, product, price: 5, order: 10, source: '' }));
console.log('category of bread/furniture/cars:', PRODUCTS.bread.category, PRODUCTS.furniture.category, PRODUCTS.cars.category);
console.log('bread on shelf 1:', put(0, 'bread'), '| furniture on shelf 2:', put(1, 'furniture'), '| dairy on shelf 2:', put(1, 'dairy'));
for (const p of ['grain', 'ore', 'livestock', 'manure', 'fuel', 'stone', 'chemicals']) console.log(' ', p.padEnd(10), PRODUCTS[p as keyof typeof PRODUCTS].category.padEnd(10), put(0, p).slice(0, 150));
console.log('empty it and start Living:', put(0, '') .slice(0, 40), put(1, ''), put(0, 'furniture'));
