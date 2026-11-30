// The buildings of the game's institutions on the map: banks, newspapers, radio and TV stations, and the stock exchange.
import { LENDERS, MEDIA } from '../../shared/data.js';
import { h, money, money2 } from './util.js';
import { S } from './state.js';

const go = (tab: string) => { S.tab = tab; S.render(); };
export function institutionPanel(idx: number): HTMLElement | null {
  const v = S.view!; const inst = S.world?.inst?.[idx]; if (!inst) return null; const city = v.cities[v.cities.length ? nearest(idx) : 0];
  if (inst.kind === 'bank') {
    const l = LENDERS.find(x => x.id === inst.id); if (!l) return null; const mine = (v.me.loans ?? []).filter(x => x.lender === l.id);
    return h('div', { class: 'cfg scroll col', style: 'gap:8px' }, h('h2', null, '🏦 ' + l.name), h('div', { class: 'muted small' }, 'Bank · ' + city.name),
      h('div', null, l.blurb),
      h('div', { class: 'kv2', style: 'grid-template-columns:auto 1fr' }, h('label', null, 'Interest'), h('div', null, (l.rate * 100).toFixed(2) + '% a month' + (l.securedRate < l.rate ? ' (' + (l.securedRate * 100).toFixed(2) + '% secured)' : '')),
        h('label', null, 'Terms'), h('div', null, l.terms.join(', ') + ' months'), h('label', null, 'Repayment'), h('div', null, l.type === 'bullet' ? 'interest only, everything back at the end' : 'instalments'),
        h('label', null, 'Collateral'), h('div', null, ({ none: 'none asked', optional: 'optional (cheaper with it)', required: 'required' } as Record<string, string>)[l.collateral] ?? l.collateral),
        h('label', null, 'Your loans here'), h('div', null, mine.length ? mine.length + ' · ' + money(mine.reduce((n, x) => n + x.principal, 0)) : 'none')),
      h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => go('finance') }, 'Open Finance to borrow')));
  }
  if (inst.kind === 'media') {
    const m = MEDIA.find(x => x.id === inst.id); if (!m) return null; const used = v.mediaUsed[m.id] ?? 0; const mine = v.adContracts.filter(x => x.media === m.id);
    return h('div', { class: 'cfg scroll col', style: 'gap:8px' }, h('h2', null, (m.kind === 'tv' ? '📺 ' : m.kind === 'radio' ? '📻 ' : '📰 ') + m.name), h('div', { class: 'muted small' }, ({ newspaper: 'Newspaper', radio: 'Radio station', tv: 'TV station' } as Record<string, string>)[m.kind] + ' · ' + city.name),
      h('div', null, m.blurb),
      h('div', { class: 'kv2', style: 'grid-template-columns:auto 1fr' }, h('label', null, 'Fee'), h('div', null, money(m.fee) + ' a month'), h('label', null, 'Brand power'), h('div', null, '×' + m.lev),
        h('label', null, 'Advertising slots'), h('div', { class: m.slots - used > 0 ? '' : 'bad' }, (m.slots - used) + ' of ' + m.slots + ' free'), h('label', null, 'Your campaigns'), h('div', null, mine.length ? mine.map(x => x.product + ' (' + (x.end - v.turn) + ' mo)').join(', ') : 'none')),
      h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => go('marketing') }, 'Open Advertising')));
  }
  const cs = [...v.companies].filter(c => !c.bankrupt).sort((a, b) => b.price * b.shares - a.price * a.shares).slice(0, 6);
  return h('div', { class: 'cfg scroll col', style: 'gap:8px' }, h('h2', null, '📈 Stock exchange'), h('div', { class: 'muted small' }, city.name),
    h('div', null, 'Every company has 1,000,000 shares and trades here. Prices follow net worth and profits.'),
    h('table', null, h('thead', null, h('tr', null, h('th', null, 'Company'), h('th', { class: 'num' }, 'Share'), h('th', { class: 'num' }, 'Market cap'))), h('tbody', null, cs.map(c => h('tr', null, h('td', null, c.name), h('td', { class: 'num' }, money2(c.price)), h('td', { class: 'num' }, money(c.price * c.shares)))))),
    h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => go('stocks') }, 'Open the Stock market')));
}
function nearest(idx: number): number { const v = S.view!, w = S.world!; const x = (idx % w.w + 0.5) * 2.5, y = (Math.floor(idx / w.w) + 0.5) * 2.5; let best = 0, bd = 1e9; v.cities.forEach((c, i) => { const d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = i; } }); return best; }
