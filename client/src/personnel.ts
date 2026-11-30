// Personnel: hire managers (one facility each, max 2) and an advisor (insights).
import { ask } from './dialog.js';
import { personImg } from './prodimg.js';
import { MAX_STAFF, MAX_SCIENTISTS_PER_LAB, PERSON_NAME, ADVISOR_SPECS, OFFER_WINDOW } from '../../shared/engine.js';
import { BUILDINGS, ASPECTS, type Aspect } from '../../shared/data.js';
import type { Person } from '../../shared/types.js';
import { h, money, asset } from './util.js';
import { S, act, companyOf } from './state.js';

const bar = (v: number) => h('span', { class: 'statbar', title: v + '/10' }, h('i', { style: `width:${v * 10}%` }));
const specName = (p: Person) => p.kind === 'advisor' ? ADVISOR_SPECS[p.spec] : p.kind === 'scientist' ? (p.spec === 'prospecting' ? 'Prospecting' : ASPECTS[p.spec as Aspect]?.name ?? p.spec) : BUILDINGS[p.spec as keyof typeof BUILDINGS]?.name ?? p.spec;

type Cand = Omit<Person, 'bids'> & { myBid?: number; bidders?: number };
function card(p: Cand, hired: boolean, rival = false): HTMLElement {
  const v = S.view!;
  const stats = p.kind === 'manager'
    ? h('div', { class: 'pstats' }, h('span', null, 'Efficiency'), bar(p.eff), h('span', null, 'Productivity'), bar(p.prod), h('span', null, 'Expenses'), bar(p.exp))
    : p.kind === 'scientist' ? h('div', { class: 'pstats' }, h('span', null, 'Research'), bar(p.skill))
    : h('div', { class: 'pstats' }, h('span', null, 'Insight'), bar(p.skill));
  const labs = v.buildings.filter(b => b.type === 'rd');
  const assign = hired && p.kind === 'scientist' ? h('select', { onchange: (e: Event) => act({ type: 'assign', id: p.id, building: (e.target as HTMLSelectElement).value || null }) },
    h('option', { value: '' }, '— unassigned —'), labs.map(b => h('option', { value: b.id, selected: p.assigned === b.id }, b.name))) : hired && p.kind === 'manager' ? h('select', { onchange: (e: Event) => act({ type: 'assign', id: p.id, building: (e.target as HTMLSelectElement).value || null }) },
    h('option', { value: '' }, '— unassigned —'), v.buildings.map(b => h('option', { value: b.id, selected: p.assigned === b.id }, b.name + ' (' + b.type + ')'))) : null;
  return h('div', { class: 'pcard' },
    personImg(p.portrait, 60),
    h('div', { class: 'grow' }, h('b', null, p.name), h('span', { class: 'muted' }, ` · ${p.age} · ${PERSON_NAME[p.kind][0].toUpperCase() + PERSON_NAME[p.kind].slice(1)}: ${specName(p)}`), stats,
      assign, hired ? ideasOf(p.id) : null, h('div', { class: 'note' }, (hired ? 'Salary ' : 'Asking ') + money(p.salary) + ' / month' + (!hired && !rival ? ` · ${p.bidders ?? 0} offer${p.bidders === 1 ? '' : 's'} · ${p.term ?? 12}-month contract` : '')), hired || rival ? contractLine(p) : null),
    hired ? h('div', { class: 'col', style: 'gap:4px;align-items:flex-end' }, h('button', { onclick: () => { ask({ title: `Fire ${p.name}?`, text: 'One month of salary is paid as severance.', ok: 'Fire', danger: true }).then(ok => { if (ok) act({ type: 'fire', id: p.id }); }); } }, 'Fire'), left(p) <= OFFER_WINDOW ? bidBox(p, 'Renew') : null)
      : rival ? (left(p) <= OFFER_WINDOW ? bidBox(p, 'Offer') : null) : bidBox(p));
}

const left = (p: { contractEnd?: number }) => Math.max(0, (p.contractEnd ?? 0) - S.view!.turn);
function contractLine(p: Cand): HTMLElement {
  const l = left(p); const soon = l <= OFFER_WINDOW;
  return h('div', { class: 'small ' + (soon ? 'bad' : 'muted') }, `Contract ends in ${l} month${l === 1 ? '' : 's'} (turn ${p.contractEnd})` + (soon ? ' — it renews at the same salary unless a rival outbids you; make a renewal offer to keep them from being poached.' : ''));
}
function bidBox(p: Cand, label = 'Make offer'): HTMLElement {
  const inp = h('input', { type: 'number', step: 50, value: p.myBid ?? (label === 'Offer' ? p.salary + 250 : p.salary), style: 'width:84px' });
  return h('div', { class: 'col', style: 'gap:3px;align-items:flex-end' },
    h('div', { class: 'row', style: 'gap:3px;flex-wrap:nowrap' }, inp, h('button', { class: 'primary', onclick: () => act({ type: 'bid', id: p.id, salary: +inp.value }) }, p.myBid ? 'Update offer' : label)),
    p.myBid ? h('div', { class: 'row', style: 'gap:6px' }, h('span', { class: 'good small' }, 'Your offer ' + money(p.myBid)), h('button', { class: 'mini', onclick: () => act({ type: 'withdrawBid', id: p.id }) }, 'Withdraw')) : null);
}
/** Candidate tabs: every manager, or advisors by their field. */
const ROLES: [string, string][] = [['all', 'All'], ['manager', 'Managers'], ['scientist', 'Scientists'], ...Object.entries(ADVISOR_SPECS)];
let role = 'all';
const fits = (p: { kind: string; spec: string }, r: string) => r === 'all' || (r === 'manager' || r === 'scientist' ? p.kind === r : p.kind === 'advisor' && p.spec === r);
const KIND_LABEL: Record<string, string> = { staff: 'Staff', expand: 'Land', maint: 'Upkeep', order: 'Supply', price: 'Price', supplier: 'Supplier', rd: 'R&D', marketing: 'Marketing' };
/** The ideas one of your people has right now (shown in his card). Click one to open the facility. */
function ideasOf(personId: string): HTMLElement | null {
  const v = S.view!; const mine = (v.ideas ?? []).filter(i => i.personId === personId); if (!mine.length) return null; const tone = (t: string) => t === 'good' ? 'good' : t === 'bad' ? 'bad' : '';
  return h('div', { class: 'col', style: 'gap:2px;margin:4px 0' }, h('div', { class: 'chartlabel' }, 'Ideas'), mine.map(i => h('div', { class: tone(i.tone) + (i.building ? ' clickable' : ''), style: 'padding:1px 0', title: i.building ? 'Open this facility' : undefined, onclick: i.building ? () => { S.tab = 'buildings'; S.buildingId = i.building!; S.render(); } : undefined },
    h('span', { class: 'tag', style: 'background:#5b6770;color:#fff;padding:0 5px;margin-right:6px;font-size:11px' }, KIND_LABEL[i.kind] ?? i.kind), i.text)));
}
export function personnelScreen(): HTMLElement {
  const v = S.view!; const staff = v.me.staff ?? [];
  const mgrs = staff.filter(p => p.kind === 'manager'), adv = staff.filter(p => p.kind === 'advisor'), sci = staff.filter(p => p.kind === 'scientist');
  const pool = v.candidates;
  // available people first, then the ones employed elsewhere (soonest free first)
  const avail = pool.filter(p => fits(p, role)).sort((a, b) => a.kind.localeCompare(b.kind) || (b.kind !== 'manager' ? b.skill - a.skill : (b.eff + b.prod + b.exp) - (a.eff + a.prod + a.exp)));
  const employed = v.competitors.filter(p => fits(p, role)).sort((a, b) => (a.contractEnd ?? 0) - (b.contractEnd ?? 0));
  const payroll = staff.reduce((n, p) => n + p.salary, 0);
  const tone = (t: string) => t === 'good' ? 'good' : t === 'bad' ? 'bad' : '';
  return h('div', { class: 'grid2' },
    h('div', { class: 'col' },
      h('div', { class: 'panel col' }, h('h2', null, `Managers (${mgrs.length}/${MAX_STAFF.manager})`),
        mgrs.length ? mgrs.map(p => card(p, true)) : h('div', { class: 'muted' }, 'No managers hired. A manager assigned to a facility raises its efficiency and productivity and cuts its wage and maintenance costs. Bonuses are doubled in the building type the manager specialises in.')),
      h('div', { class: 'panel col' }, h('h2', null, `Scientists (${sci.length}/${MAX_STAFF.scientist})`),
        sci.length ? sci.map(p => card(p, true)) : h('div', { class: 'muted' }, `No scientists hired. A scientist assigned to an R&D lab (up to ${MAX_SCIENTISTS_PER_LAB} per lab) speeds up its research: +5% per skill point, half of that outside their specialty (an aspect of a product, or prospecting).`)),
      h('div', { class: 'panel col' }, h('h2', null, `Advisor (${adv.length}/${MAX_STAFF.advisor})`),
        adv.length ? adv.map(p => card(p, true)) : h('div', { class: 'muted' }, 'No advisor hired. Advisors study one field and report insights every month; better advisors report more.'),
        adv.length > 0 && h('h3', null, 'Insights this month'),
        adv.length > 0 && (v.advice.length ? v.advice.map(a => h('div', { class: tone(a.tone) + (a.building ? ' clickable' : ''), style: 'padding:2px 0', onclick: a.building ? () => { S.tab = 'buildings'; S.buildingId = a.building!; S.render(); } : undefined }, '• ' + a.text)) : h('div', { class: 'muted' }, 'Nothing to report.'))),
      h('div', { class: 'note' }, 'Monthly payroll: ' + money(payroll) + '. Firing costs one month of salary. ')),
    h('div', { class: 'col' },
      h('div', { class: 'panel col' }, h('h2', null, 'Candidates'),
        h('div', { class: 'row', style: 'gap:4px;flex-wrap:wrap' }, ROLES.map(([k, label]) => { const n = pool.filter(p => fits(p, k)).length + v.competitors.filter(p => fits(p, k)).length;
          return h('button', { class: 'mini' + (role === k ? ' primary' : ''), onclick: () => { role = k; S.render(); } }, label + ' (' + n + ')'); })),
        h('h3', null, 'Available'),
        h('div', { class: 'note' }, 'A new short list appears every round and unhired people leave. Offers are sealed: when the turn ends the highest monthly salary offer wins each candidate (the winner pays the salary they offered). You can make offers to several; you keep at least 2 months of the salary in cash.'),
        avail.length ? avail.map(p => card(p, false)) : h('div', { class: 'muted' }, 'Nobody available for this role this round.'),
        h('h3', null, 'Working for other companies'),
        h('div', { class: 'note' }, `${OFFER_WINDOW} months before their contract ends you can make a sealed offer: if it beats the employer's salary (and their own counter-offer) when the contract runs out, the person joins you.`),
        employed.length ? employed.map(p => h('div', null, h('div', { class: 'small', style: 'margin:4px 0 1px' }, h('span', { class: 'tag', style: 'background:' + (companyOf(p.company)?.color ?? '#888') }), ' ' + (companyOf(p.company)?.name ?? '?')), card(p, false, true))) : h('div', { class: 'muted' }, 'Nobody in this role works for another company.'))));
}
