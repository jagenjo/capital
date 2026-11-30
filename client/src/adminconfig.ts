// Admin: the economy settings. Every tunable factor of the game, by category: single values with their description and limits, and tables
// (goods, buildings, land, lenders...). Edits are kept as a draft until "Save": the server writes config/economy.json and applies it to every running game.
import { PARAMS, DEFAULTS, type Param, type TableValues } from '../../shared/config.js';
import { TABLE_DEFS, TABLE_DEFAULTS, type TableDef } from '../../shared/tuning.js';
import { h, toast } from './util.js';

interface Cfg { params: Record<string, number>; tables: TableValues }
type Api = { getConfig: () => Promise<{ rev: number; config: Cfg }>; putConfig: (c: Cfg) => Promise<{ rev: number; config: Cfg }>; resetConfig: () => Promise<{ rev: number; config: Cfg }> };

const CATS = [...new Set([...PARAMS.map(p => p.cat), ...TABLE_DEFS.map(t => t.cat)])];
let saved: Cfg | null = null, draft: Cfg | null = null; let cat = CATS[0]; let query = '';
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const fmt = (v: number) => (Math.abs(v) >= 1e6 ? +(v / 1e6).toFixed(3) + 'M' : String(+v.toPrecision(8)));
const tdef = (t: TableDef, r: string, c: string) => TABLE_DEFAULTS[t.id]?.[r]?.[c];
const tval = (c: Cfg, t: TableDef, r: string, k: string) => c.tables[t.id]?.[r]?.[k] ?? tdef(t, r, k);
const dirtyParam = (k: string) => draft!.params[k] !== saved!.params[k];
const dirtyCell = (t: TableDef, r: string, k: string) => tval(draft!, t, r, k) !== tval(saved!, t, r, k);
const changedParam = (k: string) => draft!.params[k] !== DEFAULTS[k];
const changedCell = (t: TableDef, r: string, k: string) => tval(draft!, t, r, k) !== tdef(t, r, k);
/** How many values of a category differ from the defaults (to mark the category), and how many are unsaved. */
function counts(c: string) {
  let mod = 0, unsaved = 0;
  for (const p of PARAMS) if (p.cat === c) { if (changedParam(p.key)) mod++; if (dirtyParam(p.key)) unsaved++; }
  for (const t of TABLE_DEFS) if (t.cat === c) for (const r of t.rows) for (const k of (r.cols ?? t.cols.map(x => x.key))) { if (changedCell(t, r.id, k)) mod++; if (dirtyCell(t, r.id, k)) unsaved++; }
  return { mod, unsaved };
}
const totalUnsaved = () => CATS.reduce((n, c) => n + counts(c).unsaved, 0), totalModified = () => CATS.reduce((n, c) => n + counts(c).mod, 0);
const match = (...s: (string | undefined)[]) => !query || s.join(' ').toLowerCase().includes(query.toLowerCase());
const clampNum = (v: number, min: number, max: number, step: number) => { let x = Math.min(max, Math.max(min, v)); if (step >= 1) x = Math.round(x); return x; };

/** The economy section of the admin page. `again` redraws the whole admin page. */
export async function economyPanel(api: Api, again: () => void): Promise<HTMLElement> {
  if (!saved) { try { const r = await api.getConfig(); saved = clone(r.config); draft = clone(r.config); } catch (e: any) { return h('div', { class: 'panel' }, 'Could not load the economy settings: ' + e.message); } }
  const redraw = () => again();
  const setParam = (p: Param, v: number) => { draft!.params[p.key] = clampNum(v, p.min, p.max, p.step); };
  const setCell = (t: TableDef, r: string, k: string, v: number) => { const cd = t.cols.find(c => c.key === k)!; ((draft!.tables[t.id] ??= {})[r] ??= {})[k] = clampNum(v, cd.min, cd.max, cd.step); };

  const paramRow = (p: Param) => {
    const inp = h('input', { type: 'number', value: draft!.params[p.key], min: p.min, max: p.max, step: p.step, style: 'width:120px', title: `from ${fmt(p.min)} to ${fmt(p.max)}` }) as HTMLInputElement;
    const row = h('div', { class: 'cfg-row' }); const paint = () => { row.classList.toggle('mod', changedParam(p.key)); row.classList.toggle('dirty', dirtyParam(p.key)); reset.style.visibility = changedParam(p.key) ? 'visible' : 'hidden'; };
    const reset = h('button', { class: 'mini', title: 'Back to the default ' + fmt(p.def), onclick: () => { draft!.params[p.key] = p.def; inp.value = String(p.def); paint(); upd(); } }, '↺');
    inp.addEventListener('change', () => { setParam(p, +inp.value); inp.value = String(draft!.params[p.key]); paint(); upd(); });
    row.append(h('div', { class: 'cfg-name' }, h('b', null, p.label), h('span', { class: 'cfg-key' }, p.key), h('div', { class: 'cfg-desc' }, p.desc)),
      h('div', { class: 'cfg-in' }, inp, h('span', { class: 'muted small' }, p.unit ?? ''), reset), h('div', { class: 'cfg-def muted small' }, 'default ' + fmt(p.def)));
    paint(); return row;
  };
  const tableBox = (t: TableDef) => {
    const rows = t.rows.filter(r => match(r.label, r.note, t.title, r.id)); if (!rows.length) return null;
    const cell = (r: { id: string; cols?: string[] }, k: string) => {
      const cd = t.cols.find(c => c.key === k)!; if (r.cols && !r.cols.includes(k)) return h('td', { class: 'cfg-na' }, '');
      const inp = h('input', { type: 'number', value: tval(draft!, t, r.id, k), min: cd.min, max: cd.max, step: cd.step, title: `${cd.label}: default ${fmt(tdef(t, r.id, k)!)}, from ${fmt(cd.min)} to ${fmt(cd.max)}` }) as HTMLInputElement;
      const td = h('td', null, inp); const paint = () => { td.classList.toggle('mod', changedCell(t, r.id, k)); td.classList.toggle('dirty', dirtyCell(t, r.id, k)); };
      inp.addEventListener('change', () => { setCell(t, r.id, k, +inp.value); inp.value = String(tval(draft!, t, r.id, k)); paint(); upd(); }); paint(); return td;
    };
    return h('div', { class: 'cfg-table' }, h('h3', null, t.title), h('div', { class: 'note' }, t.desc),
      h('div', { style: 'overflow:auto' }, h('table', null, h('thead', null, h('tr', null, h('th', null, ''), ...t.cols.map(c => h('th', { title: c.desc }, c.label)))),
        h('tbody', null, rows.map(r => h('tr', null, h('td', { class: 'cfg-rowname' }, r.label, r.note ? h('span', { class: 'muted small' }, ' · ' + r.note) : null), ...t.cols.map(c => cell(r, c.key))))))),
      h('button', { class: 'mini', onclick: () => { if (confirm(`Put every value of "${t.title}" back to its default?`)) { delete draft!.tables[t.id]; redraw(); } } }, 'Reset this table'));
  };

  // ---- layout
  const side = h('div', { class: 'cfg-side' }, CATS.map(c => { const n = counts(c); return h('button', { class: 'cfg-cat' + (c === cat ? ' on' : ''), onclick: () => { cat = c; redraw(); } }, h('span', null, c), n.unsaved ? h('i', { class: 'cfg-dot unsaved', title: n.unsaved + ' unsaved' }, String(n.unsaved)) : n.mod ? h('i', { class: 'cfg-dot', title: n.mod + ' changed from the defaults' }, String(n.mod)) : null); }));
  const shown = query ? CATS : [cat]; const body: HTMLElement[] = [];
  for (const c of shown) {
    const groups = [...new Set(PARAMS.filter(p => p.cat === c).map(p => p.group))]; const parts: HTMLElement[] = [];
    for (const g of groups) { const ps = PARAMS.filter(p => p.cat === c && p.group === g && match(p.label, p.desc, p.key, g, c)); if (ps.length) parts.push(h('div', { class: 'cfg-group' }, h('h3', null, g), ...ps.map(paramRow))); }
    for (const t of TABLE_DEFS.filter(x => x.cat === c)) { const b = tableBox(t); if (b) parts.push(b); }
    if (parts.length) body.push(h('div', { class: 'col', style: 'gap:10px' }, query ? h('h2', null, c) : null, ...parts));
  }
  const counter = h('span', { class: 'muted' }); const saveBtn = h('button', { class: 'primary' }) as HTMLButtonElement; const discardBtn = h('button', null, 'Discard changes') as HTMLButtonElement;
  const upd = () => { const u = totalUnsaved(); counter.textContent = `${totalModified()} values differ from the defaults` + (u ? ` · ${u} unsaved` : ''); saveBtn.textContent = u ? `Save ${u} change${u === 1 ? '' : 's'}` : 'Saved'; saveBtn.disabled = !u; discardBtn.disabled = !u; };
  saveBtn.addEventListener('click', async () => { try { const r = await api.putConfig(draft!); saved = clone(r.config); draft = clone(r.config); toast('Economy saved and applied to every game', 'ok'); redraw(); } catch (e: any) { toast(e.message, 'err'); } });
  discardBtn.addEventListener('click', () => { draft = clone(saved!); redraw(); });
  const search = h('input', { type: 'text', placeholder: 'Search every setting…', value: query, style: 'width:260px' }) as HTMLInputElement;
  search.addEventListener('input', () => { query = search.value; redraw(); setTimeout(() => { const el = document.querySelector<HTMLInputElement>('.cfg-search'); el?.focus(); el?.setSelectionRange(query.length, query.length); }, 0); }); search.classList.add('cfg-search');
  const exportBtn = h('button', { onclick: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ params: draft!.params, tables: draft!.tables }, null, 1)], { type: 'application/json' })); a.download = 'economy.json'; a.click(); } }, 'Export file');
  const file = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' }) as HTMLInputElement;
  file.addEventListener('change', async () => { const f = file.files?.[0]; if (!f) return; try { const j = JSON.parse(await f.text()); draft = { params: { ...DEFAULTS, ...(j.params ?? {}) }, tables: j.tables ?? {} }; toast('File loaded: check the values and save', 'ok'); redraw(); } catch { toast('That is not a valid economy file', 'err'); } });
  upd();
  return h('div', { class: 'panel col', style: 'gap:10px' },
    h('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap' }, h('h2', { style: 'margin:0' }, 'Economy settings'), counter, h('span', { class: 'grow' }), search, saveBtn, discardBtn, exportBtn, h('button', { onclick: () => file.click() }, 'Import file'), file,
      h('button', { class: 'danger', onclick: async () => { if (confirm('Put EVERY economy setting back to its default and save?')) { try { const r = await api.resetConfig(); saved = clone(r.config); draft = clone(r.config); toast('All settings are back to the defaults', 'ok'); redraw(); } catch (e: any) { toast(e.message, 'err'); } } } }, 'Reset everything')),
    h('div', { class: 'note' }, 'These values drive the whole economy: prices, demand, wages, taxes, growth, costs. They are stored in config/economy.json and apply to every running game as soon as you save (made goods are repriced at once). A value with a coloured edge differs from the default; ↺ puts it back.'),
    h('div', { class: 'ecfg' }, query ? null : side, h('div', { class: 'cfg-main' }, ...(body.length ? body : [h('div', { class: 'muted' }, 'Nothing matches your search.')]))));
}
