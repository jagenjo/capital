// Capital for phones (portrait): the essential screens only — Desk, My buildings, Market, Personnel and Competitors —
// with a compact top bar, a bottom tab bar and one column. It shares the login (tokens) with the full version.
import { COMPANY_COLORS, PORTRAIT_COUNT } from '../../shared/data.js';
import { h, money, toast } from './util.js';
import { icon } from './icons.js';
import { logoEl } from './logo.js';
import { loadEconomy, syncEconomy } from './economy.js';
import { api } from './api.js';
import { S } from './state.js';
import { makeWorldImage, findResources } from './worldmap.js';
import { buildingsScreen, marketHub, rankingsScreen } from './tabs.js';
import { personnelScreen } from './personnel.js';
import { deskScreen, deskCount } from './desk.js';
import { buildingPanel } from './building.js';
import { showTurnSummary } from './turnsummary.js';

const app = document.getElementById('app')!;
const tokens: Record<string, string> = JSON.parse(localStorage.getItem('capital.tokens') ?? '{}');
const saveTokens = () => localStorage.setItem('capital.tokens', JSON.stringify(tokens));
let timer: number | undefined; let lastTurn = -1; let busy = false;

const TABS: [string, string, string][] = [['desk', 'Desk', 'desk'], ['buildings', 'Buildings', 'buildings'], ['market', 'Market', 'market'], ['personnel', 'People', 'personnel'], ['rankings', 'Rivals', 'rankings']];
const MOBILE_TABS = new Set(TABS.map(t => t[0]));

// ---------------------------------------------------------------- lobby
async function lobby() {
  clearInterval(timer); S.view = null;
  let games: any[] = []; try { games = await api.games(); } catch (e: any) { toast(e.message, 'err'); }
  const name = h('input', { type: 'text', placeholder: 'Your name', value: localStorage.getItem('capital.name') ?? '' }) as HTMLInputElement;
  const pw = h('input', { type: 'password', placeholder: 'Your password' }) as HTMLInputElement;
  const gpw = h('input', { type: 'password', placeholder: 'Game password (if any)' }) as HTMLInputElement;
  const join = async (g: any) => {
    if (!name.value.trim() || pw.value.length < 3) return toast('Enter your name and a password (3+ characters).', 'err');
    try { const r = await api.join(g.id, { name: name.value, password: pw.value, gamePassword: gpw.value, companyName: '', portrait: Math.floor(Math.random() * PORTRAIT_COUNT), color: COMPANY_COLORS[Math.floor(Math.random() * COMPANY_COLORS.length)] });
      tokens[g.id] = r.token; saveTokens(); localStorage.setItem('capital.name', name.value); enter(g.id); } catch (e: any) { toast(e.message, 'err'); }
  };
  app.replaceChildren(h('div', { class: 'm-lobby' },
    h('div', { class: 'm-brand' }, h('h1', null, 'CAPITAL'), h('div', null, 'Turn-based business game · one turn = one month')),
    h('div', { class: 'panel col' }, h('h2', null, 'Your games'),
      games.length ? games.map(g => h('div', { class: 'm-game' }, h('div', { class: 'grow' }, h('b', null, g.name), g.hasPassword ? ' 🔒' : '', h('div', { class: 'note' }, `turn ${g.turn}/${g.maxMonths} · ${g.players} players`)),
        tokens[g.id] ? h('button', { class: 'primary', onclick: () => enter(g.id) }, 'Continue') : h('button', { onclick: () => join(g) }, 'Join'))) : h('div', { class: 'muted' }, 'No games yet.')),
    h('div', { class: 'panel col' }, h('h2', null, 'Log in / join'), name, pw, gpw, h('div', { class: 'note' }, 'Use the same name and password as on the computer to continue your company.')),
    h('div', { class: 'm-links' }, h('a', { href: './?full=1' }, 'Full version'), ' · ', h('a', { href: 'tutorial/', target: '_blank' }, 'Tutorial'))));
}

// ---------------------------------------------------------------- game
async function enter(gameId: string) {
  S.gameId = gameId; S.token = tokens[gameId]; S.tab = 'desk'; S.buildingId = null; S.sel = null; lastTurn = -1;
  try { await refresh(true); } catch (e: any) { toast(e.message, 'err'); delete tokens[gameId]; saveTokens(); return lobby(); }
  clearInterval(timer); timer = window.setInterval(() => refresh(false).catch(() => {}), 5000);
}
async function refresh(first: boolean) {
  const v = await api.view(S.gameId, S.token); S.offset = v.serverNow - Date.now();
  if (!S.world || S.world.id !== v.worldId || S.world.rev !== v.worldRev) { const w = await api.world(S.gameId, S.token); S.world = { ...w, img: makeWorldImage(w.w, w.h, w.tiles, w.rails), res: findResources(w.tiles) }; }
  const changed = lastTurn >= 0 && v.turn !== lastTurn;
  const typing = !first && !changed && (S.hold || document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName));
  await syncEconomy(v); S.view = v; lastTurn = v.turn;
  if (first) { S.city = v.cities.reduce((b, c) => c.pop > v.cities[b].pop ? c.id : b, 0); }
  if (changed) { toast('A new month begins: ' + v.date, 'ok'); showTurnSummary(v); }
  if (!typing) render();
}

function topBar(): HTMLElement {
  const v = S.view!, me = v.me;
  const ready = h('button', { class: 'm-end ' + (me.ready ? '' : 'primary'), disabled: v.finished || v.paused || busy, onclick: async () => {
    busy = true; render(); try { S.view = (await api.ready(S.gameId, S.token, !me.ready)).view; } catch (e: any) { toast(e.message, 'err'); } busy = false; render(); } }, me.ready ? '✓ Ready' : 'End turn');
  return h('div', { class: 'm-top' },
    me.logo ? logoEl(me, 30) : null,
    h('div', { class: 'm-co' }, h('b', null, me.name), h('span', null, v.date + ' · T' + v.turn)),
    h('div', { class: 'm-cash' }, h('b', { class: me.cash < 0 ? 'bad' : '' }, money(me.cash)), h('span', null, 'cash')),
    ready,
    h('button', { class: 'm-menu', title: 'Menu', onclick: (e: Event) => { e.stopPropagation(); toggleMenu(); } }, '☰'));
}
/** The ☰ menu: company info, other games, the full version, the tutorial, leaving. */
let menu: HTMLElement | null = null;
function toggleMenu() {
  if (menu) { menu.remove(); menu = null; return; }
  const v = S.view!, me = v.me; const close = () => { menu?.remove(); menu = null; document.removeEventListener('click', outside, true); };
  const outside = (e: Event) => { if (menu && !menu.contains(e.target as Node)) close(); };
  menu = h('div', { class: 'm-menu-pop' },
    h('div', { class: 'm-sub' }, me.name + ' · ' + v.gameName + ' · net worth ' + money(v.rankings.find(r => r.id === me.id)?.netWorth ?? 0)),
    h('button', { onclick: () => { close(); refresh(false); } }, '↻ Refresh'),
    h('button', { onclick: () => { close(); lobby(); } }, '⇄ Switch game'),
    h('a', { href: './?full=1' }, '🖥 Full version'),
    h('a', { href: 'tutorial/', target: '_blank', rel: 'noopener' }, '📖 Tutorial'),
    h('button', { onclick: () => { close(); clearInterval(timer); S.view = null; lobby(); } }, '⎋ Leave game'));
  document.body.appendChild(menu); setTimeout(() => document.addEventListener('click', outside, true), 0);
}
function bottomBar(): HTMLElement {
  const n = deskCount();
  return h('nav', { class: 'm-nav' }, TABS.map(([k, label, ic]) => h('button', { class: (S.tab === k || (k === 'buildings' && S.tab === 'map')) ? 'on' : '', onclick: () => { S.tab = k; S.buildingId = null; render(); window.scrollTo(0, 0); } },
    icon(ic), h('span', null, label), k === 'desk' && n > 0 ? h('i', { class: 'm-badge' }, String(n)) : null)));
}
/** A facility opened from My buildings (the full version opens it on the map): its panel with a back button. */
function buildingView(): HTMLElement {
  const b = S.view!.buildings.find(x => x.id === S.buildingId);
  if (!b) { S.tab = 'buildings'; S.buildingId = null; return buildingsScreen(); }
  return h('div', { class: 'col', style: 'gap:6px' }, h('button', { class: 'm-back', onclick: () => { S.tab = 'buildings'; S.buildingId = null; render(); } }, '‹ My buildings'), buildingPanel(b));
}
function body(): HTMLElement {
  if (S.tab === 'map') return S.buildingId ? buildingView() : (S.tab = 'buildings', buildingsScreen());
  if (!MOBILE_TABS.has(S.tab)) return h('div', { class: 'panel col' }, h('h2', null, 'Not in the mobile version'), h('div', null, 'This screen is only in the full version.'), h('a', { href: './?full=1' }, 'Open the full version'), h('button', { onclick: () => { S.tab = 'desk'; render(); } }, 'Back to the Desk'));
  return ({ desk: deskScreen, buildings: buildingsScreen, market: marketHub, personnel: personnelScreen, rankings: rankingsScreen } as Record<string, () => HTMLElement>)[S.tab]();
}
function render() {
  if (!S.view) return;
  const v = S.view; const banner = v.finished ? h('div', { class: 'banner end' }, 'Game over') : v.me.bankrupt ? h('div', { class: 'banner' }, 'Your company went bankrupt — continue in the full version to start over.') : null;
  app.replaceChildren(topBar(), banner ?? '', h('main', { class: 'm-body' }, body()), bottomBar());
}
S.render = render;
if (!localStorage.getItem('capital.bview')) localStorage.setItem('capital.bview', 'cards'); // cards read better than a wide table on a phone
loadEconomy().then(() => lobby());
