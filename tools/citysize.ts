// City size when creating a game: populations scale, the map still builds, the game plays (tools/citysize.ts).
import { createGame, addCompany, processTurn, seedStarter, DEFAULT_SETTINGS } from '../shared/engine.js';
for (const size of [0.4, 1, 1.5, 3]) for (const seed of [3, 12]) {
  const s = createGame({ ...DEFAULT_SETTINGS, seed, citySize: size, aiCompanies: 2, startCash: 3_000_000, targetNetWorth: 0, events: false, starter: true } as any);
  const cities = s.cities.filter(c => !c.town), towns = s.cities.filter(c => c.town); const w = s.world!;
  const urban = [...w.tiles].filter(t => 'ulsw'.includes(t)).length;
  const c = addCompany(s, { name: 'P', playerId: 'p' }); seedStarter(s, c); for (let i = 0; i < 6; i++) processTurn(s);
  console.log(`size ×${size} seed ${seed}: metropolis ${(cities[0].pop / 1e6).toFixed(2)}M | cities ${Math.round(Math.min(...cities.map(x => x.pop)) / 1000)}k–${Math.round(Math.max(...cities.slice(1).map(x => x.pop)) / 1000)}k | towns ${Math.round(Math.min(...towns.map(x => x.pop)) / 1000)}k–${Math.round(Math.max(...towns.map(x => x.pop)) / 1000)}k | urban tiles ${urban} | radius of the biggest city ${cities[0].radius} | starter buildings ${Object.values(s.buildings).filter(b => b.owner === c.id).length}, cash ${Math.round(c.cash / 1000)}k`);
}
