// Analytics: where last month's money came from and where it went, as pie charts.
import { buildingResult } from '../../shared/engine.js';
import { PRODUCTS } from '../../shared/data.js';
import { changesPanel } from './changes.js';
import { h, money, num, cls, crisp } from './util.js';
import { defOf } from '../../shared/data.js';
import { S } from './state.js';

type Slice = { label: string; value: number; color?: string };
const COLORS = ['#4a7fc0', '#c0504d', '#9cba4a', '#d98c00', '#8a5fb5', '#3f8f4f', '#2c8f9c', '#b0508c', '#8d7b6a', '#e0c040', '#5b6770'];
const mode = { exp: 'category', inc: 'product' };
const fsort = { key: 'result', dir: -1 }; // sort of the per-facility table

const col = (s: Slice, i: number) => s.color ?? COLORS[i % COLORS.length], isWhite = (s: Slice) => /^#f{3}(f{3})?$/i.test(s.color ?? '');
/** Pie chart with a legend. A slice may bring its own colour (e.g. a company's); white slices get an outline. */
export function pie(slices: Slice[], fmt: (n: number) => string = money, size = 240): HTMLElement {
  const data = slices.filter(s => s.value > 0.5).sort((a, b) => b.value - a.value);
  const total = data.reduce((n, s) => n + s.value, 0);
  const top = data.slice(0, 10), rest = data.slice(10).reduce((n, s) => n + s.value, 0); if (rest > 0) top.push({ label: 'Other', value: rest, color: top.some(x => x.color) ? '#bbb' : undefined });
  const wrap = h('div', { class: 'pie' });
  if (!total) { wrap.append(h('div', { class: 'muted' }, 'Nothing to show yet: play a turn.')); return wrap; }
  const cv = crisp(h('canvas'), size, size); const g = cv.getContext('2d')!;
  let a = -Math.PI / 2;
  top.forEach((s, i) => { const da = s.value / total * Math.PI * 2; g.beginPath(); if (top.length > 1) g.moveTo(size / 2, size / 2); g.arc(size / 2, size / 2, size / 2 - 8, a, a + da); g.closePath(); /* a lone slice is a full disc: no seam from the centre */ g.fillStyle = col(s, i); g.fill(); g.strokeStyle = isWhite(s) ? '#999' : '#f4f1e6'; g.lineWidth = isWhite(s) ? 1 : 2; g.stroke(); a += da; });
  const legend = h('table', { class: 'pielegend' }, top.map((s, i) => h('tr', null, h('td', null, h('span', { class: 'tag', style: 'background:' + col(s, i) + (isWhite(s) ? ';box-shadow:inset 0 0 0 1px #999' : '') })), h('td', null, s.label), h('td', { class: 'num' }, fmt(s.value)), h('td', { class: 'num muted' }, (s.value / total * 100).toFixed(1) + '%'))),
    h('tr', null, h('td'), h('td', null, h('b', null, 'Total')), h('td', { class: 'num' }, h('b', null, fmt(total))), h('td')));
  wrap.append(cv, legend); return wrap;
}
const picker = (key: 'exp' | 'inc', opts: [string, string][]) => h('div', { class: 'row', style: 'gap:4px;margin-bottom:6px' }, opts.map(([k, label]) => h('button', { class: 'mini' + (mode[key] === k ? ' primary' : ''), onclick: () => { mode[key] = k; S.render(); } }, label)));

export function analyticsScreen(): HTMLElement {
  const v = S.view!; const L = v.me.ledger; const bs = v.buildings;
  const spend = (b: typeof bs[number]) => b.report.purchases + b.report.wages + b.report.maint;
  // ---- expenses
  let exp: Slice[];
  if (mode.exp === 'building') {
    exp = bs.map(b => ({ label: b.name, value: spend(b) }));
    exp.push({ label: 'Company-wide (staff, ads, interest, tax)', value: Math.max(0, L.ads + L.interest + L.tax + L.wages + L.maint + L.purchases + L.transport - bs.reduce((n, b) => n + spend(b), 0)) });
  } else exp = [{ label: 'Purchases', value: L.purchases }, { label: 'Transport', value: L.transport }, { label: 'Wages & salaries', value: L.wages }, { label: 'Maintenance & rent', value: L.maint }, { label: 'Advertising', value: L.ads }, { label: 'Interest', value: L.interest }, { label: 'Tax', value: L.tax }];
  // ---- incomes
  const byProduct = new Map<string, number>(); const add = (k: string, x: number) => byProduct.set(k, (byProduct.get(k) ?? 0) + x);
  const bRev = (b: typeof bs[number]) => b.type === 'store' ? b.slots.reduce((n, s) => n + s.revenue, 0) : b.report.revenue;
  for (const b of bs) {
    if (b.type === 'store') for (const sl of b.slots) { if (sl.product) add(PRODUCTS[sl.product].name, sl.revenue); }
    else if (b.type === 'mall') add('Mall rents', b.report.revenue);
    else if (b.product) add(PRODUCTS[b.product].name, b.report.revenue);
  }
  let inc: Slice[];
  if (mode.inc === 'building') inc = bs.map(b => ({ label: b.name, value: bRev(b) }));
  else if (mode.inc === 'city') { const m = new Map<string, number>(); for (const b of bs) m.set(v.cities[b.city].name, (m.get(v.cities[b.city].name) ?? 0) + bRev(b)); inc = [...m].map(([label, value]) => ({ label, value })); }
  else inc = [...byProduct].map(([label, value]) => ({ label, value }));
  const attributed = bs.reduce((n, b) => n + bRev(b), 0);
  if (L.revenue - attributed > 1) inc.push({ label: 'Other', value: L.revenue - attributed });
  // ---- per facility: last month's money and output of every building
  type Row = { id: string; name: string; type: string; color: string; city: string; product: string; revenue: number; purchases: number; wages: number; maint: number; result: number; units: number; margin: number; staff: string };
  const frows: Row[] = bs.map(b => { const revenue = bRev(b) + (b.report.internalOut ?? 0), buys = b.report.purchases + (b.report.internalIn ?? 0), res = buildingResult(b.report); // goods between your own buildings count at market price
    return { id: b.id, name: b.name, type: defOf(b).name, color: defOf(b).color, city: v.cities[b.city].name, product: b.type === 'store' ? b.slots.filter(x => x.product).map(x => PRODUCTS[x.product!].name).join(', ') : b.product ? PRODUCTS[b.product].name : '',
      revenue, purchases: buys, wages: b.report.wages, maint: b.report.maint, result: res, units: b.type === 'store' ? b.report.sold : b.report.produced, margin: revenue > 0 ? res / revenue : 0, staff: b.workers + '' }; });
  const cols: [string, string, boolean][] = [['name', 'Facility', false], ['city', 'City', false], ['product', 'Product', false], ['units', 'Produced / sold', true], ['revenue', 'Revenue', true], ['purchases', 'Purchases', true], ['wages', 'Wages', true], ['maint', 'Maintenance', true], ['result', 'Result', true], ['margin', 'Margin', true]];
  frows.sort((a, b) => { const k = fsort.key as keyof Row; const x = a[k], y = b[k]; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * fsort.dir; });
  const sum = (k: 'revenue' | 'purchases' | 'wages' | 'maint' | 'result' | 'units') => frows.reduce((n, r) => n + r[k], 0);
  const facilities = h('div', { class: 'panel' }, h('h2', null, 'By facility — last month'),
    frows.length ? h('table', null, h('thead', null, h('tr', null, cols.map(([k, label, right]) => h('th', { class: right ? 'num' : '', style: 'cursor:pointer', title: 'Sort by ' + label.toLowerCase(), onclick: () => { fsort.dir = fsort.key === k ? -fsort.dir : (right ? -1 : 1); fsort.key = k; S.render(); } }, label + (fsort.key === k ? (fsort.dir < 0 ? ' ▼' : ' ▲') : '')))),
      ),
      h('tbody', null, frows.map(r => h('tr', { class: 'clickable', title: 'Open on the map', onclick: () => { const b = bs.find(x => x.id === r.id)!; S.city = b.city; S.sel = b.idx; S.buildingId = b.id; S.tab = 'map'; S.render(); } },
        h('td', null, h('span', { class: 'tag', style: 'background:' + r.color }), r.name), h('td', null, r.city), h('td', null, r.product), h('td', { class: 'num' }, num(r.units)), h('td', { class: 'num' }, money(r.revenue)), h('td', { class: 'num' }, money(r.purchases)),
        h('td', { class: 'num' }, money(r.wages)), h('td', { class: 'num' }, money(r.maint)), h('td', { class: 'num ' + cls(r.result) }, money(r.result)), h('td', { class: 'num ' + cls(r.margin) }, r.revenue > 0 ? Math.round(r.margin * 100) + '%' : '–')))),
      h('tfoot', null, h('tr', null, h('td', null, h('b', null, 'Total')), h('td'), h('td'), h('td', { class: 'num' }, h('b', null, num(sum('units')))), h('td', { class: 'num' }, h('b', null, money(sum('revenue')))), h('td', { class: 'num' }, h('b', null, money(sum('purchases')))),
        h('td', { class: 'num' }, h('b', null, money(sum('wages')))), h('td', { class: 'num' }, h('b', null, money(sum('maint')))), h('td', { class: 'num ' + cls(sum('result')) }, h('b', null, money(sum('result')))), h('td')))) : h('div', { class: 'muted' }, 'You have no facilities yet.'),
    h('div', { class: 'note' }, 'Result = revenue − purchases − wages − maintenance, before company-wide costs (advertising, interest, tax). Goods passed between your own buildings count at the market price on both sides (no cash moves), so every building shows what it really contributes; the total is the same. Click a header to sort, a row to open the facility.'));
  const out = L.purchases + L.transport + L.wages + L.maint + L.ads + L.interest + L.tax;
  return h('div', null,
    h('div', { class: 'panel' }, h('h2', null, 'Analytics — last month'),
      h('div', { class: 'row', style: 'gap:24px' }, h('span', null, 'Income ', h('b', null, money(L.revenue))), h('span', null, 'Expenses ', h('b', null, money(out))), h('span', null, 'Profit after tax ', h('b', { class: cls(L.profit) }, money(L.profit)))),
      h('div', { class: 'note' }, 'Figures are for the month that just closed. Buildings you demolished or that changed hands are not included.')),
    changesPanel(v),
    h('div', { class: 'grid2' },
      h('div', { class: 'panel' }, h('h2', null, 'Expenses'), picker('exp', [['category', 'By category'], ['building', 'By building']]), pie(exp)),
      h('div', { class: 'panel' }, h('h2', null, 'Incomes'), picker('inc', [['product', 'By product'], ['building', 'By building'], ['city', 'By city']]), pie(inc))),
    facilities);
}
