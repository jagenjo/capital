// Politics: every city elects a mayor every 12 months (each in a different month). Mayors have interests (taxes, investing in companies,
// expanding the city, new infrastructure) that change what the city does; companies can fund the campaign of the candidate they like.
import { BUILDINGS, PORTRAIT_COUNT, type BuildingType } from './data.js';
import type { GameState, City, Company, Politician, Action } from './types.js';
import { rnd, fmtMoney, overdraftLimit } from './engine.js';
import { CFG, onConfig } from './config.js';

type Res = { ok: true; info?: string } | { error: string };
const err = (e: string): Res => ({ error: e });
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const pick = <T,>(s: GameState, l: T[]): T => l[Math.floor(rnd(s) * l.length)];

export let TERM = CFG.TERM, CAMPAIGN = CFG.CAMPAIGN; // months between elections, months of campaign before the vote
export let MIN_DONATION = CFG.MIN_DONATION;
const FIRST = ['Adrian', 'Beatrice', 'Cormac', 'Delia', 'Edmund', 'Fiona', 'Gustavo', 'Helena', 'Ivan', 'Julia', 'Kareem', 'Lucia', 'Matteo', 'Nora', 'Otto', 'Paloma', 'Rafael', 'Sofia', 'Tomas', 'Ursula', 'Viktor', 'Wanda', 'Xavier', 'Yvonne'];
const LAST = ['Alvarez', 'Bishop', 'Cavendish', 'Dubois', 'Engel', 'Fairchild', 'Greco', 'Holloway', 'Iversen', 'Jankowski', 'Kessler', 'Lombardi', 'Marchetti', 'Novak', 'Oyelaran', 'Pemberton', 'Quintana', 'Rasmussen', 'Sandoval', 'Thorne', 'Valdez', 'Whitaker', 'Zielinski'];
const PARTIES = ['Progress Party', 'Civic Union', 'Green Alliance', 'Free Enterprise League', 'Labour Front', 'Heritage Party'];
const SECTORS: BuildingType[] = ['farm', 'factory', 'store', 'mine', 'rd', 'forest', 'oil'];

/** What a mayor's profile says, for the town hall: his interests with a strength 0-1 (taxes: -1 cut ... +1 raise). */
export const interestText = (p: Politician): { key: 'taxes' | 'invest' | 'expand' | 'infra'; label: string; strength: number }[] => [
  { key: 'taxes', label: p.tax > 0.25 ? 'Raise local taxes' : p.tax < -0.25 ? 'Cut local taxes' : 'Keep taxes steady', strength: Math.abs(p.tax) },
  { key: 'invest', label: p.invest > 0.3 ? 'Invest city funds in ' + (p.sector ? BUILDINGS[p.sector].name.toLowerCase() + ' companies' : 'companies') : 'Invest in companies (little interest)', strength: p.invest },
  { key: 'expand', label: p.expand > 0.3 ? 'Expand the city' : 'Expand the city (little interest)', strength: p.expand },
  { key: 'infra', label: p.infra > 0.3 ? 'Build new infrastructure' : 'Build new infrastructure (little interest)', strength: p.infra },
];

export function newPolitician(s: GameState, appeal?: number): Politician {
  const r = () => Math.round(rnd(s) * 100) / 100;
  return { id: 'm' + s.nextId++, name: pick(s, FIRST) + ' ' + pick(s, LAST), portrait: Math.floor(rnd(s) * PORTRAIT_COUNT), age: 34 + Math.floor(rnd(s) * 32), party: pick(s, PARTIES),
    tax: Math.round((rnd(s) * 2 - 1) * 100) / 100, invest: r(), expand: r(), infra: r(), sector: pick(s, SECTORS), appeal: Math.round(appeal ?? 40 + rnd(s) * 25), funds: 0, donors: {} };
}
/** Months until this city votes (0 = the vote is this month). */
export const monthsToElection = (c: City, turn: number) => (((c.electMonth ?? 0) - turn) % TERM + TERM) % TERM;
/** Cities get a mayor at the start, and an election month of their own (spread so that few cities vote together). */
export function ensurePolitics(s: GameState) {
  for (const c of s.cities) {
    if (c.electMonth == null) c.electMonth = (c.id * 5 + 2) % TERM;
    if (!c.mayor) { c.mayor = newPolitician(s, 50); c.mayorSince = s.turn - Math.floor(rnd(s) * TERM); }
    c.taxMod ??= 0; c.infra ??= 0;
  }
}

const score = (p: Politician) => p.appeal + 14 * Math.log10(1 + p.funds / 50000);
const shares = (ps: Politician[], noise: number, s: GameState) => { const v = ps.map(p => Math.exp((score(p) + (noise ? (rnd(s) * 2 - 1) * noise : 0)) / 18)); const t = v.reduce((a, b) => a + b, 0); return v.map(x => Math.round(x / t * 100)); };
const say = (s: GameState, text: string, kind: 'info' | 'good' | 'bad' = 'info') => s.news.push({ turn: s.turn, kind, tag: 'election', text });
const sayTo = (c: Company | undefined, s: GameState, text: string) => { c?.news.push({ turn: s.turn, text }); };

/** Local effects of the mayor on the city, and the elections. Once a month. */
export function politicsTick(s: GameState) {
  ensurePolitics(s);
  const live = s.companies.filter(c => !c.bankrupt && !c.local);
  for (const city of s.cities) {
    const m = city.mayor!;
    // policies: the tax level drifts towards what the mayor wants; infrastructure grows when he cares about it
    city.taxMod = Math.round((city.taxMod! + (m.tax * 0.4 - city.taxMod!) * 0.15) * 1000) / 1000;
    const before = city.infra!; city.infra = Math.min(100, Math.round((before + m.infra * 1.5) * 10) / 10);
    if (Math.floor(city.infra / 20) > Math.floor(before / 20)) say(s, `${city.name}: Mayor ${m.name} opens new infrastructure (${pick(s, ['a ring road', 'a freight rail spur', 'wider harbour quays', 'a new bridge', 'a truck terminal'])}). Shipping in and out of ${city.name} gets cheaper.`, 'good');
    // the mayor invests city money in companies of his favourite sector that operate in the city (donors first)
    if (m.invest > 0.3 && m.sector && rnd(s) < m.invest * 0.5) {
      const cand = live.filter(c => Object.values(s.buildings).some(b => b.owner === c.id && b.city === city.id && b.type === m.sector && !b.building));
      if (cand.length) {
        const w = cand.map(c => 1 + (m.donors[c.id] ?? 0) / 20000); let r = rnd(s) * w.reduce((a, b) => a + b, 0); let co = cand[0]; for (let i = 0; i < cand.length; i++) { r -= w[i]; if (r <= 0) { co = cand[i]; break; } }
        const amt = Math.round((20000 + m.invest * 120000) / 1000) * 1000; co.cash += amt;
        say(s, `${city.name}: Mayor ${m.name} invests ${fmtMoney(amt)} of city money in ${co.name}.`, 'good'); sayTo(co, s, `${city.name} invested ${fmtMoney(amt)} in your company.`);
      }
    }
    // elections
    const left = monthsToElection(city, s.turn);
    if (left <= CAMPAIGN && left > 0 && !city.election) {
      const inc: Politician = { ...m, funds: 0, donors: {} };
      city.election = { turn: s.turn + left, candidates: [inc, newPolitician(s), newPolitician(s)], polls: {} };
      say(s, `Elections in ${city.name} in ${left} month${left === 1 ? '' : 's'}: ${city.election.candidates.map(c => c.name).join(', ')} are running (incumbent: ${m.name}).`);
    }
    const el = city.election;
    if (el && left > 0) {
      if (left === CAMPAIGN - 1) for (const c of live) if (c.isAI && Object.values(s.buildings).some(b => b.owner === c.id && b.city === city.id) && rnd(s) < 0.6) aiDonate(s, c, city); // AI companies back somebody
      const sh = shares(el.candidates, 4, s); el.candidates.forEach((p, i) => { el.polls[p.id] = sh[i]; });
      say(s, `${city.name} poll (${left} month${left === 1 ? '' : 's'} to the vote): ${el.candidates.map((p, i) => `${p.name} ${sh[i]}%`).join(', ')}.`);
    }
    if (el && left === 0) {
      const fin = el.candidates.map(p => score(p) + (rnd(s) * 2 - 1) * 8); const wi = fin.indexOf(Math.max(...fin)); const win = el.candidates[wi];
      const sh = (() => { const v = fin.map(x => Math.exp(x / 18)); const t = v.reduce((a, b) => a + b, 0); return v.map(x => Math.round(x / t * 100)); })();
      const same = win.id === m.id;
      const donors = Object.entries(win.donors);
      city.mayor = same ? { ...m, appeal: clamp(Math.round(m.appeal + (rnd(s) * 2 - 1) * 8), 30, 80), funds: 0, donors: {} } : { ...win, funds: 0, donors: {} }; city.mayorSince = s.turn; city.election = undefined;
      say(s, `${city.name}: ${same ? 'Mayor ' + win.name + ' is re-elected' : win.name + ' (' + win.party + ') wins the election and replaces Mayor ' + m.name} with ${sh[wi]}% of the vote. Results: ${el.candidates.map((p, i) => `${p.name} ${sh[i]}%`).join(', ')}.`, 'info');
      for (const [id, amt] of donors) { const co = s.companies.find(c => c.id === id); if (!co || co.bankrupt || co.isAI) continue;
        const cut = Math.min(0.4, 0.1 + amt / 2_000_000); if (!co.taxBreak || co.taxBreak.until < s.turn + 12 || co.taxBreak.cut < cut) { co.taxBreak = { city: city.id, cut, until: s.turn + 12 }; sayTo(co, s, `Mayor ${win.name} of ${city.name} thanks you for your campaign support: your taxes there are cut by ${Math.round(cut * 100)}% for 12 months.`); } }
      for (const co of live) { const lost = el.candidates.filter(p => p.id !== win.id).reduce((n, p) => n + (p.donors[co.id] ?? 0), 0); if (lost > 0 && !co.isAI) sayTo(co, s, `Your candidate lost the election in ${city.name}: ${fmtMoney(lost)} of campaign money gone.`); }
    }
  }
}

function aiDonate(s: GameState, ai: Company, city: City) {
  const el = city.election!; const p = pick(s, el.candidates); const amt = Math.round((20000 + rnd(s) * 100000) / 1000) * 1000;
  if (ai.cash < amt * 4) return; ai.cash -= amt; p.funds += amt; p.donors[ai.id] = (p.donors[ai.id] ?? 0) + amt;
}

/** A company funds a candidate's campaign. */
export function politicsAction(s: GameState, cid: string, a: Action): Res {
  if (a.type !== 'donate') return err('Bad action');
  const c = s.companies.find(x => x.id === cid)!; const city = s.cities[a.city]; const el = city?.election;
  if (!city || !el || monthsToElection(city, s.turn) <= 0) return err('There is no campaign running in that city');
  const cand = el.candidates.find(p => p.id === a.candidate); if (!cand) return err('No such candidate');
  const amt = Math.round(+a.amount); if (!Number.isFinite(amt) || amt < MIN_DONATION) return err(`The smallest donation is ${fmtMoney(MIN_DONATION)}`);
  if (c.cash - amt < -overdraftLimit(s, c)) return err(`Not enough cash (need ${fmtMoney(amt)})`);
  c.cash -= amt; cand.funds += amt; cand.donors[cid] = (cand.donors[cid] ?? 0) + amt;
  const sh = shares(el.candidates, 0, s); el.candidates.forEach((p, i) => { el.polls[p.id] = sh[i]; }); // the poll moves at once (no noise)
  return { ok: true };
}

// ---- the economy's tunable values follow the config (shared/config.ts): these constants are copied from it now and after every change
onConfig(() => {
  TERM = CFG.TERM; CAMPAIGN = CFG.CAMPAIGN; MIN_DONATION = CFG.MIN_DONATION;
});
