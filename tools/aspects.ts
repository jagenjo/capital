// R&D aspects: quality, productivity, transportation, efficiency, durability (tools/aspects.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS, aspectMult } from '../shared/engine.js';
const mk = () => { const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 0, startCash: 30_000_000, targetNetWorth: 0, events: false, starter: false } as any); const c = addCompany(s, { name: 'A', playerId: 'a' }); return { s, c }; };
{ const { s, c } = mk(); const T = s.world!.tiles;
  const lab = (applyAction(s, c.id, { type: 'build', idx: [...T].findIndex((x, i) => x === 'g' && i % 400 > 40), btype: 'rd', product: 'grain' }) as any).info;
  const rd = s.buildings[lab]; console.log('setFocus', JSON.stringify(applyAction(s, c.id, { type: 'setFocus', id: lab, focus: 'productivity' })), JSON.stringify(applyAction(s, c.id, { type: 'setStaff', id: lab, workers: 40, wage: 3000 })));
  for (let i = 0; i < 6; i++) processTurn(s);
  console.log('productivity level on grain after 6 turns:', c.skill?.productivity?.grain?.toFixed(2), '| tech(quality):', c.tech.grain, '| note:', rd.report.note, '| mult', aspectMult(c, 'productivity', 'grain').toFixed(3)); }
// effect on a farm's output
const out = (lvl: number) => { const { s, c } = mk(); const T = s.world!.tiles; if (lvl) c.skill = { productivity: { grain: lvl }, durability: { grain: lvl }, efficiency: { grain: lvl } };
  const id = (applyAction(s, c.id, { type: 'build', idx: [...T].findIndex(x => x === 'f'), btype: 'farm', product: 'grain' }) as any).info; applyAction(s, c.id, { type: 'setStaff', id, workers: 8, wage: 3000 });
  for (let i = 0; i < 4; i++) processTurn(s); const b = s.buildings[id]; return { produced: b.report.produced, maint: b.report.maint }; };
console.log('farm at level 0:', JSON.stringify(out(0)), '| at level 100:', JSON.stringify(out(100)));
