// Selling knowledge (tech levels, hi-tech research, deposits you found) and facilities to other companies.
// The seller proposes a price; the buyer accepts (a player on the Desk, an AI when the month is played) and pays at once.
import { PRODUCTS, BUILDINGS, PROSPECT_KINDS, type ProductId } from './data.js';
import type { GameState, Company, Building, Action, Deal } from './types.js';
import { isUnlocked, canResearch, overdraftLimit, fmtMoney, lotKey } from './engine.js';
import { addFriend } from './desk.js';
import { CFG, onConfig } from './config.js';

type Res = { ok: true; info?: string } | { error: string };
const err = (e: string): Res => ({ error: e });
const company = (s: GameState, id: string) => s.companies.find(c => c.id === id);
const say = (c: Company | undefined, s: GameState, text: string) => { c?.news.push({ turn: s.turn, text }); };
let DEAL_HISTORY = CFG.DEAL_HISTORY, OFFER_LIFE = CFG.OFFER_LIFE; // months a finished deal stays on file; months an unanswered offer lives

// ---- what things are worth (suggested prices, and what the AI will pay at most)
export let TECH_POINT_VALUE = CFG.TECH_POINT_VALUE, RESEARCH_POINT_VALUE = CFG.RESEARCH_POINT_VALUE, DEPOSIT_TILE_VALUE = CFG.DEPOSIT_TILE_VALUE, FACILITY_VALUE = CFG.FACILITY_VALUE;
export const techValue = (mine: number, theirs: number) => Math.round(Math.max(0, mine - theirs) * TECH_POINT_VALUE / 100) * 100;
export const unlockValue = (p: ProductId) => Math.round((PRODUCTS[p].research ?? 0) * RESEARCH_POINT_VALUE / 1000) * 1000;
export const depositValue = (tiles: number) => tiles * DEPOSIT_TILE_VALUE;
export const facilityValue = (b: { invested: number; condition: number }) => Math.round(b.invested * (0.4 + 0.6 * b.condition / 100) * FACILITY_VALUE / 1000) * 1000;

const dealLabel = (s: GameState, kind: Deal['kind'], ref: string, seller: Company): string => {
  if (kind === 'tech') return `Know-how: ${PRODUCTS[ref as ProductId].name} technology (level ${Math.round(seller.tech[ref as ProductId])})`;
  if (kind === 'unlock') return `Research: the right to manufacture ${PRODUCTS[ref as ProductId].name}`;
  if (kind === 'deposit') { const d = s.deposits?.find(x => String(x.id) === ref); return `Survey: ${PROSPECT_KINDS[d?.kind ?? '']?.toLowerCase() ?? 'resource'} deposit (${d?.tiles.length ?? 0} tiles)`; }
  const b = s.buildings[ref]; return `Facility: ${b?.name ?? '?'}`;
};
/** Why this deal cannot be made (null = fine), from the seller and buyer as they are now. */
function issue(s: GameState, kind: Deal['kind'], ref: string, seller: Company, buyer: Company): string | null {
  if (kind === 'tech') { const p = PRODUCTS[ref as ProductId]; if (!p) return 'Unknown product'; if (seller.tech[p.id] <= buyer.tech[p.id] + 1) return `${buyer.name} already knows as much about ${p.name} as you`; return null; }
  if (kind === 'unlock') { const p = PRODUCTS[ref as ProductId]; if (!p?.research) return 'Only hi-tech products can be sold as research'; if (!isUnlocked(seller, p.id)) return 'You have not developed that yet'; if (isUnlocked(buyer, p.id)) return `${buyer.name} can already make it`; if (!canResearch(buyer, p.id)) return `${buyer.name} first needs ${PRODUCTS[p.after!].name}`; return null; }
  if (kind === 'deposit') { const d = s.deposits?.find(x => String(x.id) === ref); if (!d || !d.seen.includes(seller.id)) return 'You have not found that deposit'; if (d.seen.includes(buyer.id)) return `${buyer.name} already knows it`; return null; }
  const b = s.buildings[ref]; if (!b || b.owner !== seller.id) return 'Not your facility'; if (b.mall || b.type === 'mall') return 'Mall units are leased, not sold'; if (b.type === 'hq' && Object.values(s.buildings).some(o => o.owner === buyer.id && o.type === 'hq')) return `${buyer.name} already has a company HQ`; return null;
}
/** Carry out an accepted deal: the goods change hands and the buyer pays. */
function execute(s: GameState, d: Deal, seller: Company, buyer: Company) {
  buyer.cash -= d.price; seller.cash += d.price;
  if (d.kind === 'tech') buyer.tech[d.ref as ProductId] = Math.max(buyer.tech[d.ref as ProductId], seller.tech[d.ref as ProductId]);
  else if (d.kind === 'unlock') { buyer.research ??= {}; buyer.research[d.ref as ProductId] = PRODUCTS[d.ref as ProductId].research!; }
  else if (d.kind === 'deposit') s.deposits?.find(x => String(x.id) === d.ref)?.seen.push(buyer.id);
  else {
    const b = s.buildings[d.ref]; b.owner = buyer.id;
    for (const idx of [b.idx, ...(b.expand ?? [])]) { const lot = s.lots[lotKey(idx)]; if (lot) lot.owner = buyer.id; }
    for (const p of seller.staff ?? []) if (p.assigned === b.id) p.assigned = null; // the seller's manager stays with the seller
    for (const k of s.contracts ?? []) if (k.status === 'active' && (k.from === b.id || k.dest === b.id)) { k.status = 'broken'; k.ended = s.turn; k.brokenBy = seller.id; } // supply contracts do not pass to the new owner
    s.orders = (s.orders ?? []).filter(o => !(o.company === seller.id && (o.action as { id?: string }).id === b.id));
  }
  d.status = 'done'; d.ended = s.turn;
  say(seller, s, `You sold "${d.label}" to ${buyer.name} for ${fmtMoney(d.price)}.`); say(buyer, s, `You bought "${d.label}" from ${seller.name} for ${fmtMoney(d.price)}.`);
  if (d.kind === 'facility') s.news.push({ turn: s.turn, kind: 'info', text: `${seller.name} sold ${s.buildings[d.ref].name} to ${buyer.name}.` });
  addFriend(buyer, seller.id, 2);
}

export function dealAction(s: GameState, cid: string, a: Action): Res {
  const c = company(s, cid)!; const deals = (s.deals ??= []);
  if (a.type === 'proposeDeal') {
    const to = company(s, a.to); if (!to || to.bankrupt || to.id === cid) return err('Choose another company');
    const price = Math.round(+a.price); if (!Number.isFinite(price) || price < 0 || price > 1e10) return err('Bad price');
    if (!['tech', 'unlock', 'deposit', 'facility'].includes(a.kind)) return err('Unknown kind of deal');
    const why = issue(s, a.kind, String(a.ref), c, to); if (why) return err(why);
    if (deals.some(d => d.status === 'offer' && d.seller === cid && d.kind === a.kind && d.ref === String(a.ref) && d.buyer === to.id)) return err('You already made this offer');
    const d: Deal = { id: 'd' + s.nextId++, seller: cid, buyer: to.id, kind: a.kind, ref: String(a.ref), label: dealLabel(s, a.kind, String(a.ref), c), price, turn: s.turn, status: 'offer' };
    deals.push(d); say(to, s, `${c.name} offers you "${d.label}" for ${fmtMoney(price)} (see the Desk).`); return { ok: true, info: d.id };
  }
  const d = deals.find(x => x.id === (a as { id: string }).id); if (!d) return err('No such deal');
  if (a.type === 'cancelDeal') { if (d.seller !== cid || d.status !== 'offer') return err('Not your open offer'); d.status = 'cancelled'; d.ended = s.turn; return { ok: true }; }
  if (a.type === 'answerDeal') {
    if (d.buyer !== cid || d.status !== 'offer') return err('Not an offer to you');
    const seller = company(s, d.seller)!;
    if (!a.accept) { d.status = 'declined'; d.ended = s.turn; say(seller, s, `${c.name} turned down your offer of "${d.label}".`); return { ok: true }; }
    const why = issue(s, d.kind, d.ref, seller, c); if (why) return err(why);
    if (c.cash - d.price < -overdraftLimit(s, c)) return err(`Not enough cash (need ${fmtMoney(d.price)})`);
    execute(s, d, seller, c); return { ok: true };
  }
  return err('Bad action');
}

/** What an AI buyer is willing to pay for a deal at most (0 = not interested). */
function aiWorth(s: GameState, d: Deal, ai: Company, seller: Company): number {
  if (d.kind === 'tech') return techValue(seller.tech[d.ref as ProductId], ai.tech[d.ref as ProductId]) * (ai.aiFocus === d.ref ? 1.3 : 0.6);
  if (d.kind === 'unlock') return unlockValue(d.ref as ProductId) * 0.7;
  if (d.kind === 'deposit') { const dep = s.deposits?.find(x => String(x.id) === d.ref); return dep ? depositValue(dep.tiles.length) * 0.5 : 0; }
  const b = s.buildings[d.ref]; if (!b || b.type === 'rd') return b ? facilityValue(b) * 0.8 : 0;
  return facilityValue(b) * (BUILDINGS[b.type] ? 1 : 0.5);
}
/** Once a month: AI companies answer the offers made to them (they accept when the price is under what it is worth to them and they can pay), and old deals are forgotten. */
export function aiAnswerDeals(s: GameState) {
  s.deals = (s.deals ?? []).filter(d => d.status === 'offer' || s.turn - (d.ended ?? s.turn) <= DEAL_HISTORY);
  for (const d of s.deals) {
    if (d.status !== 'offer') continue;
    const seller = company(s, d.seller), buyer = company(s, d.buyer);
    if (!seller || !buyer || seller.bankrupt || buyer.bankrupt) { d.status = 'cancelled'; d.ended = s.turn; continue; }
    if (issue(s, d.kind, d.ref, seller, buyer)) { d.status = 'cancelled'; d.ended = s.turn; continue; } // no longer possible
    if (!buyer.isAI) { if (s.turn - d.turn >= OFFER_LIFE) { d.status = 'cancelled'; d.ended = s.turn; say(seller, s, `Your offer of "${d.label}" to ${buyer.name} expired.`); } continue; }
    const worth = aiWorth(s, d, buyer, seller) * (1 + addFriendBonus(buyer, seller.id)); const afford = buyer.cash - d.price > 400_000;
    if (afford && d.price <= worth) execute(s, d, seller, buyer);
    else { d.status = 'declined'; d.ended = s.turn; say(seller, s, `${buyer.name} turned down your offer of "${d.label}" (${afford ? 'the price is too high for them' : 'they cannot pay for it'}).`); }
  }
}
/** Friends pay up to 15% more, enemies 15% less. */
const addFriendBonus = (ai: Company, other: string) => (ai.friend?.[other] ?? 0) / 100 * 0.15;

// ---- the economy's tunable values follow the config (shared/config.ts): these constants are copied from it now and after every change
onConfig(() => {
  DEAL_HISTORY = CFG.DEAL_HISTORY; OFFER_LIFE = CFG.OFFER_LIFE; TECH_POINT_VALUE = CFG.TECH_POINT_VALUE; RESEARCH_POINT_VALUE = CFG.RESEARCH_POINT_VALUE; DEPOSIT_TILE_VALUE = CFG.DEPOSIT_TILE_VALUE; FACILITY_VALUE = CFG.FACILITY_VALUE;
});
