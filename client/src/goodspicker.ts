// A goods picker: a button that opens a panel with the goods grouped by type and a name filter on top.
// It stands in for a <select>: it has a `.value` and fires a 'change' event, so callers read it the same way.
import { PRODUCTS, CATEGORIES, type ProductId } from '../../shared/data.js';
import { h } from './util.js';
import { tr } from './i18n.js';
import { prodImg } from './prodimg.js';
import { S, companyOf } from './state.js';
import { icon } from './icons.js';

export type PickOpts = {
  empty?: string;                                   // label of a "no product" entry shown first (value '')
  disabled?: (p: ProductId) => string | false;       // a reason (shown greyed out) when a good cannot be picked
  label?: (p: ProductId) => string;                  // extra text after the name
  placeholder?: string;                              // button text when nothing is chosen
  city?: number;                                     // mark the goods that companies make in this city (a small factory icon)
};
export type Picker = HTMLButtonElement & { value: string };

/** Section a good belongs to in the picker: its category. */
const GROUPS: [string, (p: ProductId) => boolean][] = CATEGORIES.map(c => [c.name, (p: ProductId) => PRODUCTS[p].category === c.id]);
let open: { close: () => void } | null = null;
/** Who makes each good in a city (factories, farms, mines...: not shops): product -> you / the others making it, with their names. */
export type Makers = { mine: boolean; others: boolean; names: string[] };
export function localMakers(city: number): Map<ProductId, Makers> {
  const v = S.view; const out = new Map<ProductId, Makers>(); if (!v) return new Map();
  const add = (p: ProductId | null | undefined, owner: string) => { if (!p || !PRODUCTS[p]) return; const me = owner === v.me.id; const m = out.get(p) ?? out.set(p, { mine: false, others: false, names: [] }).get(p)!; const n = me ? v.me.name + ' (you)' : companyOf(owner)?.name ?? 'a company'; if (me) m.mine = true; else m.others = true; if (!m.names.includes(n)) m.names.push(n); };
  for (const b of v.buildings) if (b.city === city && !b.building && !['store', 'rd', 'mall', 'hq', 'depot'].includes(b.type)) { if (b.type === 'factory' && b.layout) for (const c of b.layout) { if ((c.m === 'line' || c.m === 'export') && c.product) add(c.product, b.owner); } else add(b.product, b.owner); }
  for (const b of v.others) if (b.city === city && !b.building && b.type !== 'store' && b.type !== 'rd') { if (b.products) for (const p of b.products) add(p, b.owner); else add(b.product, b.owner); }
  return out;
}

export function goodsPick(ids: ProductId[], current: ProductId | '' | null | undefined, opts: PickOpts = {}): Picker {
  let value: string = current ?? ''; let made = new Map<ProductId, Makers>();
  const btn = h('button', { type: 'button', class: 'gpick' }) as Picker;
  const paint = () => {
    btn.replaceChildren(...(value ? [prodImg(value as ProductId, 26, 18, 'margin-right:6px;vertical-align:middle'), h('span', null, PRODUCTS[value as ProductId]?.name ?? value), ...(opts.label && opts.label(value as ProductId) ? [h('span', { class: 'good small', style: 'margin-left:6px' }, opts.label(value as ProductId))] : [])] : [h('span', { class: 'muted' }, value === '' && opts.empty ? opts.empty : opts.placeholder ?? 'Choose a good')]), h('span', { class: 'gcaret' }, '▾'));
  };
  Object.defineProperty(btn, 'value', { get: () => value, set: (v: string) => { value = v; paint(); } });
  paint();

  btn.addEventListener('click', (e) => {
    e.stopPropagation(); if (open) { open.close(); open = null; return; }
    made = opts.city != null ? localMakers(opts.city) : new Map();
    const filter = h('input', { type: 'text', placeholder: tr('Filter goods by name…'), class: 'gfilter' }) as HTMLInputElement;
    const list = h('div', { class: 'glist' });
    const panel = h('div', { class: 'gpanel' }, filter, list);
    const close = () => { panel.remove(); document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', key, true); if (open?.close === close) open = null; };
    const outside = (ev: Event) => { if (!panel.contains(ev.target as Node) && ev.target !== btn && !btn.contains(ev.target as Node)) close(); };
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close(); else if (ev.key === 'Enter') { const f = list.querySelector('.gitem:not(.off)') as HTMLElement | null; f?.click(); } };
    const choose = (v: string) => { value = v; paint(); close(); btn.dispatchEvent(new Event('change', { bubbles: true })); };
    const fill = () => {
      const q = filter.value.trim().toLowerCase(); const rows: Node[] = [];
      if (opts.empty != null && (!q || opts.empty.toLowerCase().includes(q))) rows.push(h('div', { class: 'gitem' + (value === '' ? ' cur' : ''), onclick: () => choose('') }, h('span', { class: 'muted' }, opts.empty)));
      for (const [title, test] of GROUPS) {
        const items = ids.filter(p => PRODUCTS[p] && test(p) && (!q || (tr(PRODUCTS[p].name) + ' ' + PRODUCTS[p].name).toLowerCase().includes(q)));
        if (!items.length) continue;
        rows.push(h('div', { class: 'gtitle' }, tr(title) + ' · ' + items.length));
        rows.push(h('div', { class: 'ggrid' }, items.map(p => { const why = opts.disabled?.(p) || '';
          return h('div', { class: 'gitem' + (p === value ? ' cur' : '') + (why ? ' off' : ''), title: why || PRODUCTS[p].name, onclick: () => { if (!why) choose(p); } },
            prodImg(p, 30, 22, 'flex:none'), made.has(p) ? h('span', { class: 'gmade ' + (made.get(p)!.mine ? 'mine' : 'theirs'), title: tr(made.get(p)!.mine ? 'You make it in this city' : 'Made in this city by') + ': ' + made.get(p)!.names.join(', ') }, icon('factory')) : null, h('span', { class: 'gname' }, (why ? '🔒 ' : '') + tr(PRODUCTS[p].name), opts.label ? h('span', { class: 'muted small' }, ' ' + opts.label(p)) : null, why ? h('span', { class: 'bad small' }, ' ' + why) : null)); })));
      }
      if (!rows.length) rows.push(h('div', { class: 'muted', style: 'padding:8px' }, tr('No goods match.')));
      list.replaceChildren(...rows);
    };
    filter.addEventListener('input', fill); fill();
    document.body.appendChild(panel);
    const r = btn.getBoundingClientRect(); const w = Math.min(560, window.innerWidth - 16);
    panel.style.width = w + 'px'; panel.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
    const below = window.innerHeight - r.bottom - 12, above = r.top - 12; const up = below < 260 && above > below;
    list.style.maxHeight = Math.max(180, Math.min(440, (up ? above : below) - 52)) + 'px';
    if (up) panel.style.bottom = (window.innerHeight - r.top + 4) + 'px'; else panel.style.top = (r.bottom + 4) + 'px';
    document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', key, true);
    open = { close }; filter.focus();
  });
  return btn;
}
