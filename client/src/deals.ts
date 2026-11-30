// Selling knowledge (tech, research, found deposits) and facilities to other companies: the offer form and the deals on the Desk.
import { PRODUCTS, PRODUCT_LIST, PROSPECT_KINDS, type ProductId } from '../../shared/data.js';
import { isUnlocked } from '../../shared/engine.js';
import { techValue, unlockValue, depositValue, facilityValue } from '../../shared/deals.js';
import type { Deal } from '../../shared/types.js';
import { h, money, toast } from './util.js';
import { S, act, companyOf } from './state.js';
import { goodsPick } from './goodspicker.js';

const KINDS: [Deal['kind'], string][] = [['tech', 'Technology know-how'], ['unlock', 'Hi-tech research'], ['deposit', 'A deposit I found'], ['facility', 'A facility']];
const f = { kind: 'tech' as Deal['kind'], ref: '', price: 0, to: '' };

/** Items of this kind that the player could sell, with a suggested price for each. */
function items(kind: Deal['kind']): { ref: string; label: string; est: number }[] {
  const v = S.view!; const me = v.me;
  if (kind === 'tech') return PRODUCT_LIST.filter(p => me.tech[p.id] > 18 && isUnlocked(me, p.id)).sort((a, b) => me.tech[b.id] - me.tech[a.id]).map(p => ({ ref: p.id, label: p.name + ' (level ' + Math.round(me.tech[p.id]) + ')', est: techValue(me.tech[p.id], 15) }));
  if (kind === 'unlock') return PRODUCT_LIST.filter(p => p.research && isUnlocked(me, p.id)).map(p => ({ ref: p.id, label: p.name, est: unlockValue(p.id) }));
  if (kind === 'deposit') return v.deposits.map(d => ({ ref: String(d.id), label: (PROSPECT_KINDS[d.kind] ?? 'Deposit') + ' · ' + d.tiles.length + ' tiles', est: depositValue(d.tiles.length) }));
  return v.buildings.filter(b => !b.mall && b.type !== 'mall').map(b => ({ ref: b.id, label: b.name + (b.product && b.type !== 'store' ? ' · ' + PRODUCTS[b.product].name : '') + (b.building ? ' (under construction)' : ''), est: facilityValue(b) }));
}

/** The "sell something to this company" form, shown on a competitor's card. */
export function dealForm(to: string): HTMLElement {
  if (f.to !== to) { f.to = to; f.ref = ''; f.price = 0; }
  const list = items(f.kind); if (!list.some(i => i.ref === f.ref)) { f.ref = list[0]?.ref ?? ''; f.price = list[0]?.est ?? 0; }
  const pick = (ref: string) => { f.ref = ref; f.price = list.find(i => i.ref === ref)?.est ?? 0; S.render(); };
  const kindSel = h('select', { onchange: (e: Event) => { f.kind = (e.target as HTMLSelectElement).value as Deal['kind']; f.ref = ''; S.render(); } }, KINDS.map(([k, n]) => h('option', { value: k, selected: k === f.kind }, n)));
  const itemSel = !list.length ? h('span', { class: 'muted' }, f.kind === 'deposit' ? 'You have not found any deposit yet: set an R&D lab to prospect.' : f.kind === 'facility' ? 'You have no facility to sell.' : 'Nothing to sell here yet.')
    : f.kind === 'tech' || f.kind === 'unlock' ? (() => { const g = goodsPick(list.map(i => i.ref as ProductId), f.ref as ProductId, { label: p => f.kind === 'tech' ? '(level ' + Math.round(v0().tech[p]) + ')' : '' }); g.addEventListener('change', () => pick(g.value)); return g; })()
    : h('select', { onchange: (e: Event) => pick((e.target as HTMLSelectElement).value) }, list.map(i => h('option', { value: i.ref, selected: i.ref === f.ref }, i.label)));
  const price = h('input', { type: 'number', min: 0, step: 1000, value: f.price, style: 'width:120px', oninput: (e: Event) => { f.price = +(e.target as HTMLInputElement).value || 0; } }) as HTMLInputElement;
  const send = async () => { const r = await act({ type: 'proposeDeal', to, kind: f.kind, ref: f.ref, price: f.price }); if (r) toast('Offer sent: they answer when the month is played (a player on their Desk).', 'ok'); };
  return h('div', { class: 'panel col', style: 'gap:6px' }, h('h2', null, 'Sell to ' + (companyOf(to)?.name ?? 'them')),
    h('div', { class: 'note' }, 'Sell what you know or own: technology, hi-tech research, a deposit you found (only you can see it until then) or a whole facility with its land, staff and stock. The buyer pays the price at once if they accept.'),
    h('div', { class: 'kv2', style: 'grid-template-columns:auto 1fr' }, h('label', null, 'What'), kindSel, h('label', null, 'Item'), itemSel,
      h('label', null, 'Price'), h('div', { class: 'row', style: 'gap:6px' }, price, list.length ? h('span', { class: 'muted small' }, 'suggested ' + money(list.find(i => i.ref === f.ref)?.est ?? 0)) : null)),
    h('div', { class: 'row' }, h('button', { class: 'primary', disabled: !list.length, onclick: send }, 'Send offer')));
}
const v0 = () => S.view!.me;

const who = (id: string) => companyOf(id)?.name ?? '?';
/** Desk panel: offers made to you (accept or decline), your open offers, and the recent deals. */
export function dealsPanel(): HTMLElement {
  const v = S.view!; const ds = v.deals ?? [];
  const incoming = ds.filter(d => d.status === 'offer' && d.buyer === v.me.id), outgoing = ds.filter(d => d.status === 'offer' && d.seller === v.me.id);
  const past = ds.filter(d => d.status !== 'offer').sort((a, b) => (b.ended ?? 0) - (a.ended ?? 0)).slice(0, 8);
  const answer = (d: Deal, accept: boolean) => async () => { const r = await act({ type: 'answerDeal', id: d.id, accept }); if (r && accept) toast('Deal done', 'ok'); };
  const NAME: Record<Deal['status'], string> = { offer: 'open', done: 'sold', declined: 'declined', cancelled: 'cancelled' };
  return h('div', { class: 'panel col' }, h('h2', null, 'Deals: knowledge and facilities'),
    h('div', { class: 'note' }, 'Offers to sell technology, research, found deposits and facilities. Make an offer from the Competitors tab; answer the ones you receive here.'),
    incoming.length ? h('div', { class: 'col', style: 'gap:6px' }, incoming.map(d => h('div', { class: 'row', style: 'border-top:1px solid #e3e3dc;padding-top:6px;gap:8px' },
      h('div', { class: 'grow' }, h('b', null, who(d.seller)), ' offers you ', h('b', null, d.label), ' for ', h('b', null, money(d.price))),
      h('button', { class: 'primary', onclick: answer(d, true) }, 'Buy for ' + money(d.price)), h('button', { onclick: answer(d, false) }, 'Decline')))) : h('div', { class: 'muted' }, 'No offers to you.'),
    outgoing.length ? h('div', { class: 'col', style: 'gap:4px' }, h('h3', null, 'Your open offers'), outgoing.map(d => h('div', { class: 'row', style: 'gap:8px' },
      h('div', { class: 'grow' }, d.label, ' → ', h('b', null, who(d.buyer)), ' · ', money(d.price)), h('button', { class: 'mini', onclick: () => act({ type: 'cancelDeal', id: d.id }) }, 'Withdraw')))) : null,
    past.length ? h('div', { class: 'col', style: 'gap:2px' }, h('h3', null, 'Recent'), past.map(d => h('div', { class: 'small' + (d.status === 'done' ? '' : ' muted') },
      (d.seller === v.me.id ? 'Sold to ' + who(d.buyer) : 'Bought from ' + who(d.seller)) + ': ' + d.label + ' · ' + money(d.price) + ' · ' + NAME[d.status]))) : null);
}
