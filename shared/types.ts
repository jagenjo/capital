import type { BuildingType, ProductId, ModuleType, Aspect } from './data.js';

/** A city or town placed by hand: tile position, name and population. */
export interface PlacedCity { name: string; x: number; y: number; pop: number; town?: boolean }
/** How the world is drawn. Every field is optional; a missing one means the usual value. */
export interface MapSettings {
  sea?: number;        // share of the map under water (0.2 - 0.65, usual 0.4)
  mountains?: number;  // share of mountain tiles (0 - 0.12, usual 0.035)
  forest?: number;     // 0 - 1: how wooded the land is (usual 0.5)
  farmland?: number;   // 0 - 1: how much of the open land is farmland (usual 0.5)
  edge?: number;       // 0 - 0.8: how strongly the map edges sink into the sea, which makes one continent (usual 0.3)
  scale?: number;      // 30 - 140: size of the land features, small = many bays and islands (usual 70)
  coastal?: number;    // 0 - 1: share of the cities that are ports on the coast (usual 0.5)
  towns?: number;      // 0 - 24: number of small towns (usual: as many as cities)
  names?: { x: number; y: number; name: string }[]; // generated cities renamed by hand: the tile of their town hall and the new name
  paint?: [number, string][]; // tiles painted by hand: [tile index, terrain char]
  drawn?: boolean;     // (in views) a height map is in use; the map itself is not sent
  height?: string;     // a drawn height map: one byte per tile (WORLD_W x WORLD_H, 0 = deepest, 255 = highest), base64. Replaces the generated land shape.
  cities?: PlacedCity[]; // cities and towns put on the map by hand: the first big one is the metropolis; the rest of the cities are still placed automatically
}
export interface Settings {
  name: string;
  startCash: number;
  startYear: number;
  maxMonths: number;        // game ends after this many turns
  targetNetWorth: number;   // first company reaching this wins (0 = disabled)
  aiCompanies: number;
  aiSkill: number;          // 0.5 (easy) .. 1.5 (hard)
  cityCount: number;
  unlocked?: string[];      // hi-tech goods every company can make from the start (the other hi-tech goods must be researched)
  startTech?: number;       // starting tech level (0-60, usual 15) of a new company in every product
  map?: MapSettings;        // terrain and city generation (all optional: the defaults make the usual map)
  citySize?: number;        // how big the cities start, as a multiplier of the usual population (0.4 tiny … 3 huge; 1 = normal)
  maxPlayers: number;
  turnIntervalHours: number; // server plays a turn automatically this often
  advanceWhenReady: boolean; // play the turn as soon as all human players are ready
  seed: number;
  events: boolean;
  starter?: boolean;        // every new player company begins with a small working business (farm + bakery + shop) instead of only cash
}

/** One cell of a factory layout. line: manufactures `product`; import: buys `product` from `source`. */
/** Where an export cell's goods go: shares (percent, summing to 100) for the market (world-market sales), other companies (its list price) and your own facilities. */
export interface ExportAlloc { market: number; others: number; own: number }
export interface LayoutCell { idleUntil?: number; // a line being retooled makes nothing until this turn
  split?: Record<string, number>; // a line: percent of its output for each cell it feeds (key: cell index); unset = shared freely
  alloc?: ExportAlloc; drawn?: ExportAlloc; // an export cell: how its goods are shared out (unset = no limits), and what each channel took this month
  m: ModuleType | null; product?: ProductId; source?: string; workers?: number; stock?: Stock; listPrice?: number | null; auto?: boolean; world?: boolean;
  rate?: number; effort?: number; // production line: output limit % (0-100) and quality effort % (50-150: more quality costs more ingredients and slows the line)
  made?: number; madeQ?: number; moved?: number; // last month: units a line made (and their quality); units an import cell bought, a warehouse stored, an export cell collected
} // warehouse: product + stock = the ONE good it holds
export interface Stock { qty: number; q: number }

/** One of the 4 goods a harbour has in stock. Price = import price x mult. Replaced when sold out or after 12 months. */
export interface HarbourGood { product: ProductId; qty: number; mult: number; since: number }
/** A candidate for mayor (or the sitting mayor). tax: -1 wants to cut taxes ... +1 raise them; invest, expand, infra: how much he cares (0-1). */
export interface Politician { id: string; name: string; portrait: number; age: number; party: string; tax: number; invest: number; expand: number; infra: number; sector: BuildingType | null; appeal: number; funds: number; donors: Record<string, number> }
export interface City {
  mayor?: Politician; mayorSince?: number; electMonth?: number; // elected every 12 months, in the same month of the year
  election?: { turn: number; candidates: Politician[]; polls: Record<string, number> }; // the running campaign (the last 3 months before the vote)
  taxMod?: number; infra?: number; // local tax level (-0.4 cut ... +0.4 raised, applies to build tax and profit tax) and infrastructure 0-100 (cheaper shipping)
  id: number; name: string; x: number; y: number;
  pop: number; wealth: number; wageIdx: number; priceIdx: number;
  port?: boolean;
  town?: boolean; // small settlement: suburb tiles only, no downtown, no port, no railway
  harbour?: HarbourGood[];
  rawDock?: number; // metropolis only: tile of the second dock (raw materials); the first dock takes manufactured goods
  radius: number; // approximate city size in tiles
  fixed?: { x: number; y: number }; // placed by hand at this tile
}

export interface StoreSlot {
  product: ProductId | null;
  price: number;
  order: number;
  source: string; // 'auto' | building id
  stock: Stock;
  sold: number; revenue: number; lost: number; // last month
}

export interface BuildingReport {
  produced: number; quality?: number; sold: number; revenue: number; purchases: number; wages: number; maint: number; note: string;
  received?: Partial<Record<ProductId, number>>; // units that came in this month (inputs, supplies, shelf stock), per product
  transport?: number; // the part of `purchases` that was transport
  internalIn?: number; internalOut?: number; sentOwn?: number; // goods received from / sent to your own other buildings, valued at the market price (for reporting only: no cash moves), and the units sent
  soldLocal?: number; soldCo?: number; soldWorld?: number; // units sold: to the local market (shoppers), to other companies, to the world market (parts of `sold`)
}

/** A hidden resource deposit: invisible and unbuildable until a company's prospecting finds it; then only the companies in `seen` can see it and build on it. */
export interface Deposit { id: number; kind: string; tiles: number[]; seen: string[] }
/** A sale of knowledge or a facility between two companies: kind 'tech' (a product's tech level), 'unlock' (a hi-tech product's research), 'deposit' (a hidden deposit you found), 'facility' (a building). */
export interface Deal { id: string; seller: string; buyer: string; kind: 'tech' | 'unlock' | 'deposit' | 'facility'; ref: string; label: string; price: number; turn: number; status: 'offer' | 'done' | 'declined' | 'cancelled'; ended?: number }
/** A suggestion from one of your people (a manager about his facility, an advisor about his field). */
export interface Idea { who: string; personId: string; portrait: number; role: 'manager' | 'advisor'; kind: 'staff' | 'expand' | 'maint' | 'order' | 'price' | 'supplier' | 'rd' | 'marketing'; text: string; tone: 'good' | 'bad' | 'info'; building?: string; w: number }
/** How a supply link's goods travel (see shared/logistics.ts). */
export type Carrier = 'haulier' | 'truck' | 'rail' | 'sea';
export interface Building {
  out?: Record<string, number>; // units it delivered this month per customer: a buyer building's id, or 'build' (Buildings used for construction works)
  carriers?: Partial<Record<ProductId, Carrier>>; // the carrier chosen for each input / shelf product (default: hired haulier)
  haul?: Partial<Record<ProductId, { mode: Carrier; qty: number; cost: number; lost: number; note?: string; paid?: number; value?: number }>>; // this month's deliveries per product: units, transport bill, units lost; paid = cash for the goods, value = market value of goods from your own buildings
  fleet?: { trucks: number; reefers: number; used: number; usedR: number; served?: number; q?: number; qR?: number }; // q / qR: average quality of the trucks / refrigerated trucks (capacity grows with it) // a truck depot: its trucks and refrigerated trucks; capacity used this month (units × route points)
  focus?: Aspect; // what an R&D lab improves about its product (default quality)
  prospect?: string | null; prospectPts?: number; prospectNeed?: number; // an R&D lab searching for hidden deposits of this terrain kind (e c x o k)
  by?: { product: ProductId; stock: Stock; listPrice: number | null }; // a by-product (a livestock farm's manure): its own stock, sold to anyone at listPrice
  exp?: Partial<Record<ProductId, number>>; // months this facility has been making each good (experience gives an output bonus)
  localQ?: number; localBrand?: number; // a local business: the quality (0-100) and brand (0-100) of its products; they stay with the building when it is bought
  off?: boolean; // an oil rig: an oil well built in the sea (dearer to build and to run)
  growUntil?: number; // a farm that has just switched crops harvests nothing until this turn
  strikeUntil?: number; // workers on strike: the building does nothing until this turn (inclusive)
  id: string; owner: string; type: BuildingType; city: number; idx: number; name: string;
  product: ProductId | null;
  lines: number; auto: number; size: number;
  workers: number; wage: number; maint: number; condition: number; target: number;
  stock: Stock;
  inputs: Partial<Record<ProductId, Stock>>;
  sources: Partial<Record<ProductId, string>>;
  listPrice: number | null;
  slots: StoreSlot[];
  super?: boolean;              // a supermarket: a store that carries only SUPER_PRODUCTS and sells to the people of its 5x5 area
  expand?: number[];            // mines / wells / farms / logging camps: extra tiles of the 5x5 square bought as expansions
  building?: number;            // months of construction still to go: the building does nothing until it is finished
  rent?: number;                // mall: asking rent per unit / mall unit: monthly rent being paid
  mall?: string; leaseEnd?: number; // mall unit (a small store inside someone's mall): the mall's building id, lease end turn
  grid?: number; // side of the layout grid (urban 2, suburb 3, other 4)
  layout?: LayoutCell[]; // factory facility grid (cells)
  links?: string[];      // connections between adjacent cells, 'a-b' with a<b
  invested: number;
  builtTurn: number;
  shipped?: number; world?: boolean; // units shipped to other cities this month
  hist?: number[]; // operating result of the last 12 months
  decor?: number; // a store's decoration level 0-100: it raises the brand of the products on its shelves every month and fades slowly
  priceHist?: Record<string, { m: number | null; r: number; c: number | null; w: number }[]>; // per good sold: your price, the market reference, the cheapest offer and the world price, each month
  prodHist?: { p: number; s: number; q?: number; in?: Partial<Record<ProductId, number>> }[]; // in: units received per product // units produced, units sold and the quality of what was made, the last 24 months
  report: BuildingReport;
}

export interface Ledger {
  revenue: number; purchases: number; transport: number; wages: number; maint: number; ads: number; interest: number; tax: number; profit: number;
}

/** A loan contract: an obligation with a monthly payment, a deadline and optional collateral. */
export interface Loan {
  id: string; lender: string;
  original: number; principal: number;  // principal = still owed
  rate: number;                           // monthly interest, fixed when signed
  type: 'amortizing' | 'bullet'; term: number; elapsed: number; startTurn: number; // due on turn startTurn + term
  installment: number;                    // principal repaid each month (amortizing)
  collateral: string[];                   // building ids pledged to the lender
  late: number; defaulted?: boolean;      // missed payments in a row; 3 = foreclosure
}
/** What a company does with its profit when the fiscal year closes (December). Whatever is not paid out or invested stays as cash. */
export interface Policy { dividend: number; invest: number; target: 'facilities' | 'rd' | 'debt' } // dividend / invest = % of the year's profit
/** A person on the job market. Managers run one facility each; advisors give insights. */
export interface Person {
  id: string; name: string; portrait: number; age: number; kind: 'manager' | 'advisor' | 'scientist';
  spec: string;       // manager: building type they know best; advisor: 'market' | 'finance' | 'production' | 'intel'
  eff: number; prod: number; exp: number; // manager stats 1-10: efficiency, productivity, expense control
  skill: number;      // advisor skill 1-10 (more and better insights); scientist: research skill 1-10 (spec = the aspect they know best, or 'prospecting')
  salary: number;     // per month
  assigned?: string | null; hiredTurn?: number;
  term?: number; contractEnd?: number; // contract length in months; the turn it expires (staff only)
  myBid?: number; bidders?: number; // view only
  bids?: { company: string; salary: number }[]; // sealed bids on the job market; the highest wins when the turn ends
}
/** A ready-built facility for sale: cheaper than building from scratch, but worn. */
export interface Vacancy {
  id: string; type: BuildingType; city: number; idx: number; product: ProductId | null;
  cond: number; land: number; build: number; // condition %, price of the land and of the building
  listedTurn: number; origin: 'closure' | 'bankrupt' | 'estate'; perm?: boolean; // perm: never expires
}
/** A city's offer to the first company that sets up a kind of business in its area. */
export interface Subsidy {
  id: string; city: number; kind: BuildingType; product?: ProductId;
  reward: 'land' | 'tax'; amount: number;  // land: share of the land price paid by the city; tax: share of the company tax waived
  months: number;                           // tax: how long the break lasts
  listedTurn: number; expires: number;
}
export interface HistoryPoint { turn: number; cash: number; netWorth: number; revenue: number; profit: number; debt: number }

export interface Company {
  id: string; name: string; color: string; portrait: number;
  isAI: boolean; playerId?: string; aiFocus?: ProductId;
  local?: boolean; // the pseudo-company that owns the independent local businesses (farms and workshops nobody has bought yet): never shown as a company
  cash: number; debt: number;
  tech: Record<ProductId, number>;
  brand: Record<ProductId, number>;
  ledger: Ledger;
  prevLedger?: Ledger; // last month's books (to show what changed)
  history: HistoryPoint[];
  ready: boolean; bankrupt: boolean; negMonths: number; lossCarry: number;
  news: { turn: number; text: string }[];
  loans?: Loan[];
  // stock market: `shares` exist in total; `float` is held by the market, the rest by the company itself (treasury) and investors (their `portfolio`)
  shares?: number; float?: number; price?: number; priceHist?: number[]; portfolio?: Record<string, number>; policy?: Policy; lastDps?: number; lastYear?: { profit: number; dividends: number; invested: number; target: string };
  staff?: Person[];
  taxBreak?: { city: number; cut: number; until: number }; // company tax reduced while it has a building in that city
  skill?: Partial<Record<Aspect, Partial<Record<ProductId, number>>>>; // R&D levels (0-100) per aspect and product, besides quality (= tech)
  research?: Partial<Record<ProductId, number>>; // R&D points spent unlocking hi-tech products
  agenda?: Card[]; // this month's decision cards (answered before the turn ends, or the default option applies)
  friend?: Record<string, number>; // AI only: friendliness towards each other company, -100 (hostile) to 100 (allied)
  starter?: ProductId; // the chain a human company started with (see STARTER_CHAINS)
  logo?: Logo; // designed at the company HQ
  notes?: string; // the player's scratchpad on the Desk
  renamedTurn?: number; // last time the company changed its name (at the HQ)
  lobbied?: Record<number, number>; // city id -> turn of the last lobbying at that town hall
  mergedInto?: string; // set when a company holding more than half of its shares took it over
}

/** A company logo: a stack of up to 10 layers (first = bottom), each a shape, a text or an icon drawn on a 100x100 box,
 *  with its own transform, fill (flat or gradient), stroke, drop shadow and optional clipping to a shape layer below it.
 *  Logos saved before the layers existed keep their old fields (shape, bg, fg, text...): they are converted when drawn. */
export type LogoShape = 'circle' | 'square' | 'rounded' | 'shield' | 'diamond' | 'hexagon' | 'triangle' | 'pentagon' | 'octagon' | 'ring' | 'band' | 'half' | 'chevron' | 'banner';
export type LogoIcon = 'star' | 'bolt' | 'leaf' | 'gear' | 'crown' | 'wave' | 'drop' | 'arrow' | 'fire' | 'heart' | 'anchor' | 'mountain' | 'tree' | 'sun' | 'key' | 'check' | 'cross' | 'globe' | 'factory' | 'coin';
export type LogoSymbol = '' | LogoIcon;
export type LogoFont = 'sans' | 'serif' | 'mono' | 'script' | 'slab' | 'condensed';
export type LogoBlend = 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten' | 'color-dodge' | 'color-burn' | 'hard-light' | 'soft-light' | 'difference' | 'exclusion' | 'hue' | 'saturation' | 'color' | 'luminosity';
export interface LogoFill { type: 'none' | 'flat' | 'linear' | 'radial'; c1: string; c2: string; angle: number }
export interface LogoLayer {
  id: string; kind: 'shape' | 'text' | 'icon'; name?: string; hidden?: boolean;
  shape?: LogoShape; icon?: LogoIcon; text?: string; font?: LogoFont;
  x: number; y: number; rot: number; sx: number; sy: number; skew: number; opacity: number; // position -60..60 from the centre, rotation degrees, scale 0.05-3, skew degrees, opacity 0-1
  fill: LogoFill; stroke: { w: number; c: string }; shadow: { on: boolean; dx: number; dy: number; blur: number; c: string; a: number };
  blend?: LogoBlend; // how the layer mixes with what is under it (CSS mix-blend-mode)
  clip: string; // id of a shape layer below this one that cuts it to its outline ('' = none)
}
export interface Logo {
  layers?: LogoLayer[];
  // the first logo designer (before layers)
  shape?: LogoShape; bg?: string; fg?: string; text?: string; symbol?: LogoSymbol; ring?: boolean; font?: LogoFont; grad?: string; bg2?: string;
  stripe?: boolean; stripeW?: number; stripeAngle?: number; stripeOff?: number; stripeCol?: string; textStroke?: number; textStrokeCol?: string; skew?: number;
}
export type LobbyGoal = 'taxes' | 'invest' | 'expand' | 'infra';

/** A private message between two companies. */
export interface Message { id: number; from: string; to: string; turn: number; text: string; seen?: boolean }
export interface Lot { owner: string; paid: number }
export interface NewsItem { turn: number; text: string; kind: 'info' | 'good' | 'bad'; tag?: 'opening' | 'product' | 'market' | 'vacant' | 'subsidy' | 'announce' | 'growth' | 'election' }
export interface Effect { kind: string; until: number; city?: number; product?: ProductId; value: number }

/** A paid notice in the newspaper: bought in turn `turn`, printed in the issue of the next turn. */
export interface Article { id: number; company: string; turn: number; text: string }
export interface AdContract { id: string; owner: string; media: string; product: ProductId; fee: number; start: number; end: number }

/** A second-hand truck for sale: its quality (0-100, lower than new), price and the month it was listed. */
export interface UsedTruck { id: number; q: number; price: number; since: number }
/** A shop on the map with trucks on a shelf (anyone can buy them for a depot). */
export interface TruckShop { building: string; slot: number; name: string; city: number; owner: string; price: number; qty: number; q: number }
/** A paid search by an operations consultant: this good will be the next shipment into the metropolis harbour. */
export interface SupplyOrder { company: string; product: ProductId; turn: number }
export interface GameState {
  supplyOrders?: SupplyOrder[];
  farmsteads?: boolean; // rural houses have been scattered over the map
  deposits?: Deposit[];
  deals?: Deal[]; // offers to sell knowledge or facilities, and the recent finished ones
  articles?: Article[]; // paid newspaper notices
  orders?: Order[]; // sealed orders for contested actions, resolved at the start of the next turn
  contracts?: Contract[]; // supply contracts (offers, active, and the recently finished or broken ones)
  adContracts?: AdContract[]; // running advertising contracts with media outlets
  messages?: Message[];
  subsidies?: Subsidy[]; // open city incentives
  vacant?: Vacancy[]; // facilities for sale
  usedTrucks?: UsedTruck[]; // the second-hand truck market (offers renewed every month)
  candidates?: Person[]; // job market shared by all companies
  sold?: Record<string, 1>; // 'company:product' pairs already reported as 'starts selling'
  settings: Settings;
  turn: number;
  rng: number;
  nextId: number;
  cities: City[];
  world?: { v: number; rev?: number; w: number; h: number; tiles: string; qual?: string; inst?: Record<number, { kind: 'bank' | 'media' | 'exchange'; id: string }>; rails?: { a: number; b: number; tiles: number[] }[] };
  dist?: number[][]; // travel distance between cities (roads/ferries)
  companies: Company[];
  buildings: Record<string, Building>;
  lots: Record<string, Lot>; // key `${city}:${idx}`
  market: Record<string, { idx: number; demand: number; prev?: number }>;
  sales?: { local: Record<string, Record<string, number>>; world: Record<string, Record<string, number>> }; // units sold last turn per product and company ('npc' = imports / background shops)
  salesHist?: Record<string, { l: number[]; w: number[]; d: number[] }>;
  served?: Record<string, number[]>; // per urban tile: units of each GROW_ALL product its shops sold it last month, then what it wanted (same order)
  tileScore?: Record<string, number>; // per urban tile: needs met last month, 0-100 // per product, last 36 turns: units sold locally / to the world / demanded by the cities
  worldSold?: Record<string, number>; // units each good sold to the world market last turn
  effects: Effect[];
  news: NewsItem[];
  interest: number; // monthly rate
  finished: boolean;
  winner?: string;
  endReason?: string;
}

export type Action =
  | { type: 'build'; idx: number; btype: BuildingType; product?: ProductId; grid?: number; bid?: number }
  | { type: 'sellBuilding'; id: string }
  | { type: 'releaseLot'; idx: number }
  | { type: 'buyExpansion'; id: string; idx: number; bid?: number }
  | { type: 'setProduct'; id: string; product: ProductId }
  | { type: 'proposeDeal'; to: string; kind: Deal['kind']; ref: string; price: number }
  | { type: 'answerDeal'; id: string; accept: boolean }
  | { type: 'cancelDeal'; id: string }
  | { type: 'buyLocal'; id: string }
  | { type: 'donate'; city: number; candidate: string; amount: number }
  | { type: 'lobby'; city: number; goal: LobbyGoal; amount: number }
  | { type: 'setLogo'; logo: Logo | null }
  | { type: 'setNotes'; text: string }
  | { type: 'searchSupply'; product: ProductId }
  | { type: 'setCarrier'; id: string; product: ProductId; carrier: Carrier }
  | { type: 'buyTrucks'; id: string; kind: 'truck' | 'reefer'; n: number; from?: string } // from: 'own' (your factories), 'shop:<building>#<slot>', 'used:<offer id>'; n < 0 sells
  | { type: 'renameCompany'; name: string }
  | { type: 'sellFacility'; id: string }
  | { type: 'setFocus'; id: string; focus: Aspect }
  | { type: 'setProspect'; id: string; kind: string | null }
  | { type: 'setStaff'; id: string; workers: number; wage: number }
  | { type: 'setTarget'; id: string; pct: number }
  | { type: 'setMaint'; id: string; pct: number }
  | { type: 'setListPrice'; id: string; price: number | null; by?: boolean }
  | { type: 'setWorldSell'; id: string; cell?: number; on: boolean }
  | { type: 'setSource'; id: string; product: ProductId; source: string }
  | { type: 'setModule'; id: string; cell: number; module: ModuleType | null }
  | { type: 'setCell'; id: string; cell: number; product?: ProductId | null; source?: string; price?: number | null; rate?: number; effort?: number; discard?: boolean; split?: Record<string, number> | null; alloc?: ExportAlloc | null }
  | { type: 'setLink'; id: string; a: number; b: number; on?: boolean; dir?: 'ab' | 'ba' | 'plain' | 'none' }
  | { type: 'setCellStaff'; id: string; cell: number; workers: number }
  | { type: 'addLine'; id: string }
  | { type: 'upgradeAuto'; id: string }
  | { type: 'upgradeSize'; id: string }
  | { type: 'upgradeShelves'; id: string }
  | { type: 'upgradeShelves'; id: string }
  | { type: 'decorate'; id: string; amount: number }
  | { type: 'setSlot'; id: string; slot: number; product: ProductId | null; price: number; order: number; source: string }
  | { type: 'adContract'; media: string; product: ProductId; months: number }
  | { type: 'cancelAd'; id: string }
  | { type: 'rename'; id: string; name: string }
  | { type: 'takeLoan'; lender: string; amount: number; term: number; collateral: string[] }
  | { type: 'repayLoan'; id: string; amount: number }
  | { type: 'buyShares'; company: string; qty: number; bid?: number }
  | { type: 'sellShares'; company: string; qty: number }
  | { type: 'issueShares'; qty: number }
  | { type: 'buybackShares'; qty: number }
  | { type: 'buyVacant'; id: string; bid?: number }
  | { type: 'setRent'; id: string; rent: number }
  | { type: 'rentUnit'; id: string; product: ProductId }
  | { type: 'sendMessage'; to: string; text: string }
  | { type: 'publishArticle'; text: string }
  | { type: 'readMessages'; from: string }
  | { type: 'bid'; id: string; salary: number }
  | { type: 'withdrawBid'; id: string }
  | { type: 'fire'; id: string }
  | { type: 'assign'; id: string; building: string | null }
  | { type: 'setPolicy'; dividend: number; invest: number; target: 'facilities' | 'rd' | 'debt' }
  | { type: 'cancelOrder'; id: string }
  | { type: 'answerCard'; id: string; option: string }
  | { type: 'proposeContract'; to: string; role: 'sell' | 'buy'; product: ProductId; qty: number; price: number; months: number; penalty: number; building: string }
  | { type: 'answerContract'; id: string; accept: boolean; building?: string }
  | { type: 'cancelContract'; id: string };

/** A sealed order: an action several companies may want (a lot, a facility for sale, shares). Resolved at the turn's start: the highest bid wins. */
export interface Order { id: string; company: string; turn: number; key: string; bid: number; action: Action; label: string }
/** A decision card: a situation with a few choices; unanswered cards take the default option when the month is played. */
export interface CardOption { id: string; label: string; hint: string }
export interface Card { id: string; kind: string; turn: number; title: string; text: string; options: CardOption[]; def: string; choice?: string; ctx: Record<string, string | number> }
/** A supply contract: the seller delivers `qty` units a month from one facility at a fixed price for `months` months; every unit short costs `penalty`.
 *  buyer is a company id or 'npc' (a wholesale customer in `city`). An offer becomes active when the other side accepts. */
export interface Contract {
  id: string; status: 'offer' | 'active' | 'done' | 'broken'; proposer: string; to: string; // to: the company that must accept ('npc' contracts start active)
  seller: string; buyer: string; product: ProductId; qty: number; price: number; months: number; penalty: number;
  from?: string; dest?: string; city?: number; // seller's facility, buyer's receiving facility, npc buyer's city
  delivered: number; lastDelivered?: number; turn: number;
  term?: number; ended?: number; brokenBy?: string; // original length; turn it finished ('done') or was broken, and by whom
}

/** A buyer of a facility's goods: a building that took it as the source of a shelf / import cell / supply, or a supply contract. */
export interface Customer { id: string; name: string; owner: string; type?: BuildingType; city: number; product: ProductId; how: 'source' | 'contract'; qty?: number }

export interface MallInfo { opensIn: number; id: string; owner: string; name: string; city: number; idx: number; rent: number; units: number; cond: number; tenants: { company: string; product: ProductId | null; rent: number; leaseEnd: number; building: string }[] }
export interface Listing { building: string; company: string; city: number; product: ProductId; price: number; qty: number; q: number }

// What the client receives
export interface View {
  gameId: string; gameName: string; status: string;
  turn: number; date: string; settings: Settings; nextTurnAt: number | null; serverNow: number; paused: boolean;
  cities: City[];
  worldId: string;
  worldRev: number;
  configRev?: number; // the revision of the economy config the server is using: a client loads it again when this changes
  localId?: string; // id of the pseudo-company that owns the independent local businesses
  truckMarket?: { shops: TruckShop[]; used: UsedTruck[] }; // where trucks for depots can be bought
  deposits: { id: number; kind: string; tiles: number[] }[]; // the hidden deposits your prospecting has found (only you see them)
  customers: Record<string, Customer[]>; // per facility: who it supplies (shops, factories, farms that chose it as a source; supply contracts). Only links that involve you.
  tileScore: Record<string, number>; // needs met per urban tile last month (0-100), for the map layer // grows when the city tiles change: reload the world map
  dist: number[][];
  me: Company & { netWorth: number; maxDebt: number; overdraftLimit: number };
  buildings: Building[];             // own buildings (full)
  others: { open?: Record<string, number>; building?: number; id: string; owner: string; type: BuildingType; city: number; idx: number; name: string; product: ProductId | null; super?: boolean; products?: ProductId[]; local?: { q: number; brand: number; ask: number; out: number; price: number | null; stock: number }; sells?: { product: ProductId; price: number; q: number; qty?: number }[]; shelf?: { product: ProductId; price: number; q: number; qty: number }[] }[];
  companies: { id: string; name: string; color: string; portrait: number; logo?: Logo; isAI: boolean; netWorth: number; price: number; prevPrice: number; priceHist: number[]; shares: number; float: number; held: number; lastDps: number; holders: { id: string; qty: number }[]; buildings: number; ready: boolean; bankrupt: boolean; online: boolean; friend: number | null }[];
  lots: Record<string, Lot>;
  market: Record<string, { idx: number; demand: number; importPrice: number; retail: number; worldSold: number; prev: number }>;
  listings: Listing[];
  salesHist: Record<string, { l: number[]; w: number[]; d: number[] }>;
  sales: { local: Record<string, Record<string, number>>; world: Record<string, Record<string, number>> };
  cityWages: number[];
  cityLabor: { used: number; pool: number }[];
  news: NewsItem[];
  finished: boolean; winner?: string; endReason?: string;
  articles: Article[]; adContracts: AdContract[]; mediaUsed: Record<string, number>; competitors: (Omit<Person, 'bids'> & { company: string; monthsLeft: number; offerable: boolean })[]; messages: Message[]; subsidies: Subsidy[]; malls: MallInfo[]; vacant: Vacancy[]; candidates: (Omit<Person, 'bids'> & { myBid?: number; bidders: number })[]; advice: { topic: string; text: string; tone: 'good' | 'bad' | 'info'; building?: string }[];
  rankings: { id: string; name: string; netWorth: number }[];
  orders: Order[]; supplyOrders: SupplyOrder[]; contracts: Contract[]; deals: Deal[]; ideas: Idea[];
  labour: Record<string, { people: number; pool: number; taken: number; wage: number; cityWage: number; wageF: number; image: number; imageF: number; available: number }>; // per own facility: the workers it could still hire
}
