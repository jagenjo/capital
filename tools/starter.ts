// What a new company starts with: its starter farm, bakery and shop, before and after the first month (tools/starter.ts).
import { createGame, addCompany, processTurn, seedStarter, DEFAULT_SETTINGS, requiredWorkers } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 12, aiCompanies: 2, startCash: 3_000_000, targetNetWorth: 0, events: false, starter: true } as any);
const c = addCompany(s, { name: 'Probe', playerId: 'p' }); seedStarter(s, c);
const show = (label: string) => {
  console.log('--- ' + label + ' (turn ' + s.turn + ', cash ' + Math.round(c.cash) + ')');
  for (const b of Object.values(s.buildings).filter(x => x.owner === c.id)) {
    const cells = (b.layout ?? []).map((x, i) => x.m ? `${i}:${x.m}${x.product ? '(' + x.product + ')' : ''} stock ${(x.stock?.qty ?? 0).toFixed(0)} made ${(x.made ?? 0).toFixed(0)} moved ${(x.moved ?? 0).toFixed(0)}` : '').filter(Boolean).join(' | ');
    console.log(`${b.type.padEnd(8)} ${b.name.padEnd(22)} building ${b.building ?? 0} workers ${b.workers}/${requiredWorkers(b)} stock ${b.stock.qty.toFixed(0)} produced ${b.report.produced} sold ${b.report.sold.toFixed(0)} hist ${(b.prodHist ?? []).length} shelf ${b.slots.map(x => x.product ? x.product + ' ' + x.stock.qty.toFixed(0) : '').filter(Boolean).join(',')} ${cells}\n   note: ${b.report.note.slice(0, 140)}`);
  }
};
show('start'); processTurn(s); show('after month 1');
