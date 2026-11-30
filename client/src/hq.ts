// The company HQ panel: the company (name, what the HQ gives), the logo designer, and lobbying the town halls.
import { ask } from './dialog.js';
import type { Building, City, Logo, LobbyGoal } from '../../shared/types.js';
import { LOBBY_GOALS, LOBBY_MIN, LOBBY_MAX_SHIFT, LOBBY_SCANDAL, RENAME_COST, RENAME_EVERY, RENAME_BRAND, HQ_IMAGE, defaultLogo, lobbyShift, hqOf, initials } from '../../shared/hq.js';
import { h, money, toast } from './util.js';
import { S, act } from './state.js';
import { logoEl } from './logo.js';
import { interests } from './politics.js';
import { personImg } from './prodimg.js';

const me = () => S.view!.me;
/** The company: its logo and name, renaming, and what the HQ does for it. */
export function hqCompanyTab(b: Building): HTMLElement {
  const c = me(); const since = c.renamedTurn != null ? S.view!.turn - c.renamedTurn : Infinity; const wait = since < RENAME_EVERY ? RENAME_EVERY - since : 0;
  const name = h('input', { type: 'text', value: c.name, maxlength: 32, style: 'width:240px' }) as HTMLInputElement;
  return h('div', { class: 'col', style: 'gap:10px' },
    h('div', { class: 'row', style: 'gap:12px;flex-wrap:nowrap' }, logoEl(c, 72), h('div', { class: 'col', style: 'gap:2px' }, h('b', { style: 'font-size:18px' }, c.name), h('span', { class: 'muted' }, 'Headquarters in ' + S.view!.cities[b.city].name))),
    h('div', { class: 'panel col', style: 'gap:6px' }, h('div', { class: 'chartlabel' }, 'Rename the company'),
      h('div', { class: 'row', style: 'gap:6px' }, name, h('button', { class: 'primary', disabled: !!wait || !!b.building, onclick: async () => {
        const n = name.value.trim(); if (n === c.name) return toast('That is already your name', 'err');
        if (!await ask({ title: `Rename ${c.name}?`, text: `The company will trade as "${n}".`, rows: [['Rebranding campaign', money(RENAME_COST)], ['Brands lose', Math.round((1 - RENAME_BRAND) * 100) + '% while customers learn the new name']], ok: 'Rename' })) return;
        if (await act({ type: 'renameCompany', name: n })) toast('The company now trades as ' + n, 'ok'); } }, 'Rename · ' + money(RENAME_COST))),
      h('div', { class: 'note' }, wait ? `You renamed the company recently: you can change the name again in ${wait} month${wait === 1 ? '' : 's'}.` : `A rebranding campaign costs ${money(RENAME_COST)} and every brand loses ${Math.round((1 - RENAME_BRAND) * 100)}% (customers have to learn the new name). Once every ${RENAME_EVERY} months. Everybody reads about it in the newspaper.`)),
    h('div', { class: 'panel col', style: 'gap:4px' }, h('div', { class: 'chartlabel' }, 'What the HQ does'),
      h('div', null, '🎨 Design your own logo (Logo tab): it shows next to your name everywhere.'),
      h('div', null, '🏛 Lobby the town halls (Town halls tab): push a mayor to cut taxes, invest in your sector, grow the city or build infrastructure.'),
      h('div', null, `👷 A more attractive employer: +${HQ_IMAGE} company image, so more workers apply to your facilities.`),
      h('div', { class: 'muted small' }, 'Only one HQ per company. It has no workers and makes nothing: you pay its upkeep.')));
}

export { logoDesigner as hqLogoTab } from './logoeditor.js';

// ---------------------------------------------------------------- lobbying
let lobbyCity: number | null = null; const lobbyAmt = { v: 100_000 };
export function hqLobbyTab(b: Building): HTMLElement {
  const v = S.view!; const city = v.cities[lobbyCity ?? b.city] ?? v.cities[b.city];
  const sel = h('select', null, [...v.cities].sort((x, y) => x.name.localeCompare(y.name)).map(c => h('option', { value: String(c.id), selected: c.id === city.id }, c.name + (c.id === b.city ? ' (HQ city)' : '')))) as HTMLSelectElement;
  sel.addEventListener('change', () => { lobbyCity = +sel.value; S.render(); });
  const m = city.mayor;
  return h('div', { class: 'col', style: 'gap:8px' },
    h('div', { class: 'row', style: 'gap:6px' }, h('b', null, 'Town hall of'), sel),
    m ? h('div', { class: 'row', style: 'gap:10px;flex-wrap:nowrap;align-items:flex-start' }, personImg(m.portrait, 48, 'border:2px solid #444;flex:none'),
      h('div', { class: 'col', style: 'gap:4px' }, h('b', null, 'Mayor ' + m.name), h('span', { class: 'muted small' }, m.party), interests(m))) : null,
    lobbyBox(city));
}
/** Lobbying one town hall: pay to move the mayor's interests. Shown at the HQ and on the town hall panel. */
export function lobbyBox(city: City): HTMLElement {
  const v = S.view!; const hq = hqOf({ buildings: v.buildings }, v.me.id); const m = city.mayor;
  const box = (...kids: (Node | string | null)[]) => h('div', { class: 'panel col', style: 'gap:6px' }, h('div', { class: 'chartlabel' }, 'Lobbying'), ...kids);
  if (!m) return h('div', null);
  if (!hq) return box(h('div', { class: 'note' }, 'Build a company HQ (downtown or suburb) to lobby town halls: pay to push the mayor towards lower taxes, investing in your sector, growing the city or new infrastructure.'));
  if (hq.building) return box(h('div', { class: 'note' }, 'Your HQ is under construction: you can lobby once it opens.'));
  const done = v.me.lobbied?.[city.id] === v.turn; const home = hq.city === city.id; const d = lobbyShift(lobbyAmt.v, home);
  const amt = h('input', { type: 'number', min: LOBBY_MIN, step: 10000, value: lobbyAmt.v, style: 'width:120px' }) as HTMLInputElement;
  amt.addEventListener('change', () => { lobbyAmt.v = Math.max(LOBBY_MIN, +amt.value || LOBBY_MIN); S.render(); });
  const cur = (g: LobbyGoal) => g === 'taxes' ? (m.tax > 0 ? 'wants to raise them' : m.tax < 0 ? 'wants to cut them' : 'neutral') + ' (' + m.tax.toFixed(2) + ')' : 'interest ' + Math.round((m as unknown as Record<string, number>)[g] * 100) + '%';
  return box(
    h('div', { class: 'row', style: 'gap:6px' }, h('span', null, 'Payment'), amt, h('span', { class: 'muted small' }, `moves the mayor by ${Math.round(d * 100)} points` + (home ? ' (your HQ city listens 50% more)' : ''))),
    done ? h('div', { class: 'note' }, `You already lobbied ${city.name} this month. Come back next month.`) : null,
    ...LOBBY_GOALS.map(g => h('div', { class: 'row', style: 'gap:8px;flex-wrap:nowrap;border-top:1px solid #e3e3dc;padding-top:4px' },
      h('div', { class: 'grow' }, h('b', null, g.label), h('span', { class: 'muted small' }, ' · now ' + cur(g.key)), h('div', { class: 'note' }, g.desc)),
      h('button', { class: 'mini primary', style: 'flex:none', disabled: done, onclick: async () => {
        const r = await act({ type: 'lobby', city: city.id, goal: g.key, amount: lobbyAmt.v });
        if (r === 'scandal') toast('The press found out! Your brands lose 5%.', 'err'); else if (r) toast(`Mayor ${m.name} will see what he can do.`, 'ok'); } }, 'Lobby · ' + money(lobbyAmt.v)))),
    h('div', { class: 'muted small' }, `The more you pay, the more he moves (up to ${Math.round(LOBBY_MAX_SHIFT * 100)} points at a time); once a month per town hall. A new mayor starts with his own ideas. Careful: ${Math.round(LOBBY_SCANDAL * 100)}% of lobbying reaches the press (brands −5%).`));
}
