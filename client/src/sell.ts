// Selling a facility: to the market at once (it is then listed in Real estate), or as an offer to one company.
import { ask } from './dialog.js';
import { facilityValue } from '../../shared/deals.js';
import type { Building } from '../../shared/types.js';
import { lotPrice } from '../../shared/engine.js';
import { h, money, toast } from './util.js';
import { S, act } from './state.js';
import { tileCtx } from './worldmap.js';

/** What the market pays right now: 80% of the asking price (land + 50% of what was invested), without the expansion tiles. */
export function sellEstimate(b: Building): number {
  const v = S.view!; const land = v.lots[String(b.idx)] ? lotPrice(tileCtx(), b.idx) : 0;
  const extra = 0; return Math.round((land + Math.round(b.invested * 0.5 / 100) * 100 + extra) * 0.8 / 100) * 100;
}
export function openSell(b: Building) {
  const v = S.view!; const close = () => ov.remove();
  const others = v.companies.filter(c => c.id !== v.me.id && !c.bankrupt);
  const to = h('select', null, others.map(c => h('option', { value: c.id }, c.name + (c.isAI ? ' (AI)' : '')))) as HTMLSelectElement;
  const est = facilityValue(b); const price = h('input', { type: 'number', min: 0, step: 1000, value: est, style: 'width:130px' }) as HTMLInputElement;
  const now = sellEstimate(b);
  const ov = h('div', { class: 'modal', onclick: (e: Event) => { if (e.target === ov) close(); } },
    h('div', { class: 'panel col', style: 'max-width:520px;gap:10px' }, h('h2', null, 'Sell ' + b.name),
      h('div', { class: 'note' }, 'Invested ' + money(b.invested) + ' · condition ' + Math.round(b.condition) + '%. Selling moves the facility (with its land, staff and stock) to its new owner.'),
      h('div', { class: 'panel col', style: 'gap:6px' }, h('b', null, 'Sell to the market now'),
        h('div', { class: 'small' }, 'You are paid about ' + money(now) + ' at once. The facility, its stock and your land are then listed in Real estate for other companies; your supply contracts on it end.'),
        h('div', { class: 'row' }, h('button', { class: 'primary', onclick: async () => { if (!await ask({ title: 'Sell ' + b.name + '?', text: 'It goes to the market: you are paid about ' + money(now) + ' at once.', ok: 'Sell', danger: true })) return; const r = await act({ type: 'sellFacility', id: b.id }); if (r) { toast('Sold for ' + money(+r), 'ok'); S.sel = null; S.buildingId = null; close(); S.render(); } } }, 'Sell now for ' + money(now)))),
      h('div', { class: 'panel col', style: 'gap:6px' }, h('b', null, 'Offer it to a company'),
        h('div', { class: 'small' }, 'Name your price. A player answers on their Desk; an AI answers when the month is played. You keep running the facility until they accept.'),
        h('div', { class: 'row', style: 'gap:6px' }, to, h('span', null, 'for'), price, h('span', { class: 'muted small' }, 'suggested ' + money(est))),
        h('div', { class: 'row' }, h('button', { class: 'primary', disabled: !others.length, onclick: async () => { const r = await act({ type: 'proposeDeal', to: to.value, kind: 'facility', ref: b.id, price: +price.value }); if (r) { toast('Offer sent', 'ok'); close(); } } }, 'Send offer'))),
      h('div', { class: 'row' }, h('button', { onclick: close }, 'Cancel'))));
  document.body.appendChild(ov);
}
