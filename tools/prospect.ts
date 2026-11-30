// Offshore oil fields, hidden deposits and R&D prospecting (tools/prospect.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, tileOf } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 60_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const a = addCompany(s, { name: 'A', playerId: 'a' }), b = addCompany(s, { name: 'B', playerId: 'b' });
const T = s.world!.tiles; const count = (ch: string) => [...T].filter(x => x === ch).length;
console.log('visible offshore oil tiles', count('k'), '| hidden deposits', (s.deposits ?? []).map(d => d.kind + d.tiles.length).join(' '));
const sea = [...T].findIndex(x => x === 'a'), k = [...T].findIndex(x => x === 'k');
console.log('rig on plain shallow sea:', JSON.stringify(applyAction(s, a.id, { type: 'build', idx: sea, btype: 'oil', product: 'oil' })));
console.log('rig on offshore oil field:', JSON.stringify(applyAction(s, a.id, { type: 'build', idx: k, btype: 'oil', product: 'oil' })));
// a lab that prospects for oil at sea
const hall = s.cities[0]; const idx = [...T].findIndex((x, i) => x === 'g' && i % 400 > 30);
const lab = applyAction(s, a.id, { type: 'build', idx, btype: 'rd', product: 'bread' }) as any; const rd = s.buildings[lab.info];
console.log('lab', lab.ok, applyAction(s, a.id, { type: 'setStaff', id: rd.id, workers: 40, wage: 3000 }), applyAction(s, a.id, { type: 'setProspect', id: rd.id, kind: 'k' }));
const dep = s.deposits!.find(d => d.kind === 'k')!; const t0 = dep.tiles[0];
console.log('before: A sees', tileOf(s, a.id, t0), 'B sees', tileOf(s, b.id, t0));
let cash = a.cash; for (let m = 0; m < 30 && !dep.seen.length && !s.deposits!.some(d => d.kind === 'k' && d.seen.length); m++) processTurn(s);
const got = s.deposits!.find(d => d.kind === 'k' && d.seen.includes(a.id));
console.log('turn', s.turn, 'found:', got ? got.tiles.length + ' tiles' : 'none', '| spent', Math.round(cash - a.cash), '| note:', rd.report.note);
if (got) { const t = got.tiles[0]; console.log('A sees', tileOf(s, a.id, t), 'B sees', tileOf(s, b.id, t));
  console.log('B builds a rig there:', JSON.stringify(applyAction(s, b.id, { type: 'build', idx: t, btype: 'oil', product: 'oil' })));
  console.log('A builds a rig there:', JSON.stringify(applyAction(s, a.id, { type: 'build', idx: t, btype: 'oil', product: 'oil' }))); }
