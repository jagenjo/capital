// Selling a facility to the market (tools/sellfac.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, lotKey } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 20_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const a = addCompany(s, { name: 'A', playerId: 'a' }), b = addCompany(s, { name: 'B', playerId: 'b' }); const T = s.world!.tiles;
const idx = [...T].findIndex(x => x === 'f'); const id = (applyAction(s, a.id, { type: 'build', idx, btype: 'farm', product: 'grain' }) as any).info;
for (let i = 0; i < 3; i++) processTurn(s);
const before = a.cash; const bld = s.buildings[id];
console.log('invested', bld.invested, 'lot paid', s.lots[lotKey(idx)]?.paid);
console.log('sell', JSON.stringify(applyAction(s, a.id, { type: 'sellFacility', id })), '| cash gained', Math.round(a.cash - before), '| building gone', !s.buildings[id], '| lot released', !s.lots[lotKey(idx)]);
const v = s.vacant!.find(x => x.idx === idx)!; console.log('listed:', v.type, 'land', v.land, 'build', v.build, v.origin);
console.log('B buys it', JSON.stringify(applyAction(s, b.id, { type: 'buyVacant', id: v.id })), '| owner now', Object.values(s.buildings).find(x => x.idx === idx)?.owner === b.id);
