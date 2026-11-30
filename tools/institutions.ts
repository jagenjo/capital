// Banks, media houses and the stock exchange have buildings on the map (tools/institutions.ts).
import { createGame, DEFAULT_SETTINGS } from '../shared/engine.js';
for (const seed of [3, 11, 12]) { const s = createGame({ ...DEFAULT_SETTINGS, seed, aiCompanies: 0 } as any); const w = s.world!; const inst = w.inst ?? {};
  const kinds: Record<string, number> = {}; for (const v of Object.values(inst)) kinds[v.kind] = (kinds[v.kind] ?? 0) + 1;
  const ok = Object.keys(inst).every(i => 'yzj'.includes(w.tiles[+i])); console.log('seed', seed, JSON.stringify(kinds), 'tiles match:', ok, '| cities:', [...new Set(Object.keys(inst).map(i => s.cities[(() => { let b = 0, bd = 1e9; s.cities.forEach((c, k) => { const d = Math.hypot(c.x / 2.5 - (+i % 400), c.y / 2.5 - Math.floor(+i / 400)); if (d < bd) { bd = d; b = k; } }); return b; })()].name))].join(', ')); }
