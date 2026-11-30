// The local labour market: people nearby, jobs taken, wage and company image decide how many workers can be hired (tools/labour.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, labourMarket, companyImage } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 2, startCash: 8_000_000, targetNetWorth: 0, events: false, starter: false } as any);
const c = addCompany(s, { name: 'Boss', playerId: 'a' }); const T = s.world!.tiles;
const f = (applyAction(s, c.id, { type: 'build', idx: [...T].findIndex(x => x === 'f'), btype: 'farm', product: 'grain' }) as any).info;
const near = s.cities[0]; const gidx = [...T].findIndex((x, i) => x === 'g' && Math.hypot(i % 400 - near.x / 2.5, ((i / 400) | 0) - near.y / 2.5) < 14);
const fac = (applyAction(s, c.id, { type: 'build', idx: gidx, btype: 'factory', product: 'bread', grid: 2 }) as any).info;
for (let i = 0; i < 3; i++) processTurn(s);
for (const id of [f, fac]) { const b = s.buildings[id]; const L = labourMarket(s, b); console.log(b.name, 'people', L.people, 'pool', L.pool, 'taken', L.taken, 'wage x' + L.wageF, 'image', L.image, 'x' + L.imageF, '=> available', L.available, '| has', b.workers); }
const b = s.buildings[f]; console.log('hire 500 at the farm:', JSON.stringify(applyAction(s, c.id, { type: 'setStaff', id: f, workers: 500, wage: b.wage })));
const lo = labourMarket(s, b, Math.round(b.wage * 0.7)).available, hi = labourMarket(s, b, Math.round(b.wage * 1.4)).available; console.log('available at -30% wage:', lo, '| +40% wage:', hi);
c.brand.grain = 80; c.tech.grain = 60; console.log('image after brand 80 / tech 60:', companyImage(s, c));
