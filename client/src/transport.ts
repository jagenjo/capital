// Logistics on the facility panel: the Transport tab (how each supply link's goods travel) and a truck depot's Fleet tab.
import type { Building, Carrier, GameState } from '../../shared/types.js';
import { PRODUCTS, type ProductId } from '../../shared/data.js';
import { CARRIERS, unitCost, routeIssue, fleetCap, perishable, truckValue, ownTrucks, qualityK, TRUCK_Q_MIN, REEFER_KIT, TRUCK_CAP, REEFER_CAP, MAX_TRUCKS, TRUCK_RESALE, DEPOT_REACH, RAIL_MIN, SEA_MIN, TRANSIT_SPOIL, carrierOf } from '../../shared/logistics.js';
import { aspectMult, cityTile, haulPath } from '../../shared/engine.js';
import { h, money, money2, num, toast } from './util.js';
import { focusTile } from './worldmap.js';
import { S, act, companyOf } from './state.js';
import { prodImg } from './prodimg.js';

/** A stand-in for the game state that the logistics maths needs on the client: cities, the map and your own buildings (for depots). */
export const logiCtx = (): GameState => { const v = S.view!; return { cities: v.cities, world: S.world, buildings: Object.fromEntries(v.buildings.map(b => [b.id, b])), companies: [] } as unknown as GameState; };
/** The tile a source ships from. */
export function sourceTile(src: string, fallback: number): number | null {
  const v = S.view!; if (!src || src === 'market') return null;
  if (src.startsWith('harbour:')) { const c = v.cities[+src.slice(8)]; return c ? cityTile({ world: S.world! }, c) : null; }
  if (src.startsWith('contract:')) { const k = v.contracts.find(x => 'contract:' + x.id === src); return [...v.buildings, ...v.others].find(o => o.id === k?.from)?.idx ?? fallback; }
  return [...v.buildings, ...v.others].find(o => o.id === src.split('#')[0])?.idx ?? null;
}
/** Opens a supply source on the map: your own building (with its panel), another company's building (its tile), or a harbour. */
export function goToSource(src: string) {
  const v = S.view!; if (!src || src === 'market') return;
  if (src.startsWith('harbour:')) { const c = v.cities[+src.slice(8)]; if (!c) return; const t = cityTile({ world: S.world! }, c); S.city = c.id; S.sel = t; S.buildingId = null; S.tab = 'map'; focusTile(t, 14); S.render(); return; }
  const bid = src.startsWith('contract:') ? v.contracts.find(x => 'contract:' + x.id === src)?.from ?? '' : src.split('#')[0];
  const mine = v.buildings.find(b => b.id === bid); const o = mine ?? v.others.find(b => b.id === bid);
  if (!o) { toast('That supplier is gone or not visible any more.', 'err'); return; }
  S.city = o.city; S.sel = o.idx; S.buildingId = mine ? mine.id : null; S.tab = 'map'; focusTile(o.idx, 14); S.render();
}
/** Every supply link of a facility: product, source and what it is (import cell, operating supply, shelf). */
export function linksOf(b: Building): { product: ProductId; source: string; what: string }[] {
  const out: { product: ProductId; source: string; what: string }[] = []; const seen = new Set<string>();
  const add = (product: ProductId | null | undefined, source: string | undefined, what: string) => { if (!product || !source || source === 'market' || seen.has(product + '|' + source)) return; seen.add(product + '|' + source); out.push({ product, source, what }); };
  (b.layout ?? []).forEach((c, i) => { if (c.m === 'import') add(c.product, c.source, 'import cell #' + (i + 1)); });
  for (const [p, src] of Object.entries(b.sources ?? {})) add(p as ProductId, src, 'supplies');
  (b.slots ?? []).forEach((sl, i) => add(sl.product, sl.source, 'shelf ' + (i + 1)));
  return out;
}
const srcName = (src: string) => { const v = S.view!;
  if (src.startsWith('harbour:')) return '⚓ ' + (v.cities[+src.slice(8)]?.name ?? '?') + ' harbour';
  if (src.startsWith('contract:')) { const k = v.contracts.find(x => 'contract:' + x.id === src); return '📜 contract with ' + (companyOf(k?.seller ?? '')?.name ?? '?'); }
  const o = [...v.buildings, ...v.others].find(x => x.id === src.split('#')[0]); return o ? o.name + (src.endsWith('#by') ? ' (by-product)' : src.includes('#') ? ' export #' + (+src.split('#')[1] + 1) : '') : '?'; };

/** The Transport tab: each supply link, its carrier (with the price per unit of every carrier for that route) and last month's deliveries. */
export function transportTab(b: Building): HTMLElement {
  const v = S.view!; const ctx = logiCtx(); const links = linksOf(b);
  if (!links.length) return h('div', { class: 'note' }, 'This facility has no supply links yet: choose sources for its inputs, supplies or shelves first. Buying at the local market needs no transport.');
  const rows = links.map(({ product: p, source, what }) => {
    const from = sourceTile(source, b.idx); const cur = carrierOf(b, p); const tm = aspectMult(v.me, 'transportation', p); const hl = b.haul?.[p];
    const sel = h('select', { style: 'max-width:250px' }, CARRIERS.map(c => { const issue = from == null ? null : routeIssue(ctx, b, from, c.key); const u = from == null ? 0 : unitCost(ctx, b, p, from, c.key, tm);
      return h('option', { value: c.key, selected: c.key === cur, title: issue ?? c.desc }, c.name + (issue ? ' — not available' : ' · ' + money2(u) + '/unit')); })) as HTMLSelectElement;
    sel.addEventListener('change', () => act({ type: 'setCarrier', id: b.id, product: p, carrier: sel.value as Carrier }));
    const issue = from == null ? null : routeIssue(ctx, b, from, cur);
    return h('tr', null,
      h('td', null, h('div', { class: 'row', style: 'gap:6px;flex-wrap:nowrap' }, prodImg(p, 32, 22), h('div', null, h('b', null, PRODUCTS[p].name), perishable(p) ? h('span', { class: 'muted small', title: 'Perishable: loses some on the way unless it travels in refrigerated trucks' }, ' ❄') : null, h('div', { class: 'muted small' }, what)))),
      h('td', { class: 'small' }, srcName(source), from != null ? h('div', { class: 'muted' }, 'route ' + num(haulPath(ctx, from, b.idx)) + ' points') : null),
      h('td', null, sel, issue ? h('div', { class: 'bad small' }, issue + ': goes by haulier') : null),
      h('td', { class: 'num small' }, hl ? [h('div', null, num(hl.qty) + ' units · ' + money(hl.cost)), h('div', { class: 'muted' }, money2(hl.cost / Math.max(1, hl.qty)) + '/unit' + (hl.lost >= 0.05 ? ' · lost ' + num(hl.lost) : '') + (hl.mode !== cur ? ' · by ' + hl.mode : '')), hl.note ? h('div', { class: 'bad' }, hl.note) : null] : h('span', { class: 'muted' }, '—')));
  });
  return h('div', { class: 'col', style: 'gap:8px' },
    h('table', null, h('thead', null, h('tr', null, ['Goods', 'From', 'Carrier', 'Last month'].map((x, i) => h('th', { class: i === 3 ? 'num' : '' }, x)))), h('tbody', null, rows)),
    h('div', { class: 'note' }, CARRIERS.map(c => h('div', null, h('b', null, c.name + ': '), c.desc))),
    h('div', { class: 'muted small' }, `Perishables (❄) lose part of their monthly spoilage on the way: ${Math.round(TRANSIT_SPOIL.haulier * 100)}% by road or rail, ${Math.round(TRANSIT_SPOIL.sea * 100)}% by sea, nothing in refrigerated trucks. Rail and sea charge at least ${RAIL_MIN} / ${SEA_MIN} units a month.`));
}

/** A truck depot: its fleet (counts, quality, use), where to get more trucks (your factories, shops on the map, the second-hand market), and the links it serves. */
let buyKind: 'truck' | 'reefer' = 'truck';
export function fleetTab(b: Building): HTMLElement {
  const v = S.view!; const f = b.fleet ?? { trucks: 0, reefers: 0, used: 0, usedR: 0 }; const cap = fleetCap(b); const wage = b.wage;
  const full = f.trucks + f.reefers >= MAX_TRUCKS || !!b.building; const kit = buyKind === 'reefer' ? REEFER_KIT : 0; const tv = truckValue(v.market);
  const bar = (used: number, total: number, color: string) => h('div', { style: 'width:200px;height:12px;background:#ddd8c2;border:1px solid #8b856c' }, h('div', { style: `height:100%;width:${total ? Math.min(100, used / total * 100) : 0}%;background:${color}` }));
  const qChip = (q: number) => h('span', { class: q >= 70 ? 'good' : q < 40 ? 'bad' : '', title: 'Quality: a truck carries ' + Math.round(qualityK(q) * 100) + '% of a perfect one' }, 'q' + Math.round(q));
  const kindBox = (k: 'truck' | 'reefer', label: string, n: number, q: number, capOne: number, used: number, total: number) => h('div', { class: 'panel col', style: 'gap:6px' },
    h('div', { class: 'row', style: 'gap:8px' }, h('b', { style: 'font-size:15px' }, label), h('span', { class: 'grow' }), n ? qChip(q) : null, h('b', { style: 'font-size:18px' }, String(n))),
    h('div', { class: 'small muted' }, 'A perfect one carries ' + num(capOne) + ' unit-points a month (about ' + num(capOne / 550) + ' units over a typical route between cities); quality ' + Math.round(q) + ' → ' + Math.round(qualityK(q) * 100) + '%. One driver each (' + money(wage) + '/month).'),
    h('div', { class: 'row', style: 'gap:6px' }, bar(used, total, k === 'reefer' ? '#3f8fbf' : '#6b7f3a'), h('span', { class: 'small' }, total ? Math.round(used / total * 100) + '% used last month' : 'none')),
    h('button', { class: 'mini', style: 'align-self:flex-start', disabled: !n, title: 'Sold for ' + money(TRUCK_RESALE * (Math.round(tv * qualityK(q)) + (k === 'reefer' ? REEFER_KIT : 0))) + ': half its value (less for low quality or a run-down depot)', onclick: () => act({ type: 'buyTrucks', id: b.id, kind: k, n: -1 }) }, 'Sell 1'));
  const buy = (from: string, n: number, label: string, disabled = false) => h('button', { class: 'mini primary', disabled: full || disabled, onclick: () => act({ type: 'buyTrucks', id: b.id, kind: buyKind, n, from }) }, label);
  const own = ownTrucks(v.buildings, v.me.id); const shops = v.truckMarket?.shops ?? []; const used = v.truckMarket?.used ?? [];
  const sources = h('div', { class: 'panel col', style: 'gap:8px' },
    h('div', { class: 'row', style: 'gap:6px' }, h('b', null, 'Get trucks'), h('span', { class: 'grow' }),
      ...(['truck', 'reefer'] as const).map(k => h('button', { class: 'mini' + (buyKind === k ? ' primary' : ''), onclick: () => { buyKind = k; S.render(); } }, k === 'truck' ? 'as trucks' : 'as refrigerated (+' + money(REEFER_KIT) + ' kit each)'))),
    h('div', { class: 'chartlabel' }, '🏭 Your factories'),
    own.n ? h('div', { class: 'row', style: 'gap:8px' }, h('span', null, own.n + ' finished truck' + (own.n === 1 ? '' : 's') + ' in your export cells · '), qChip(own.q), h('span', { class: 'grow' }), buy('own', 1, 'Take 1' + (kit ? ' · ' + money(kit) : ' · free')), own.n > 1 ? buy('own', Math.min(own.n, MAX_TRUCKS - f.trucks - f.reefers), 'Take all') : null)
      : h('div', { class: 'muted small' }, 'None ready. Make Trucks in a factory of yours (it needs research) and they go into service here free.'),
    h('div', { class: 'chartlabel' }, '🏬 Shops on the map (' + shops.length + ')'),
    shops.length ? h('table', null, h('tbody', null, shops.map(x => h('tr', null, h('td', null, x.name, h('div', { class: 'muted small' }, (x.owner === v.me.id ? 'your shop' : companyOf(x.owner)?.name ?? '?') + ' · ' + v.cities[x.city].name)), h('td', null, qChip(x.q)), h('td', { class: 'num' }, num(x.qty) + ' in stock'),
      h('td', { class: 'num' }, x.owner === v.me.id ? 'yours' : money(x.price + kit)), h('td', null, buy('shop:' + x.building + '#' + x.slot, 1, 'Buy 1')))))) : h('div', { class: 'muted small' }, 'No shop sells trucks right now.'),
    h('div', { class: 'chartlabel' }, '🔧 Second-hand market (' + used.length + ' offers, renewed monthly)'),
    used.length ? h('table', null, h('tbody', null, used.map(o => h('tr', null, h('td', null, 'Used truck #' + o.id, h('div', { class: 'muted small' }, 'listed ' + (v.turn - o.since ? (v.turn - o.since) + ' month' + (v.turn - o.since === 1 ? '' : 's') + ' ago' : 'this month'))), h('td', null, qChip(o.q)),
      h('td', { class: 'num small muted' }, 'carries ' + Math.round(qualityK(o.q) * 100) + '%'), h('td', { class: 'num' }, money(o.price + kit)), h('td', null, buy('used:' + o.id, 1, 'Buy')))))) : h('div', { class: 'muted small' }, 'No offers this month.'),
    h('div', { class: 'muted small' }, 'New trucks are worth about ' + money(tv) + '. Used ones are cheaper but carry less (quality ' + Math.round(TRUCK_Q_MIN * 100) + '% at worst). Mixing trucks averages the fleet\'s quality.'));
  const users = v.buildings.flatMap(o => linksOf(o).filter(l => carrierOf(o, l.product) === 'truck').map(l => ({ o, l })));
  return h('div', { class: 'col', style: 'gap:8px' },
    b.building ? h('div', { class: 'note' }, 'Under construction: you can add trucks once it opens.') : null,
    h('div', { class: 'grid2' }, kindBox('truck', '🚚 Trucks', f.trucks, f.q ?? 100, TRUCK_CAP, f.used, cap.std), kindBox('reefer', '❄ Refrigerated trucks', f.reefers, f.qR ?? 100, REEFER_CAP, f.usedR, cap.reefer)),
    h('div', { class: 'small' }, 'Last month the fleet delivered ', h('b', null, num(f.served ?? 0) + ' units'), '. Fixed costs: ', h('b', null, money((f.trucks + f.reefers) * wage) + ' drivers'), ' + upkeep of the depot and trucks. Capacity falls as the depot\'s condition drops. ' + (f.trucks + f.reefers) + '/' + MAX_TRUCKS + ' trucks.'),
    sources,
    h('div', { class: 'note' }, `The fleet serves supply links whose source or destination is within ${DEPOT_REACH} tiles of the depot, when "Own trucks" is chosen as their carrier (Transport tab of the facility that buys). It costs about a third of a hired haulier per unit; refrigerated trucks carry perishables without losses and also take ordinary goods when the trucks are full. What the fleet cannot carry goes by haulier.`),
    h('div', { class: 'chartlabel' }, 'Your links set to "Own trucks" (' + users.length + ')'),
    users.length ? h('div', { class: 'col small', style: 'gap:2px' }, users.map(({ o, l }) => { const from = sourceTile(l.source, o.idx); const reach = from != null && (cheb(b.idx, from) <= DEPOT_REACH || cheb(b.idx, o.idx) <= DEPOT_REACH);
      return h('div', null, h('b', null, PRODUCTS[l.product].name), ' → ' + o.name + ' ', reach ? h('span', { class: 'good' }, 'in reach') : h('span', { class: 'muted' }, 'out of this depot\'s reach')); }))
      : h('div', { class: 'muted small' }, 'None yet: open a factory, farm or shop and pick "Own trucks" in its Transport tab.'));
}
const cheb = (a: number, b: number) => { const w = S.world!.w; return Math.max(Math.abs(a % w - b % w), Math.abs(((a / w) | 0) - ((b / w) | 0))); };
