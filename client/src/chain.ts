// "Supply chain" tab: every production line, farm, mine and shop of yours as a node, with a link wherever a good flows from a source to a user.
import { tr } from './i18n.js';
import { PRODUCTS, BUILDINGS, defOf, type ProductId } from '../../shared/data.js';
import { adj8, gridN, isLinked, flowsTo, lineCap, capacity, slotCapacity, buildingResult } from '../../shared/engine.js';
import { carrierOf } from '../../shared/logistics.js';
import { buildingIssues } from './tabs.js';
import type { Building } from '../../shared/types.js';
import { h, num, crisp, money, money2 } from './util.js';
import { S, companyOf } from './state.js';
import { focusTile } from './worldmap.js';
/** Facilities that neither make, buy nor sell goods: left out of the chain. */
const NO_GOODS = new Set<string>(['rd', 'hq', 'depot', 'mall']);
/** How hard one of your nodes worked last month: a production line (made / capacity), a farm or mine (produced / capacity), a shop (sold / shelf capacity). */
function usage(n: N): { f: number; text: string } | null {
  const b = n.b; if (!b) return null;
  if (n.kind === 'line') { const i = +n.id.split(':')[2]; const cap = lineCap(b, i), made = b.layout?.[i]?.made ?? 0; return cap ? { f: made / cap, text: `Working at ${Math.round(made / cap * 100)}% of capacity: made ${num(made)} of ${num(cap)} last month` } : null; }
  if (n.kind === 'store') { const cap = b.slots.reduce((t, sl) => t + (sl.product ? slotCapacity(b, sl.product) : 0), 0); const sold = b.report.sold; return cap ? { f: sold / cap, text: `Selling at ${Math.round(sold / cap * 100)}% of shelf capacity: ${num(sold)} of ${num(cap)} last month` } : null; }
  const cap = capacity(b), made = b.report.produced; return cap ? { f: made / cap, text: `Working at ${Math.round(made / cap * 100)}% of capacity: produced ${num(made)} of ${num(cap)} last month` } : null;
}
/** Last month's margin of one of your nodes: the building's operating result (goods between your own buildings at market price) over what it earned. A factory's lines share the factory's figure. */
function margin(n: N): { res: number; m: number | null; text: string } | null {
  const b = n.b; if (!b) return null; const r = b.report; const rev = r.revenue + (r.internalOut ?? 0); const res = buildingResult(r);
  if (!rev && !res) return null; const m = rev > 0 ? res / rev : null;
  return { res, m, text: `Last month: ${res >= 0 ? '+' : '−'}${money(Math.abs(res))}` + (m != null ? ` (${Math.round(m * 100)}% margin)` : '') + (n.kind === 'line' && (b.layout ?? []).filter(c => c.m === 'line').length > 1 ? ' — the factory\'s result, shared by its lines' : '') };
}
const marginTint = (m: { res: number; m: number | null } | null) => !m ? '#fbfaf3' : m.res < 0 ? '#fbe9e6' : (m.m ?? 1) < 0.08 ? '#fbf3dc' : '#eaf5e4';
const marginInk = (m: { res: number; m: number | null }) => m.res < 0 ? '#b3261e' : (m.m ?? 1) < 0.08 ? '#8a5a00' : '#1e7a35';
/** What a link cost last month: price of the goods and transport per unit (from the buyer's deliveries), and the transport share of the landed cost. */
interface LinkInfo { unit: number; tr: number; share: number; qty: number; mode: string; own: boolean; note?: string }
function linkInfo(e: E, nodes: Map<string, N>): LinkInfo | null {
  const f = nodes.get(e.from), t = nodes.get(e.to); const hl = t?.b?.haul?.[e.product]; if (!t?.b || !hl || hl.qty < 0.5 || f?.b?.id === t.b.id) return null;
  const unit = ((hl.paid ?? 0) + (hl.value ?? 0)) / hl.qty, tr = hl.cost / hl.qty; return { unit, tr, share: unit + tr > 0 ? tr / (unit + tr) : 0, qty: hl.qty, mode: hl.mode, own: (hl.value ?? 0) > 0 && !(hl.paid ?? 0), note: hl.note };
}
/** A readable name for a node in the sentences and the links table. */
const nodeName = (n: N) => n.kind === 'store' || n.kind === 'harbour' ? n.label : n.kind === 'ext' ? n.label + ' (' + n.sub + ')' : n.sub;
/** The warning sign of My buildings (16 x 14): a yellow triangle with "!". */
function warnIcon(g: CanvasRenderingContext2D, x: number, y: number) {
  g.save(); g.fillStyle = '#ffd400'; g.strokeStyle = '#7a1d12'; g.lineWidth = 1.5; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x + 8, y); g.lineTo(x + 16, y + 14); g.lineTo(x, y + 14); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#7a1d12'; g.font = 'bold 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('!', x + 8, y + 12.5); g.restore();
}
/** A little lorry (18 x 12) drawn at x, y: marks links hauled by your own trucks (red: chosen, but last month they went by haulier). */
function truckIcon(g: CanvasRenderingContext2D, x: number, y: number, col: string) {
  g.save(); g.fillStyle = col; g.fillRect(x, y + 1, 11, 7); // cargo box
  g.beginPath(); g.moveTo(x + 12, y + 3); g.lineTo(x + 16, y + 3); g.lineTo(x + 18, y + 6); g.lineTo(x + 18, y + 8); g.lineTo(x + 12, y + 8); g.closePath(); g.fill(); // cab
  g.fillStyle = '#efece0'; g.fillRect(x + 13.5, y + 4, 2.5, 2); // window
  for (const wx of [x + 3.5, x + 14.5]) { g.fillStyle = '#1b1b18'; g.beginPath(); g.arc(wx, y + 9.5, 2.2, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

type Kind = 'harbour' | 'ext' | 'bld' | 'line' | 'store';
interface N { id: string; kind: Kind; label: string; sub: string; color: string; product?: ProductId; b?: Building; rank: number; x: number; y: number; missing: string[]; issues: string[] } // issues: what is wrong with the facility (as on its card in My buildings)
interface E { from: string; to: string; product: ProductId; truck?: 'on' | 'fallback'; lane?: number } // truck: the buyer hauls it with its own trucks ('fallback': chosen, but last month it went by haulier)
const NW = 156, NH = 66, COLW = 280, ROWH = 80, PADX = 16, PADY = 16;

function graph() {
  const v = S.view!; const nodes = new Map<string, N>(); const edges: E[] = [];
  const add = (n: Omit<N, 'rank' | 'x' | 'y' | 'missing' | 'issues'>) => { if (!nodes.has(n.id)) nodes.set(n.id, { ...n, rank: 0, x: 0, y: 0, missing: [], issues: n.b ? buildingIssues(n.b) : [] }); return nodes.get(n.id)!; };
  const city = (c: number) => v.cities[c].name;
  // 1) your nodes
  for (const b of v.buildings) {
    if (NO_GOODS.has(b.type)) continue; // labs, HQ, truck depots, mall buildings: nothing flows through them
    if (b.type === 'store') add({ id: 'b:' + b.id, kind: 'store', label: b.name, sub: 'shop · ' + city(b.city), color: BUILDINGS.store.color, b });
    else if (b.type === 'factory' && b.layout) b.layout.forEach((c, i) => { if (c.m === 'line' && c.product) add({ id: 'l:' + b.id + ':' + i, kind: 'line', label: PRODUCTS[c.product].name, sub: b.name + ' · line #' + (i + 1), color: BUILDINGS.factory.color, product: c.product, b }); });
    else add({ id: 'b:' + b.id, kind: 'bld', label: PRODUCTS[b.product!]?.name ?? b.name, sub: b.name, color: defOf(b).color, product: b.product ?? undefined, b });
  }
  const lineOf = (b: Building, p: ProductId, near?: number): string | null => {
    if (!b.layout) return null; let first: number | null = null;
    for (let i = 0; i < b.layout.length; i++) if (b.layout[i].m === 'line' && b.layout[i].product === p) { if (first == null) first = i; if (near != null && adj8(near, gridN(b)).includes(i) && isLinked(b, near, i)) return 'l:' + b.id + ':' + i; }
    return first == null ? null : 'l:' + b.id + ':' + first;
  };
  // 2) resolve a source string to a node id (creating harbour / foreign nodes on demand)
  const resolve = (src: string, p: ProductId): string | null => {
    if (!src) return null;
    if (src.startsWith('harbour:')) { const c = +src.slice(8); return add({ id: 'h:' + c, kind: 'harbour', label: '⚓ ' + city(c), sub: 'harbour import', color: '#3b7bbf' }).id; }
    const [bid, ci] = src.split('#'); const mine = v.buildings.find(x => x.id === bid);
    if (mine) { if (mine.type === 'factory') { const ex = ci !== undefined ? mine.layout?.[+ci] : undefined; return lineOf(mine, ex?.product ?? p) ?? null; } return 'b:' + mine.id; }
    const o = v.others.find(x => x.id === bid); const co = o ? companyOf(o.owner) : null;
    return add({ id: 'x:' + src, kind: 'ext', label: o ? o.name : 'Supplier', sub: co ? co.name : 'other company', color: co?.color ?? '#888' }).id;
  };
  const truckOf = (b: Building, p: ProductId): E['truck'] => carrierOf(b, p) !== 'truck' ? undefined : b.haul?.[p] && b.haul[p]!.mode !== 'truck' ? 'fallback' : 'on';
  const link = (src: string, to: string, p: ProductId, b?: Building) => { const f = resolve(src, p); if (f && f !== to) edges.push({ from: f, to, product: p, truck: b ? truckOf(b, p) : undefined }); };
  // 3) links
  for (const b of v.buildings) {
    if (b.type === 'store') { for (const sl of b.slots) if (sl.product && sl.source) link(sl.source, 'b:' + b.id, sl.product, b); }
    else if (b.type === 'factory' && b.layout) {
      const L = b.layout;
      L.forEach((c, i) => {
        if (c.m === 'import' && c.product && c.source) for (const j of adj8(i, gridN(b))) if (flowsTo(b, i, j) && L[j].m === 'line') link(c.source, 'l:' + b.id + ':' + j, c.product, b);
        if (c.m === 'line' && c.product) for (const j of adj8(i, gridN(b))) if (flowsTo(b, i, j) && L[j].m === 'line' && L[j].product && PRODUCTS[L[j].product!].recipe[c.product]) edges.push({ from: 'l:' + b.id + ':' + i, to: 'l:' + b.id + ':' + j, product: c.product }); // an arrow from the line that makes an ingredient
      });
    } else if (!NO_GOODS.has(b.type)) for (const [p, src] of Object.entries(b.sources)) if (src) link(src, 'b:' + b.id, p as ProductId, b);
  }
  // 4) inputs nobody supplies
  for (const n of nodes.values()) if (n.product && n.b && (n.kind === 'line' || n.kind === 'bld')) for (const Y of Object.keys(PRODUCTS[n.product].recipe) as ProductId[]) if (!edges.some(e => e.to === n.id && e.product === Y)) n.missing.push(PRODUCTS[Y].name);
  // 5) rank = longest chain behind the node; stack the nodes of each rank
  const ns = [...nodes.values()];
  for (let it = 0; it < ns.length + 1; it++) { let ch = false; for (const e of edges) { const f = nodes.get(e.from)!, t = nodes.get(e.to)!; if (t.rank < f.rank + 1 && f.rank < ns.length) { t.rank = f.rank + 1; ch = true; } } if (!ch) break; }
  const cols = new Map<number, N[]>(); for (const n of ns) { if (!cols.has(n.rank)) cols.set(n.rank, []); cols.get(n.rank)!.push(n); }
  let rows = 1; for (const [r, list] of cols) { list.sort((a, b) => a.kind.localeCompare(b.kind) || a.label.localeCompare(b.label)); list.forEach((n, i) => { n.x = PADX + r * COLW; n.y = PADY + i * ROWH; }); rows = Math.max(rows, list.length); }
  /* a link that jumps over a column must not run through the boxes in between (it would look as if they were the source): it takes the free gap between two rows instead */
  for (const e of edges) {
    const f = nodes.get(e.from)!, t = nodes.get(e.to)!; if (t.rank - f.rank < 2) continue;
    const mid = ns.filter(n => n.rank > f.rank && n.rank < t.rank), lo = Math.min(f.y, t.y) + NH / 2 - 6, hi = Math.max(f.y, t.y) + NH / 2 + 6;
    if (!mid.some(n => n.y + NH + 4 > lo && n.y - 4 < hi)) continue;
    const lanes = Array.from({ length: rows + 1 }, (_, k) => PADY + k * ROWH - (ROWH - NH) / 2).filter(y => !mid.some(n => n.y - 2 < y && n.y + NH + 2 > y));
    const want = (f.y + t.y) / 2 + NH / 2; if (lanes.length) e.lane = lanes.sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
  }
  return { ns, edges, nodes, w: PADX * 2 + (Math.max(0, ...[...cols.keys()]) ) * COLW + NW, h: PADY * 2 + rows * ROWH };
}

const palette = ['#c0392b', '#2471a3', '#1e8449', '#b9770e', '#7d3c98', '#117a65', '#a04000', '#34495e', '#af7ac5', '#5d6d7e'];
export const pcol = (p: ProductId) => palette[[...p].reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length];

export function chainScreen(): HTMLElement {
  const v = S.view!;
  if (!v.buildings.length) return h('div', { class: 'panel' }, 'You have no buildings yet. Build something on the Map tab and its supply chain shows up here.');
  const gr = graph(); const W = Math.max(600, gr.w), H = Math.max(240, gr.h);
  const cv = crisp(h('canvas', { style: 'display:block;background:#efece0;cursor:pointer' }), W, H);
  const g = cv.getContext('2d')!; let hov = '';
  const infos = new Map(gr.edges.map(e => [e, linkInfo(e, gr.nodes)] as const)); const HAUL_WARN = 0.06;
  const weakest = [...infos].filter(([, i]) => i && i.share >= HAUL_WARN).sort((a, b) => b[1]!.share - a[1]!.share)[0]?.[0]; // the link where hauling eats the most
  const draw = () => {
    g.clearRect(0, 0, W, H); g.fillStyle = '#efece0'; g.fillRect(0, 0, W, H);
    const hot = (e: E) => hov && (e.from === hov || e.to === hov);
    for (const pass of [0, 1]) for (const e of gr.edges) {
      if ((pass === 1) !== !!hot(e)) continue; const f = gr.nodes.get(e.from)!, t = gr.nodes.get(e.to)!;
      const x1 = f.x + NW, y1 = f.y + NH / 2, x2 = t.x, y2 = t.y + NH / 2, dx = Math.max(40, Math.abs(x2 - x1) / 2);
      g.strokeStyle = pcol(e.product); g.globalAlpha = hov && !hot(e) ? 0.15 : 0.9; g.lineWidth = hot(e) ? 3 : 2;
      g.beginPath(); g.moveTo(x1, y1);
      if (e.lane != null) { const a = x1 + 36, b2 = x2 - 36; g.bezierCurveTo(x1 + 24, y1, a - 24, e.lane, a, e.lane); g.lineTo(b2, e.lane); g.bezierCurveTo(b2 + 24, e.lane, x2 - 24, y2, x2, y2); } else g.bezierCurveTo(x1 + dx, y1, x2 - dx, y2, x2, y2);
      g.stroke();
      g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 9, y2 - 5); g.lineTo(x2 - 9, y2 + 5); g.fill();
      const mx = (x1 + x2) / 2, my = e.lane ?? (y1 + y2) / 2; g.font = '10px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle'; const inf = infos.get(e);
      const label = PRODUCTS[e.product].name + (inf ? ' ' + money2(inf.unit + inf.tr) : ''), sfx = inf && inf.share >= HAUL_WARN ? ' · ' + Math.round(inf.share * 100) + '% haul' : '';
      const tw = g.measureText(label).width; g.font = 'bold 10px system-ui'; const sw = sfx ? g.measureText(sfx.slice(3)).width : 0; g.font = '10px system-ui'; const tk = e.truck ? 22 : 0; // room for the truck icon left of the label
      const x0 = mx - tw / 2, bw = Math.max(tw, sw) + 6 + tk, bh = sfx ? 26 : 14, top = sfx ? my - 13 : my - 7; // the haul share goes on a second line
      g.fillStyle = '#efece0'; g.fillRect(mx - Math.max(tw, sw) / 2 - 3 - tk, top, bw, bh); g.fillStyle = pcol(e.product); g.fillText(label, x0, sfx ? my - 6 : my);
      if (sfx) { g.fillStyle = '#b3261e'; g.font = 'bold 10px system-ui'; g.textAlign = 'center'; g.fillText(sfx.slice(3), mx, my + 6); g.textAlign = 'left'; g.font = '10px system-ui'; }
      if (e === weakest) { g.strokeStyle = '#b3261e'; g.lineWidth = 1.5; g.strokeRect(mx - Math.max(tw, sw) / 2 - 4 - tk, top - 1, bw + 2, bh + 2); }
      if (e.truck) truckIcon(g, mx - Math.max(tw, sw) / 2 - tk, my - 6, e.truck === 'on' ? '#2c3f66' : '#b3261e');
      g.globalAlpha = 1;
    }
    for (const n of gr.ns) {
      const dim = hov && hov !== n.id && !gr.edges.some(e => (e.from === hov && e.to === n.id) || (e.to === hov && e.from === n.id));
      const mg = margin(n); g.globalAlpha = dim ? 0.35 : 1; g.fillStyle = marginTint(mg); g.fillRect(n.x, n.y, NW, NH); g.fillStyle = n.color; g.fillRect(n.x, n.y, 8, NH);
      // outline in the colour of the company that owns it (yours, or the rival supplier's); harbours belong to nobody: no outline. Hover lights up orange.
      const own = n.b ? S.view!.me.color : n.kind === 'ext' ? n.color : '';
      if (own || n.id === hov) { const sel = n.b && n.b.idx === S.sel; g.strokeStyle = n.id === hov ? '#ffb000' : own; g.lineWidth = n.id === hov || sel ? 3 : 2; g.strokeRect(n.x + 1, n.y + 1, NW - 2, NH - 2); }
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#222'; g.font = 'bold 12px system-ui'; g.fillText(n.label, n.x + 14, n.y + 17, NW - 20);
      g.fillStyle = '#666'; g.font = '10px system-ui'; g.fillText(n.sub, n.x + 14, n.y + 30, NW - 20);
      if (n.b && n.kind !== 'store' && n.kind !== 'harbour') { const fin = n.kind === 'bld' || n.product === n.b.product; if (fin) { g.fillStyle = '#444'; g.fillText('stock ' + num(n.b.stock.qty), n.x + 14, n.y + 42, NW - 20); } }
      if (mg) { g.fillStyle = marginInk(mg); g.font = 'bold 11px system-ui'; g.textAlign = 'right'; g.fillText(mg.m != null ? (mg.m >= 0 ? '+' : '−') + Math.abs(Math.round(mg.m * 100)) + '%' : (mg.res >= 0 ? '+' : '−') + money(Math.abs(mg.res)), n.x + NW - 8, n.y + 42); g.textAlign = 'left'; }
      if (n.issues.length) warnIcon(g, n.x + NW - 20, n.y + 5);
      const u = usage(n); if (u) { // how close to full capacity it worked last month
        const bx = n.x + 14, by = n.y + NH - 8, bw = NW - 22; g.fillStyle = '#ddd8c2'; g.fillRect(bx, by, bw, 5);
        g.fillStyle = u.f >= 0.9 ? '#2e8b3a' : u.f >= 0.5 ? '#d9a400' : '#b3261e'; g.fillRect(bx, by, bw * Math.min(1, u.f), 5);
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.strokeRect(bx + .5, by + .5, bw - 1, 4);
      }
      if (n.missing.length) { g.fillStyle = '#b3261e'; g.font = 'bold 10px system-ui'; g.fillText(tr('⚠ no ') + n.missing.map(tr).join(', '), n.x + 14, n.y + 54, NW - 20); }
      g.globalAlpha = 1;
    }
  };
  draw();
  const at = (e: MouseEvent) => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height; return gr.ns.find(n => x >= n.x && x <= n.x + NW && y >= n.y && y <= n.y + NH); };
  cv.addEventListener('mousemove', e => { const n = at(e); const id = n?.id ?? ''; if (id !== hov) { hov = id; const u = n && usage(n); cv.title = [n && margin(n)?.text, u ? u.text : '', n?.issues.length ? '⚠ ' + n.issues.join(', ') : ''].filter(Boolean).join('\n'); draw(); } });
  cv.addEventListener('mouseleave', () => { hov = ''; draw(); });
  cv.addEventListener('click', e => { const n = at(e); if (n?.b) { S.city = n.b.city; S.sel = n.b.idx; S.buildingId = n.b.id; S.tab = 'map'; focusTile(n.b.idx, 14); S.render(); } });
  const unsupplied = gr.ns.filter(n => n.missing.length); const troubled = [...new Map(gr.ns.filter(n => n.issues.length && n.b).map(n => [n.b!.id, n])).values()];
  const rows = [...infos].filter(([, i]) => i).map(([e, i]) => ({ e, i: i! })).sort((a, b) => b.i.share - a.i.share || b.i.qty - a.i.qty).slice(0, 14);
  const wi = weakest ? infos.get(weakest) : null; const wf = weakest ? gr.nodes.get(weakest.from) : null, wt = weakest ? gr.nodes.get(weakest.to) : null;
  const links = rows.length ? h('div', { class: 'col', style: 'gap:4px;margin-top:8px' }, h('div', { class: 'chartlabel' }, 'Links — what each one cost last month'),
    wi && wf && wt ? h('div', { class: 'bad small' }, `⚠ Weakest link: ${PRODUCTS[weakest!.product].name} from ${nodeName(wf)} to ${nodeName(wt)}: ${Math.round(wi.share * 100)}% of its landed price is hauling (${money2(wi.tr)} of ${money2(wi.unit + wi.tr)} a unit). A closer source, rail, or your own trucks (the buyer's Transport tab) would cut it.`) : h('div', { class: 'good small' }, '✓ Hauling stays under ' + Math.round(HAUL_WARN * 100) + '% of the price on every link.'),
    h('table', null, h('thead', null, h('tr', null, ['Goods', 'From', 'To', 'Units', 'Goods / unit', 'Haul / unit', 'Haul share', 'Carrier'].map((x, k) => h('th', { class: k >= 3 && k <= 6 ? 'num' : '' }, x)))),
      h('tbody', null, rows.map(({ e, i }) => { const f = gr.nodes.get(e.from)!, t = gr.nodes.get(e.to)!; const go = () => { const n = t.b ? t : f; if (n.b) { S.city = n.b.city; S.sel = n.b.idx; S.buildingId = n.b.id; S.tab = 'map'; focusTile(n.b.idx, 14); S.render(); } };
        return h('tr', { class: 'clickable' + (e === weakest ? ' sel' : ''), title: 'Open the buyer on the map', onclick: go },
          h('td', null, PRODUCTS[e.product].name), h('td', { class: 'small' }, nodeName(f)), h('td', { class: 'small' }, nodeName(t)), h('td', { class: 'num' }, num(i.qty)),
          h('td', { class: 'num' }, money2(i.unit) + (i.own ? ' *' : '')), h('td', { class: 'num' }, money2(i.tr)), h('td', { class: 'num ' + (i.share >= HAUL_WARN ? 'bad' : '') }, Math.round(i.share * 100) + '%'), h('td', { class: 'small' }, i.mode + (e.truck === 'on' ? ' 🚚' : ''))); }))),
    h('div', { class: 'muted small' }, '* goods from your own buildings are valued at the market price (no cash moves). Goods / unit and haul / unit are the averages of last month\'s deliveries.')) : null;
  return h('div', { class: 'col' }, h('div', { class: 'panel' }, h('h2', null, 'Supply chain'),
    h('div', { class: 'note row', style: 'gap:6px;align-items:center' }, (() => { const c = h('canvas', { width: 20, height: 13 }) as HTMLCanvasElement; truckIcon(c.getContext('2d')!, 1, 0, '#2c3f66'); return c; })(), 'hauled by your own trucks', (() => { const c = h('canvas', { width: 20, height: 13 }) as HTMLCanvasElement; truckIcon(c.getContext('2d')!, 1, 0, '#b3261e'); return c; })(), 'own trucks chosen, but last month the goods went by haulier (no depot in reach, or the fleet was full)'),
    h('div', { class: 'note' }, 'Colour and % in a box: last month\'s margin of that building (green: healthy, amber: under 8%, red: losing money). Goods between your own buildings count at the market price. On a link: the landed price per unit, and in red the share that is hauling when it passes 6%; the weakest link has a red frame.'),
    h('div', { class: 'note' }, 'Nodes: your production lines (factories, one per line), farms, mines and shops, plus the harbours and other companies you buy from. A link means goods flow from the source to the user along that connection. Hover to highlight a node\'s links, click a node to open its building.'),
    unsupplied.length ? h('div', { class: 'bad small' }, unsupplied.map(n => h('div', null, '⚠ ' + n.sub + ' · ' + n.label + ': no supply of ' + n.missing.join(', ')))) : h('div', { class: 'good small' }, '✓ Every input has a source.'),
    troubled.length ? h('div', { class: 'small', style: 'color:#8a5a00' }, troubled.map(n => h('div', null, '⚠ ' + n.b!.name + ': ' + n.issues.join(', ')))) : null,
    h('div', { 'data-keep': 'chain', style: 'overflow:auto;border:2px inset #8a8470;background:#efece0;max-height:calc(100vh - 260px)' }, cv), links));
}
