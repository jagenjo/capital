// "What changed": why this month's profit differs from last month's — by line of the books, and by building with the likely reason.
import type { View, Building } from '../../shared/types.js';
import { h, money, num, crisp, cls } from './util.js';
import { S } from './state.js';
import { focusTile } from './worldmap.js';

export interface Mover { label: string; effect: number; now: number; before: number } // effect: what it did to the profit
export interface BuildingMove { b: Building; now: number; before: number; delta: number; why: string }
export interface Changes { profit: number; before: number; movers: Mover[]; buildings: BuildingMove[] }

const LINES: [keyof View['me']['ledger'], string, 1 | -1][] = [['revenue', 'Sales', 1], ['purchases', 'Purchases', -1], ['transport', 'Transport', -1], ['wages', 'Wages', -1], ['maint', 'Upkeep & rent', -1], ['ads', 'Advertising', -1], ['interest', 'Interest', -1], ['tax', 'Tax', -1]];
/** The likely reason a building's result moved: the output, sales or deliveries that changed most between the last two months. */
function why(b: Building): string {
  const H = b.prodHist ?? []; if (H.length < 2) return ''; const a = H[H.length - 2], z = H[H.length - 1]; const bits: { w: number; t: string }[] = [];
  const chg = (x: number, y: number, label: string) => { x ||= 0; y ||= 0; if (Math.max(x, y) < 1) return; const d = (y - x) / Math.max(x, 1); if (Math.abs(d) >= 0.2) bits.push({ w: Math.abs(d), t: `${label} ${num(x)} → ${num(y)}` }); };
  const tot = (m?: Partial<Record<string, number>>): number => { let t = 0; for (const x of Object.values(m ?? {})) t += x ?? 0; return t; };
  if (b.type !== 'store') chg(a.p, z.p, 'made'); chg(a.s, z.s, 'sold'); chg(tot(a.in), tot(z.in), 'received');
  return bits.sort((x, y) => y.w - x.w).slice(0, 2).map(x => x.t).join(', ');
}
/** Null until there are two closed months to compare. */
export function changes(v: View): Changes | null {
  const L = v.me.ledger, P = v.me.prevLedger; if (!L || !P || v.turn < 2) return null;
  const movers: Mover[] = LINES.map(([k, label, sign]) => ({ label, effect: sign * ((L[k] as number) - (P[k] as number)), now: L[k] as number, before: P[k] as number })).filter(m => Math.abs(m.effect) >= 1).sort((x, y) => Math.abs(y.effect) - Math.abs(x.effect));
  const buildings = v.buildings.filter(b => (b.hist?.length ?? 0) >= 2 && !b.building).map(b => { const H = b.hist!; const now = H[H.length - 1], before = H[H.length - 2]; return { b, now, before, delta: now - before, why: why(b) }; })
    .filter(x => Math.abs(x.delta) >= 500).sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
  return { profit: L.profit, before: P.profit, movers, buildings };
}
const sgn = (x: number) => (x >= 0 ? '+' : '−') + money(Math.abs(x));
const open = (b: Building) => { S.city = b.city; S.sel = b.idx; S.buildingId = b.id; S.tab = 'map'; focusTile(b.idx, 14); S.render(); };

/** Floating bars from last month's profit, through each line's effect, to this month's. */
function waterfall(c: Changes): HTMLElement {
  const top = c.movers.slice(0, 6), rest = c.movers.slice(6).reduce((n, m) => n + m.effect, 0); const steps: { label: string; effect: number }[] = top.map(m => ({ label: m.label, effect: m.effect })); if (Math.abs(rest) >= 1) steps.push({ label: 'Other', effect: rest });
  const cols = steps.length + 2, W = Math.max(380, cols * 72), Ht = 190, L = 56, R = 8, T = 16, B = 34; const cv = crisp(h('canvas', { style: 'display:block;background:#fff;border:1px solid #b9b9b0;max-width:100%' }), W, Ht); const g = cv.getContext('2d')!;
  const levels = [c.before]; let cum = c.before; for (const s of steps) { cum += s.effect; levels.push(cum); }
  const lo = Math.min(0, ...levels, c.profit), hi = Math.max(0, ...levels, c.profit), span = Math.max(1, hi - lo) * 1.1; const Y = (v: number) => T + (hi - v) / span * (Ht - T - B) + (span - (hi - lo)) / span * 0; const bw = (W - L - R) / cols;
  g.strokeStyle = '#e2e2dc'; g.fillStyle = '#666'; g.font = '10px system-ui'; g.textAlign = 'right'; g.textBaseline = 'middle';
  for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - R, Y(v)); g.stroke(); g.fillText(money(Math.round(v)), L - 4, Y(v)); }
  g.strokeStyle = '#8b856c'; g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(W - R, Y(0)); g.stroke();
  const bar = (i: number, from: number, to: number, col: string, label: string, val: string) => { const x = L + i * bw + bw * 0.15, w = bw * 0.7, y1 = Y(Math.max(from, to)), y2 = Y(Math.min(from, to)); g.fillStyle = col; g.fillRect(x, y1, w, Math.max(2, y2 - y1));
    g.fillStyle = '#333'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '10px system-ui'; g.fillText(label, x + w / 2, Ht - 20); g.font = 'bold 10px system-ui'; g.fillStyle = col; g.fillText(val, x + w / 2, Ht - 8); };
  bar(0, 0, c.before, '#7f8c8d', 'Last month', money(c.before));
  steps.forEach((s, i) => bar(i + 1, levels[i], levels[i + 1], s.effect >= 0 ? '#2e8b3a' : '#b3261e', s.label, sgn(s.effect)));
  bar(cols - 1, 0, c.profit, '#2c3f66', 'This month', money(c.profit));
  return cv;
}
/** The full panel (Analytics tab): the bridge from last month's profit to this month's, the lines that moved, and the buildings behind it. */
export function changesPanel(v: View): HTMLElement | null {
  const c = changes(v); if (!c) return null; const d = c.profit - c.before;
  const list = (title: string, xs: BuildingMove[]) => h('div', { class: 'col', style: 'gap:2px;min-width:260px;flex:1' }, h('div', { class: 'chartlabel' }, title),
    xs.length ? xs.map(x => h('div', { class: 'row small clickable', style: 'gap:6px;flex-wrap:nowrap', title: 'Open on the map', onclick: () => open(x.b) }, h('b', { class: cls(x.delta), style: 'min-width:78px;text-align:right' }, sgn(x.delta)), h('span', null, x.b.name, x.why ? h('span', { class: 'muted' }, ' · ' + x.why) : null))) : h('div', { class: 'muted small' }, 'Nothing moved by more than $500.'));
  return h('div', { class: 'panel col', style: 'gap:8px' }, h('h2', null, 'What changed since last month'),
    h('div', null, 'Profit after tax ', h('b', { class: cls(c.profit) }, money(c.profit)), ' vs ', h('b', null, money(c.before)), ' last month: ', h('b', { class: cls(d) }, sgn(d)), '.'),
    h('div', { style: 'overflow:auto' }, waterfall(c)),
    h('div', { class: 'row', style: 'gap:16px;align-items:flex-start' }, list('Buildings that got worse', c.buildings.filter(x => x.delta < 0).slice(0, 5)), list('Buildings that got better', c.buildings.filter(x => x.delta > 0).slice(0, 5))),
    h('div', { class: 'note' }, 'Bars show what each line of the books did to the profit (a cost that rose is red). Building figures are their operating result, with goods between your own buildings at market price; the reason is what changed most in their output, sales or deliveries.'));
}
