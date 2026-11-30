// Company HQ: one per company, logo, renaming, lobbying (tools/hq.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, companyImage } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 20_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const a = addCompany(s, { name: 'Acme Steel Works', playerId: 'a' }), b = addCompany(s, { name: 'B', playerId: 'b' }); const T = s.world!.tiles;
const free = (t: string, skip = new Set<number>()) => [...T].findIndex((x, i) => x === t && !skip.has(i) && !s.lots[String(i)] && !Object.values(s.buildings).some(o => o.idx === i));
console.log('on farmland:', JSON.stringify(applyAction(s, a.id, { type: 'build', idx: free('f'), btype: 'hq' })));
console.log('logo before HQ:', JSON.stringify(applyAction(s, a.id, { type: 'setLogo', logo: { shape: 'shield', bg: '#c0392b', fg: '#ffffff', text: 'AS', symbol: 'star', ring: true } })));
const i1 = free('s'); const r1 = applyAction(s, a.id, { type: 'build', idx: i1, btype: 'hq' }) as any; console.log('build HQ in suburb:', JSON.stringify(r1));
console.log('second HQ:', JSON.stringify(applyAction(s, a.id, { type: 'build', idx: free('u'), btype: 'hq' })));
const hq = s.buildings[r1.info]; console.log('under construction', hq.building, 'workers', hq.workers);
console.log('lobby while building:', JSON.stringify(applyAction(s, a.id, { type: 'lobby', city: hq.city, goal: 'taxes', amount: 100000 })));
const img0 = companyImage(s, a);
for (let i = 0; i < 2; i++) processTurn(s);
console.log('open:', !hq.building, '| image', img0, '->', companyImage(s, a), '| maint', hq.report.maint);
console.log('logo:', JSON.stringify(applyAction(s, a.id, { type: 'setLogo', logo: { shape: 'shield', bg: '#c0392b', fg: '#ffffff', text: 'as!x', symbol: 'star', ring: true } })), JSON.stringify(a.logo));
console.log('bad logo:', JSON.stringify(applyAction(s, a.id, { type: 'setLogo', logo: { shape: 'blob', bg: 'red', fg: '#fff', text: '', symbol: '', ring: false } as any })));
a.brand.bread = 40; const cash0 = a.cash;
console.log('rename to B:', JSON.stringify(applyAction(s, a.id, { type: 'renameCompany', name: 'b' })));
console.log('rename:', JSON.stringify(applyAction(s, a.id, { type: 'renameCompany', name: 'Acme Global' })), a.name, '| paid', cash0 - a.cash, '| bread brand 40 ->', a.brand.bread, '| news', s.news.at(-1)?.text);
console.log('rename again:', JSON.stringify(applyAction(s, a.id, { type: 'renameCompany', name: 'Acme Two' })));
const m = s.cities[hq.city].mayor!; const t0 = m.tax, inf0 = m.infra;
console.log('lobby taxes 200k:', JSON.stringify(applyAction(s, a.id, { type: 'lobby', city: hq.city, goal: 'taxes', amount: 200000 })), 'tax', t0, '->', m.tax);
console.log('lobby again same month:', JSON.stringify(applyAction(s, a.id, { type: 'lobby', city: hq.city, goal: 'infra', amount: 200000 })));
const other = s.cities.find(c => c.id !== hq.city)!; const om = other.mayor!; const oi = om.infra;
console.log('lobby other city infra 200k:', JSON.stringify(applyAction(s, a.id, { type: 'lobby', city: other.id, goal: 'infra', amount: 200000 })), 'infra', oi, '->', om.infra);
console.log('too little:', JSON.stringify(applyAction(s, a.id, { type: 'lobby', city: other.id, goal: 'infra', amount: 1000 })));
processTurn(s); console.log('next month infra lobby:', JSON.stringify(applyAction(s, a.id, { type: 'lobby', city: hq.city, goal: 'infra', amount: 200000 })), 'infra', inf0, '->', m.infra);
console.log('B lobby without HQ:', JSON.stringify(applyAction(s, b.id, { type: 'lobby', city: hq.city, goal: 'taxes', amount: 50000 })));
// layered logos
console.log('old-style logo converts to layers:', (a.logo?.layers ?? []).map(l => l.kind + ':' + (l.shape ?? l.icon ?? l.text)).join(', '));
const lay = (o: any) => ({ id: o.id, kind: o.kind, x: 0, y: 0, rot: 0, sx: 1, sy: 1, skew: 0, opacity: 1, fill: { type: 'flat', c1: '#ffffff', c2: '#000000', angle: 90 }, stroke: { w: 0, c: '#000000' }, shadow: { on: false, dx: 2, dy: 2, blur: 2, c: '#000000', a: 0.5 }, clip: '', ...o });
const many = Array.from({ length: 14 }, (_, i) => lay({ id: 'x' + i, kind: 'shape', shape: 'circle' }));
applyAction(s, a.id, { type: 'setLogo', logo: { layers: many } }); console.log('14 layers ->', a.logo?.layers?.length);
const r = applyAction(s, a.id, { type: 'setLogo', logo: { layers: [
  lay({ id: 'top', kind: 'text', text: '<b>HELLO WORLD!!</b>', clip: 'base', x: 999, rot: 720, sx: 9, font: 'comic', stroke: { w: 99, c: 'red' }, shadow: { on: 1, dx: 50, blur: -3, c: '#ABCDEF', a: 7 } }),
  lay({ id: 'base', kind: 'shape', shape: 'shield' }),
  lay({ id: 'ic', kind: 'icon', icon: 'fire', clip: 'base', fill: { type: 'linear', c1: '#ff0000', c2: '#00ff00', angle: 45 } }),
  lay({ id: 'base', kind: 'shape', shape: 'blob', clip: 'ic' }),
] } as any });
console.log('validated:', JSON.stringify(r)); for (const l of a.logo!.layers!) console.log('  ', JSON.stringify(l));
