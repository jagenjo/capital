// Politics on the town hall panel: the mayor's profile and interests, the running election with polls, and campaign donations.
import { interestText, monthsToElection, MIN_DONATION, TERM } from '../../shared/politics.js';
import { buildTaxRate } from '../../shared/engine.js';
import type { City, Politician } from '../../shared/types.js';
import { h, money, toast } from './util.js';
import { S, act } from './state.js';
import { personImg } from './prodimg.js';
import { lobbyBox } from './hq.js';

const bar = (v: number, color = '#3f66a8') => h('span', { style: 'display:inline-block;width:70px;height:8px;background:#ccc6ad;border:1px solid #8b856c;vertical-align:middle' }, h('span', { style: `display:block;height:100%;width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%;background:${color}` }));
/** A candidate's interests, as short lines with a strength bar. */
export function interests(p: Politician): HTMLElement {
  return h('div', { class: 'col', style: 'gap:2px' }, interestText(p).map(i => h('div', { class: 'row small', style: 'gap:6px;flex-wrap:nowrap' }, bar(i.strength, i.key === 'taxes' ? (p.tax > 0 ? '#b33' : '#2a8a3a') : '#3f66a8'), h('span', { class: i.strength > 0.3 ? '' : 'muted' }, i.label))));
}
const donate = { amount: 25000 };
export function mayorPanel(c: City): HTMLElement {
  const v = S.view!; const m = c.mayor; if (!m) return h('div', null);
  const left = monthsToElection(c, v.turn); const el = c.election; const taxPct = Math.round((c.taxMod ?? 0) * 100);
  const profile = h('div', { class: 'panel col', style: 'gap:6px' }, h('div', { class: 'chartlabel' }, 'Mayor'),
    h('div', { class: 'row', style: 'gap:10px;flex-wrap:nowrap;align-items:flex-start' }, personImg(m.portrait, 56, 'border:2px solid #444;flex:none'),
      h('div', { class: 'col', style: 'gap:2px' }, h('b', null, m.name), h('span', { class: 'muted small' }, m.party + ' · ' + m.age + ' years · in office since turn ' + (c.mayorSince ?? 0)),
        h('span', { class: 'small' }, left === 0 ? 'Election this month' : 'Next election in ' + left + ' month' + (left === 1 ? '' : 's') + ' (every ' + TERM + ')'))),
    h('div', { class: 'chartlabel' }, 'Current interests'), interests(m),
    h('div', { class: 'note' }, 'Effect on ' + c.name + ': taxes ' + (taxPct > 0 ? '+' : '') + taxPct + '% (building tax now ' + (buildTaxRate(c) * 100).toFixed(1) + '%), infrastructure ' + Math.round(c.infra ?? 0) + '/100 (' + Math.round(25 * (c.infra ?? 0) / 100) + '% cheaper shipping at this end), growth ' + (m.expand > 0.3 ? 'boosted' : 'normal') + '.'));
  if (!el) return h('div', { class: 'col', style: 'gap:8px' }, profile, lobbyBox(c));
  return h('div', { class: 'col', style: 'gap:8px' }, profile, campaignBox(c), lobbyBox(c));
}
/** The running campaign of a city: candidates with polls and interests, and the buttons to fund each one. */
export function campaignBox(c: City): HTMLElement {
  const v = S.view!; const m = c.mayor!; const el = c.election; if (!el) return h('div', { class: 'muted' }, 'No campaign is running in ' + c.name + '.'); const left = monthsToElection(c, v.turn);
  const total = el.candidates.reduce((n, p) => n + p.funds, 0);
  const campaign = h('div', { class: 'panel col', style: 'gap:6px' }, h('div', { class: 'chartlabel' }, 'Election campaign · vote in ' + left + ' month' + (left === 1 ? '' : 's')),
    h('div', { class: 'note' }, 'Polls move with each candidate\'s popularity and campaign money. A candidate you fund owes you: if he wins you get a tax cut in ' + c.name + ' for 12 months (bigger for bigger donations). If he loses, the money is gone.'),
    ...el.candidates.map(p => { const mine = p.donors[v.me.id] ?? 0; const share = el.polls[p.id] ?? 0;
      return h('div', { class: 'col', style: 'gap:4px;border-top:1px solid #e3e3dc;padding-top:6px' },
        h('div', { class: 'row', style: 'gap:8px;flex-wrap:nowrap' }, personImg(p.portrait, 40, 'border:2px solid #444;flex:none'),
          h('div', { class: 'grow' }, h('b', null, p.name), p.id === m.id ? h('span', { class: 'muted small' }, ' (incumbent)') : null, h('div', { class: 'muted small' }, p.party + ' · ' + p.age)),
          left > 0 ? h('button', { class: 'mini primary', style: 'flex:none', title: 'Give the donation below to ' + p.name, onclick: async () => { const r = await act({ type: 'donate', city: c.id, candidate: p.id, amount: donate.amount }); if (r) toast('Donated ' + money(donate.amount) + ' to ' + p.name, 'ok'); } }, 'Fund campaign') : null,
          h('div', { class: 'col', style: 'align-items:flex-end;gap:2px' }, h('b', { style: 'font-size:16px' }, share + '%'), bar(share / 100, '#8a5fb5'))),
        interests(p),
        h('div', { class: 'row small', style: 'gap:8px' }, h('span', { class: 'muted' }, 'Campaign funds ' + money(p.funds) + (total ? ' (' + Math.round(p.funds / total * 100) + '%)' : '')), mine ? h('span', { class: 'good' }, 'you gave ' + money(mine)) : null),
        ); }),
    left > 0 ? h('div', { class: 'row', style: 'gap:6px' }, h('span', null, 'Donation'), h('input', { type: 'number', min: MIN_DONATION, step: 5000, value: donate.amount, style: 'width:110px', oninput: (e: Event) => { donate.amount = +(e.target as HTMLInputElement).value || 0; } }), h('span', { class: 'muted small' }, 'minimum ' + money(MIN_DONATION))) : null);
  return campaign;
}
