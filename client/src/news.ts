// "The Capital": the News tab laid out as a newspaper. Last round's events go to different areas of the front page.
import { PRODUCTS, PRODUCT_LIST, ARTICLE_FEE, ARTICLE_MAX, type ProductId } from '../../shared/data.js';
import { prodImg, hasPhoto } from './prodimg.js';
import { worldPrice } from '../../shared/engine.js';
import { h, money, money2, num, asset } from './util.js';
import { S, act, companyOf } from './state.js';
import { toast } from './util.js';
import { subsidyText } from '../../shared/engine.js';
import { askPrice, newPrice, vacantName, showOffer } from './realestate.js';

const pct = (x: number) => (x >= 0 ? '+' : '') + (x * 100).toFixed(1) + '%';
const draft = { text: '' };
/** A paid notice as printed: the company's name over its message. */
const notice = (a: { company: string; text: string; turn?: number }, old = false) => h('div', { class: 'np-notice' + (old ? ' np-old' : '') },
  h('div', { class: 'np-by' }, h('span', { class: 'tag', style: 'background:' + (companyOf(a.company)?.color ?? '#888') }), ' ' + (companyOf(a.company)?.name ?? '?') + (old && a.turn != null ? ' · T' + (a.turn + 1) : '') + ' — paid announcement'), h('p', null, a.text));
/** Buy a notice: it is printed below the front-page story in everybody's next issue. */
function noticeForm(): HTMLElement {
  const v = S.view!; const mine = v.articles.find(x => x.company === v.me.id && x.turn === v.turn);
  const box = h('textarea', { rows: 4, maxlength: ARTICLE_MAX, placeholder: 'Your message to every player (up to ' + ARTICLE_MAX + ' characters)…', style: 'width:100%' }); box.value = draft.text;
  const count = h('span', { class: 'muted small' }, draft.text.length + ' / ' + ARTICLE_MAX); box.addEventListener('input', () => { draft.text = box.value; count.textContent = draft.text.length + ' / ' + ARTICLE_MAX; });
  const send = async () => { const r = await act({ type: 'publishArticle', text: draft.text }); if (r) { draft.text = ''; toast('Notice ordered: it appears in next month\'s issue', 'ok'); S.render(); } };
  return sec('Place a notice', mine ? h('div', null, h('p', { class: 'good' }, 'Your notice is booked for next month\'s issue (' + money(ARTICLE_FEE) + ', billed with this month\'s advertising):'), notice(mine)) : h('div', { class: 'col' },
    h('p', { class: 'muted' }, 'Pay ' + money(ARTICLE_FEE) + ' and your message is printed below the front-page story, for all players, in next month\'s issue. One notice per company per month.'),
    box, h('div', { class: 'row' }, h('button', { class: 'primary', onclick: send }, 'Publish for ' + money(ARTICLE_FEE)), count)));
}
const sec = (title: string, ...kids: any[]) => h('section', { class: 'np-sec' }, h('h3', null, title), ...kids);

/** Lay out the page: sections with news come first, the most important ones on top; sections with nothing to report are folded into a short "quiet" strip at the end.
 *  In a section with several items the most important one is highlighted (bad news first, then good news) and the rest follow below it. */
const UTILITY = ['Place a notice', 'Back issues'], DULL: Record<string, number> = { Cities: 1, 'Consumer corner': 1, 'World trade': 2 };
function arrange(secs: HTMLElement[]): HTMLElement[] {
  const live: { el: HTMLElement; score: number }[] = []; const quiet: { title: string; why: string }[] = [];
  for (const el of secs) {
    const title = el.querySelector('h3')?.textContent ?? ''; const body = [...el.children].filter(c => c.tagName !== 'H3') as HTMLElement[];
    if (body.length && body.every(c => c.classList.contains('muted'))) { quiet.push({ title, why: body.map(c => c.textContent).join(' ') }); continue; }
    const kids = body.filter(c => c.tagName === 'P' || c.classList.contains('np-row'));
    if (kids.length >= 3) { // several items: the weightiest first, highlighted
      const w = (c: HTMLElement) => (c.classList.contains('bad') ? 2 : c.classList.contains('good') ? 1 : 0) + (/wins the election|is re-elected/.test(c.textContent ?? '') ? 3 : 0); // an election result outweighs a poll
      const sorted = kids.every(c => c.tagName === 'P') ? [...kids].sort((x, y) => w(y) - w(x)) : kids; // (rows keep the order they were given in: best deal first)
      if (kids.every(c => c.tagName === 'P')) for (const k of sorted) el.appendChild(k);
      sorted[0].classList.add('np-hl'); el.classList.add('np-multi');
    }
    const heat = el.querySelectorAll('.bad, .good').length;
    live.push({ el, score: UTILITY.includes(title) ? -1 : DULL[title] ?? kids.length + body.length + 2 * heat });
  }
  live.sort((x, y) => y.score - x.score);
  const out = live.map(x => x.el);
  if (quiet.length) out.push(h('section', { class: 'np-sec np-quiet' }, h('h3', null, 'Quiet this month'), h('div', { class: 'np-quietlist' }, quiet.map(q => h('div', null, h('b', null, q.title), ' — ', h('span', { class: 'muted' }, q.why))))));
  return out;
}

export function newsScreen(): HTMLElement {
  const v = S.view!; const last = v.turn - 1;
  const recent = v.news.filter(n => n.turn >= last);
  const events = recent.filter(n => !n.tag && n.turn > 0), older = v.news.filter(n => !n.tag && (n.turn < last || n.turn === 0));
  const growth = recent.filter(n => n.tag === 'growth'); const elections = recent.filter(n => n.tag === 'election');
  const openings = recent.filter(n => n.tag === 'opening'), products = recent.filter(n => n.tag === 'product');
  // ---- markets: biggest movers
  const moves = PRODUCT_LIST.map(p => { const m = v.market[p.id]; return { p, ch: m.prev ? m.idx / m.prev - 1 : 0, idx: m.idx }; }).sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch));
  const up = moves.filter(x => x.ch > 0.001).slice(0, 4), down = moves.filter(x => x.ch < -0.001).slice(0, 4);
  // ---- paid notices: last month's are printed under the main article, older ones go to the archive
  const printed = v.articles.filter(a => a.turn === last), archive = v.articles.filter(a => a.turn < last).reverse();
  // ---- headline
  const top = events.find(n => n.kind === 'bad') ?? events[0];
  const mv = moves[0];
  const head = top ? { t: top.text.replace(/[.!]$/, ''), sub: top.kind === 'bad' ? 'Analysts warn of knock-on effects across the economy.' : top.kind === 'good' ? 'Merchants are cautiously optimistic.' : 'Traders take note.' }
    : mv && Math.abs(mv.ch) > 0.01 ? { t: PRODUCTS[mv.p.id].name + ' prices ' + (mv.ch > 0 ? 'climb' : 'slip') + ' ' + Math.abs(mv.ch * 100).toFixed(1) + '%', sub: 'The biggest swing of the month on the commodity exchange.' } : { t: 'Quiet month on the exchanges', sub: 'Prices barely moved as merchants wait for news.' };
  // ---- business league
  const rk = v.rankings; const maxNw = Math.max(1, ...rk.map(r => r.netWorth));
  // ---- cities
  const byPop = [...v.cities].sort((a, b) => b.pop - a.pop), byWealth = [...v.cities].sort((a, b) => b.wealth - a.wealth);
  // ---- harbour specials: cheapest goods against the reference price
  const deals = v.cities.flatMap(c => c.port ? (c.harbour ?? []).filter(g => g.qty > 0.5).map(g => ({ c, g, disc: g.mult - 1 })) : []).sort((a, b) => a.disc - b.disc).slice(0, 4);
  // ---- stock exchange
  const stocks = v.companies.filter(c => !c.bankrupt).map(c => ({ c, ch: c.prevPrice ? c.price / c.prevPrice - 1 : 0 })).sort((a, b) => b.ch - a.ch);
  const market = recent.filter(n => n.tag === 'market');
  // ---- world trade
  const wt = PRODUCT_LIST.map(p => ({ p, n: v.market[p.id].worldSold })).filter(x => x.n > 0.5).sort((a, b) => b.n - a.n).slice(0, 4);
  // ---- consumer corner: priciest retail goods
  const cons = PRODUCT_LIST.filter(p => p.kind === 'consumer').map(p => ({ p, d: v.market[p.id].demand, r: v.market[p.id].retail })).slice(0, 5);

  const move = (x: { p: { id: ProductId }; ch: number }) => h('div', { class: 'np-row' }, h('span', null, PRODUCTS[x.p.id].name), h('b', { class: x.ch >= 0 ? 'bad' : 'good' }, (x.ch >= 0 ? '▲ ' : '▼ ') + pct(x.ch)));
  return h('div', { class: 'newspaper' },
    h('header', { class: 'np-mast' },
      h('div', { class: 'np-bar' }, h('span', null, 'Vol. ' + (Math.floor(v.turn / 12) + 1) + ' · No. ' + v.turn), h('span', null, v.date), h('span', null, v.gameName)),
      h('h1', null, 'The Capital'), h('div', { class: 'np-tag' }, 'All the news that moves the markets')),
    h('div', { class: 'np-front' },
      h('article', { class: 'np-lead' }, h('div', { class: 'np-kicker' }, 'Front page'), h('h2', null, head.t), h('p', { class: 'np-dek' }, head.sub),
        events.length > 1 ? h('div', { class: 'np-more' }, events.filter(e => e !== top).map(e => h('p', { class: e.kind === 'bad' ? 'bad' : e.kind === 'good' ? 'good' : '' }, e.text))) : null,
        h('p', null, up.length || down.length ? 'On the exchange, ' + (up[0] ? PRODUCTS[up[0].p.id].name + ' led the gainers (' + pct(up[0].ch) + ')' : 'no good rose') + (down[0] ? ' while ' + PRODUCTS[down[0].p.id].name + ' fell most (' + pct(down[0].ch) + ').' : '.') : 'The commodity exchange was flat.'),
        printed.length ? h('div', { class: 'np-notices' }, h('h4', null, 'Announcements'), printed.map(a => notice(a))) : null),
      sec('Markets', h('div', { class: 'np-cols2' }, h('div', null, h('h4', null, 'Rising'), up.length ? up.map(move) : h('div', { class: 'muted' }, 'none')), h('div', null, h('h4', null, 'Falling'), down.length ? down.map(move) : h('div', { class: 'muted' }, 'none')))),
      sec('Business league', rk.slice(0, 6).map((r, i) => h('div', { class: 'np-bar2' }, h('span', null, (i + 1) + '. ', h('span', { class: 'tag', style: 'background:' + companyOf(r.id)?.color }), ' ' + r.name + (r.id === v.me.id ? ' (you)' : '')), h('span', { class: 'np-fill', style: 'width:' + Math.max(3, r.netWorth / maxNw * 100) + '%' }), h('b', null, money(r.netWorth)))))),
    h('div', { class: 'np-grid' }, ...arrange([
      sec('New openings', openings.length ? openings.slice(0, 8).map(n => h('p', null, n.text)) : h('p', { class: 'muted' }, 'No new buildings opened.')),
      sec('Coming soon', v.malls.filter(m => m.opensIn > 0).length ? v.malls.filter(m => m.opensIn > 0).map(m => h('p', { class: 'clickable', onclick: () => { S.tab = 'realestate'; S.render(); } }, h('b', null, m.name + ' '), `by ${companyOf(m.owner)?.name ?? '?'}: opens in ${m.opensIn} months · ${m.tenants.length}/${8} units reserved · rent ${money(m.rent)}`)) : h('p', { class: 'muted' }, 'No malls under construction.'), recent.filter(n => n.tag === 'announce').slice(0, 2).map(n => h('p', { class: 'np-old' }, n.text))),
      sec('Elections and politics', elections.length ? elections.slice(0, 8).map(g => h('p', { class: g.kind === 'good' ? 'good' : '' }, g.text)) : h('p', { class: 'muted' }, 'No election news this month.')),
      sec('City growth', growth.length ? growth.slice(0, 8).map(g => h('p', { class: 'good' }, g.text)) : h('p', { class: 'muted' }, 'No city changed shape last month.')),
      sec('City hall', v.subsidies.length ? v.subsidies.slice(0, 5).map(x => h('p', { class: 'clickable', title: 'Show this offer in Real estate', onclick: () => showOffer(x.id) }, h('b', null, v.cities[x.city].name + ': '), subsidyText(x))) : h('p', { class: 'muted' }, 'No incentives on offer.'), recent.filter(n => n.tag === 'subsidy' && (n.text.includes(' pays ') || n.text.includes(' cuts '))).slice(0, 2).map(n => h('p', { class: 'np-old' }, n.text))),
      sec('Property for sale', v.vacant.length ? v.vacant.slice(0, 6).map(x => h('div', { class: 'np-row clickable', onclick: () => { S.tab = 'realestate'; S.render(); } }, h('span', null, vacantName(x) + ' · ' + v.cities[x.city].name), h('b', { class: 'good' }, money(askPrice(x)) + ' (−' + Math.round((1 - askPrice(x) / newPrice(x)) * 100) + '%)'))) : h('p', { class: 'muted' }, 'No facilities on the market.'), recent.filter(n => n.tag === 'vacant').slice(0, 3).map(n => h('p', { class: 'np-old' }, n.text))),
      sec('New on the shelves', products.length ? products.slice(0, 8).map(n => h('p', null, n.text)) : h('p', { class: 'muted' }, 'No company started selling a new product.')),
      sec('Harbour specials', deals.length ? deals.map(d => h('div', { class: 'np-row' }, h('span', null, prodImg(d.g.product, 24, 16), ' ' + PRODUCTS[d.g.product].name + ' · ' + d.c.name), h('b', { class: d.disc <= 0 ? 'good' : '' }, money2(v.market[d.g.product].importPrice * d.g.mult)))) : h('p', { class: 'muted' }, 'The docks are empty.')),
      sec('Stock exchange', stocks.slice(0, 3).concat(stocks.slice(-2)).filter((x, i, a) => a.indexOf(x) === i).map(x => h('div', { class: 'np-row' }, h('span', null, x.c.name), h('b', { class: x.ch >= 0 ? 'good' : 'bad' }, money2(x.c.price) + ' ' + (x.ch >= 0 ? '▲' : '▼') + Math.abs(x.ch * 100).toFixed(1) + '%'))), market.map(m => h('p', { class: 'np-old' }, m.text))),
      sec('World trade', wt.length ? wt.map(x => h('div', { class: 'np-row' }, h('span', null, PRODUCTS[x.p.id].name), h('b', null, num(x.n) + ' ' + PRODUCTS[x.p.id].unit + ' @ ' + money2(worldPrice(v as any, x.p.id))))) : h('p', { class: 'muted' }, 'Nothing was shipped to the world market.')),
      sec('Cities', h('div', { class: 'np-row' }, h('span', null, 'Largest'), h('b', null, byPop[0].name + ' · ' + num(byPop[0].pop))), h('div', { class: 'np-row' }, h('span', null, 'Richest'), h('b', null, byWealth[0].name + ' · ' + byWealth[0].wealth.toFixed(2))),
        h('div', { class: 'np-row' }, h('span', null, 'Highest wages'), h('b', null, (() => { const c = [...v.cities].sort((a, b) => v.cityWages[b.id] - v.cityWages[a.id])[0]; return c.name + ' · ' + money(v.cityWages[c.id]); })())),
        h('div', { class: 'np-row' }, h('span', null, 'Most jobless'), h('b', null, (() => { const c = [...v.cities].sort((a, b) => (v.cityLabor[b.id].pool - v.cityLabor[b.id].used) - (v.cityLabor[a.id].pool - v.cityLabor[a.id].used))[0]; return c.name + ' · ' + num(v.cityLabor[c.id].pool - v.cityLabor[c.id].used); })()))),
      sec('Consumer corner', cons.map(c => h('div', { class: 'np-row' }, h('span', null, PRODUCTS[c.p.id].name), h('b', null, money2(c.r) + ' · demand ' + c.d.toFixed(2))))),
      noticeForm(),
      sec('Back issues', archive.slice(0, 6).map(a => notice(a, true)), older.length ? older.slice(0, 8).map(n => h('p', { class: 'np-old' }, h('i', null, 'T' + n.turn + ' '), n.text)) : archive.length ? null : h('p', { class: 'muted' }, 'The archive is empty.'))])));
}
