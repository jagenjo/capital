// Scientists assigned to R&D labs speed up research (tools/scientists.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, sciBonus, MAX_SCIENTISTS_PER_LAB } from '../shared/engine.js';
const run = (withSci: boolean) => { const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 30_000_000, targetNetWorth: 0, events: false, starter: false } as any); const c = addCompany(s, { name: 'A', playerId: 'a' });
  const T = s.world!.tiles; const lab = (applyAction(s, c.id, { type: 'build', idx: [...T].findIndex((x, i) => x === 'g' && i % 400 > 40), btype: 'rd', product: 'bread' }) as any).info;
  applyAction(s, c.id, { type: 'setFocus', id: lab, focus: 'productivity' }); applyAction(s, c.id, { type: 'setStaff', id: lab, workers: 20, wage: 3000 });
  const res: string[] = [];
  if (withSci) { for (const spec of ['productivity', 'quality', 'efficiency', 'durability']) { const p = { id: 'p' + spec, name: spec, portrait: 1, age: 40, kind: 'scientist' as const, spec, eff: 0, prod: 0, exp: 0, skill: 8, salary: 5000 }; (c.staff ??= []).push(p); res.push(spec + ':' + JSON.stringify(applyAction(s, c.id, { type: 'assign', id: p.id, building: lab }))); } }
  for (let i = 0; i < 5; i++) processTurn(s);
  return { level: c.skill?.productivity?.bread ?? 0, bonus: sciBonus(c, s.buildings[lab], 'productivity'), res }; };
console.log('without scientists', JSON.stringify(run(false))); console.log('with 4 scientists (max', MAX_SCIENTISTS_PER_LAB, 'per lab)', JSON.stringify(run(true)));
