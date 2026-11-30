// Logistics: every supply link (a factory input, a shop shelf, a farm's supplies) chooses how its goods travel, and companies can run
// their own truck fleets from truck depots.
//  · Hired haulier: the default. Priced per unit by the cheapest tile route (as before); the usual monthly shipping limit between cities.
//  · Own trucks: about a third of the haulier's price per unit (fuel and wear), but the fleet has fixed costs (the trucks, their drivers and
//    upkeep) and a monthly capacity (units × route points). It needs one of your depots within reach of either end; what the fleet cannot
//    carry goes by haulier. Refrigerated trucks carry perishables without losses.
//  · Rail freight: cheap per unit plus a terminal fee, with a minimum load; both ends must be on the same rail network. Ships much more.
//  · Sea freight: port to port, cheapest for long hauls, with terminal fees and a minimum load; perishables lose more on the way.
import { PRODUCTS, BUILDINGS, type ProductId } from './data.js';
import type { GameState, Building, Action, Carrier, TruckShop } from './types.js';
import { haulPath, haulCost, railLink, cityTile, cityWage, fmtMoney, overdraftLimit, rnd, HAUL_K, RAIL_SHIP_MUL } from './engine.js';
import { nearestCity } from './world.js';
import { CFG, onConfig } from './config.js';

type Res = { ok: true; info?: string } | { error: string };
const err = (e: string): Res => ({ error: e });

export const CARRIERS: { key: Carrier; name: string; desc: string }[] = [
  { key: 'haulier', name: 'Hired haulier', desc: 'A transport company carries it: paid per unit by the route. Always available.' },
  { key: 'truck', name: 'Own trucks', desc: 'Your fleet from a truck depot near either end: about a third of the haulier price per unit; the fleet has fixed costs and a capacity. What does not fit goes by haulier.' },
  { key: 'rail', name: 'Rail freight', desc: `Cheap per unit plus terminal fees, minimum load ${50} units a month (you pay for at least that). Both ends must be on the same rail network. Ships far more between cities.` },
  { key: 'sea', name: 'Sea freight', desc: `Port to port: the cheapest for long hauls, with port fees and a minimum load of ${100} units. Perishables lose more on the way.` },
];
export let TRUCK_CAP = CFG.TRUCK_CAP, REEFER_CAP = CFG.REEFER_CAP, MAX_TRUCKS = CFG.MAX_TRUCKS, TRUCK_RESALE = CFG.TRUCK_RESALE; // capacity: units × route points a month (a median route between cities is ~550 points)
export let TRUCK_RATE = CFG.TRUCK_RATE, DEPOT_REACH = CFG.DEPOT_REACH;
/** Depot trucks are the Trucks product. They come from your own factories (export cells: free), from shops on the map that stock them
 *  (their shelf price, paid to the shop's owner) or from the second-hand market (cheaper, lower quality). A truck's quality (0-100) sets how
 *  much it carries: TRUCK_Q_MIN of the full capacity at quality 0. Refrigerated trucks need a REEFER_KIT on top. Sold trucks fetch TRUCK_RESALE
 *  of their value (which falls with quality). */
export let REEFER_KIT = CFG.REEFER_KIT, TRUCK_Q_MIN = CFG.TRUCK_Q_MIN, USED_OFFERS = CFG.USED_OFFERS, USED_LIFE = CFG.USED_LIFE;
export const truckValue = (market: Record<string, { idx: number }>) => Math.round(PRODUCTS.trucks.basePrice * (market.trucks?.idx ?? 1));
export const qualityK = (q: number) => TRUCK_Q_MIN + (1 - TRUCK_Q_MIN) * Math.max(0, Math.min(100, q)) / 100;
/** Trucks finished in your own factories' export cells, ready to go into service (and their average quality). */
export function ownTrucks(bs: Building[], owner: string): { n: number; q: number } {
  let n = 0, qs = 0; for (const b of bs) if (b.owner === owner) for (const c of b.layout ?? []) if (c.m === 'export' && c.product === 'trucks' && c.stock) { const k = Math.floor(c.stock.qty); n += k; qs += k * c.stock.q; }
  return { n, q: n ? Math.round(qs / n) : 0 };
}
/** Shops on the map with trucks on a shelf. */
export function truckShops(s: GameState): TruckShop[] {
  const out: TruckShop[] = [];
  for (const b of Object.values(s.buildings)) if (b.type === 'store' && !b.building) b.slots.forEach((sl, i) => { if (sl.product === 'trucks' && sl.stock.qty >= 1) out.push({ building: b.id, slot: i, name: b.name, city: b.city, owner: b.owner, price: sl.price, qty: Math.floor(sl.stock.qty), q: Math.round(sl.stock.q) }); });
  return out.sort((x, y) => x.price - y.price);
}
/** The second-hand market: offers stay up to USED_LIFE months; new ones (quality 15-70, priced by quality) fill it up to USED_OFFERS. Once a month. */
export function refreshUsedTrucks(s: GameState) {
  const list = (s.usedTrucks ??= []).filter(o => s.turn - o.since < USED_LIFE); const v = truckValue(s.market);
  while (list.length < USED_OFFERS) { const q = Math.round(15 + rnd(s) * 55); list.push({ id: s.nextId++, q, since: s.turn, price: Math.round(v * (0.2 + 0.55 * q / 100) * (0.9 + rnd(s) * 0.2) / 100) * 100 }); }
  s.usedTrucks = list.sort((a, b) => b.q - a.q);
}
export let RAIL_RATE = CFG.RAIL_RATE, RAIL_TERMINAL = CFG.RAIL_TERMINAL, RAIL_MIN = CFG.RAIL_MIN, SEA_TILE = CFG.SEA_TILE, SEA_TERMINAL = CFG.SEA_TERMINAL, SEA_MIN = CFG.SEA_MIN;
/** Share of a perishable good's monthly spoilage lost on the way, per carrier (refrigerated trucks lose nothing). */
export const TRANSIT_SPOIL: Record<Carrier, number> = { haulier: 0.5, truck: 0.5, rail: 0.5, sea: 1.5 };
export const perishable = (p: ProductId) => PRODUCTS[p].spoil >= CFG.PERISHABLE_AT;

export const carrierOf = (b: Building, p: ProductId): Carrier => b.carriers?.[p] ?? 'haulier';
const tilesApart = (s: GameState, a: number, b: number) => { const w = s.world!.w; return Math.hypot(a % w - b % w, ((a / w) | 0) - ((b / w) | 0)); };
const cheb = (s: GameState, a: number, b: number) => { const w = s.world!.w; return Math.max(Math.abs(a % w - b % w), Math.abs(((a / w) | 0) - ((b / w) | 0))); };
/** The port city nearest to a tile, if that city has a port. */
const portOf = (s: GameState, idx: number) => { const c = s.cities[nearestCity(s.cities, idx)]; return c?.port ? c : null; };

/** The company's open depots that can serve a route (within reach of either end). */
export function depotsFor(s: GameState, owner: string, from: number, to: number): Building[] {
  return Object.values(s.buildings).filter(b => b.owner === owner && b.type === 'depot' && !b.building && b.fleet && (cheb(s, b.idx, from) <= DEPOT_REACH || cheb(s, b.idx, to) <= DEPOT_REACH));
}
/** Monthly capacity of a depot's fleet (units × route points), standard and refrigerated, scaled by its condition. */
export const fleetCap = (b: Building) => { const k = Math.max(0.2, (b.condition ?? 100) / 100); return { std: (b.fleet?.trucks ?? 0) * TRUCK_CAP * k * qualityK(b.fleet?.q ?? 100), reefer: (b.fleet?.reefers ?? 0) * REEFER_CAP * k * qualityK(b.fleet?.qR ?? 100) }; };

/** Why a carrier cannot serve this route (null = it can). */
export function routeIssue(s: GameState, buyer: Building, from: number, mode: Carrier): string | null {
  if (mode === 'haulier') return null;
  if (mode === 'rail') return railLink(s, from, buyer.idx) ? null : 'No railway links the two ends';
  if (mode === 'sea') { const a = portOf(s, from), b = portOf(s, buyer.idx); return !a || !b ? 'Both ends need a port city nearby' : a === b ? 'Both ends are at the same port: no sea leg' : null; }
  const ds = depotsFor(s, buyer.owner, from, buyer.idx); if (!ds.length) return `None of your truck depots is within ${DEPOT_REACH} tiles of either end`;
  return ds.some(d => (d.fleet!.trucks + d.fleet!.reefers) > 0) ? null : 'Your depots near this route have no trucks';
}
/** Transport cost of one unit by a carrier (before minimum loads and fleet limits). `tm` is the company's transportation research factor. */
export function unitCost(s: GameState, buyer: Building, p: ProductId, from: number, mode: Carrier, tm = 1): number {
  const to = buyer.idx, k = PRODUCTS[p].basePrice * HAUL_K;
  if (mode === 'truck') return haulCost(s, p, from, to) * TRUCK_RATE * tm;
  if (mode === 'rail') return (haulCost(s, p, from, to) * RAIL_RATE + k * RAIL_TERMINAL) * tm;
  if (mode === 'sea') { const a = portOf(s, from), b = portOf(s, to); if (a && b) { const pa = cityTile(s, a), pb = cityTile(s, b);
    return k * (haulPath(s, from, pa) + haulPath(s, pb, to) + tilesApart(s, pa, pb) * SEA_TILE + 2 * SEA_TERMINAL) * tm; } }
  return haulCost(s, p, from, to) * tm;
}
/** How much more than its normal shipping limit a facility can send to this buyer by this carrier (the limit applies between cities). */
export function shipMult(s: GameState, buyer: Building, from: number, mode: Carrier, base: number): number {
  if (routeIssue(s, buyer, from, mode)) return base;
  return Math.max(base, mode === 'rail' ? RAIL_SHIP_MUL * 1.6 : mode === 'sea' ? 3 : mode === 'truck' ? 2.5 : base);
}
/** The carrier in use for a link and its per-unit cost (falls back to the haulier when the chosen one cannot serve the route). */
export function linkCost(s: GameState, buyer: Building, p: ProductId, from: number, tm = 1): { mode: Carrier; unit: number; issue: string | null } {
  const want = carrierOf(buyer, p); const issue = routeIssue(s, buyer, from, want); const mode = issue ? 'haulier' : want;
  return { mode, unit: unitCost(s, buyer, p, from, mode, tm), issue };
}

/** Moves n units to the buyer: returns the transport bill and the units lost on the way, uses fleet capacity, and records the month's figures on the buyer. */
export function ship(s: GameState, buyer: Building, p: ProductId, from: number, n: number, tm = 1): { cost: number; lost: number } {
  if (n <= 0) return { cost: 0, lost: 0 };
  const want = carrierOf(buyer, p); const issue = routeIssue(s, buyer, from, want); let mode: Carrier = issue ? 'haulier' : want;
  const sp = perishable(p) ? PRODUCTS[p].spoil : 0; let cost = 0, lost = 0, note = issue ? issue + ': sent by haulier' : '';
  if (mode === 'truck') {
    const pts = Math.max(5, haulPath(s, from, buyer.idx)); let left = n; const unit = unitCost(s, buyer, p, from, 'truck', tm);
    for (const d of depotsFor(s, buyer.owner, from, buyer.idx)) {
      const cap = fleetCap(d), f = d.fleet!;
      const lanes: ['usedR' | 'used', number, number][] = sp ? [['usedR', cap.reefer, 0], ['used', cap.std, TRANSIT_SPOIL.truck]] : [['used', cap.std, 0], ['usedR', cap.reefer, 0]];
      for (const [key, total, spoil] of lanes) {
        if (left <= 1e-6) break; const room = Math.max(0, total - f[key]); const m = Math.min(left, room / pts); if (m <= 1e-6) continue;
        f[key] += m * pts; f.served = (f.served ?? 0) + m; left -= m; cost += m * unit; lost += m * sp * spoil;
      }
    }
    if (left > 1e-6) { cost += left * unitCost(s, buyer, p, from, 'haulier', tm); lost += left * sp * TRANSIT_SPOIL.haulier; note = `Your fleet was full: ${Math.round(left)} units went by haulier`; }
  } else {
    const unit = unitCost(s, buyer, p, from, mode, tm); const min = mode === 'rail' ? RAIL_MIN : mode === 'sea' ? SEA_MIN : 0;
    cost = unit * Math.max(n, min); lost = n * sp * TRANSIT_SPOIL[mode];
    if (min && n < min) note = `Below the minimum load: paid for ${min} units`;
  }
  lost = Math.min(n, lost);
  const h = ((buyer.haul ??= {})[p] ??= { mode, qty: 0, cost: 0, lost: 0 }); h.mode = mode; h.qty += n; h.cost += cost; h.lost += lost; if (note) h.note = note;
  return { cost, lost };
}

/** Choosing a link's carrier, and buying or selling trucks at a depot. */
export function logisticsAction(s: GameState, cid: string, a: Action): Res {
  const c = s.companies.find(x => x.id === cid)!;
  if (a.type === 'setCarrier') {
    const b = s.buildings[a.id]; if (!b || b.owner !== cid) return err('Not your building');
    if (!CARRIERS.some(x => x.key === a.carrier)) return err('Unknown carrier'); if (!PRODUCTS[a.product]) return err('Unknown product');
    b.carriers ??= {}; if (a.carrier === 'haulier') delete b.carriers[a.product]; else b.carriers[a.product] = a.carrier; return { ok: true };
  }
  if (a.type === 'buyTrucks') {
    const b = s.buildings[a.id]; if (!b || b.owner !== cid || b.type !== 'depot') return err('Trucks are kept at a truck depot');
    if (b.building) return err('The depot is still under construction');
    const f = (b.fleet ??= { trucks: 0, reefers: 0, used: 0, usedR: 0 }); const reefer = a.kind === 'reefer'; const key = reefer ? 'reefers' : 'trucks', qk = reefer ? 'qR' : 'q';
    const n = Math.round(+a.n); if (!Number.isFinite(n) || n === 0) return err('How many trucks?');
    const kit = reefer ? REEFER_KIT : 0; const value = (q: number) => Math.round(truckValue(s.market) * qualityK(q)) + kit; // what a truck is worth on the books
    if (n < 0) { // sell
      const m = Math.min(-n, f[key]); if (!m) return err('No such trucks to sell'); const q = f[qk] ?? 100;
      const back = Math.round(m * value(q) * TRUCK_RESALE * Math.max(0.2, b.condition / 100)); c.cash += back; b.invested = Math.max(BUILDINGS.depot.cost * 0.5, b.invested - m * value(q)); f[key] -= m;
    } else {
      if (f.trucks + f.reefers + n > MAX_TRUCKS) return err(`A depot holds at most ${MAX_TRUCKS} trucks`);
      const from = a.from ?? 'own'; let got = 0, q = 0, cost = 0; let pay: (() => void) | null = null;
      if (from === 'own') {
        const own = ownTrucks(Object.values(s.buildings), cid); got = Math.min(n, own.n); if (!got) return err('Your factories have no finished trucks in their export cells');
        cost = got * kit; q = own.q;
        pay = () => { let left = got; for (const o of Object.values(s.buildings)) { if (o.owner !== cid) continue; for (const cl of o.layout ?? []) { if (left <= 0) break; if (cl.m === 'export' && cl.product === 'trucks' && cl.stock) { const k = Math.min(left, Math.floor(cl.stock.qty)); cl.stock.qty -= k; left -= k; } } } };
      } else if (from.startsWith('shop:')) {
        const [bid, si] = from.slice(5).split('#'); const shop = s.buildings[bid]; const sl = shop?.type === 'store' ? shop.slots[+si] : undefined;
        if (!shop || !sl || sl.product !== 'trucks' || sl.stock.qty < 1) return err('That shop has no trucks left');
        got = Math.min(n, Math.floor(sl.stock.qty)); q = Math.round(sl.stock.q); const mine = shop.owner === cid; cost = got * ((mine ? 0 : sl.price) + kit);
        pay = () => { sl.stock.qty -= got; if (!mine) { const o = s.companies.find(x => x.id === shop.owner); const rev = got * sl.price; if (o) { o.cash += rev; o.ledger.revenue += rev; o.news.push({ turn: s.turn, text: `${c.name} bought ${got} truck${got === 1 ? '' : 's'} at ${shop.name} for ${fmtMoney(rev)}.` }); } shop.report.revenue += rev; shop.report.sold += got; sl.sold += got; sl.revenue += rev; } };
      } else if (from.startsWith('used:')) {
        const id = +from.slice(5); const i = (s.usedTrucks ?? []).findIndex(o => o.id === id); if (i < 0) return err('That truck has been sold');
        const o = s.usedTrucks![i]; got = 1; q = o.q; cost = o.price + kit; pay = () => { s.usedTrucks!.splice(i, 1); };
      } else return err('Where from?');
      if (c.cash - cost < -overdraftLimit(s, c)) return err(`Not enough cash (need ${fmtMoney(cost)})`);
      pay!(); c.cash -= cost; c.ledger.purchases += cost; b.invested += got * value(q);
      f[qk] = Math.round(((f[qk] ?? 100) * f[key] + q * got) / (f[key] + got)); f[key] += got;
    }
    b.workers = f.trucks + f.reefers; b.wage = cityWage(s, b.city); // one driver per truck
    return { ok: true };
  }
  return err('Bad action');
}

// ---- the economy's tunable values follow the config (shared/config.ts): these constants are copied from it now and after every change
onConfig(() => {
  TRANSIT_SPOIL.haulier = TRANSIT_SPOIL.truck = TRANSIT_SPOIL.rail = CFG.TRANSIT_SPOIL_LAND; TRANSIT_SPOIL.sea = CFG.TRANSIT_SPOIL_SEA;
  TRUCK_CAP = CFG.TRUCK_CAP; REEFER_CAP = CFG.REEFER_CAP; MAX_TRUCKS = CFG.MAX_TRUCKS; TRUCK_RESALE = CFG.TRUCK_RESALE; TRUCK_RATE = CFG.TRUCK_RATE; DEPOT_REACH = CFG.DEPOT_REACH; REEFER_KIT = CFG.REEFER_KIT; TRUCK_Q_MIN = CFG.TRUCK_Q_MIN; USED_OFFERS = CFG.USED_OFFERS; USED_LIFE = CFG.USED_LIFE; RAIL_RATE = CFG.RAIL_RATE; RAIL_TERMINAL = CFG.RAIL_TERMINAL; RAIL_MIN = CFG.RAIL_MIN; SEA_TILE = CFG.SEA_TILE; SEA_TERMINAL = CFG.SEA_TERMINAL; SEA_MIN = CFG.SEA_MIN;
});
