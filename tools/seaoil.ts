// How many offshore oil fields a new world has (tools/seaoil.ts).
import { createGame, DEFAULT_SETTINGS } from '../shared/engine.js';
for (const seed of [3, 11, 12, 99]) { const s = createGame({ ...DEFAULT_SETTINGS, seed, aiCompanies: 0 } as any); const T = s.world!.tiles; const k = [...T].filter(x => x === 'k').length;
  const near = s.cities.map(c => { let best = 1e9; for (let i = 0; i < T.length; i++) if (T[i] === 'k') best = Math.min(best, Math.hypot(i % 400 - c.x / 2.5, ((i / 400) | 0) - c.y / 2.5)); return Math.round(best); });
  console.log('seed', seed, 'offshore oil tiles', k, '| nearest to each city (tiles):', near.join(' ')); }
