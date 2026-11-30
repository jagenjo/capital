// Mayors, elections, polls and campaign donations (tools/politics.ts).
import { createGame, addCompany, applyAction, processTurn, DEFAULT_SETTINGS } from '../shared/engine.js';
import { monthsToElection } from '../shared/politics.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 11, aiCompanies: 3, startCash: 5_000_000, targetNetWorth: 0, events: false, starter: true } as any);
const a = addCompany(s, { name: 'Donor', playerId: 'a' });
console.log('election months:', s.cities.map(c => c.name + ':' + c.electMonth).join(' '));
const c0 = s.cities[0]; console.log('mayor of', c0.name, JSON.stringify({ ...c0.mayor, donors: undefined }));
let donated = false; const seen = new Set<string>();
for (let t = 0; t < 26; t++) {
  processTurn(s); if (s.turn === 3) console.log('turn 3 donor taxBreak:', JSON.stringify(a.taxBreak), '| news:', a.news.filter(n => /thanks|lost/.test(n.text)).map(n => n.text.slice(0, 140)).join(' // '));
  for (const c of s.cities) if (c.election && !donated && monthsToElection(c, s.turn) > 0) { const cand = c.election.candidates[1]; const r = applyAction(s, a.id, { type: 'donate', city: c.id, candidate: cand.id, amount: 200000 }); console.log('turn', s.turn, 'donate 200k to', cand.name, 'in', c.name, JSON.stringify(r), 'polls', JSON.stringify(c.election.polls)); donated = true; }
}
for (const n of s.news.filter(n => n.tag === 'election').slice(0, 400)) if (/Silverton/.test(n.text)) console.log('  [t' + n.turn + ']', n.text.slice(0, 200));
console.log('donor news:', a.news.filter(n => /thanks|lost|invested/.test(n.text)).map(n => n.text.slice(0, 120)).join(' // '), '| taxBreak', JSON.stringify(a.taxBreak));
console.log('city tax mods:', s.cities.slice(0, 6).map(c => c.name + ' ' + (c.taxMod ?? 0).toFixed(2) + '/infra ' + c.infra).join(', '));
