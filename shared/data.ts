// Static game data: products, building types, terrain. Shared by server engine and client UI.

import { CFG, onConfig } from './config.js';
export type ProductId =
  | 'grain' | 'livestock' | 'cotton' | 'corn' | 'vegetables' | 'fruits' | 'canned' | 'sugar' | 'beverages' | 'alcohol' | 'machinery' | 'ultrafood' | 'fabric' | 'shoes' | 'timber' | 'ore' | 'copper' | 'stone' | 'rare' | 'chemicals' | 'hygiene' | 'cleaning' | 'dairy' | 'pastry' | 'cmaterials' | 'oil'
  | 'steel' | 'components' | 'plastics' | 'electronics'
  | 'bread' | 'meat' | 'furniture' | 'fuel' | 'clothing' | 'appliances' | 'computers' | 'cars' | 'trucks'
  | 'phones' | 'tvs' | 'pharma' | 'robotics' | 'manure' | 'phosphate' | 'fertilizer'; // phones, tvs, pharma, robotics, computers and cars are hi-tech: a company must research them (R&D) before it can manufacture them

/** What a good is, for people: shops sell only consumer goods (Food, Living, Health, Technology, Machinery, Transportation) and each shop sells one category. */
export type Category = 'agri' | 'ores' | 'raw' | 'energy' | 'materials' | 'food' | 'living' | 'health' | 'technology' | 'machinery' | 'transport';
export const CATEGORIES: { id: Category; name: string; desc: string }[] = [
  { id: 'food', name: 'Food', desc: 'Bread, dairy, meat, canned food, pastry, sugar, drinks and processed food.' },
  { id: 'living', name: 'Living', desc: 'Furniture, clothing, shoes, appliances, hygiene and cleaning products.' },
  { id: 'health', name: 'Health', desc: 'Medicines.' },
  { id: 'technology', name: 'Technology', desc: 'Computers, phones, televisions, electronics and robots.' },
  { id: 'machinery', name: 'Machinery', desc: 'Industrial machinery.' },
  { id: 'transport', name: 'Transportation', desc: 'Cars and trucks.' },
  { id: 'materials', name: 'Materials', desc: 'Steel, plastics, chemicals, fabric, construction materials and components.' },
  { id: 'energy', name: 'Energy', desc: 'Crude oil and fuel.' },
  { id: 'raw', name: 'Raw materials', desc: 'Timber and stone.' },
  { id: 'ores', name: 'Ores', desc: 'Iron, copper, rare ores and phosphate rock.' },
  { id: 'agri', name: 'Agriculture', desc: 'Crops, livestock, manure and fertilizer.' },
];
export const CATEGORY_NAME = Object.fromEntries(CATEGORIES.map(c => [c.id, c.name])) as Record<Category, string>;
/** The category of every good. */
export const CATEGORY_OF: Record<ProductId, Category> = {
  grain: 'agri', corn: 'agri', cotton: 'agri', livestock: 'agri', vegetables: 'agri', fruits: 'agri', manure: 'agri', fertilizer: 'agri',
  ore: 'ores', copper: 'ores', rare: 'ores', phosphate: 'ores', timber: 'raw', stone: 'raw', oil: 'energy', fuel: 'energy',
  steel: 'materials', plastics: 'materials', chemicals: 'materials', fabric: 'materials', cmaterials: 'materials', components: 'materials',
  bread: 'food', dairy: 'food', pastry: 'food', canned: 'food', beverages: 'food', alcohol: 'food', ultrafood: 'food', meat: 'food', sugar: 'food',
  furniture: 'living', clothing: 'living', shoes: 'living', appliances: 'living', hygiene: 'living', cleaning: 'living', pharma: 'health',
  computers: 'technology', phones: 'technology', tvs: 'technology', electronics: 'technology', robotics: 'technology', machinery: 'machinery', cars: 'transport', trucks: 'transport',
};
export interface ProductDef {
  id: ProductId;
  name: string;
  category: Category;
  kind: 'raw' | 'intermediate' | 'consumer';
  recipe: Partial<Record<ProductId, number>>; // inputs per output unit
  alt?: Partial<Record<ProductId, number>>;    // a second way to make it (a line uses it when its arrows bring these inputs instead)
  cap: number;          // units per line per month
  workers: number;      // workers per line
  rawPrice?: number;    // base price for raw goods
  demandPerK?: number;  // consumer demand: units per 1000 people per month
  spoil: number;        // monthly spoilage fraction of stock
  photo?: string;       // source picture of the product itself (only products that have one); everything is drawn from the atlas, see ATLAS
  unit: string;
  grow?: number;        // farm goods: months before the first harvest after a farm switches to this crop (or herd)
  research?: number;    // hi-tech: research points a company needs (R&D building) before it may manufacture this
  after?: ProductId;    // ...and this product must already be unlocked
  // computed
  basePrice: number;
  depth: number;
}

export let BASE_WAGE = CFG.BASE_WAGE;

type RawDef = Omit<ProductDef, 'basePrice' | 'depth' | 'category'>;
const defs: RawDef[] = [
  { id: 'grain', name: 'Grain', kind: 'raw', recipe: {}, cap: 300, workers: 6, rawPrice: 110, spoil: 0.03, unit: 't', grow: 3 },
  { id: 'corn', name: 'Corn', kind: 'raw', recipe: {}, cap: 320, workers: 6, rawPrice: 95, spoil: 0.03, unit: 't', grow: 4 },
  { id: 'vegetables', name: 'Vegetables', kind: 'raw', recipe: {}, cap: 300, workers: 7, rawPrice: 85, spoil: 0.12, unit: 't', grow: 2 }, // fresh: spoils fast
  { id: 'cotton', name: 'Cotton', kind: 'raw', recipe: {}, cap: 250, workers: 6, rawPrice: 150, spoil: 0.01, unit: 't', grow: 5 },
  { id: 'livestock', name: 'Livestock', kind: 'raw', recipe: {}, cap: 100, workers: 6, rawPrice: 400, spoil: 0.04, unit: 'head', grow: 6 },
  { id: 'timber', name: 'Timber', kind: 'raw', recipe: {}, cap: 400, workers: 6, rawPrice: 90, spoil: 0, unit: 'm³' },
  { id: 'ore', name: 'Iron ore', kind: 'raw', recipe: {}, cap: 600, workers: 8, rawPrice: 70, spoil: 0, unit: 't' },
  { id: 'copper', name: 'Copper ore', kind: 'raw', recipe: {}, cap: 400, workers: 8, rawPrice: 140, spoil: 0, unit: 't' },
  { id: 'stone', name: 'Stone', kind: 'raw', recipe: {}, cap: 500, workers: 8, rawPrice: 55, spoil: 0, unit: 't' },
  { id: 'rare', name: 'Rare ores', kind: 'raw', recipe: {}, cap: 250, workers: 10, rawPrice: 260, spoil: 0, unit: 't' },
  { id: 'manure', name: 'Manure', kind: 'raw', recipe: {}, cap: 150, workers: 0, rawPrice: 22, spoil: 0.06, unit: 't' }, // a by-product of livestock farms
  { id: 'phosphate', name: 'Phosphate rock', kind: 'raw', recipe: {}, cap: 400, workers: 8, rawPrice: 70, spoil: 0, unit: 't' },
  { id: 'oil', name: 'Crude oil', kind: 'raw', recipe: {}, cap: 800, workers: 8, rawPrice: 60, spoil: 0, unit: 'bbl' },

  { id: 'fertilizer', name: 'Fertilizer', kind: 'intermediate', recipe: { manure: 1, phosphate: 0.5 }, cap: 250, workers: 8, spoil: 0.01, unit: 't' }, // manure mixed with phosphate rock
  { id: 'steel', name: 'Steel', kind: 'intermediate', recipe: { ore: 2 }, cap: 200, workers: 12, spoil: 0, photo: 'method/steel.jpg', unit: 't' },
  { id: 'components', name: 'Components', kind: 'intermediate', recipe: { copper: 1.5 }, cap: 200, workers: 10, spoil: 0, photo: 'method/elecomp.jpg', unit: 'lot' },
  { id: 'cmaterials', name: 'Construction materials', kind: 'intermediate', recipe: { timber: 1, stone: 2 }, cap: 250, workers: 10, spoil: 0, unit: 't' },
  { id: 'chemicals', name: 'Chemicals', kind: 'intermediate', recipe: { rare: 1 }, cap: 200, workers: 12, spoil: 0, unit: 't' },
  { id: 'sugar', name: 'Sugar', kind: 'consumer', recipe: { corn: 2 }, cap: 250, workers: 8, demandPerK: 1.2, spoil: 0, unit: 't' }, // also an ingredient of pastry, drinks and processed food
  { id: 'fabric', name: 'Fabric', kind: 'intermediate', recipe: { cotton: 1.5 }, cap: 250, workers: 10, spoil: 0, unit: 't' },
  { id: 'plastics', name: 'Plastics', kind: 'intermediate', recipe: { oil: 1.5 }, cap: 250, workers: 10, spoil: 0, unit: 't' },
  { id: 'electronics', name: 'Electronics', kind: 'intermediate', recipe: { components: 1, plastics: 1 }, cap: 150, workers: 12, spoil: 0, unit: 'lot' },

  { id: 'bread', name: 'Bread', kind: 'consumer', recipe: { grain: 1 }, cap: 300, workers: 8, demandPerK: 5.0, spoil: 0.25, photo: 'method/bread.jpg', unit: 't' },
  { id: 'dairy', name: 'Dairy products', kind: 'consumer', recipe: { livestock: 1 }, cap: 200, workers: 8, demandPerK: 2.6, spoil: 0.15, unit: 't' },
  { id: 'pastry', name: 'Pastry & cakes', kind: 'consumer', recipe: { dairy: 1, grain: 1, sugar: 0.5 }, cap: 200, workers: 10, demandPerK: 1.8, spoil: 0.2, photo: 'method/cookie.jpg', unit: 't' },
  { id: 'fruits', name: 'Fruits', kind: 'raw', recipe: {}, cap: 280, workers: 7, rawPrice: 110, spoil: 0.12, unit: 't', grow: 6 }, // fresh: spoils fast; trees take years to bear
  { id: 'canned', name: 'Canned food', kind: 'consumer', recipe: { vegetables: 1, livestock: 1 }, cap: 250, workers: 9, demandPerK: 1.5, spoil: 0.01, unit: 't' },
  { id: 'beverages', name: 'Beverages', kind: 'consumer', recipe: { sugar: 1, fruits: 1 }, cap: 300, workers: 8, demandPerK: 3.2, spoil: 0.05, photo: 'method/cola.jpg', unit: 'kl' },
  { id: 'alcohol', name: 'Alcoholic drinks', kind: 'consumer', recipe: { sugar: 1, timber: 1 }, cap: 160, workers: 10, demandPerK: 1.4, spoil: 0.01, photo: 'method/wine.jpg', unit: 'kl' },
  { id: 'ultrafood', name: 'Ultra-processed food', kind: 'consumer', recipe: { dairy: 1, chemicals: 1, meat: 1, sugar: 1 }, cap: 180, workers: 12, demandPerK: 1.6, spoil: 0.03, photo: 'method/icecream.jpg', unit: 't' },
  { id: 'meat', name: 'Packaged meat', kind: 'consumer', recipe: { livestock: 1 }, cap: 150, workers: 8, demandPerK: 2.4, spoil: 0.2, unit: 't' },
  { id: 'furniture', name: 'Furniture', kind: 'consumer', recipe: { timber: 2 }, cap: 120, workers: 10, demandPerK: 1.2, spoil: 0, unit: 'set' },
  { id: 'fuel', name: 'Fuel', kind: 'intermediate', recipe: { oil: 1 }, cap: 400, workers: 8, spoil: 0.01, unit: 'kbbl' }, // not sold in shops: farms burn it, and it can be sold to other companies
  { id: 'clothing', name: 'Clothing', kind: 'consumer', recipe: { fabric: 2 }, cap: 300, workers: 12, demandPerK: 2.0, spoil: 0, unit: 'lot' },
  { id: 'appliances', name: 'Appliances', kind: 'consumer', recipe: { steel: 1, plastics: 1 }, cap: 100, workers: 12, demandPerK: 1.0, spoil: 0, unit: 'unit' },
  { id: 'computers', name: 'Computers', kind: 'consumer', recipe: { electronics: 2, plastics: 1 }, cap: 60, workers: 14, demandPerK: 0.6, spoil: 0, photo: 'method/computer.jpg', unit: 'unit', research: 90 },
  { id: 'machinery', name: 'Industrial machinery', kind: 'consumer', recipe: { steel: 1, chemicals: 1, plastics: 1, components: 1 }, cap: 60, workers: 16, demandPerK: 0.25, spoil: 0, unit: 'unit' },
  { id: 'hygiene', name: 'Hygiene products', kind: 'consumer', recipe: { chemicals: 1 }, cap: 250, workers: 10, demandPerK: 3.0, spoil: 0.02, unit: 'lot' },
  { id: 'cleaning', name: 'Cleaning products', kind: 'consumer', recipe: { chemicals: 1, plastics: 1 }, cap: 250, workers: 10, demandPerK: 2.2, spoil: 0.01, unit: 'lot' },
  { id: 'shoes', name: 'Shoes', kind: 'consumer', recipe: { fabric: 1, plastics: 1 }, cap: 150, workers: 12, demandPerK: 1.6, spoil: 0, unit: 'lot' },
  { id: 'cars', name: 'Cars', kind: 'consumer', recipe: { steel: 4, plastics: 2, electronics: 1, machinery: 1 }, cap: 40, workers: 18, demandPerK: 0.3, spoil: 0, unit: 'car', research: 140 },
  { id: 'trucks', name: 'Trucks', kind: 'consumer', recipe: { steel: 6, plastics: 2, electronics: 1, machinery: 1 }, cap: 8, workers: 20, demandPerK: 0.12, spoil: 0, unit: 'truck', research: 150 },
  // hi-tech goods: locked until researched
  { id: 'phones', name: 'Mobile phones', kind: 'consumer', recipe: { electronics: 1, plastics: 1 }, cap: 120, workers: 14, demandPerK: 0.9, spoil: 0, unit: 'lot', research: 80 },
  { id: 'tvs', name: 'Televisions', kind: 'consumer', recipe: { electronics: 1, steel: 0.5, plastics: 1 }, cap: 80, workers: 12, demandPerK: 0.7, spoil: 0, unit: 'unit', research: 70 },
  { id: 'pharma', name: 'Pharmaceuticals', kind: 'consumer', recipe: { oil: 1, plastics: 1, chemicals: 1, machinery: 1 }, cap: 100, workers: 16, demandPerK: 0.5, spoil: 0.05, unit: 'lot', research: 120 },
  { id: 'robotics', name: 'Robotics', kind: 'intermediate', recipe: { steel: 2, electronics: 2 }, cap: 50, workers: 16, spoil: 0, unit: 'unit', research: 100 },
];

/** The picture atlas of all products (client/public/assets/atlas/products.png): a grid of equal cells without padding, one fixed slot per product.
 *  A product's slot is its index in ATLAS_ORDER: NEW PRODUCTS GO AT THE END, never in the middle. Free slots are left empty for them.
 *  A removed product leaves '' in its place (an empty slot), so the pictures after it keep their slots.
 *  The atlas image is now drawn by hand: NAME_ONLY lists the products whose cell is still just a framed name (remove a product from it once its cell has a picture).
 *  `npm run atlas` rebuilds a generated atlas from the `photo` fields and would overwrite the hand-made image, so it needs --force. */
export const ATLAS = { cols: 8, rows: 8, cellW: 150, cellH: 120, file: 'atlas/products.png' } as const;
export const NAME_ONLY: ProductId[] = ['machinery', 'hygiene', 'cleaning', 'cars', 'phones', 'tvs', 'pharma', 'robotics', 'vegetables', 'canned', 'fruits', 'manure', 'phosphate', 'fertilizer', 'trucks'];
export const ATLAS_ORDER: (ProductId | '')[] = ['grain', 'corn', 'cotton', 'livestock', 'timber', 'ore', 'copper', 'stone', 'rare', 'oil',
  'steel', 'components', 'cmaterials', 'chemicals', 'sugar', 'fabric', 'plastics', 'electronics',
  'bread', 'dairy', 'pastry', 'beverages', 'alcohol', 'ultrafood', 'meat', 'furniture', 'fuel', 'clothing', 'appliances', 'computers', 'machinery', 'hygiene', 'cleaning', 'shoes', 'cars',
  'phones', 'tvs', 'pharma', 'robotics', 'vegetables', 'canned', 'fruits', 'manure', 'phosphate', 'fertilizer', 'trucks']; // new products go at the END

export const PRODUCTS: Record<ProductId, ProductDef> = {} as any;
export const PRODUCT_LIST: ProductDef[] = [];
function build(id: ProductId): ProductDef {
  if (PRODUCTS[id]) return PRODUCTS[id];
  const d = defs.find(x => x.id === id)!;
  let basePrice = d.rawPrice ?? 0, depth = 0;
  if (d.kind !== 'raw') {
    let inputs = 0;
    for (const [k, q] of Object.entries(d.recipe)) { const p = build(k as ProductId); inputs += p.basePrice * q!; depth = Math.max(depth, p.depth + 1); }
    const labour = (d.workers * BASE_WAGE) / d.cap;
    basePrice = Math.round((inputs + labour * CFG.PRICE_LABOUR_MULT) * 100) / 100;
    if (basePrice > 100) basePrice = Math.round(basePrice);
  }
  return (PRODUCTS[id] = { ...d, category: CATEGORY_OF[id], basePrice, depth });
}
for (const d of defs) PRODUCT_LIST.push(build(d.id));
export const CONSUMER_PRODUCTS = PRODUCT_LIST.filter(p => p.kind === 'consumer');

export type BuildingType = 'farm' | 'forest' | 'mine' | 'copper' | 'quarry' | 'rare' | 'phosmine' | 'oil' | 'factory' | 'store' | 'supermarket' | 'rd' | 'mall' | 'hq' | 'depot';
// World tile types: d deep sea, a shallow sea, g grass, f farmland, t forest, m mountain,
// o oil field, e ore deposit, r road, u downtown, s suburb, p port dock.
export type Terrain = 'd' | 'a' | 'g' | 'f' | 't' | 'm' | 'o' | 'e' | 'c' | 'x' | 'r' | 'u' | 'l' | 's' | 'w' | 'p' | 'h' | 'i' | 'k' | 'y' | 'z' | 'j' | 'v' | 'n';
export const WORLD_W = 400, WORLD_H = 240;
export const WORLD_SCALE = 2.5; // tile -> legacy map units used for travel distances

export interface BuildingDef {
  type: BuildingType;
  name: string;
  cost: number;
  terrain: Terrain[];
  products?: ProductId[]; // allowed product choices
  maintPct: number;       // monthly maintenance as % of invested value
  color: string;
  letter: string;
  photo: string;
  desc: string;
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  farm: { type: 'farm', name: 'Farm', cost: 150000, terrain: ['f'], products: ['grain', 'corn', 'vegetables', 'fruits', 'livestock', 'cotton'], maintPct: 0.8, color: '#9cba4a', letter: 'F', photo: 'pict/f_farm.jpg', desc: 'Grows grain, corn or cotton, or raises livestock, on farmland.' },
  forest: { type: 'forest', name: 'Logging camp', cost: 130000, terrain: ['t'], products: ['timber'], maintPct: 0.8, color: '#3f8f4f', letter: 'L', photo: 'pict/f_fore.jpg', desc: 'Harvests timber in forests.' },
  mine: { type: 'mine', name: 'Iron mine', cost: 250000, terrain: ['e'], products: ['ore'], maintPct: 1.0, color: '#8d7b6a', letter: 'M', photo: 'pict/f_mine.jpg', desc: 'Digs iron ore out of the hills.' },
  rare: { type: 'rare', name: 'Rare ore mine', cost: 320000, terrain: ['x'], products: ['rare'], maintPct: 1.0, color: '#8e5ab8', letter: 'R', photo: 'pict/f_mine.jpg', desc: 'Digs rare ores out of the mountains.' },
  quarry: { type: 'quarry', name: 'Quarry', cost: 220000, terrain: ['m'], products: ['stone'], maintPct: 1.0, color: '#9aa3ad', letter: 'Q', photo: 'pict/f_mine.jpg', desc: 'Cuts stone out of the rock: on any mountain.' },
  copper: { type: 'copper', name: 'Copper mine', cost: 250000, terrain: ['c'], products: ['copper'], maintPct: 1.0, color: '#b87333', letter: 'C', photo: 'pict/f_mine.jpg', desc: 'Digs copper ore out of the hills.' },
  phosmine: { type: 'phosmine', name: 'Phosphate mine', cost: 230000, terrain: ['v'], products: ['phosphate'], maintPct: 1.0, color: '#c9b458', letter: 'P', photo: 'pict/f_mine.jpg', desc: 'Digs phosphate rock out of a phosphate deposit: fertilizer factories mix it with manure.' },
  oil: { type: 'oil', name: 'Oil well', cost: 300000, terrain: ['o', 'k'], products: ['oil'], maintPct: 1.0, color: '#2c2c2c', letter: 'O', photo: 'pict/f_oil.jpg', desc: 'Pumps crude oil. Built on an oil field, or as an oil rig on an offshore oil field at sea: rigs cost 2.5 times as much to build and far more to run.' },
  factory: { type: 'factory', name: 'Factory', cost: 400000, terrain: ['g', 't', 's', 'w', 'u', 'l'], maintPct: 1.0, color: '#c0504d', letter: 'X', photo: 'pict/f_fact.jpg', desc: 'Turns inputs into intermediate or consumer goods.' },
  supermarket: { type: 'supermarket', name: 'Supermarket', cost: 600000, terrain: ['u', 'l', 's', 'w'], maintPct: 0.9, color: '#2f9e8f', letter: 'M', photo: 'pict/f_reta.jpg', desc: 'A big food and household store: dairy, bread, meat, pastry, beverages, alcoholic drinks, cleaning and hygiene products. Sells to the people living in the 5×5 area around it.' },
  store: { type: 'store', name: 'Retail store', cost: 250000, terrain: ['u', 'l', 's', 'w'], maintPct: 0.9, color: '#4a7fc0', letter: 'S', photo: 'pict/f_reta.jpg', desc: 'Sells consumer goods to the city population.' },
  mall: { type: 'mall', name: 'Shopping mall', cost: 1500000, terrain: ['u', 'l', 's'], maintPct: 0.8, color: '#b0508c', letter: 'C', photo: 'pict/f_reta.jpg', desc: 'A shopping centre with 8 units that you rent out to other companies (or use yourself). Tenants sell one branded product each and enjoy extra foot traffic.' },
  depot: { type: 'depot', name: 'Truck depot', cost: 180000, terrain: ['g', 'f', 't', 's', 'w', 'u', 'l'], maintPct: 1.0, color: '#6b7f3a', letter: 'T', photo: 'pict/f_fact.jpg', desc: 'A yard for your own trucks: buy trucks and refrigerated trucks, then choose "Own trucks" as the carrier of supply links that start or end within 30 tiles. Cheaper per unit than hired hauliers, but trucks, drivers and upkeep cost every month.' },
  hq: { type: 'hq', name: 'Company HQ', cost: 900000, terrain: ['u', 'l', 's'], maintPct: 0.5, color: '#c9a227', letter: 'H', photo: 'pict/f_rd.jpg', desc: 'Your company headquarters (only one): design your own logo, rename the company and lobby the town halls. Its staff also make the company a more attractive employer.' },
  rd: { type: 'rd', name: 'R&D lab', cost: 350000, terrain: ['u', 'l', 's', 'g'], maintPct: 0.7, color: '#8a5fb5', letter: 'R', photo: 'pict/f_rd.jpg', desc: 'Researches better quality for one product.' },
};
/** The facility picture atlas (client/public/assets/atlas/facilities.png), laid out like the product one: a slot is the index in FACILITY_ORDER (new types go at the END).
 *  Types in FACILITY_NAME_ONLY have no picture of their own yet and show a framed name. `npm run atlas -- facilities --force` regenerates it from `photo` (overwrites hand-made art). */
export const FACILITY_ATLAS = { cols: 8, rows: 8, cellW: 150, cellH: 120, file: 'atlas/facilities.png' } as const;
export const FACILITY_ORDER: BuildingType[] = ['farm', 'forest', 'mine', 'copper', 'quarry', 'rare', 'oil', 'factory', 'store', 'supermarket', 'rd', 'mall', 'phosmine', 'hq', 'depot'];
export const FACILITY_NAME_ONLY: BuildingType[] = ['copper', 'quarry', 'rare', 'supermarket', 'mall', 'phosmine', 'hq', 'depot'];

/** Definition of a placed building: supermarkets are stores flagged `super`. */
/** Oil rigs: oil wells built on an offshore oil field. They cost 2.5 times as much to build; the rig's upkeep and wages are far higher too. */
export const offshoreMult = (t: string) => t === 'k' ? 2.5 : 1;
export let RIG_MAINT = CFG.RIG_MAINT, RIG_WAGES = CFG.RIG_WAGES;
export const defOf = (b: { type: BuildingType; super?: boolean; off?: boolean }) => b.off ? { ...BUILDINGS[b.type], name: 'Oil rig', desc: 'An oil well at sea: dear to build and to operate.' } : BUILDINGS[b.super ? 'supermarket' : b.type];
export const RAW_FOR_BUILDING: Record<string, ProductId[]> = { farm: ['grain', 'corn', 'vegetables', 'fruits', 'livestock', 'cotton'], forest: ['timber'], mine: ['ore'], copper: ['copper'], quarry: ['stone'], rare: ['rare'], phosmine: ['phosphate'], oil: ['oil'] };

export const TERRAIN_INFO: Record<Terrain, { name: string; color: string; price: number }> = {
  d: { name: 'Deep sea', color: '#1d4f8a', price: 0 },
  a: { name: 'Shallow sea', color: '#3b7bbf', price: 0 },
  g: { name: 'Grassland', color: '#8fbf5f', price: 15000 },
  f: { name: 'Farmland', color: '#d6c568', price: 12000 },
  t: { name: 'Forest', color: '#3f8a4a', price: 18000 },
  m: { name: 'Mountain', color: '#8a8178', price: 20000 },
  x: { name: 'Rare ore deposit', color: '#8e5ab8', price: 45000 },
  e: { name: 'Iron deposit', color: '#b0653a', price: 35000 },
  c: { name: 'Copper deposit', color: '#3fb5a0', price: 35000 },
  o: { name: 'Oil field', color: '#4a3b4f', price: 40000 },
  r: { name: 'Road', color: '#a99a7a', price: 0 },
  u: { name: 'Downtown', color: '#7d7d86', price: 120000 },
  l: { name: 'Luxury downtown', color: '#b59a4a', price: 220000 },
  s: { name: 'Suburb', color: '#a9b49a', price: 60000 },
  w: { name: 'Town', color: '#c8b88c', price: 45000 },
  p: { name: 'Port', color: '#7a5a3a', price: 0 },
  i: { name: 'Railroad', color: '#2b2b30', price: 0 },
  h: { name: 'Town hall', color: '#d9c98a', price: 0 },
  k: { name: 'Offshore oil field', color: '#2b3566', price: 0 },
  v: { name: 'Phosphate deposit', color: '#cbb86a', price: 30000 },
  y: { name: 'Bank', color: '#8fa0b8', price: 0 },
  z: { name: 'Media house', color: '#b8a08f', price: 0 },
  j: { name: 'Stock exchange', color: '#9db8a0', price: 0 },
  n: { name: 'Farmstead', color: '#c9b98a', price: 20000 },
};

/** Experience: the longer a farm or factory has been making a good, the better it gets at it: +0.5% output per month, up to +20% (40 months). */
export let EXP_RATE = CFG.EXP_RATE, EXP_MAX = CFG.EXP_MAX;
export const expBonus = (b: { exp?: Partial<Record<string, number>> }, p: string | null | undefined): number => p ? Math.min(EXP_MAX, (b.exp?.[p] ?? 0) * EXP_RATE) : 0;
/** What an R&D lab can improve about a product (each aspect has its own 0-100 level per product and company). Quality is the company's tech level for the product. */
export type Aspect = 'technology' | 'quality' | 'productivity' | 'transportation' | 'efficiency' | 'durability';
export const ASPECTS: Record<Aspect, { name: string; desc: string }> = {
  technology: { name: 'Technology', desc: 'The know-how to make the product at all: a hi-tech product must be developed first, before anything else about it can be improved.' },
  quality: { name: 'Quality', desc: 'Better goods: higher quality of what you make and sell.' },
  productivity: { name: 'Productivity', desc: 'Up to +30% output from the same lines and crew.' },
  transportation: { name: 'Transportation', desc: 'Up to -40% shipping cost of the product (sturdier packing, better loads).' },
  efficiency: { name: 'Efficiency', desc: 'Up to -20% inputs per unit made and -15% maintenance in the facilities that make it.' },
  durability: { name: 'Durability', desc: 'Up to -60% spoilage of the product in storage, shops and transit.' },
};
export const ASPECT_ORDER: Aspect[] = ['technology', 'quality', 'productivity', 'transportation', 'efficiency', 'durability'];
export const ASPECT_FX = { productivity: 0.3, transportation: 0.4, efficiency: 0.2, maintenance: 0.15, durability: 0.6 };
/** Prospecting: an R&D lab set to search for deposits spends this much a month, and needs about PROSPECT_NEED points (scientists x 0.15 a month) per find. */
export let PROSPECT_COST = CFG.PROSPECT_COST, PROSPECT_NEED = CFG.PROSPECT_NEED;
export const PROSPECT_KINDS: Record<string, string> = { e: 'Iron ore', c: 'Copper ore', x: 'Rare ores', v: 'Phosphate', o: 'Oil on land', k: 'Oil at sea' };
export let MAX_LINES = CFG.MAX_LINES;
export let MAX_AUTO = CFG.MAX_AUTO;
/** Hiring above the required headcount still helps: each extra worker counts OVERSTAFF_BONUS of a normal one, up to OVERSTAFF_CAP × the requirement. */
export let OVERSTAFF_CAP = CFG.OVERSTAFF_CAP, OVERSTAFF_BONUS = CFG.OVERSTAFF_BONUS;
export let MAX_STORE_SIZE = CFG.MAX_STORE_SIZE;
/** A shop starts with START_SLOTS shelves; paying SHELF_UPGRADE_COST adds the rest, up to STORE_SLOTS. A supermarket has SUPER_SLOTS shelves from the start. */
export let START_SLOTS = CFG.START_SLOTS, STORE_SLOTS = CFG.STORE_SLOTS, SUPER_SLOTS = CFG.SUPER_SLOTS, SHELF_UPGRADE_COST = CFG.SHELF_UPGRADE_COST;
/** The goods a supermarket may sell (food, drinks, cleaning and hygiene): its shelves are filled in this order and nothing else can be put on them. */
export const SUPER_PRODUCTS: ProductId[] = ['bread', 'dairy', 'meat', 'canned', 'beverages', 'pastry', 'sugar', 'ultrafood', 'alcohol', 'cleaning', 'hygiene'];
export let IMPORT_MARKUP = CFG.IMPORT_MARKUP;
export let IMPORT_QUALITY = CFG.IMPORT_QUALITY;
export let NPC_SHARE_MARKUP = CFG.NPC_SHARE_MARKUP;
export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const COMPANY_COLORS = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#2a9d8f', '#f032e6', '#9a6324', '#808000', '#000075', '#e6a800', '#008080'];

// ---- Factory facility layout (grid of modules)
export type ModuleType = 'line' | 'robot' | 'warehouse' | 'import' | 'brand' | 'rd' | 'qa' | 'export';
export const FAC_GRID = 3;
export interface ModuleDef { type: ModuleType; name: string; cost: number; max: number; color: string; letter: string; adjacent: boolean; desc: string }
export const MODULES: Record<ModuleType, ModuleDef> = {
  line: { type: 'line', name: 'Production line', cost: 240000, max: MAX_LINES, color: '#c0504d', letter: 'P', adjacent: false, desc: 'Manufactures its product from the inputs delivered by linked cells. Link it to import cells or to other lines that make its inputs.' },
  robot: { type: 'robot', name: 'Robotics', cost: 160000, max: MAX_AUTO, color: '#6b7a8f', letter: 'A', adjacent: true, desc: 'Each robot linked to a line: -8% labour needed, +6% output. Unlinked robots do nothing.' },
  warehouse: { type: 'warehouse', name: 'Warehouse', cost: 60000, max: 4, color: '#a08a5a', letter: 'W', adjacent: false, desc: 'Linked to a line making the final product: +50% storage each and -20% spoilage (up to 3 count). Holds ONE chosen product: linked to an import cell of that product it stockpiles it with spare buying capacity and feeds it back when imports run dry.' },
  import: { type: 'import', name: 'Import / purchasing', cost: 60000, max: 6, color: '#3f8fb5', letter: 'I', adjacent: false, desc: 'Buys ONE product from a harbour or a factory and hands it to every linked line. Click the border between two cells to link them.' },
  brand: { type: 'brand', name: 'Branding studio', cost: 70000, max: 4, color: '#d98c00', letter: 'B', adjacent: false, desc: 'Must be linked to a line. Each studio adds +2 brand awareness per month for this product (benefits your stores).' },
  rd: { type: 'rd', name: 'R&D bench', cost: 120000, max: 4, color: '#8a5fb5', letter: 'R', adjacent: false, desc: 'Must be linked to a line. Each bench adds research on this product every month, no scientists needed.' },
  qa: { type: 'qa', name: 'Quality control', cost: 90000, max: 3, color: '#2a9d8f', letter: 'Q', adjacent: true, desc: 'Each unit linked to a line: +3 product quality.' },
  export: { type: 'export', name: 'Export / dispatch', cost: 80000, max: 3, color: '#4a8f3f', letter: 'X', adjacent: false, desc: 'Holds ONE product reaching it from a linked production line or import cell. Your other facilities can take it as a source; with "sell to everyone" other companies can buy it too.' },
};

// ---- Finance: lenders and the credit they offer. Every loan becomes a contract (see Loan in types.ts).
export interface Lender {
  id: string; name: string; blurb: string;
  type: 'amortizing' | 'bullet';   // amortizing: equal principal every month + interest; bullet: interest only, whole principal due at the deadline
  terms: number[];                 // contract lengths in months you may choose from
  rate: number; securedRate: number; // monthly interest, unsecured / with collateral
  base: number; nwFrac: number;    // unsecured limit = base + nwFrac x net worth
  ltv: number;                     // extra credit per $ of pledged collateral value
  collateral: 'none' | 'optional' | 'required';
  min: number;
}
export const LENDERS: Lender[] = [
  { id: 'fnb', name: 'First National Bank', blurb: 'Plain, sensible business loans. Cheaper when you pledge facilities.', type: 'amortizing', terms: [12, 24, 36, 60], rate: 0.0060, securedRate: 0.0042, base: 200_000, nwFrac: 0.35, ltv: 0.65, collateral: 'optional', min: 50_000 },
  { id: 'cu', name: "Merchants' Credit Union", blurb: 'Short loans for working capital. Quick, but a bit dearer.', type: 'amortizing', terms: [6, 12, 24], rate: 0.0085, securedRate: 0.0065, base: 100_000, nwFrac: 0.2, ltv: 0.5, collateral: 'optional', min: 20_000 },
  { id: 'dev', name: 'Development Bank', blurb: 'Very cheap long-term money, but only against collateral.', type: 'amortizing', terms: [36, 60, 120], rate: 0.0030, securedRate: 0.0030, base: 0, nwFrac: 0, ltv: 0.8, collateral: 'required', min: 200_000 },
  { id: 'vc', name: 'Venture Capital Partners', blurb: 'Big cheques, interest only, everything back at the deadline.', type: 'bullet', terms: [12, 24], rate: 0.0110, securedRate: 0.0085, base: 500_000, nwFrac: 0.5, ltv: 0.5, collateral: 'optional', min: 250_000 },
  { id: 'shark', name: 'Quick Cash Ltd', blurb: 'Cash today, no questions asked. Ruinous rates, back within weeks.', type: 'bullet', terms: [1, 3], rate: 0.0280, securedRate: 0.0280, base: 80_000, nwFrac: 0, ltv: 0, collateral: 'none', min: 10_000 },
];

export let MALL_UNITS = CFG.MALL_UNITS, MALL_MIN_BRAND = CFG.MALL_MIN_BRAND, MALL_FITOUT = CFG.MALL_FITOUT, MALL_TRAFFIC = CFG.MALL_TRAFFIC, MALL_BRAND_BOOST = CFG.MALL_BRAND_BOOST, MALL_LEASE = CFG.MALL_LEASE, MALL_PER_CITY = CFG.MALL_PER_CITY;

/** Months of construction before a new building operates (ready-built vacancies are instant). */
/** Media outlets a company can sign advertising contracts with. fee = monthly price (before term discount),
 *  lev = how many dollars of ordinary ad budget each dollar of the fee is worth, slots = advertisers it can carry at once. */
export interface MediaDef { id: string; name: string; kind: 'newspaper' | 'radio' | 'tv'; fee: number; lev: number; slots: number; blurb: string }
export const MEDIA: MediaDef[] = [
  { id: 'courier', name: 'Metro Courier', kind: 'newspaper', fee: 1500, lev: 1.25, slots: 6, blurb: 'Free daily paper. Cheap, local readers.' },
  { id: 'ledger', name: 'The Daily Ledger', kind: 'newspaper', fee: 3000, lev: 1.4, slots: 4, blurb: 'The business paper everyone reads.' },
  { id: 'talk', name: 'Talk Radio 99', kind: 'radio', fee: 4500, lev: 1.55, slots: 4, blurb: 'Commuters and call-in shows.' },
  { id: 'fm', name: 'Radio Capital FM', kind: 'radio', fee: 8000, lev: 1.8, slots: 3, blurb: 'Hit music, huge audience.' },
  { id: 'tvlocal', name: 'Local TV Network', kind: 'tv', fee: 12000, lev: 2.0, slots: 3, blurb: 'Regional evening slots.' },
  { id: 'tv5', name: 'Channel 5', kind: 'tv', fee: 25000, lev: 2.6, slots: 2, blurb: 'Prime-time national television.' },
];
export const MEDIA_TERMS = [3, 6, 12]; export const MEDIA_DISCOUNT: Record<number, number> = { 3: 0, 6: 0.05, 12: 0.12 };
export let ARTICLE_FEE = CFG.ARTICLE_FEE; // paying the newspaper to print a notice from your company
export let ARTICLE_MAX = CFG.ARTICLE_MAX;   // characters
export let MEDIA_CANCEL_MONTHS = CFG.MEDIA_CANCEL_MONTHS; // cancelling early costs this many months of fee

/** Operating supplies some facilities burn while they work (units per unit produced): farms run tractors on fuel. Without them they work by hand at 40% output. */
export const SUPPLIES: Partial<Record<BuildingType, Partial<Record<ProductId, number>>>> = { farm: { fuel: 0.05, fertilizer: 0.03 } };
export let SUPPLY_HAND = CFG.SUPPLY_HAND;
/** Store decoration: money spent adds decoration points (DECOR_COST per point, per size step of the store); the level fades DECOR_FADE a month and, at 100, adds DECOR_BRAND brand points a month to every product on the shelves. */
export let DECOR_COST = CFG.DECOR_COST, DECOR_FADE = CFG.DECOR_FADE, DECOR_BRAND = CFG.DECOR_BRAND, DECOR_ATTRACT = CFG.DECOR_ATTRACT; // at 100 decoration a shop attracts 30% more customers
/** Land in cities costs LOT_PER_PERSON dollars per inhabitant of the tile (twice the people, twice the price); building anywhere pays BUILD_TAX of land + construction to the city. */
export let LOT_PER_PERSON = CFG.LOT_PER_PERSON, LOT_MIN = CFG.LOT_MIN, BUILD_TAX = CFG.BUILD_TAX;
export const BUILD_TURNS: Record<BuildingType, number> = { farm: 1, forest: 1, mine: 2, copper: 2, quarry: 2, rare: 2, phosmine: 2, oil: 2, factory: 1, store: 1, supermarket: 1, rd: 1, mall: 3, hq: 2, depot: 1 };

/** The people portraits (client/public/assets/atlas/profiles.png): one atlas of equal square cells, portrait n at slot n (numbering from 0). Build it from the faces in profile_pictures/
 *  with `npm run profileatlas` (tools/faces.ts downloads them): 16 x 16 cells of 60x60, 64 colours. The older hand-made set (people.png) is no longer used. */
export const PORTRAIT_ATLAS = { cols: 16, rows: 16, cell: 60, file: 'atlas/profiles.png' } as const;
export const PORTRAIT_COUNT = 256;
/** The tile pictures shown in the tile panel (files in assets/pict) and the tile atlas (client/public/assets/atlas/terrain.png), laid out like the product atlas:
 *  a slot is the index in TERRAIN_ORDER (new tile types go at the END). Tile types in TERRAIN_NAME_ONLY show a framed name instead of a picture.
 *  `npm run atlas -- terrain --force` regenerates it from TERRAIN_PHOTO (overwrites hand-made art). */
export const TERRAIN_PHOTO: Record<Terrain, string> = {
  u: 'urban.jpg', l: 'urban2.jpg', h: 'urban.jpg', s: 'suburb.jpg', w: 'suburb2.jpg', g: 'l_grass.jpg', f: 'f_farm.jpg', t: 'f_fore.jpg', m: 'l_hill2.jpg', e: 'f_mine.jpg', c: 'f_mine.jpg', x: 'f_mine.jpg', o: 'f_oil.jpg',
  a: 'l_sea.jpg', d: 'l_sea2.jpg', r: 'l_grass2.jpg', p: 'f_sea2.jpg', i: 'l_grass2.jpg', k: 'f_oil.jpg', y: 'urban.jpg', z: 'urban.jpg', j: 'urban2.jpg', v: 'f_mine.jpg', n: 'f_farm.jpg',
};
export const TERRAIN_ATLAS = { cols: 8, rows: 8, cellW: 150, cellH: 120, file: 'atlas/terrain.png' } as const;
export const TERRAIN_ORDER: Terrain[] = ['d', 'a', 'g', 'f', 't', 'm', 'o', 'e', 'c', 'x', 'l', 'u', 'r', 's', 'w', 'p', 'h', 'i', 'k', 'y', 'z', 'j', 'v', 'n']; // road = slot 12 (col 5, row 2): the highway photo
export const TERRAIN_NAME_ONLY: Terrain[] = ['n']; // every tile type has its picture in the atlas now

/** Works the base price and depth of every good out again from its ingredients, crew and output (after the config changed any of them). */
export function repriceProducts() {
  const memo = new Map<ProductId, { basePrice: number; depth: number }>();
  const go = (id: ProductId): { basePrice: number; depth: number } => {
    const hit = memo.get(id); if (hit) return hit; const d = PRODUCTS[id]; let basePrice = d.rawPrice ?? 0, depth = 0;
    if (d.kind !== 'raw') {
      let inputs = 0; for (const [k, q] of Object.entries(d.recipe)) { const p = go(k as ProductId); inputs += p.basePrice * q!; depth = Math.max(depth, p.depth + 1); }
      basePrice = Math.round((inputs + (d.workers * BASE_WAGE) / d.cap * CFG.PRICE_LABOUR_MULT) * 100) / 100; if (basePrice > 100) basePrice = Math.round(basePrice);
    }
    const r = { basePrice, depth }; memo.set(id, r); return r;
  };
  for (const p of PRODUCT_LIST) { const r = go(p.id); p.basePrice = r.basePrice; p.depth = r.depth; }
}

// ---- the economy's tunable values follow the config (shared/config.ts): these constants are copied from it now and after every change
onConfig(() => {
  BASE_WAGE = CFG.BASE_WAGE; RIG_MAINT = CFG.RIG_MAINT; RIG_WAGES = CFG.RIG_WAGES; EXP_RATE = CFG.EXP_RATE; EXP_MAX = CFG.EXP_MAX; PROSPECT_COST = CFG.PROSPECT_COST; PROSPECT_NEED = CFG.PROSPECT_NEED; MAX_LINES = CFG.MAX_LINES; MAX_AUTO = CFG.MAX_AUTO; OVERSTAFF_CAP = CFG.OVERSTAFF_CAP; OVERSTAFF_BONUS = CFG.OVERSTAFF_BONUS; MAX_STORE_SIZE = CFG.MAX_STORE_SIZE; START_SLOTS = CFG.START_SLOTS; STORE_SLOTS = CFG.STORE_SLOTS; SUPER_SLOTS = CFG.SUPER_SLOTS; SHELF_UPGRADE_COST = CFG.SHELF_UPGRADE_COST; IMPORT_MARKUP = CFG.IMPORT_MARKUP; IMPORT_QUALITY = CFG.IMPORT_QUALITY; NPC_SHARE_MARKUP = CFG.NPC_SHARE_MARKUP; MALL_UNITS = CFG.MALL_UNITS; MALL_MIN_BRAND = CFG.MALL_MIN_BRAND; MALL_FITOUT = CFG.MALL_FITOUT; MALL_TRAFFIC = CFG.MALL_TRAFFIC; MALL_BRAND_BOOST = CFG.MALL_BRAND_BOOST; MALL_LEASE = CFG.MALL_LEASE; MALL_PER_CITY = CFG.MALL_PER_CITY; ARTICLE_FEE = CFG.ARTICLE_FEE; ARTICLE_MAX = CFG.ARTICLE_MAX; MEDIA_CANCEL_MONTHS = CFG.MEDIA_CANCEL_MONTHS; SUPPLY_HAND = CFG.SUPPLY_HAND; DECOR_COST = CFG.DECOR_COST; DECOR_FADE = CFG.DECOR_FADE; DECOR_BRAND = CFG.DECOR_BRAND; DECOR_ATTRACT = CFG.DECOR_ATTRACT; LOT_PER_PERSON = CFG.LOT_PER_PERSON; LOT_MIN = CFG.LOT_MIN; BUILD_TAX = CFG.BUILD_TAX;
  ASPECT_FX.productivity = CFG.ASPECT_PRODUCTIVITY; ASPECT_FX.transportation = CFG.ASPECT_TRANSPORT; ASPECT_FX.efficiency = CFG.ASPECT_EFFICIENCY; ASPECT_FX.maintenance = CFG.ASPECT_MAINT; ASPECT_FX.durability = CFG.ASPECT_DURABILITY;
  SUPPLIES.farm = { ...SUPPLIES.farm, fuel: CFG.SUPPLY_FUEL, fertilizer: CFG.SUPPLY_FERTILIZER };
  MEDIA_DISCOUNT[6] = CFG.MEDIA_DISC_6; MEDIA_DISCOUNT[12] = CFG.MEDIA_DISC_12;
  repriceProducts();
});
