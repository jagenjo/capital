// Ideas from managers and advisors (tools/ideas.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS } from '../shared/engine.js';
import { ideas } from '../shared/ideas.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 3, startCash: 6_000_000, targetNetWorth: 0, events: true, starter: true } as any);
const c = addCompany(s, { name: 'Boss', playerId: 'a' }); import('../shared/engine.js').then(({ seedStarter }) => { seedStarter(s, c);
  const mk = (kind: 'manager' | 'advisor', spec: string, assigned?: string) => ({ id: 'p' + kind + spec, name: kind + ' ' + spec, portrait: 3, age: 40, kind, spec, eff: 7, prod: 7, exp: 7, skill: 8, salary: 4000, assigned: assigned ?? null } as any);
  const mine = Object.values(s.buildings).filter(b => b.owner === c.id);
  c.staff = [mk('manager', 'farm', mine.find(b => b.type === 'farm')?.id), mk('manager', 'store', mine.find(b => b.type === 'store')?.id), mk('advisor', 'production'), mk('advisor', 'market'), mk('advisor', 'finance')];
  for (let i = 0; i < 3; i++) processTurn(s);
  for (const i of ideas(s, c)) console.log('[' + i.role + ' ' + i.who + '] (' + i.kind + ', w' + i.w.toFixed(1) + ') ' + i.text.slice(0, 170));
});
