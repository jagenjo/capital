// Panel shown when a new month starts, in the middle of the screen: last month's books next to this month's, with what went up and what went down.
import { h, money, cls } from './util.js';
import { icon } from './icons.js';
import { S } from './state.js';
import type { View, Ledger } from '../../shared/types.js';

/** The lines of the books as shown: earnings positive, costs negative (so a bigger number is always better for the profit). */
function lines(L: Ledger | undefined) {
  if (!L) return null;
  const ops = L.purchases + L.transport + L.wages + L.maint, other = L.ads + L.interest + L.tax;
  return { earnings: L.revenue, ops: -ops, purchases: -L.purchases, transport: -L.transport, wages: -L.wages, maint: -L.maint, other: -other, ads: -L.ads, interest: -L.interest, tax: -L.tax, profit: L.profit };
}
export function showTurnSummary(v: View) {
  document.getElementById('turnpanel')?.remove();
  const L = v.me.ledger; if (!L) return;
  const now = lines(L)!, prev = lines(v.me.prevLedger); const hist = v.me.history;
  const cashNow = v.me.cash, cashPrev = hist.length >= 2 ? hist[hist.length - 2].cash : null; // the balance at the end of the previous month
  type K = keyof NonNullable<typeof now>;
  /** A cell with the change: ▲ / ▼ for the direction, green when it helps the profit and red when it hurts. */
  const change = (a: number | null, b: number) => { if (a == null || Math.abs(b - a) < 1) return h('td', { class: 'num muted' }, a == null ? '' : '–'); const d = b - a;
    return h('td', { class: 'num ' + (d > 0 ? 'good' : 'bad'), title: money(a) + ' → ' + money(b) }, (d > 0 ? '▲ ' : '▼ ') + money(Math.abs(d))); };
  const row = (label: string, k: K, o: { sub?: boolean; tot?: boolean } = {}) => { const b = now[k], a = prev ? prev[k] : null;
    return h('tr', { class: (o.sub ? 'sub ' : '') + (o.tot ? 'tot' : '') }, h('td', null, label), h('td', { class: 'num muted' }, a == null ? '–' : money(a)), h('td', { class: 'num ' + (o.sub ? '' : cls(b)) }, money(b)), change(a, b)); };
  const el = h('div', { id: 'turnpanel', class: 'turnpanel' },
    h('div', { class: 'row' }, h('b', { class: 'grow', style: 'font-size:14px' }, icon('finance'), v.date + ' — month closed'), h('button', { class: 'mini', title: 'Close', onclick: () => el.remove() }, '✕')),
    h('table', null,
      h('thead', null, h('tr', null, h('th', null, ''), h('th', { class: 'num' }, 'Last month'), h('th', { class: 'num' }, 'This month'), h('th', { class: 'num' }, 'Change'))),
      h('tbody', null,
        row('Earnings', 'earnings'),
        row('Operating costs', 'ops'),
        row('Purchases', 'purchases', { sub: true }), row('Transport', 'transport', { sub: true }), row('Wages & salaries', 'wages', { sub: true }), row('Maintenance & rent', 'maint', { sub: true }),
        row('Other expenditure', 'other'),
        row('Advertising', 'ads', { sub: true }), row('Interest', 'interest', { sub: true }), row('Tax', 'tax', { sub: true }),
        row('Profit after tax', 'profit', { tot: true }),
        h('tr', { class: 'tot' }, h('td', null, 'Cash balance'), h('td', { class: 'num muted' }, cashPrev == null ? '–' : money(cashPrev)), h('td', { class: 'num ' + cls(cashNow) }, money(cashNow)), change(cashPrev, cashNow)))),
    h('div', { class: 'row', style: 'justify-content:space-between;margin-top:6px' }, h('span', { class: 'muted small' }, 'Green: it helped the profit · red: it hurt it'),
      h('span', { class: 'row', style: 'gap:4px' }, h('button', { class: 'mini', onclick: () => { S.tab = 'analytics'; el.remove(); S.render(); } }, 'What changed'), h('button', { class: 'mini', onclick: () => { S.tab = 'finance'; el.remove(); S.render(); } }, 'Details'))));
  document.body.append(el);
}
