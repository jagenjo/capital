// Ideas from your people: managers (about the facility they run) and advisors (about their field) suggest concrete ways to improve your facilities.
import { PRODUCTS, ASPECTS, type ProductId } from './data.js';
import type { GameState, Company, Building, Idea, Person } from './types.js';
import { areaInfo, requiredWorkers, EXPAND_TYPES, retailRef, landedOf, bestSourceCost, capacity } from './engine.js';

type Raw = { kind: Idea['kind']; text: string; tone: 'good' | 'bad' | 'info'; w: number; building: string };
const nm = (p: ProductId) => PRODUCTS[p].name;
const price = (n: number) => '$' + (n >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(2));

/** Everything worth saying about one facility, with a weight (more = more urgent). */
function about(s: GameState, c: Company, b: Building): Raw[] {
  const out: Raw[] = []; const add = (kind: Raw['kind'], text: string, tone: Raw['tone'], w: number) => out.push({ kind, text, tone, w, building: b.id });
  if (b.building || b.mall || b.type === 'mall') return out;
  const need = requiredWorkers(b);
  // --- people: understaffed
  if (b.type !== 'rd' && b.workers < need * 0.95) add('staff', `${b.name} has ${b.workers} of the ${need} workers it needs: hire ${need - b.workers} more so it can keep up with demand.`, 'bad', 6);
  // --- land: more tiles for extractive facilities
  if (EXPAND_TYPES.includes(b.type) && !b.off) { const a = areaInfo(s, b); if (a.max > a.count) add('expand', `Buy ${a.max - a.count} more tile${a.max - a.count === 1 ? '' : 's'} around ${b.name}: each one adds +20% output.`, 'good', 4 + Math.min(3, (a.max - a.count) / 4)); }
  // --- upkeep
  if (b.type !== 'rd' && b.condition < 60) add('maint', `${b.name} is run down (condition ${Math.round(b.condition)}%): raise its maintenance before output drops further.`, 'bad', 5);
  if (b.type === 'store') {
    for (const sl of b.slots) { if (!sl.product) continue; const p = sl.product; const ref = retailRef(s, b.city, p);
      if (sl.lost > 1 && sl.stock.qty < Math.max(1, sl.order * 0.2)) add('order', `${nm(p)} at ${b.name} lost ${Math.round(sl.lost)} sales for lack of stock: raise the order (now ${sl.order} a month) or find more supply.`, 'bad', 5 + Math.min(2, sl.lost / 100));
      else if (sl.stock.qty < 1 && sl.sold > 0 && sl.sold >= sl.order * 0.9 && sl.price <= ref * 1.15) add('price', `${nm(p)} sells out every month at ${b.name} (${price(sl.price)}, market ${price(ref)}): raise the price a little.`, 'good', 4);
      else if (sl.stock.qty > sl.order * 0.9 && sl.sold < sl.order * 0.5 && sl.price > ref * 1.08) add('price', `${nm(p)} is not moving at ${b.name}: ${price(sl.price)} against a market price of ${price(ref)}. Lower the price.`, 'bad', 4);
      if (sl.source) { const cur = landedOf(s, b, p, sl.source); const best = bestSourceCost(s, b, p); if (cur != null && best.id && best.id !== sl.source && best.cost < cur * 0.92) add('supplier', `${nm(p)} for ${b.name} costs ${price(cur)} landed; ${sourceName(s, best.id)} offers it at ${price(best.cost)} (${Math.round((1 - best.cost / cur) * 100)}% less). Change the supplier.`, 'good', 4 + (1 - best.cost / cur) * 5); }
      if (c.brand[p] < 20 && !(s.adContracts ?? []).some(x => x.owner === c.id && x.product === p) && sl.sold > 0) add('marketing', `Advertise ${nm(p)}: its brand is only ${Math.round(c.brand[p])}. A campaign makes your shelves more attractive.`, 'info', 3);
    }
  } else if (b.product && b.type !== 'rd') {
    const p = b.product; const P = PRODUCTS[p]; const mk = P.basePrice * s.market[p].idx;
    const stock = b.type === 'factory' ? (b.layout ?? []).reduce((n, x) => n + (x.m === 'export' ? x.stock?.qty ?? 0 : 0), 0) : b.stock.qty; const lp = b.type === 'factory' ? (b.layout ?? []).find(x => x.m === 'export' && x.product === p)?.listPrice : b.listPrice;
    if (lp != null && stock > capacity(b) * 1.2) add('price', `${b.name} piles up ${nm(p)} (${Math.round(stock)} in stock): lower its price (${price(lp)} against ${price(mk)}) or sell on the world market.`, 'bad', 5);
    else if (lp != null && lp < mk * 0.9 && stock < capacity(b) * 0.1 && b.report.produced > 0) add('price', `${b.name} sells all its ${nm(p)} at ${price(lp)}, below the market price ${price(mk)}: ask for more.`, 'good', 4);
    if (b.type === 'factory') for (const cell of b.layout ?? []) { if (cell.m !== 'import' || !cell.product || !cell.source) continue; const cur = landedOf(s, b, cell.product, cell.source); const best = bestSourceCost(s, b, cell.product);
      if (cur != null && best.id && best.id !== cell.source && best.cost < cur * 0.92) add('supplier', `${nm(cell.product)} for ${b.name} costs ${price(cur)} landed; ${sourceName(s, best.id)} offers it at ${price(best.cost)} (${Math.round((1 - best.cost / cur) * 100)}% less). Change the supplier.`, 'good', 4 + (1 - best.cost / cur) * 5); }
    if (c.tech[p] < 35 && !Object.values(s.buildings).some(x => x.owner === c.id && x.type === 'rd' && x.product === p && !x.prospect)) add('rd', `Put an R&D lab to work on ${nm(p)}: its quality level is only ${Math.round(c.tech[p])}, and better goods sell for more.`, 'info', 3 + (35 - c.tech[p]) / 10);
    else if (c.tech[p] >= 35 && c.skill?.productivity?.[p] == null && !Object.values(s.buildings).some(x => x.owner === c.id && x.type === 'rd' && x.product === p)) add('rd', `Research ${nm(p)} ${ASPECTS.productivity.name.toLowerCase()} or ${ASPECTS.efficiency.name.toLowerCase()} in an R&D lab: ${ASPECTS.productivity.desc.toLowerCase()}`, 'info', 2.5);
  }
  return out;
}
const sourceName = (s: GameState, id: string): string => { if (id.startsWith('harbour:')) return 'the harbour of ' + s.cities[+id.slice(8)]?.name; const b = s.buildings[id.split('#')[0]]; return b ? b.name + (s.companies.find(x => x.id === b.owner)?.name ? ' (' + s.companies.find(x => x.id === b.owner)!.name + ')' : '') : 'another source'; };

/** The suggestions of the people you employ. Better people (and a manager in his own kind of building) come up with more of them. */
export function ideas(s: GameState, c: Company): Idea[] {
  const out: Idea[] = []; const used = new Set<string>(); const mine = Object.values(s.buildings).filter(b => b.owner === c.id);
  const give = (p: Person, list: Raw[], n: number, role: 'manager' | 'advisor') => {
    for (const r of list.sort((x, y) => y.w - x.w)) { if (n <= 0) break; const key = r.kind + ':' + r.building + ':' + r.text.slice(0, 40); if (used.has(key)) continue; used.add(key); n--; out.push({ who: p.name, personId: p.id, portrait: p.portrait, role, kind: r.kind, text: r.text, tone: r.tone, building: r.building, w: r.w }); }
  };
  for (const p of c.staff ?? []) {
    if (p.kind === 'manager') {
      const b = p.assigned ? s.buildings[p.assigned] : undefined;
      if (!b || b.owner !== c.id) { out.push({ who: p.name, personId: p.id, portrait: p.portrait, role: 'manager', kind: 'staff', text: `I am not running anything: assign me to a facility and I will tell you how to improve it.`, tone: 'info', w: 1 }); continue; }
      give(p, about(s, c, b), 1 + Math.floor((p.eff + p.prod + p.exp) / 10) + (p.spec === b.type ? 1 : 0), 'manager');
    } else if (p.kind === 'advisor') {
      const cats: Record<string, Idea['kind'][]> = { production: ['staff', 'expand', 'maint', 'order'], market: ['price', 'supplier', 'marketing', 'order'], finance: ['rd', 'supplier'], intel: ['price', 'marketing'] };
      const want = cats[p.spec] ?? []; const list = mine.flatMap(b => about(s, c, b)).filter(r => want.includes(r.kind));
      give(p, list, 1 + Math.floor(p.skill / 3), 'advisor');
    }
  }
  return out.sort((x, y) => y.w - x.w);
}
