// The company headquarters: one per company, in a downtown or suburban lot. Once it is open the company can design its own logo,
// change its name, and lobby the town halls (push a mayor's interests: lower taxes, investment in its sector, growth, infrastructure).
import { BUILDINGS, type BuildingType } from './data.js';
import type { GameState, Company, Building, Action, LobbyGoal } from './types.js';
import { validLogo, toLayers, initials } from './logo.js';
export { defaultLogo, initials } from './logo.js';
import { fmtMoney, overdraftLimit, rnd } from './engine.js';
import { CFG, onConfig } from './config.js';

type Res = { ok: true; info?: string } | { error: string };
const err = (e: string): Res => ({ error: e });
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export let RENAME_COST = CFG.RENAME_COST, RENAME_EVERY = CFG.RENAME_EVERY, RENAME_BRAND = CFG.RENAME_BRAND; // a new name costs money and some brand awareness
export let LOBBY_MIN = CFG.LOBBY_MIN, LOBBY_FULL = CFG.LOBBY_FULL, LOBBY_MAX_SHIFT = CFG.LOBBY_MAX_SHIFT, LOBBY_HOME = CFG.LOBBY_HOME, LOBBY_SCANDAL = CFG.LOBBY_SCANDAL;
export let HQ_IMAGE = CFG.HQ_IMAGE; // an open HQ makes the company a more attractive employer (+10 image)
export const LOBBY_GOALS: { key: LobbyGoal; label: string; desc: string }[] = [
  { key: 'taxes', label: 'Lower taxes', desc: 'The mayor leans towards cutting local taxes (cheaper building in the city).' },
  { key: 'invest', label: 'Invest in us', desc: 'The mayor takes an interest in investing city money in your sector, and favours you when he does.' },
  { key: 'expand', label: 'Expand the city', desc: 'The mayor pushes the city to grow: more inhabitants, more customers and workers.' },
  { key: 'infra', label: 'New infrastructure', desc: 'The mayor builds roads, rail and quays: cheaper shipping in and out of the city.' },
];

/** The company's headquarters, open or still being built. */
export const hqOf = (s: { buildings: Record<string, Building> | Building[] }, cid: string): Building | undefined =>
  (Array.isArray(s.buildings) ? s.buildings : Object.values(s.buildings)).find(b => b.owner === cid && b.type === 'hq');
export const hqOpen = (s: { buildings: Record<string, Building> | Building[] }, cid: string) => { const b = hqOf(s, cid); return !!b && !b.building; };
/** How far one lobbying payment moves the mayor (0..LOBBY_MAX_SHIFT): more money moves him more, and the HQ's own city listens better. */
export const lobbyShift = (amount: number, home: boolean) => Math.round(Math.min(LOBBY_MAX_SHIFT, amount / LOBBY_FULL * 0.3 * (home ? LOBBY_HOME : 1)) * 100) / 100;

export function hqAction(s: GameState, cid: string, a: Action): Res {
  const c = s.companies.find(x => x.id === cid)!; const hq = hqOf(s, cid);
  if (!hq) return err('Build a company HQ first');
  if (hq.building) return err('Your HQ is still under construction');
  const canPay = (amt: number) => c.cash - amt >= -overdraftLimit(s, c);
  switch (a.type) {
    case 'setLogo': {
      if (a.logo === null) { delete c.logo; return { ok: true }; }
      const l = validLogo(a.logo); if (!l) return err('Invalid logo'); c.logo = l; return { ok: true };
    }
    case 'renameCompany': {
      const name = String(a.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 32);
      if (name.length < 2) return err('The name is too short');
      if (name === c.name) return err('That is already your name');
      if (s.companies.some(o => o.id !== cid && o.name.toLowerCase() === name.toLowerCase())) return err('Another company already has that name');
      if (c.renamedTurn != null && s.turn - c.renamedTurn < RENAME_EVERY) return err(`You can change the name again in ${RENAME_EVERY - (s.turn - c.renamedTurn)} months`);
      if (!canPay(RENAME_COST)) return err(`Not enough cash (need ${fmtMoney(RENAME_COST)})`);
      c.cash -= RENAME_COST; c.ledger.ads += RENAME_COST; // a rebranding campaign
      for (const p of Object.keys(c.brand) as (keyof typeof c.brand)[]) c.brand[p] = Math.round(c.brand[p] * RENAME_BRAND * 10) / 10; // customers have to learn the new name
      s.news.push({ turn: s.turn, kind: 'info', text: `${c.name} changes its name: from now on it trades as ${name}.` });
      if (c.logo) { const ls = toLayers(c.logo); for (const l of ls) if (l.kind === 'text' && l.text === initials(c.name)) l.text = initials(name); c.logo = { layers: ls }; } // initials follow the new name
      c.name = name; c.renamedTurn = s.turn; return { ok: true };
    }
    case 'lobby': {
      const city = s.cities[a.city]; const m = city?.mayor; if (!city || !m) return err('No such town hall');
      const goal = a.goal; if (!['taxes', 'invest', 'expand', 'infra'].includes(goal)) return err('Unknown request');
      const amt = Math.round(+a.amount); if (!Number.isFinite(amt) || amt < LOBBY_MIN) return err(`Lobbying starts at ${fmtMoney(LOBBY_MIN)}`);
      if ((c.lobbied ??= {})[city.id] === s.turn) return err(`You already lobbied ${city.name}'s town hall this month`);
      if (!canPay(amt)) return err(`Not enough cash (need ${fmtMoney(amt)})`);
      c.cash -= amt; c.lobbied[city.id] = s.turn; // like campaign donations, off the books
      const d = lobbyShift(amt, hq.city === city.id);
      if (goal === 'taxes') m.tax = Math.round(clamp(m.tax - d, -1, 1) * 100) / 100;
      if (goal === 'expand') m.expand = Math.round(clamp(m.expand + d, 0, 1) * 100) / 100;
      if (goal === 'infra') m.infra = Math.round(clamp(m.infra + d, 0, 1) * 100) / 100;
      if (goal === 'invest') {
        m.invest = Math.round(clamp(m.invest + d, 0, 1) * 100) / 100;
        const n: Partial<Record<BuildingType, number>> = {}; for (const b of Object.values(s.buildings)) if (b.owner === cid && b.city === city.id && b.type !== 'hq' && b.type !== 'mall') n[b.type] = (n[b.type] ?? 0) + 1;
        const top = (Object.entries(n) as [BuildingType, number][]).sort((x, y) => y[1] - x[1])[0]; if (top) m.sector = top[0];
        m.donors[cid] = (m.donors[cid] ?? 0) + amt; // the mayor favours you when he invests city money
      }
      const what = LOBBY_GOALS.find(g => g.key === goal)!.label.toLowerCase();
      if (rnd(s) < LOBBY_SCANDAL) { // the press finds out
        for (const p of Object.keys(c.brand) as (keyof typeof c.brand)[]) c.brand[p] = Math.round(c.brand[p] * 0.95 * 10) / 10;
        s.news.push({ turn: s.turn, kind: 'bad', tag: 'election', text: `Scandal in ${city.name}: ${c.name} paid ${fmtMoney(amt)} to the town hall to get Mayor ${m.name} to ${what}.` });
        c.news.push({ turn: s.turn, text: `The press found out about your lobbying in ${city.name}: your brands lose 5%.` });
        return { ok: true, info: 'scandal' };
      }
      c.news.push({ turn: s.turn, text: `You lobbied Mayor ${m.name} of ${city.name} (${fmtMoney(amt)}) to ${what}.` });
      return { ok: true };
    }
  }
  return err('Bad action');
}
export const hqName = BUILDINGS.hq.name;

// ---- the economy's tunable values follow the config (shared/config.ts): these constants are copied from it now and after every change
onConfig(() => {
  RENAME_COST = CFG.RENAME_COST; RENAME_EVERY = CFG.RENAME_EVERY; RENAME_BRAND = CFG.RENAME_BRAND; LOBBY_MIN = CFG.LOBBY_MIN; LOBBY_FULL = CFG.LOBBY_FULL; LOBBY_MAX_SHIFT = CFG.LOBBY_MAX_SHIFT; LOBBY_HOME = CFG.LOBBY_HOME; LOBBY_SCANDAL = CFG.LOBBY_SCANDAL; HQ_IMAGE = CFG.HQ_IMAGE;
});
