// The tables of the economy that can be tuned: one row per product, building, terrain, lender, medium... and a few columns each.
// The values live in the config file (tables section); this module knows what the tables are, reads their defaults from the game's data,
// and copies the current values into the data (and reprices the goods) whenever the config changes.
import { PRODUCT_LIST, PRODUCTS, BUILDINGS, BUILD_TURNS, TERRAIN_INFO, LENDERS, MEDIA, CATEGORY_NAME, repriceProducts, type ProductId, type BuildingType, type Terrain } from './data.js';
import { TASTE, TIERS, TIER_NAME, FACTORY_POLLUTION } from './engine.js';
import { TABLE_VALUES, onConfig, type TableValues } from './config.js';

export interface TableCol { key: string; label: string; desc: string; min: number; max: number; step: number }
export interface TableRow { id: string; label: string; note?: string; cols?: string[] } // cols: the columns that apply to this row (default: all)
export interface TableDef { id: string; cat: string; title: string; desc: string; cols: TableCol[]; rows: TableRow[] }

const col = (key: string, label: string, desc: string, min: number, max: number, step: number): TableCol => ({ key, label, desc, min, max, step });
const prods = PRODUCT_LIST;
export const TABLE_DEFS: TableDef[] = [
  { id: 'products', cat: 'Production & facilities', title: 'Goods', desc: 'What it takes to make each good and how it is demanded. The base price of a made good follows from its ingredients, its crew and its output, so changing them reprices the chain.',
    cols: [col('cap', 'Output', 'Units one production line makes in a month.', 1, 100000, 1), col('workers', 'Crew', 'Workers one line needs.', 0, 500, 1), col('spoil', 'Spoilage', 'Share of the stock that spoils every month.', 0, 1, 0.005),
      col('rawPrice', 'Raw price', 'Base price of a raw good (made goods are priced from their ingredients).', 1, 10000, 1), col('demandPerK', 'Demand', 'Consumer goods: units people buy a month for every 1000 inhabitants.', 0, 100, 0.1), col('research', 'Research', 'Hi-tech goods: research points needed to manufacture them.', 0, 5000, 5), col('grow', 'Growing time', 'Farm goods: months before the first harvest after a farm switches to this crop or herd.', 0, 36, 1)],
    rows: prods.map(p => ({ id: p.id, label: p.name, note: CATEGORY_NAME[p.category] + (p.kind === 'raw' ? ' · raw' : p.kind === 'consumer' ? ' · consumer' : ' · intermediate'), cols: ['cap', 'workers', 'spoil', ...(p.kind === 'raw' ? ['rawPrice'] : []), ...(p.kind === 'consumer' ? ['demandPerK'] : []), ...(p.research != null ? ['research'] : []), ...(p.grow != null ? ['grow'] : [])] })) },
  { id: 'taste', cat: 'Shoppers & demand', title: 'Who buys what', desc: 'How much more (or less) of each good every kind of neighbourhood buys, compared with the average (1 = average). Every tile with inhabitants buys by its kind: countryside, town, suburb, downtown or luxury quarter.',
    cols: TIERS.map(k => col(k, TIER_NAME[k], 'Demand of the people of the ' + k + ' tiles.', 0, 5, 0.05)),
    rows: prods.filter(p => p.kind === 'consumer').map(p => ({ id: p.id, label: p.name, note: CATEGORY_NAME[p.category] })) },
  { id: 'buildings', cat: 'Production & facilities', title: 'Buildings', desc: 'What every kind of facility costs to build, how much it costs to keep and how long it takes to build.',
    cols: [col('cost', 'Cost', 'Price of the installation (land and construction tax are extra).', 0, 100000000, 1000), col('maintPct', 'Upkeep %', 'Monthly maintenance as a percentage of the invested value.', 0, 20, 0.05), col('buildTurns', 'Build time', 'Months before it opens.', 0, 36, 1)],
    rows: (Object.keys(BUILDINGS) as BuildingType[]).map(t => ({ id: t, label: BUILDINGS[t].name })) },
  { id: 'terrain', cat: 'Land, taxes & construction', title: 'Land prices', desc: 'The price of a lot of each kind of terrain (before the city\'s population adds to it).',
    cols: [col('price', 'Price', 'Land price of one tile.', 0, 10000000, 500)],
    rows: (Object.keys(TERRAIN_INFO) as Terrain[]).map(t => ({ id: t, label: TERRAIN_INFO[t].name })) },
  { id: 'pollution', cat: 'Cities & growth', title: 'Pollution of factories', desc: 'How much each good\'s factories foul the air (0 = clean, 1 = a steel mill).',
    cols: [col('pollution', 'Pollution', 'Air pollution made by a factory of this good.', 0, 2, 0.05)],
    rows: prods.filter(p => p.kind !== 'raw').map(p => ({ id: p.id, label: p.name })) },
  { id: 'lenders', cat: 'Finance & stocks', title: 'Lenders', desc: 'The banks that lend to companies: rates, how much they lend and how much they need as collateral.',
    cols: [col('rate', 'Rate', 'Monthly interest without collateral.', 0, 0.3, 0.0005), col('securedRate', 'Secured rate', 'Monthly interest with collateral.', 0, 0.3, 0.0005), col('base', 'Base loan', 'Loan available to any company.', 0, 100000000, 10000), col('nwFrac', 'Net worth share', 'Extra credit as a share of the company\'s net worth.', 0, 5, 0.05),
      col('ltv', 'Collateral value', 'Share of the collateral\'s value that can be borrowed.', 0, 1, 0.05), col('min', 'Smallest loan', 'The least this lender lends.', 0, 10000000, 5000)],
    rows: LENDERS.map(l => ({ id: l.id, label: l.name })) },
  { id: 'media', cat: 'Media & contracts', title: 'Advertising media', desc: 'Newspapers, radios and TV channels where companies advertise.',
    cols: [col('fee', 'Monthly fee', 'Price of a month of advertising.', 0, 5000000, 500), col('lev', 'Reach', 'How strongly it lifts a brand.', 0.5, 10, 0.05), col('slots', 'Slots', 'Companies that can advertise at once.', 1, 50, 1)],
    rows: MEDIA.map(m => ({ id: m.id, label: m.name, note: m.kind })) },
];

type Read = (row: string, col: string) => number | undefined;
type Write = (row: string, col: string, v: number) => void;
const hasTaste = (id: string) => TASTE[id as ProductId] !== undefined;
const ACCESS: Record<string, { read: Read; write: Write }> = {
  products: { read: (r, c) => { const p = PRODUCTS[r as ProductId]; return p ? (p as unknown as Record<string, number | undefined>)[c] : undefined; }, write: (r, c, v) => { (PRODUCTS[r as ProductId] as unknown as Record<string, number>)[c] = v; } },
  taste: { read: (r, c) => (TASTE[r as ProductId] ?? [1, 1, 1, 1, 1])[TIERS.indexOf(c as never)], write: (r, c, v) => { const n = [...(TASTE[r as ProductId] ?? [1, 1, 1, 1, 1])]; n[TIERS.indexOf(c as never)] = v; TASTE[r as ProductId] = n; } },
  buildings: { read: (r, c) => c === 'buildTurns' ? BUILD_TURNS[r as BuildingType] : (BUILDINGS[r as BuildingType] as unknown as Record<string, number>)[c], write: (r, c, v) => { if (c === 'buildTurns') BUILD_TURNS[r as BuildingType] = v; else (BUILDINGS[r as BuildingType] as unknown as Record<string, number>)[c] = v; } },
  terrain: { read: (r) => TERRAIN_INFO[r as Terrain]?.price, write: (r, _c, v) => { TERRAIN_INFO[r as Terrain].price = v; } },
  pollution: { read: (r) => FACTORY_POLLUTION[r as ProductId] ?? 0, write: (r, _c, v) => { if (v > 0) FACTORY_POLLUTION[r as ProductId] = v; else delete FACTORY_POLLUTION[r as ProductId]; } },
  lenders: { read: (r, c) => (LENDERS.find(l => l.id === r) as unknown as Record<string, number> | undefined)?.[c], write: (r, c, v) => { const l = LENDERS.find(x => x.id === r); if (l) (l as unknown as Record<string, number>)[c] = v; } },
  media: { read: (r, c) => (MEDIA.find(m => m.id === r) as unknown as Record<string, number> | undefined)?.[c], write: (r, c, v) => { const m = MEDIA.find(x => x.id === r); if (m) (m as unknown as Record<string, number>)[c] = v; } },
};
void hasTaste;
/** The values the game's data has before any config is applied. */
export const TABLE_DEFAULTS: TableValues = {};
for (const t of TABLE_DEFS) { const out: Record<string, Record<string, number>> = {}; for (const r of t.rows) { const o: Record<string, number> = {}; for (const c of (r.cols ?? t.cols.map(x => x.key))) { const v = ACCESS[t.id].read(r.id, c); if (typeof v === 'number') o[c] = v; } out[r.id] = o; } TABLE_DEFAULTS[t.id] = out; }

/** A table patch cleaned up: known rows and columns only, numbers within their limits. */
export function normalizeTables(raw: TableValues | undefined): TableValues {
  const out: TableValues = {};
  for (const t of TABLE_DEFS) for (const [r, cols] of Object.entries(raw?.[t.id] ?? {})) for (const [c0, v] of Object.entries(cols ?? {})) {
    const c = t.id === 'taste' ? ({ downtown: 'urban', suburb: 'suburban' } as Record<string, string>)[c0] ?? c0 : c0; /* older files had two columns */
    const cd = t.cols.find(x => x.key === c); const def = TABLE_DEFAULTS[t.id][r]?.[c]; if (!cd || def === undefined || typeof v !== 'number' || !Number.isFinite(v)) continue;
    let x = Math.min(cd.max, Math.max(cd.min, v)); if (cd.step >= 1) x = Math.round(x); ((out[t.id] ??= {})[r] ??= {})[c] = x;
  }
  return out;
}
/** Copies the table values (the overrides, or the defaults) into the game's data and reprices the goods. */
function applyTables() {
  const norm = normalizeTables(TABLE_VALUES);
  for (const t of TABLE_DEFS) for (const [r, cols] of Object.entries(TABLE_DEFAULTS[t.id])) for (const [c, def] of Object.entries(cols)) ACCESS[t.id].write(r, c, norm[t.id]?.[r]?.[c] ?? def);
  repriceProducts();
}
onConfig(applyTables);
