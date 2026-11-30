// Local businesses: independent farms and workshops that belong to nobody. They make a little, sell to anyone, and can be bought.
import { ask } from './dialog.js';
import { PRODUCTS } from '../../shared/data.js';
import type { View } from '../../shared/types.js';
import { h, money, money2, num, toast } from './util.js';
import { S, act } from './state.js';
import { prodImg } from './prodimg.js';

type Other = View['others'][number];
const bar = (v: number, color: string) => h('span', { style: 'display:inline-block;width:110px;height:9px;background:#ccc6ad;border:1px solid #8b856c;vertical-align:middle' }, h('span', { style: `display:block;height:100%;width:${Math.max(0, Math.min(100, v))}%;background:${color}` }));
export function localPanel(o: Other): HTMLElement {
  const v = S.view!; const L = o.local!; const p = o.product ? PRODUCTS[o.product] : null; const city = v.cities[o.city]; const ref = p ? p.basePrice * v.market[p.id].idx : 0;
  const kind = o.type === 'farm' ? 'farm' : 'workshop';
  const buy = async () => { if (!await ask({ title: 'Buy ' + o.name + '?', text: 'The asking price is ' + money(L.ask) + '.', ok: 'Buy' })) return; const r = await act({ type: 'buyLocal', id: o.id }); if (r) { toast('You bought ' + o.name, 'ok'); S.buildingId = r; S.render(); } };
  return h('div', { class: 'cfg scroll col', style: 'gap:8px' },
    h('div', { class: 'row', style: 'gap:10px;flex-wrap:nowrap;align-items:flex-start' }, p ? prodImg(p.id, 96, 68, 'border:2px inset #8a8470;flex:none') : null,
      h('div', { class: 'col', style: 'gap:2px' }, h('b', { style: 'font-size:15px' }, o.name), h('span', { class: 'muted small' }, 'Independent local ' + kind + ' · ' + city.name), h('span', null, p ? 'Makes ' : '', h('b', null, p?.name ?? ''), ' in small quantities'))),
    h('div', { class: 'kv2', style: 'grid-template-columns:auto 1fr' },
      h('label', null, 'Quality'), h('div', { class: 'row', style: 'gap:6px' }, bar(L.q, '#2e8b3a'), h('b', null, String(L.q) + ' / 100')),
      h('label', null, 'Brand'), h('div', { class: 'row', style: 'gap:6px' }, bar(L.brand, '#8a5fb5'), h('b', null, String(L.brand) + ' / 100')),
      h('label', null, 'Output'), h('div', null, num(L.out) + ' ' + (p?.unit ?? '') + ' / month'),
      h('label', null, 'In stock'), h('div', null, num(L.stock) + ' ' + (p?.unit ?? '')),
      h('label', null, 'Sells at'), h('div', null, L.price != null ? money2(L.price) + (ref ? ' (market ' + money2(ref) + ')' : '') : '–')),
    h('div', { class: 'note' }, 'Nobody owns this business: it works with its own family and supplies, sells what it makes to anyone, and its goods are quality ' + L.q + ' with a ' + (L.brand > 40 ? 'well-known' : L.brand > 15 ? 'modest' : 'unknown') + ' name. Buy it to own the land, the equipment, the stock and the reputation (your brand for ' + (p?.name.toLowerCase() ?? 'its product') + ' rises, and the recipe quality stays with the building). After buying you need to staff and run it like any facility' + (o.type === 'factory' ? ', and set the sources of its inputs.' : '.')),
    h('div', { class: 'row' }, h('button', { class: 'primary', onclick: buy }, 'Buy for ' + money(L.ask)), h('span', { class: 'muted small' }, 'You have ' + money(v.me.cash))));
}
