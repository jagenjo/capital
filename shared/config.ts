// The economy's tunable values. Every factor that shapes the economy (demand, prices, wages, taxes, growth, costs...) is listed here with its default,
// its limits and what it does. The server keeps the current values in config/economy.json; the admin page edits them; the engine reads them (through
// CFG, or through the constants of data.ts / engine.ts that follow the config). Tables (per product, building, terrain...) are in shared/tuning.ts.
// Nothing here imports anything: the data and engine modules import this one and register a listener (onConfig) that copies the values into their constants.

export interface Param { key: string; cat: string; group: string; label: string; desc: string; def: number; min: number; max: number; step: number; unit?: string }
export const PARAMS: Param[] = [];
let cat = '', group = '';
const C = (name: string) => { cat = name; };
const G = (name: string) => { group = name; };
/** key, default, label, description, min, max, step, unit */
const P = (key: string, def: number, label: string, desc: string, min: number, max: number, step: number, unit?: string) => { PARAMS.push({ key, cat, group, label, desc, def, min, max, step, unit }); };

C('Prices & markets');
G('How a good is priced');
P('PRICE_LABOUR_MULT', 1.7, 'Labour weight in a price', 'The base price of a made good is its ingredients plus its labour cost times this. Raises or lowers the price of everything that is manufactured.', 0.5, 5, 0.05, '×');
P('IMPORT_MARKUP', 1.35, 'Import price', 'What an imported good costs compared with its market price. Companies buy at this price when no better source exists.', 1, 3, 0.01, '×');
P('RETAIL_MARKUP', 1.42, 'Retail reference price', 'The price shoppers consider normal in a shop, compared with the base price of the good.', 1, 3, 0.01, '×');
P('NPC_SHARE_MARKUP', 1.12, 'Price of the anonymous local shops', 'The unseen shops of every city sell at the reference price times this: your shelves compete with it.', 1, 2, 0.01, '×');
P('IMPORT_QUALITY', 35, 'Quality of imported goods', 'Imported goods and goods bought from the local market have this quality.', 0, 100, 1);
G('World market (exports)');
P('WORLD_DISCOUNT', 0.8, 'World price', 'What the world market pays for a good, compared with its market price.', 0.3, 1.5, 0.01, '×');
P('WORLD_DROP', 0.4, 'Price drop at full volume', 'How far the world price falls when a company sells the whole monthly volume.', 0, 1, 0.01);
P('WORLD_VOL', 15, 'World market volume', 'Units the world market absorbs each month, in multiples of what one production line makes.', 1, 200, 1, '×');
G('Market swings');
P('MARKET_REVERT', 0.12, 'Pull back to normal', 'Every month a good\'s market index moves this share of the way back to 1.', 0, 1, 0.01);
P('MARKET_NOISE', 0.03, 'Random swing', 'The market index of every good moves randomly by up to this much each month.', 0, 0.3, 0.005);
P('MARKET_MIN', 0.6, 'Lowest market index', 'A good\'s market index never falls below this.', 0.1, 1, 0.05);
P('MARKET_MAX', 1.8, 'Highest market index', 'A good\'s market index never rises above this.', 1, 5, 0.05);

C('Shoppers & demand');
G('How shoppers choose a shelf');
P('DEMAND_PRICE_EXP', 2.2, 'Price sensitivity', 'Customers go to the cheaper shelf: the pull of a shelf follows (reference price / its price) to this power. Higher means price matters more.', 0.5, 6, 0.1);
P('DEMAND_QUALITY_EXP', 1.3, 'Quality sensitivity', 'How strongly the quality of the goods on a shelf attracts customers.', 0, 4, 0.1);
P('DEMAND_BRAND_DIV', 60, 'Brand pull', 'A brand of this many points doubles the pull of a shelf. Lower means brands matter more.', 10, 500, 5, 'points');
P('WEALTH_EXP_BASIC', 0.5, 'Everyday goods and wealth', 'Demand for everyday goods grows with the city\'s wealth to this power.', 0, 3, 0.1);
P('WEALTH_EXP_LUX', 1.5, 'Luxury goods and wealth', 'Demand for luxury goods grows with the city\'s wealth to this power.', 0, 4, 0.1);
P('NPC_ATTRACT', 1.15, 'Pull of the anonymous shops', 'Extra attraction of the unseen local shops compared with a shelf selling at the reference price and average quality.', 0.2, 4, 0.05, '×');
P('LUXURY_PRICE', 500, 'Where luxury starts', 'Goods with a base price above this count as luxury goods.', 50, 5000, 50, '$');
G('Shops');
P('START_SLOTS', 2, 'Shelves at the start', 'Shelves a new shop has.', 1, 6, 1);
P('STORE_SLOTS', 4, 'Shelves after the upgrade', 'Shelves of a shop after paying for the upgrade.', 1, 8, 1);
P('SUPER_SLOTS', 6, 'Supermarket shelves', 'Shelves of a supermarket.', 1, 12, 1);
P('SHELF_UPGRADE_COST', 75000, 'Shelf upgrade cost', 'Price of the extra shelves.', 0, 1000000, 5000, '$');
P('MAX_STORE_SIZE', 5, 'Biggest shop size', 'Size 1 to this: a bigger shop sells more of each good and needs more staff.', 1, 10, 1);
P('SLOT_DEMAND_BASE', 60, 'Shelf capacity', 'Units a month a size-1 shelf can sell, per point of the good\'s demand (a shelf sells about this many times the good\'s demand per 1000 people).', 5, 500, 5);
P('SLOT_OVERSHOOT', 1.3, 'Shelf headroom', 'A shelf can sell up to this many times its nominal capacity when customers crowd in.', 1, 3, 0.05, '×');
P('SUPER_MIN_GOODS', 4, 'Supermarket variety: free goods', 'A supermarket gets no variety bonus until it stocks more than this many goods.', 0, 12, 1);
P('SUPER_BONUS_PER_GOOD', 0.2, 'Supermarket variety bonus', 'Extra customers for every good beyond the free ones.', 0, 1, 0.01);
G('Shop decoration');
P('DECOR_COST', 2500, 'Decoration cost', 'Cost of one decoration point.', 0, 50000, 100, '$');
P('DECOR_FADE', 0.04, 'Decoration fade', 'Share of the decoration that wears off every month.', 0, 0.5, 0.005);
P('DECOR_BRAND', 2.4, 'Decoration and brand', 'How much a decorated shop strengthens the brand of what it sells.', 0, 10, 0.1);
P('DECOR_ATTRACT', 0.3, 'Decoration attraction', 'Extra customers of a shop at 100 decoration.', 0, 2, 0.05);
G('Shopping malls');
P('MALL_UNITS', 8, 'Units per mall', 'Shop units a mall has to let.', 1, 20, 1);
P('MALL_MIN_BRAND', 8, 'Brand needed for a unit', 'A tenant\'s product needs at least this brand.', 0, 100, 1, 'points');
P('MALL_FITOUT', 40000, 'Unit fit-out', 'What it costs to fit out a unit.', 0, 1000000, 5000, '$');
P('MALL_TRAFFIC', 1.35, 'Mall foot traffic', 'Customers of a mall unit compared with a street shop.', 0.5, 3, 0.05, '×');
P('MALL_BRAND_BOOST', 2, 'Mall brand boost', 'How much a mall strengthens the pull of its tenants\' brands.', 1, 6, 0.1, '×');
P('MALL_LEASE', 12, 'Lease length', 'Months a tenant\'s lease lasts.', 1, 60, 1, 'months');
P('MALL_PER_CITY', 2, 'Malls per city', 'The most malls one city can have.', 1, 10, 1);

C('Labour & wages');
G('Wages');
P('BASE_WAGE', 2400, 'Base monthly wage', 'The wage of an ordinary worker in a city with a wage index of 1. It also sets the labour part of every price.', 500, 10000, 50, '$');
P('WAGE_UTIL_FREE', 0.5, 'Employment before wages rise', 'Wages rise once more than this share of a city\'s workers have a job.', 0, 1, 0.05);
P('WAGE_UTIL_SLOPE', 0.8, 'How fast wages rise', 'Wage rise for every point of employment above the free share.', 0, 4, 0.1);
G('Who can be hired');
P('LABOR_R', 8, 'Hiring radius', 'Tiles around a facility from which it draws workers.', 1, 30, 1, 'tiles');
P('LABOR_SHARE', 0.004, 'Workers per inhabitant', 'Share of the people living around a facility who are available to work there.', 0, 0.05, 0.0005);
P('LABOUR_WAGE_MIN', 0.6, 'Lowest wage effect', 'Paying much less than the city wage cuts the workers available down to this share.', 0.1, 1, 0.05);
P('LABOUR_WAGE_MAX', 1.5, 'Highest wage effect', 'Paying much more attracts at most this many times the workers.', 1, 4, 0.05);
P('LABOUR_IMAGE_BASE', 0.6, 'Company image: lowest share', 'A company with no image attracts only this share of the workers; a perfect image attracts all.', 0, 1, 0.05);
P('HQ_IMAGE', 10, 'HQ image bonus', 'Image points an open headquarters adds to the company.', 0, 50, 1, 'points');
G('Morale, crews and XP');
P('MORALE_BASE', 0.55, 'Output at very low wages', 'The share of the output a crew gives when it is paid next to nothing.', 0, 1, 0.01);
P('MORALE_SLOPE', 0.45, 'Wage effect on output', 'How much output the crew adds by being paid the city wage.', 0, 1, 0.01);
P('MORALE_MAX', 1.08, 'Best output from high wages', 'The most a well-paid crew can give.', 1, 2, 0.01, '×');
P('OVERSTAFF_CAP', 2, 'Crew cap', 'A facility can hire up to this many times the crew it needs.', 1, 5, 0.1, '×');
P('OVERSTAFF_BONUS', 0.5, 'Extra crew bonus', 'Output added by each extra worker, compared with a needed one.', 0, 1, 0.05);
P('SUPPLY_HAND', 0.4, 'Output without supplies', 'A farm without fuel or fertilizer works by hand at this share of its output.', 0, 1, 0.05);
P('EFFORT_MIN', 50, 'Lowest quality effort', 'The lowest effort setting of a production line.', 10, 100, 5, '%');
P('EFFORT_MAX', 150, 'Highest quality effort', 'The highest effort setting of a production line.', 100, 300, 5, '%');
P('EXP_RATE', 0.005, 'XP per month', 'Output bonus (XP) a facility gains each month it makes the same good.', 0, 0.05, 0.001);
P('EXP_MAX', 0.2, 'Biggest XP bonus', 'The most XP can add to the output.', 0, 1, 0.05);

C('Production & facilities');
G('Production lines');
P('MAX_LINES', 8, 'Lines per facility', 'The most production lines a farm, mine or similar facility can have.', 1, 20, 1);
P('MAX_AUTO', 5, 'Automation levels', 'The most levels of automation (robots) a facility can have.', 0, 10, 1);
P('EXPAND_BONUS', 0.2, 'Bonus per expansion tile', 'Output added by every neighbouring tile of the right terrain that a mine, farm or camp owns.', 0, 1, 0.01);
P('GRID_2', 0.6, 'Layout 2×2 price', 'Price of a 2×2 factory layout compared with the 4×4 one.', 0.1, 2, 0.05, '×');
P('GRID_3', 0.8, 'Layout 3×3 price', 'Price of a 3×3 factory layout compared with the 4×4 one.', 0.1, 2, 0.05, '×');
P('GRID_4', 1, 'Layout 4×4 price', 'The reference price of a 4×4 factory layout.', 0.1, 2, 0.05, '×');
G('Changing what a facility makes');
P('REPLANT_COST', 1, 'Replanting cost', 'A farm that switches to another crop or herd pays this many months of the new crop\'s output (at its price) for seed, ploughing and stock; the old crop is lost.', 0, 10, 0.1, '×');
P('RETOOL_FEE', 0.15, 'Retooling fee', 'Changing the good of a factory line costs this share of the factory\'s price for every line changed.', 0, 2, 0.01);
P('RETOOL_MACHINES', 10, 'Machinery for another category', 'Industrial machinery a line needs when it switches to a good of another category (taken from your own stock first, else bought at the import price).', 0, 200, 1, 'units');
P('RETOOL_MACHINES_HITECH', 15, 'Machinery for hi-tech goods', 'Extra machinery needed when the new good is hi-tech.', 0, 200, 1, 'units');
P('RETOOL_MONTHS', 1, 'Line stopped while retooling', 'Months a line makes nothing after a change that needs machinery.', 0, 12, 1, 'months');
P('GRASS_FARM_YIELD', 0.5, 'Farm on grassland: yield', 'A farm planted on grassland next to one of your own farms gives this share of what farmland gives (0.5 = half).', 0.1, 1, 0.05);
G('Supplies and by-products');
P('SUPPLY_FUEL', 0.05, 'Fuel per unit', 'Fuel a farm burns for every unit it produces.', 0, 1, 0.005);
P('SUPPLY_FERTILIZER', 0.03, 'Fertilizer per unit', 'Fertilizer a crop farm spreads for every unit it produces.', 0, 1, 0.005);
P('MANURE_PER_HEAD', 1.5, 'Manure per animal', 'Manure a livestock farm makes for each unit of livestock.', 0, 10, 0.1);
G('Oil rigs');
P('RIG_MAINT', 3, 'Rig upkeep', 'An oil rig costs this many times as much to maintain as an oil well on land.', 1, 10, 0.1, '×');
P('RIG_WAGES', 1.5, 'Rig wages', 'Rig crews are paid this many times the normal wage.', 1, 5, 0.1, '×');
G('Local businesses');
P('LOCAL_OUT', 0.16, 'Local business output', 'Monthly output of an independent local business, as a share of a normal line.', 0.01, 1, 0.01);

C('Land, taxes & construction');
G('Land');
P('LOT_PER_PERSON', 12, 'Land price per inhabitant', 'In towns and cities the price of a lot grows with the people around it by this much each.', 0, 100, 1, '$');
P('LOT_MIN', 4000, 'Cheapest lot', 'The least a lot costs.', 0, 100000, 500, '$');
G('Taxes');
P('CORP_TAX', 0.25, 'Company tax', 'Share of the taxable profit paid every month.', 0, 0.9, 0.01);
P('BUILD_TAX', 0.04, 'Building tax', 'Tax on the land and construction price of every new building.', 0, 0.5, 0.005);
G('Construction');
P('BUILD_UNIT', 1200, 'Cost per ton of materials', 'A facility needs one ton of Construction materials for each of these dollars of its cost.', 100, 20000, 100, '$');
P('OWN_BUILD_FACTOR', 0.35, 'Own materials discount', 'Building with Construction materials from your own factory costs this share of the market price.', 0.05, 1, 0.05);

C('Transport');
G('Route costs (per tile)');
P('HAUL_RAIL', 1, 'Rail or city', 'Cost points of crossing a tile of railway or city.', 1, 100, 1, 'points');
P('HAUL_ROAD', 5, 'Road or port', 'Cost points of a road tile.', 1, 100, 1, 'points');
P('HAUL_FIELD', 10, 'Open land', 'Cost points of grass or farmland.', 1, 200, 1, 'points');
P('HAUL_FOREST', 20, 'Forest', 'Cost points of a forest tile.', 1, 300, 1, 'points');
P('HAUL_MOUNTAIN', 100, 'Mountain and ore', 'Cost points of a mountain or deposit tile.', 1, 1000, 5, 'points');
P('HAUL_SEA', 5, 'Sea', 'Cost points of a sea tile.', 1, 100, 1, 'points');
P('HAUL_SWITCH', 500, 'Land to sea change', 'Cost points of loading or unloading at a port.', 0, 5000, 50, 'points');
P('HAUL_K', 0.0001, 'Price of a cost point', 'Share of a good\'s base price paid for each cost point of the route.', 0, 0.001, 0.00001);
G('Rail and shipping limits');
P('RAIL_REACH', 3, 'Rail reach', 'Tiles around the track that count as connected to the railway.', 0, 10, 1, 'tiles');
P('RAIL_COST_MUL', 0.5, 'Rail cost', 'Legacy factor for railway hauling.', 0, 2, 0.05);
P('RAIL_SHIP_MUL', 2.5, 'Rail shipping limit', 'A facility can ship this many times its capacity to another city by rail.', 1, 10, 0.1, '×');
P('SHIP_BASE', 1.2, 'Road shipping limit', 'A facility can ship this many times its capacity to another city without rail.', 0.5, 10, 0.1, '×');
G('Freight carriers');
P('RAIL_RATE', 0.45, 'Rail freight rate', 'Rail freight costs this share of the haulier price per unit.', 0.05, 2, 0.05, '×');
P('RAIL_TERMINAL', 60, 'Rail terminal fee', 'Cost points added by the terminals of rail freight.', 0, 1000, 5, 'points');
P('RAIL_MIN', 50, 'Rail minimum load', 'Units a month you pay for at least.', 0, 1000, 5, 'units');
P('SEA_TILE', 2, 'Sea freight per tile', 'Cost points of every tile of the sea leg.', 0, 20, 0.5, 'points');
P('SEA_TERMINAL', 120, 'Port fee', 'Cost points added by each port of sea freight.', 0, 2000, 10, 'points');
P('TRANSIT_SPOIL_LAND', 0.5, 'Spoilage in transit (road, rail)', 'Share of a good\'s monthly spoilage that it suffers on the way by road or rail (refrigerated trucks lose nothing).', 0, 3, 0.05, '×');
P('TRANSIT_SPOIL_SEA', 1.5, 'Spoilage in transit (sea)', 'Share of a good\'s monthly spoilage that it suffers on the way by sea.', 0, 5, 0.05, '×');
P('PERISHABLE_AT', 0.03, 'Perishable from', 'Goods that spoil at least this share a month are perishable (they lose some in transit).', 0, 0.5, 0.005);
P('SEA_MIN', 100, 'Sea minimum load', 'Units a month you pay for at least.', 0, 2000, 10, 'units');
G('Own trucks');
P('TRUCK_CAP', 600000, 'Truck capacity', 'Units × route points a month that one truck carries.', 10000, 5000000, 10000);
P('REEFER_CAP', 450000, 'Refrigerated truck capacity', 'Units × route points a month that one refrigerated truck carries.', 10000, 5000000, 10000);
P('MAX_TRUCKS', 40, 'Trucks per depot', 'The most trucks one depot holds.', 1, 200, 1);
P('TRUCK_RESALE', 0.5, 'Truck resale value', 'Share of its value a sold truck fetches.', 0, 1, 0.05);
P('TRUCK_RATE', 0.3, 'Own truck rate', 'Own trucks cost this share of the haulier price per unit.', 0.05, 2, 0.05, '×');
P('DEPOT_REACH', 30, 'Depot reach', 'A depot serves routes that start or end within this many tiles.', 1, 200, 1, 'tiles');
P('REEFER_KIT', 20000, 'Refrigeration kit', 'Added to the price of a refrigerated truck.', 0, 500000, 1000, '$');
P('TRUCK_Q_MIN', 0.5, 'Capacity of a worthless truck', 'A truck of quality 0 carries this share of a perfect one.', 0.1, 1, 0.05);
P('USED_OFFERS', 6, 'Second-hand offers', 'Second-hand trucks for sale at any time.', 0, 20, 1);
P('USED_LIFE', 3, 'Offer life', 'Months a second-hand offer stays up.', 1, 24, 1, 'months');

C('Cities & growth');
G('Catchment areas');
P('AREA_R', 2, 'Area radius', 'Tiles around a building that count as its area (2 means 5×5).', 1, 6, 1, 'tiles');
P('HALL_BONUS', 0.3, 'Town hall bonus', 'Extra customers for shops next to the town hall.', 0, 2, 0.05);
G('How cities grow');
P('GROW_BASE', 0.0015, 'Base growth', 'Monthly growth of a city when its needs are met.', 0, 0.05, 0.0005);
P('GROW_EXPAND', 0.3, 'Expansion rate', 'How eagerly a city builds on new land.', 0, 2, 0.05);
P('GROW_DOWN', 0.5, 'Downtown density', 'Likelihood that a city densifies its downtown.', 0, 2, 0.05);
P('GROW_LUX', 0.6, 'Luxury growth', 'Likelihood that a city builds luxury districts.', 0, 2, 0.05);
P('GROW_ROAD', 0.08, 'Road building', 'Chance that a growing city lays a road.', 0, 1, 0.01);
P('GROW_SHARE', 0.15, 'Share of needs met', 'A tile\'s everyday need counts as met when shops sold it this share of its demand.', 0.01, 1, 0.01);
P('GROW_LUX_FILL', 0.3, 'Luxury needs met', 'Share of a luxury district\'s luxuries that must be sold.', 0.01, 1, 0.01);
P('PROD_R', 6, 'Work radius', 'Production within this many tiles makes a city grow faster.', 1, 20, 1, 'tiles');
P('PROD_REF', 400000, 'Production that doubles growth', 'Monthly value of production nearby that doubles the growth chance.', 10000, 10000000, 10000, '$');
G('Pollution');
P('ROAD_POLLUTION', 0.06, 'Road pollution', 'How much a road tile fouls the air around it.', 0, 1, 0.01);
P('POLLUTION_R', 30, 'Pollution radius', 'Tiles over which cities and factories pollute.', 1, 100, 1, 'tiles');
P('POLLUTION_FERT_LOSS', 0.7, 'Pollution and fertility', 'Farmland fertility lost under the heaviest pollution.', 0, 1, 0.05);

C('Finance & stocks');
G('Credit');
P('OVERDRAFT_BASE', 150000, 'Free overdraft', 'How far every company may go below zero cash.', 0, 5000000, 10000, '$');
P('OVERDRAFT_NW', 0.2, 'Overdraft and net worth', 'Share of the company\'s net worth added to its overdraft.', 0, 1, 0.05);
P('MAX_LOANS', 8, 'Loans at once', 'The most loans a company can have.', 1, 30, 1);
G('Shares');
P('TOTAL_SHARES', 1000000, 'Shares per company', 'Shares issued when a company is founded.', 1000, 100000000, 10000);
P('SHARE_SPREAD', 0.01, 'Share price spread', 'Difference between buying and selling price.', 0, 0.2, 0.005);
P('SHARE_IMPACT', 0.25, 'Price impact of trades', 'How much big trades move the share price.', 0, 2, 0.05);
P('MIN_OWN', 0.51, 'Shares the company keeps', 'A company keeps at least this share of its own stock.', 0, 1, 0.01);
P('CONTROL', 0.5, 'Takeover threshold', 'Share of the stock that gives control of a company.', 0.1, 1, 0.01);

C('Research & people');
G('Research');
P('UNLOCK_RATE', 3, 'Unlock speed', 'How fast scientist points turn into progress towards hi-tech goods.', 0.1, 20, 0.1, '×');
P('PROSPECT_COST', 50000, 'Prospecting cost', 'Monthly cost of a lab searching for deposits.', 0, 1000000, 5000, '$');
P('PROSPECT_NEED', 14, 'Prospecting effort', 'Months of work a lab needs to find a deposit.', 1, 100, 1, 'months');
P('ASPECT_PRODUCTIVITY', 0.3, 'Productivity research', 'Output gained at 100% productivity research.', 0, 2, 0.05);
P('ASPECT_TRANSPORT', 0.4, 'Transportation research', 'Shipping cost saved at 100% transportation research.', 0, 1, 0.05);
P('ASPECT_EFFICIENCY', 0.2, 'Efficiency research', 'Ingredients saved at 100% efficiency research.', 0, 1, 0.05);
P('ASPECT_MAINT', 0.15, 'Upkeep from efficiency research', 'Upkeep saved at 100% efficiency research.', 0, 1, 0.05);
P('ASPECT_DURABILITY', 0.6, 'Durability research', 'Spoilage avoided at 100% durability research.', 0, 1, 0.05);
G('Staff');
P('MAX_STAFF_MANAGER', 2, 'Managers', 'Managers a company can employ.', 0, 20, 1);
P('MAX_STAFF_ADVISOR', 1, 'Advisors', 'Advisors a company can employ.', 0, 10, 1);
P('MAX_STAFF_SCIENTIST', 4, 'Scientists', 'Scientists a company can employ.', 0, 30, 1);
P('MAX_SCIENTISTS_PER_LAB', 3, 'Scientists per lab', 'The most scientists that work in one lab.', 1, 20, 1);
P('OFFER_WINDOW', 3, 'Poaching window', 'Months before a contract ends in which rivals may make an offer.', 0, 12, 1, 'months');
G('Selling knowledge and facilities');
P('TECH_POINT_VALUE', 9000, 'Technology point', 'Suggested price of one point of product technology.', 0, 500000, 500, '$');
P('RESEARCH_POINT_VALUE', 2500, 'Research point', 'Suggested price of one point of hi-tech research.', 0, 500000, 500, '$');
P('DEPOSIT_TILE_VALUE', 30000, 'Deposit tile', 'Suggested price of the knowledge of one deposit tile.', 0, 1000000, 1000, '$');
P('FACILITY_VALUE', 0.9, 'Facility value', 'What the AI will pay for a facility, compared with its book value.', 0.1, 2, 0.05, '×');

C('Politics & HQ');
G('Elections');
P('TERM', 12, 'Mayor term', 'Months between elections of a city.', 3, 60, 1, 'months');
P('CAMPAIGN', 3, 'Campaign length', 'Months of campaign before the vote.', 1, 12, 1, 'months');
P('MIN_DONATION', 5000, 'Smallest donation', 'The least a campaign donation can be.', 0, 1000000, 1000, '$');
G('Company HQ');
P('RENAME_COST', 150000, 'Rename cost', 'Cost of changing the company name.', 0, 5000000, 10000, '$');
P('RENAME_EVERY', 12, 'Rename interval', 'Months between renamings.', 0, 60, 1, 'months');
P('RENAME_BRAND', 0.85, 'Brand kept after renaming', 'Share of every brand that survives a rename.', 0, 1, 0.05);
P('LOBBY_MIN', 20000, 'Smallest lobbying', 'The least a lobbying payment can be.', 0, 1000000, 1000, '$');
P('LOBBY_FULL', 500000, 'Lobbying scale', 'Payment that moves a mayor by about 30 points.', 10000, 10000000, 10000, '$');
P('LOBBY_MAX_SHIFT', 0.4, 'Biggest lobbying shift', 'The most one payment can move a mayor\'s interest.', 0.05, 1, 0.05);
P('LOBBY_HOME', 1.5, 'Home town hall', 'How much better the HQ city listens.', 1, 5, 0.1, '×');
P('LOBBY_SCANDAL', 0.08, 'Scandal chance', 'Chance that a lobbying payment reaches the press.', 0, 1, 0.01);

C('Media & contracts');
G('Advertising');
P('ARTICLE_FEE', 5000, 'Newspaper notice', 'Fee of printing a notice of your company.', 0, 100000, 500, '$');
P('ARTICLE_MAX', 400, 'Notice length', 'The most characters of a notice.', 50, 2000, 50);
P('MEDIA_CANCEL_MONTHS', 2, 'Early cancel fee', 'Months of fee paid for cancelling an advertising contract early.', 0, 12, 1, 'months');
P('MEDIA_DISC_6', 0.05, '6-month contract discount', 'Discount for signing an advertising contract for 6 months.', 0, 0.9, 0.01);
P('MEDIA_DISC_12', 0.12, '12-month contract discount', 'Discount for signing an advertising contract for 12 months.', 0, 0.9, 0.01);
G('Rivals and contracts');
P('FRIEND_DECAY', 0.04, 'Friendliness fades', 'Share of an AI company\'s friendliness that fades each month.', 0, 0.5, 0.01);
P('FRIEND_RIVAL', 0.4, 'Rivalry', 'How much competing in the same products costs friendliness.', 0, 2, 0.05);
P('CONTRACT_HISTORY', 24, 'Contract files', 'Months a finished or broken contract stays on file.', 1, 120, 1, 'months');
P('DEAL_HISTORY', 12, 'Deal files', 'Months a finished deal stays on file.', 1, 120, 1, 'months');
P('OFFER_LIFE', 4, 'Offer life', 'Months an unanswered offer lives.', 1, 24, 1, 'months');

C('Events & marketplace');
G('Facilities for sale');
P('VACANT_MAX', 10, 'Facilities for sale', 'The most facilities for sale at a time.', 0, 50, 1);
P('VACANT_LIFE', 8, 'Time on the market', 'Months a facility stays for sale.', 1, 60, 1, 'months');
G('Subsidies');
P('SUBSIDY_LIFE', 10, 'Subsidy life', 'Months a city subsidy offer lasts.', 1, 60, 1, 'months');
P('SUBSIDY_MAX', 5, 'Subsidies at once', 'The most open subsidy offers.', 0, 30, 1);
G('Harbours');
P('HARBOUR_SLOTS', 4, 'Goods per harbour', 'Different goods a port keeps in stock.', 1, 20, 1);
P('HARBOUR_LIFE', 12, 'Harbour stock life', 'Months a harbour keeps a good before replacing it.', 1, 60, 1, 'months');
P('SUPPLY_SEARCH_FEE', 25000, 'Supply search fee', 'What an operations consultant charges to find a world supplier for the next shipment of a good.', 0, 1000000, 1000);

// ---------------------------------------------------------------- values
/** The current values. Modules read them (CFG.KEY) or follow them through the constants they copy from here. */
export const CFG: Record<string, number> = Object.fromEntries(PARAMS.map(p => [p.key, p.def]));
export const DEFAULTS: Record<string, number> = { ...CFG };
export const PARAM_BY_KEY: Record<string, Param> = Object.fromEntries(PARAMS.map(p => [p.key, p]));
export const CATEGORIES_CFG = [...new Set(PARAMS.map(p => p.cat))];

/** Table overrides: table id -> row id -> column -> value (a missing entry means "use the default"). */
export type TableValues = Record<string, Record<string, Record<string, number>>>;
export interface ConfigFile { params?: Record<string, number>; tables?: TableValues }
export const TABLE_VALUES: TableValues = {};
export let CONFIG_REV = 0;

const listeners: (() => void)[] = [];
/** A module registers a function that copies the values into its constants; it runs at once and after every change. */
export function onConfig(fn: () => void) { listeners.push(fn); fn(); }
const clampTo = (p: Param, v: number) => { let x = Math.min(p.max, Math.max(p.min, v)); if (p.step >= 1 && Number.isInteger(p.def)) x = Math.round(x); return x; };
/** Takes new values (anything missing or invalid falls back to the default), and tells the modules. Returns the number of values that differ from the defaults. */
export function applyConfig(cf: ConfigFile | null | undefined, rev?: number): number {
  let diff = 0;
  for (const p of PARAMS) { const v = cf?.params?.[p.key]; CFG[p.key] = typeof v === 'number' && Number.isFinite(v) ? clampTo(p, v) : p.def; if (CFG[p.key] !== p.def) diff++; }
  for (const k of Object.keys(TABLE_VALUES)) delete TABLE_VALUES[k];
  for (const [t, rows] of Object.entries(cf?.tables ?? {})) { const out: Record<string, Record<string, number>> = {}; for (const [r, cols] of Object.entries(rows ?? {})) { const o: Record<string, number> = {}; for (const [c, v] of Object.entries(cols ?? {})) if (typeof v === 'number' && Number.isFinite(v)) o[c] = v; if (Object.keys(o).length) out[r] = o; } TABLE_VALUES[t] = out; }
  CONFIG_REV = rev ?? CONFIG_REV + 1;
  for (const fn of listeners) fn();
  return diff;
}
