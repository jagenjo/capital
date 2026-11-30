// Experience: facilities get better at the goods they make; ones that exist at startup are already seasoned (tools/experience.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS } from '../shared/engine.js';
import { expBonus } from '../shared/data.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 2, startCash: 5_000_000, targetNetWorth: 0, events: false, starter: true } as any);
const c = addCompany(s, { name: 'Boss', playerId: 'a' });
const ex = (own: (b: any) => boolean) => Object.values(s.buildings).filter(own).filter(b => b.exp && Object.keys(b.exp).length).map(b => b.name + ' ' + JSON.stringify(b.exp) + ' => +' + Math.round(expBonus(b, b.product) * 100) + '%');
console.log('AI facilities at start:', ex(b => !!s.companies.find(x => x.id === b.owner)?.isAI && !s.companies.find(x => x.id === b.owner)?.local).slice(0, 4).join(' | '));
console.log('local businesses:', ex(b => !!s.companies.find(x => x.id === b.owner)?.local).slice(0, 2).join(' | '));
const T = s.world!.tiles; const id = (applyAction(s, c.id, { type: 'build', idx: [...T].findIndex(x => x === 'f'), btype: 'farm', product: 'grain' }) as any).info; applyAction(s, c.id, { type: 'setStaff', id, workers: 8, wage: 3000 });
for (let i = 0; i < 12; i++) processTurn(s);
const b = s.buildings[id]; console.log('new farm after 12 turns:', JSON.stringify(b.exp), '+' + (expBonus(b, 'grain') * 100).toFixed(1) + '%');
