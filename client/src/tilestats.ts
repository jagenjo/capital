// "Selected tile stats" area (bottom-left): photo, owner, key figures and a 12-month profit chart.
import { tr } from './i18n.js';
import { prodImg, hasPhoto, facImg, terrImg, personImg } from './prodimg.js';
import { BUILDINGS, defOf, PRODUCTS, TERRAIN_INFO, MODULES, type Terrain } from '../../shared/data.js';
import { capacity, requiredWorkers, slotCapacity, terrainAt, railMap, tilePop, tileTransport, lotPrice, RAIL_SHIP_MUL, tileQuality, tilePollution, QUALITY_NAME, tileHaul, HAUL_RAIL, shopReach, buildingResult } from '../../shared/engine.js';
import type { Building } from '../../shared/types.js';
import type { ProductId } from '../../shared/data.js';
import { h, money, money2, num, asset, cls, crisp } from './util.js';
import { S, companyOf } from './state.js';
import { logoEl } from './logo.js';
import { api } from './api.js';
import { tileCtx } from './worldmap.js';

const PHOTO_H = 'height:clamp(80px,15vh,140px)';

export function miniChart(values: number[], w: number, hgt: number, color = '#c0392b', fmt: (n: number) => string = money): HTMLCanvasElement {
  const cv = crisp(h('canvas', { style: 'display:block;background:#fff;border:1px solid #b9b9b0' }), w, hgt);
  const g = cv.getContext('2d')!;
  if (values.length < 2) { g.fillStyle = '#888'; g.font = '12px system-ui'; g.fillText(tr('Play a few turns to see history.'), 8, hgt / 2); return cv; }
  const lo = Math.min(0, ...values), hi = Math.max(fmt === money ? 1 : 0.1, ...values), pad = 18;
  const X = (i: number) => 6 + i / (values.length - 1) * (w - 12), Y = (v: number) => hgt - pad - (v - lo) / (hi - lo) * (hgt - pad - 12);
  g.strokeStyle = '#999'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(w, Y(0)); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(192,57,43,.12)'; g.beginPath(); g.moveTo(X(0), Y(0)); values.forEach((v, i) => g.lineTo(X(i), Y(v))); g.lineTo(X(values.length - 1), Y(0)); g.fill();
  g.strokeStyle = color; g.lineWidth = 2; g.beginPath(); values.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke();
  g.fillStyle = '#444'; g.font = '10px system-ui'; g.textAlign = 'left'; g.fillText(fmt(hi), 4, 11); g.fillText(fmt(lo), 4, hgt - 4);
  const last = values[values.length - 1]; g.fillStyle = last >= 0 ? '#1c7c3a' : '#b3261e'; g.fillRect(w - 16, Y(Math.max(0, last)), 10, Math.abs(Y(last) - Y(0)) || 2);
  return cv;
}

function kvRows(rows: [string, string | HTMLElement][]) {
  return h('table', { class: 'stats' }, h('tbody', null, rows.map(([k, v]) => h('tr', null, h('th', null, k), h('td', { class: 'num' }, v)))));
}

function companyBox(owner: string) {
  const c = companyOf(owner); if (!c) return h('div');
  return h('div', { class: 'row', style: 'gap:6px' },
    c.logo ? logoEl(c, 56) : h('div', { class: 'logo', style: 'background:' + c.color }, c.name.slice(0, 1)),
    personImg(c.portrait, 56, 'border:2px solid ' + c.color),
    h('div', null, h('b', null, c.name), h('div', { class: 'note' }, c.isAI ? 'AI company' : 'Player')));
}

function buildingStats(b: Building): HTMLElement {
  const v = S.view!; const def = defOf(b); const city = v.cities[b.city]; const need = requiredWorkers(b);
  let units = '', util = 0, quality = '–';
  if (b.type === 'store') {
    const caps = b.slots.filter(s => s.product).reduce((a, s) => a + slotCapacity(b, s.product!), 0);
    units = b.size + ' (size)'; util = caps ? b.report.sold / caps : 0; quality = b.slots.filter(s => s.product).map(s => s.stock.q.toFixed(0)).join('/') || '–';
  } else if (b.type === 'rd') { units = b.workers + ' scientists'; util = b.report.produced; } else {
    units = b.lines + ' line' + (b.lines > 1 ? 's' : ''); util = capacity(b) ? b.report.produced / capacity(b) : 0; quality = b.stock.q.toFixed(0);
  }
  const res = buildingResult(b.report);
  const stock = b.type === 'store' ? b.slots.reduce((a, s) => a + s.stock.qty, 0) : b.stock.qty;
  const mods = b.layout ? Object.values(MODULES).map(m => [m.name, b.layout!.filter(x => x.m === m.type).length] as const).filter(x => x[1]).map(x => x[1] + '× ' + x[0]).join(', ') : '';
  return h('div', { class: 'statgrid' },
    h('div', { class: 'col', style: 'flex:none;width:236px;gap:4px' },
      b.product && b.type !== 'store' && b.type !== 'rd' && hasPhoto(b.product) ? prodImg(b.product, 236, 112, 'border:2px inset #8a8470') : facImg(b.type, 236, 112, 'border:2px inset #8a8470'),
      h('div', { class: 'deptname' }, b.name), b.type === 'rd' ? [h('div', { class: 'chartlabel' }, 'Progress points — past 12 months'), miniChart((b.prodHist ?? []).slice(-12).map(x => x.p), 236, 96, '#2e8b3a', n => n.toFixed(n >= 10 ? 0 : 1))] : [h('div', { class: 'chartlabel' }, 'Result — past 12 months'), miniChart(b.hist ?? [], 236, 96)]),
    h('div', { class: 'col grow', style: 'gap:6px;min-width:0' }, companyBox(b.owner),
      kvRows([...(b.type === 'hq' ? [['Headquarters of', companyOf(b.owner)?.name ?? '?']] as [string, string][] : b.type === 'depot' ? [['Trucks', (b.fleet?.trucks ?? 0) + ' + ' + (b.fleet?.reefers ?? 0) + ' refrigerated'], ['Delivered last month', num(b.fleet?.served ?? 0) + ' units']] as [string, string][] : [['Employees', b.workers + (b.type === 'rd' ? '' : ' / ' + need)], ['Units', units], ['Unit level (robots)', String(Math.round(b.auto * 10) / 10)]] as [string, string][]),
        ...(b.type === 'store' ? [['Customers from', (shopReach(b) * 2 + 1) + '×' + (shopReach(b) * 2 + 1) + ' tiles around']] as [string, string][] : []),
        ...(b.type === 'hq' || b.type === 'depot' ? [] : [['Utilization', b.type === 'rd' ? '+' + util.toFixed(2) + ' tech' : Math.round(util * 100) + '%'], ['Stock', num(stock)], ['Quality', quality]] as [string, string][]), ['Condition', b.condition.toFixed(0) + '%'],
        ['Last month result', h('span', { class: cls(res) }, money(res))], ['Population here', num(tilePop({ cities: v.cities, world: S.world! }, b.idx))], ['Transport availability', tileTransport({ cities: v.cities, world: S.world! }, b.idx) + ' / 100'], ['Price to build here', money(lotPrice({ cities: v.cities, world: S.world! }, b.idx))], ['Railway', (railMap({ world: S.world! })?.comp[b.idx] ?? -1) >= 0 ? 'connected: rail tiles cost 1, ×' + RAIL_SHIP_MUL + ' shipments' : 'none nearby'], ['City', city.name]]),
      mods ? h('div', { class: 'note' }, 'Facility: ' + mods) : null,
      growthBox(b.idx),
      b.type === 'store' ? h('div', { class: 'row', style: 'gap:4px' }, b.slots.filter(sl => sl.product).map(sl => prodImg(sl.product!, 48, 36, 'border:2px inset #8a8470', PRODUCTS[sl.product!].name + ' · stock ' + num(sl.stock.qty)))) : null));
}

function overview(): HTMLElement {
  const v = S.view!; const me = v.me;
  return h('div', { class: 'statgrid' },
    h('div', { class: 'col', style: 'flex:none;width:236px;gap:4px' }, h('div', { class: 'deptname' }, 'Company overview'), h('div', { class: 'chartlabel' }, 'Monthly profit — past 12 months'), miniChart(me.history.slice(-12).map(p => p.profit), 236, 130)),
    h('div', { class: 'col grow', style: 'gap:6px;min-width:0' }, companyBox(me.id),
      kvRows([['Cash', h('span', { class: cls(me.cash) }, money(me.cash))], ['Net worth', money(me.netWorth)], ['Debt', money(me.debt)], ['Buildings', String(v.buildings.length)],
        ['Last month profit', h('span', { class: cls(me.ledger.profit) }, money(me.ledger.profit))], ['Last month revenue', money(me.ledger.revenue)]]),
      h('div', { class: 'note' }, 'Click a tile in the zoom view to see its stats here and configure it on the right.')));
}

/** Haul cost of a tile: what it costs to cross it, and the cheapest route cost from its nearest city centre. */
function haulRows(idx: number): [string, string][] {
  const t = tileHaul({ cities: S.view!.cities, world: S.world! }, idx);
  return [['Transport cost (this tile)', String(t.step) + (t.step === HAUL_RAIL ? ' (rail / city)' : '')], ['Transport cost from ' + S.view!.cities[t.city].name, t.toCity == null ? 'no land route' : String(t.toCity)]];
}
/** Growth needs of a downtown / suburb tile: each need as a bar (filled = what the tile has, tick = what it takes). */
const growthCache = new Map<string, Awaited<ReturnType<typeof api.tile>>['growth'] | 'loading'>();
function growthBox(idx: number): HTMLElement | null {
  const v = S.view!; const t = terrainAt({ world: S.world! }, idx); if (t !== 's' && t !== 'u' && t !== 'l' && t !== 'w') return null;
  const key = v.turn + ':' + v.worldRev + ':' + idx; const hit = growthCache.get(key);
  if (hit === undefined) { growthCache.set(key, 'loading'); api.tile(S.gameId, S.token, idx).then(r => { growthCache.set(key, r.growth); S.render(); }).catch(() => growthCache.delete(key)); }
  if (!hit || hit === 'loading') return h('div', { class: 'col', style: 'gap:2px' }, h('div', { class: 'chartlabel' }, 'Growth'), h('div', { class: 'note' }, 'Loading…'));
  const g = hit;
  return h('div', { class: 'col', style: 'gap:2px' }, h('div', { class: 'chartlabel' }, 'Growth · ' + g.stage), h('div', { class: 'note' }, g.shops ? 'Reached by ' + g.shops + ' shop' + (g.shops > 1 ? 's' : '') + '. Units sold to this tile last month by real shops / units it needs:' : 'No shop reaches this tile: build one within 3 tiles (supermarkets 4, mall units 5).'),
    h('table', { class: 'stats growth' }, h('tbody', null, g.items.map(it => { const ok = it.need > 0 ? it.ok : true;
      return h('tr', null, h('th', null, it.product ? [prodImg(it.product, 24, 16, 'margin-right:5px'), it.label] : it.label), h('td', null, h('div', { class: 'gbar', title: it.need > 0 ? 'needs ' + it.need : '' }, h('div', { style: `width:${Math.round(Math.min(1, it.have / it.max) * 100)}%;background:${it.need > 0 ? (ok ? '#4a8f3f' : '#c0504d') : '#6b8fc4'}` }), it.need > 0 ? h('i', { style: `left:${Math.round(Math.min(1, it.need / it.max) * 100)}%` }) : null)), h('td', { class: 'num ' + (it.need > 0 ? (ok ? 'good' : 'bad') : '') }, it.text)); }))));
}
function tileInfo(idx: number): HTMLElement {
  const v = S.view!, wd = S.world!; const t = terrainAt({ world: wd }, idx) as Terrain; const city = v.cities[S.city];
  const lot = v.lots[String(idx)]; const other = v.others.find(o => o.idx === idx);
  return h('div', { class: 'statgrid' },
    h('div', { class: 'col', style: 'flex:none;width:236px;gap:4px' }, other ? (other.product && other.type !== 'store' && other.type !== 'rd' && hasPhoto(other.product) ? prodImg(other.product, 236, 112, 'border:2px inset #8a8470') : facImg(other.type, 236, 112, 'border:2px inset #8a8470')) : terrImg(t, 236, 112, 'border:2px inset #8a8470'), h('div', { class: 'deptname' }, other ? other.name : TERRAIN_INFO[t].name),
      other ? h('div', { class: 'note' }, TERRAIN_INFO[t].name) : null,
      null),
    h('div', { class: 'col grow', style: 'gap:6px;min-width:0' }, lot ? companyBox(lot.owner) : h('div', { class: 'note' }, TERRAIN_INFO[t].price ? 'Unowned land' : 'Not buildable'),
      h('div', { class: 'chartlabel' }, 'This tile'),
      kvRows([['Position', (idx % wd.w) + ', ' + Math.floor(idx / wd.w)], ...(tileQuality(tileCtx(), idx) != null ? [[QUALITY_NAME[t], Math.round(tileQuality(tileCtx(), idx)! * 100) + '%']] as [string, string][] : []), ['Population here', num(tilePop(tileCtx(), idx))], ['Transport availability', tileTransport(tileCtx(), idx) + ' / 100'], ['Pollution', Math.round(tilePollution(tileCtx(), idx) * 100) + '%'], ...haulRows(idx), ['Price to build here', TERRAIN_INFO[t].price ? money(lotPrice(tileCtx(), idx)) : t === 'k' ? 'oil rigs only' : 'not buildable']]),
      growthBox(idx),
      h('div', { class: 'chartlabel' }, 'Nearest city: ' + city.name),
      kvRows([['Population', num(city.pop)], ['Wealth index', city.wealth.toFixed(2)], ['Local wage', '$' + num(v.cityWages[city.id])],
        ['Labour used', num(v.cityLabor[city.id].used) + ' / ' + num(v.cityLabor[city.id].pool)], ['Port', city.port ? 'yes — harbour for imports' : 'no']])));
}

export function statsPanel(): HTMLElement {
  const v = S.view!; const wd = S.world;
  let body: HTMLElement;
  if (!wd || S.sel == null) body = overview();
  else { const b = v.buildings.find(x => x.idx === S.sel); body = b ? buildingStats(b) : tileInfo(S.sel); }
  return h('div', { class: 'panel area' }, body);
}

export function citiesPanel(onPick: (id: number) => void): HTMLElement {
  const v = S.view!;
  return h('div', { class: 'col', style: 'gap:4px' }, h('div', { class: 'chartlabel' }, 'Cities'), h('table', null, h('thead', null, h('tr', null, ['City', 'Pop.', 'Wage', 'Mine'].map((x, i) => h('th', { class: i ? 'num' : '' }, x)))),
    h('tbody', null, v.cities.map(c => h('tr', { class: 'clickable' + (c.id === S.city ? ' sel' : ''), onclick: () => onPick(c.id) },
      h('td', null, (c.port ? '⚓ ' : '') + c.name), h('td', { class: 'num' }, num(c.pop)), h('td', { class: 'num' }, '$' + num(v.cityWages[c.id])), h('td', { class: 'num' }, v.buildings.filter(b => b.city === c.id).length))))));
}
