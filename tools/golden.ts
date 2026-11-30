// A fingerprint of the economy: plays a few games and prints a hash of the final state, to check that moving values into the config changes nothing (tools/golden.ts).
import { createHash } from 'node:crypto';
import { createGame, addCompany, processTurn, seedStarter, DEFAULT_SETTINGS } from '../shared/engine.js';
import { PRODUCT_LIST, BUILDINGS, TERRAIN_INFO } from '../shared/data.js';
const out: string[] = [];
for (const seed of [3, 12]) {
  const s = createGame({ ...DEFAULT_SETTINGS, seed, aiCompanies: 4, startCash: 3_000_000, targetNetWorth: 0, events: true, starter: true } as any);
  const c = addCompany(s, { name: 'Probe', playerId: 'p' }); seedStarter(s, c);
  for (let i = 0; i < 14; i++) processTurn(s);
  const h = createHash('sha1').update(JSON.stringify(s, (_k, v) => typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)).digest('hex').slice(0, 16);
  out.push(`seed ${seed}: ${h} cash ${Math.round(c.cash)} companies ${s.companies.length} buildings ${Object.keys(s.buildings).length}`);
}
out.push('prices ' + createHash('sha1').update(JSON.stringify(PRODUCT_LIST.map(p => [p.id, p.basePrice, p.depth, p.cap, p.workers, p.demandPerK, p.spoil])) + JSON.stringify(BUILDINGS) + JSON.stringify(TERRAIN_INFO)).digest('hex').slice(0, 16));
console.log(out.join('\n'));
