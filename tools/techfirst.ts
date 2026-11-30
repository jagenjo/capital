// A locked hi-tech product can only be researched as Technology first (tools/techfirst.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, isUnlocked, researchOf } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 30_000_000, targetNetWorth: 0, events: false, starter: false } as any); const c = addCompany(s, { name: 'A', playerId: 'a' });
const T = s.world!.tiles; const lab = (applyAction(s, c.id, { type: 'build', idx: [...T].findIndex((x, i) => x === 'g' && i % 400 > 40), btype: 'rd', product: 'bread' }) as any).info;
applyAction(s, c.id, { type: 'setProduct', id: lab, product: 'computers' }); applyAction(s, c.id, { type: 'setFocus', id: lab, focus: 'productivity' }); applyAction(s, c.id, { type: 'setStaff', id: lab, workers: 60, wage: 3000 });
for (let i = 0; i < 4; i++) processTurn(s);
console.log('focus productivity on a locked product ->', s.buildings[lab].report.note, '| productivity level', c.skill?.productivity?.computers ?? 0, '| unlock points', researchOf(c, 'computers').toFixed(1), '| unlocked', isUnlocked(c, 'computers'));
