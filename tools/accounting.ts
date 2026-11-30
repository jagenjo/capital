// Fair accounting between your own buildings, transport per building, and last month's books (tools/accounting.ts).
import { createGame, addCompany, processTurn, seedStarter, buildingResult, DEFAULT_SETTINGS } from '../shared/engine.js';
const s = createGame({ ...DEFAULT_SETTINGS, seed: 12, aiCompanies: 2, startCash: 3_000_000, targetNetWorth: 0, events: false, starter: true } as any);
const c = addCompany(s, { name: 'Probe', playerId: 'p' }); seedStarter(s, c);
const mine = () => Object.values(s.buildings).filter(b => b.owner === c.id);
for (let t = 0; t < 3; t++) {
  processTurn(s);
  console.log(`--- month ${t + 1}: profit ${Math.round(c.ledger.profit)}, previous month's profit ${c.prevLedger ? Math.round(c.prevLedger.profit) : 'none'}`);
  let cash = 0, fair = 0, inn = 0, out = 0;
  for (const b of mine()) {
    const r = b.report; const cashRes = r.revenue - r.purchases - r.wages - r.maint; const fairRes = buildingResult(r); cash += cashRes; fair += fairRes; inn += r.internalIn ?? 0; out += r.internalOut ?? 0;
    console.log(`${b.type.padEnd(8)} cash result ${String(Math.round(cashRes)).padStart(8)} | fair result ${String(Math.round(fairRes)).padStart(8)} | sent to own ${Math.round(r.internalOut ?? 0)} (${Math.round(r.sentOwn ?? 0)} units) received ${Math.round(r.internalIn ?? 0)} | transport ${Math.round(r.transport ?? 0)} | haul ${JSON.stringify(Object.fromEntries(Object.entries(b.haul ?? {}).map(([p, h]) => [p, { qty: Math.round(h!.qty), paid: Math.round(h!.paid ?? 0), value: Math.round(h!.value ?? 0), tr: Math.round(h!.cost) }])))} | hist ${JSON.stringify(b.hist)}`);
  }
  console.log(`totals: cash ${Math.round(cash)} = fair ${Math.round(fair)} (same: ${Math.abs(cash - fair) < 2}) | internal in ${Math.round(inn)} = out ${Math.round(out)} (same: ${Math.abs(inn - out) < 2})`);
}
