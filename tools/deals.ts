// Selling knowledge and facilities to other companies (tools/deals.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 2, startCash: 20_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const a = addCompany(s, { name: 'A', playerId: 'a' }), b = addCompany(s, { name: 'B', playerId: 'b' }); const ai = s.companies.find(c => c.isAI)!;
const T = s.world!.tiles; const g = [...T].findIndex((x, i) => x === 't' && i % 400 > 40);
const fac = applyAction(s, a.id, { type: 'build', idx: g, btype: 'forest', product: 'timber' }) as any;
const farm = [...T].findIndex(x => x === 'f'); const fid = (applyAction(s, a.id, { type: 'build', idx: farm, btype: 'farm', product: 'grain' }) as any).info;
for (let i = 0; i < 3; i++) processTurn(s);
a.tech.bread = 60; b.tech.bread = 15; a.cash = 20_000_000; b.cash = 20_000_000;
const show = (n: string, r: unknown) => console.log(n, JSON.stringify(r));
show('tech to B (human)', applyAction(s, a.id, { type: 'proposeDeal', to: b.id, kind: 'tech', ref: 'bread', price: 100_000 }));
const d1 = s.deals![0]; show('B accepts', applyAction(s, b.id, { type: 'answerDeal', id: d1.id, accept: true })); console.log('B bread tech', b.tech.bread, 'cash B', b.cash, 'cash A', a.cash);
show('same tech again', applyAction(s, a.id, { type: 'proposeDeal', to: b.id, kind: 'tech', ref: 'bread', price: 1 }));
show('facility to B', applyAction(s, a.id, { type: 'proposeDeal', to: b.id, kind: 'facility', ref: fid, price: 150_000 }));
const d2 = s.deals!.find(d => d.kind === 'facility')!; show('B accepts', applyAction(s, b.id, { type: 'answerDeal', id: d2.id, accept: true }));
console.log('farm owner now B:', s.buildings[fid].owner === b.id, '| lot owner B:', s.lots[String(s.buildings[fid].idx)]?.owner === b.id);
show('A sells a building it no longer owns', applyAction(s, a.id, { type: 'proposeDeal', to: b.id, kind: 'facility', ref: fid, price: 1 }));
// AI buyers: a fair price is accepted, a silly one is turned down
const forest = Object.values(s.buildings).find(x => x.owner === a.id)!;
const dep = s.deposits!.find(d => d.kind === 'o')!; dep.seen.push(a.id);
show('deposit to AI at 10M', applyAction(s, a.id, { type: 'proposeDeal', to: ai.id, kind: 'deposit', ref: String(dep.id), price: 10_000_000 }));
show('facility to AI at fair price', applyAction(s, a.id, { type: 'proposeDeal', to: ai.id, kind: 'facility', ref: forest.id, price: 50_000 }));
processTurn(s);
for (const d of s.deals!) console.log(d.label, '|', d.price, '|', d.status);
console.log('A news:', a.news.slice(-3).map(n => n.text).join(' // '));
