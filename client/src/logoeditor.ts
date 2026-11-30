// The logo designer at the company HQ: a stack of up to 10 layers (shapes, texts, icons). Each layer has its transform (position,
// rotation, scale, skew), fill (flat or gradient), stroke, drop shadow and opacity, and can be clipped to a shape layer below it.
import { ask } from './dialog.js';
import type { Building, Logo, LogoLayer, LogoFill, LogoBlend } from '../../shared/types.js';
import { LOGO_SHAPES, LOGO_ICONS, LOGO_FONTS, LOGO_BLENDS, MAX_LAYERS, MAX_TEXT, newLayer, layerId, toLayers, defaultLogo, initials } from '../../shared/logo.js';
import { h, toast } from './util.js';
import { S, act } from './state.js';
import { logoEl, FONT } from './logo.js';
import { makeGizmo } from './logogizmo.js';

const PALETTE = ['#ffffff', '#1b1b18', '#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#16a085', '#2980b9', '#2c3f66', '#8e44ad', '#b0508c', '#7f8c8d', '#c9a227', '#6d4c2f'];
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
let draft: LogoLayer[] | null = null, draftOf = '', sel = '', keepRatio = true;
/** What the company has saved (or its plain badge), as layers. */
const savedLayers = (c: { name: string; color: string; logo?: Logo }) => toLayers(c.logo ?? defaultLogo(c));
const label = (l: LogoLayer) => l.name || (l.kind === 'text' ? `Text “${l.text ?? ''}”` : l.kind === 'icon' ? 'Icon: ' + l.icon : 'Shape: ' + l.shape);

/** Ready-made starting points. */
function templates(c: { name: string; color: string }): [string, () => LogoLayer[]][] {
  const ini = initials(c.name);
  return [
    ['Badge', () => toLayers(defaultLogo(c))],
    ['Shield', () => { const base = newLayer('shape', { shape: 'shield', fill: { type: 'linear', c1: c.color, c2: '#1b1b18', angle: 90 }, stroke: { w: 3, c: '#1b1b18' } });
      return [base, newLayer('shape', { shape: 'band', rot: -35, sx: 2.2, sy: 1.1, fill: { type: 'flat', c1: '#ffffff', c2: '#ffffff', angle: 0 }, stroke: { w: 0, c: '#000000' }, opacity: 0.85, clip: base.id }),
        newLayer('text', { text: ini, sx: 0.9, sy: 0.9, y: -2, stroke: { w: 3, c: '#1b1b18' }, shadow: { on: true, dx: 2, dy: 3, blur: 1.5, c: '#000000', a: 0.5 } })]; }],
    ['Seal', () => [newLayer('shape', { shape: 'octagon', fill: { type: 'radial', c1: '#f1c40f', c2: '#c9a227', angle: 0 }, stroke: { w: 2, c: '#6d4c2f' } }),
      newLayer('shape', { shape: 'ring', sx: 0.82, sy: 0.82, fill: { type: 'flat', c1: '#6d4c2f', c2: '#000000', angle: 0 }, stroke: { w: 0, c: '#000000' } }),
      newLayer('icon', { icon: 'crown', sx: 0.32, sy: 0.32, y: -20, fill: { type: 'flat', c1: '#6d4c2f', c2: '#000000', angle: 0 } }),
      newLayer('text', { text: ini, font: 'serif', sx: 0.75, sy: 0.75, y: 8, fill: { type: 'flat', c1: '#6d4c2f', c2: '#000000', angle: 0 } })]],
    ['Banner', () => [newLayer('shape', { shape: 'circle', fill: { type: 'linear', c1: '#2980b9', c2: '#2c3f66', angle: 90 }, stroke: { w: 3, c: '#1b1b18' } }),
      newLayer('icon', { icon: 'star', sx: 0.5, sy: 0.5, y: -18, fill: { type: 'flat', c1: '#f1c40f', c2: '#000000', angle: 0 }, stroke: { w: 1.5, c: '#1b1b18' } }),
      newLayer('shape', { shape: 'banner', sx: 1.12, sy: 0.9, y: 22, fill: { type: 'flat', c1: '#c0392b', c2: '#000000', angle: 0 }, stroke: { w: 2, c: '#1b1b18' }, shadow: { on: true, dx: 0, dy: 2, blur: 1.5, c: '#000000', a: 0.5 } }),
      newLayer('text', { text: ini, sx: 0.42, sy: 0.42, y: 22, fill: { type: 'flat', c1: '#ffffff', c2: '#000000', angle: 0 } })]],
  ];
}

let open = false;
/** The Logo tab of the HQ: the current logo and a button that opens the designer (a big panel over the screen). */
export function logoDesigner(b: Building): HTMLElement {
  const c = S.view!.me; if (draftOf !== c.id) { draft = null; draftOf = c.id; open = false; }
  const pending = !!draft && JSON.stringify(draft) !== JSON.stringify(savedLayers(c));
  return h('div', { class: 'row', style: 'gap:16px;align-items:flex-start' },
    logoEl(c, 150, false),
    h('div', { class: 'col', style: 'gap:8px;max-width:360px' },
      h('b', { style: 'font-size:16px' }, c.logo ? 'Your logo' : 'No logo yet: your plain badge'),
      h('div', { class: 'note' }, 'Your logo shows next to your company name everywhere: the top bar, the competitors list, the map. Design it from up to ' + MAX_LAYERS + ' layers of shapes, texts and icons.'),
      h('div', { class: 'row', style: 'gap:6px' }, h('button', { class: 'primary', onclick: () => { open = true; S.render(); } }, pending ? '✎ Continue editing' : '✎ Edit logo'),
        c.logo ? h('button', { onclick: async () => { if (await ask({ title: 'Delete your logo?', text: 'You go back to the plain badge.', ok: 'Delete', danger: true })) { draft = null; await act({ type: 'setLogo', logo: null }); } } }, 'Remove logo') : null),
      pending ? h('div', { class: 'note' }, 'You have unsaved changes in the designer.') : null),
    open ? editor(b) : null);
}

/** The designer: the drawing area (clipped) with the gizmo, the layers, and the selected layer's properties. */
function editor(b: Building): HTMLElement {
  const c = S.view!.me;
  const saved = savedLayers(c); const L: LogoLayer[] = draft ??= clone(saved);
  if (!L.some(l => l.id === sel)) sel = L[L.length - 1]?.id ?? '';
  const cur = L.find(l => l.id === sel);
  const preview = () => ({ name: c.name, color: c.color, logo: { layers: L } });
  // live previews: sliders and drags redraw these without rebuilding the panel
  const live = new Map<Element, () => Element>(); const reg = (make: () => Element) => { const e = make(); live.set(e, make); return e; };
  const refresh = () => { for (const [e, make] of [...live]) { const n = make(); e.replaceWith(n); live.delete(e); live.set(n, make); } gz.update(); };
  // the drawing area: as big as the window allows; nothing (layers, gizmo) is drawn outside it
  const BIG = Math.round(Math.max(200, Math.min(560, window.innerHeight - 190, window.innerWidth < 700 ? window.innerWidth - 40 : window.innerWidth * 0.42)));
  const gz = makeGizmo(BIG, () => L.find(l => l.id === sel && !l.hidden), { change: () => refresh(), done: () => S.render(), keepRatio: () => keepRatio });
  const stage = h('div', { class: 'logo-stage', style: `width:${BIG}px;height:${BIG}px`, onpointerdown: (e: PointerEvent) => {
    const g = (e.target as Element).closest?.('[data-layer]'); const id = g?.getAttribute('data-layer'); if (!id) return;
    if (id !== sel) { sel = id; S.render(); } else gz.beginMove(e); } }, reg(() => logoEl(preview(), BIG, false)), gz.el);
  const changed = JSON.stringify(L) !== JSON.stringify(saved);
  const redraw = () => S.render();
  const close = async () => { if (changed && !await ask({ title: 'Close the designer?', text: 'Your changes stay here until you save or undo them.', ok: 'Close', cancel: 'Keep editing' })) return; open = false; redraw(); };

  const layerRow = (l: LogoLayer, i: number) => h('div', { class: 'row', style: `gap:4px;flex-wrap:nowrap;padding:2px 4px;cursor:pointer;border:1px solid ${l.id === sel ? '#2c3f66' : 'transparent'};background:${l.id === sel ? '#dfe6f3' : 'transparent'}`, onclick: () => { sel = l.id; redraw(); } },
    l.id === sel ? reg(() => logoEl(c, 26, false, l)) : logoEl(c, 26, false, l),
    h('span', { class: 'grow', style: 'min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px' + (l.hidden ? ';opacity:.45' : '') }, (l.clip ? '↳ ' : '') + label(l)),
    btn(l.hidden ? '○' : '◉', l.hidden ? 'Show layer' : 'Hide layer', () => { l.hidden = !l.hidden; }),
    btn('▲', 'Move up', () => { if (i < L.length - 1) [L[i], L[i + 1]] = [L[i + 1], L[i]]; fixClips(L); }, i === L.length - 1),
    btn('▼', 'Move down', () => { if (i > 0) [L[i], L[i - 1]] = [L[i - 1], L[i]]; fixClips(L); }, i === 0),
    btn('◫', 'Duplicate', () => { if (L.length >= MAX_LAYERS) return toast(`A logo has at most ${MAX_LAYERS} layers`, 'err'); const n = { ...clone(l), id: layerId() }; L.splice(i + 1, 0, n); sel = n.id; }),
    btn('✕', 'Delete layer', () => { L.splice(i, 1); fixClips(L); }));
  const add = (kind: LogoLayer['kind']) => h('button', { class: 'mini', disabled: L.length >= MAX_LAYERS, onclick: () => {
    const o: Partial<LogoLayer> = kind === 'text' ? { text: initials(c.name) } : kind === 'shape' ? { sx: 0.6, sy: 0.6 } : {};
    const n = newLayer(kind, o); L.push(n); sel = n.id; redraw(); } }, '+ ' + kind[0].toUpperCase() + kind.slice(1));

  const head = h('div', { class: 'logo-win-head' },
    h('b', { style: 'font-size:16px' }, 'Logo designer'), h('span', { class: 'muted small' }, changed ? '· unsaved changes' : '· saved'), h('span', { class: 'grow' }),
    b.building ? h('span', { class: 'note' }, 'You can save once the HQ is open.') : null,
    h('button', { class: 'primary', disabled: !changed || !!b.building, title: 'Save the logo', onclick: async () => { if (await act({ type: 'setLogo', logo: { layers: L } })) { draft = null; toast('New logo saved', 'ok'); } } }, 'Save'),
    h('button', { disabled: !changed, title: 'Throw away the changes since the last save', onclick: () => { draft = null; redraw(); } }, 'Undo'),
    h('button', { title: 'Close the designer', onclick: close }, '✕ Close'));
  const art = h('div', { class: 'col', style: 'gap:8px;flex:none;align-items:center' }, stage,
    h('div', { class: 'row', style: 'gap:10px;align-items:center' }, reg(() => logoEl(preview(), 56, false)), reg(() => logoEl(preview(), 32, false)), reg(() => logoEl(preview(), 18, false)), h('span', { class: 'muted small' }, 'as it shows in the game')),
    h('div', { class: 'row', style: 'gap:4px;align-items:center' }, h('span', { class: 'muted small' }, 'Start from:'), ...templates(c).map(([n, make]) => h('button', { class: 'mini', onclick: async () => { if (L.length && !await ask({ title: 'Use the ' + n + ' template?', text: 'It replaces all the layers of the logo.', ok: 'Replace', danger: true })) return; draft = make(); sel = ''; redraw(); } }, n))));
  const layers = h('div', { class: 'logo-win-layers', 'data-keep': 'logo-layers' },
    h('div', { class: 'chartlabel' }, `Layers (${L.length}/${MAX_LAYERS}) · top first`),
    h('div', { class: 'col', style: 'gap:1px;background:#fffdf3;border:1px solid #b9b39a;padding:2px' }, [...L].map(l => layerRow(l, L.indexOf(l))).reverse(), L.length ? null : h('div', { class: 'muted small', style: 'padding:6px' }, 'No layers: add one.')),
    h('div', { class: 'row', style: 'gap:4px' }, add('shape'), add('text'), add('icon')));
  const win = h('div', { class: 'panel logo-win', onclick: (e: Event) => e.stopPropagation() }, head,
    h('div', { class: 'logo-win-body' }, art, layers,
      h('div', { class: 'logo-win-props', 'data-keep': 'logo-props' }, cur ? props(cur, L, c, refresh, reg) : h('div', { class: 'muted' }, 'Add a layer to start.'))));
  return h('div', { class: 'logo-modal', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape') close(); } }, win);

  function btn(t: string, title: string, f: () => void, disabled = false) {
    return h('button', { class: 'mini', title, disabled, style: 'padding:0 4px;min-width:20px;min-height:20px;font-size:11px', onclick: (e: Event) => { e.stopPropagation(); f(); redraw(); } }, t);
  }
}

/** A clip may only point to a shape layer below: after moving or deleting layers, drop the ones that no longer do. */
function fixClips(L: LogoLayer[]) { L.forEach((l, i) => { if (l.clip && !L.slice(0, i).some(o => o.id === l.clip && o.kind === 'shape')) l.clip = ''; }); }

/** The properties of the selected layer. */
function props(l: LogoLayer, L: LogoLayer[], c: { name: string; color: string }, refresh: () => void, reg: (make: () => Element) => Element): HTMLElement {
  const redraw = () => S.render();
  const set = (f: () => void) => { f(); redraw(); };
  const section = (title: string, ...kids: (Node | string | null)[]) => h('div', { class: 'col', style: 'gap:4px' }, h('div', { class: 'chartlabel' }, title), ...kids);
  const choice = (on: boolean, el: Node | string, onclick: () => void, title?: string) => h('button', { class: 'mini', title, style: 'padding:2px;min-width:32px;min-height:30px' + (on ? ';outline:2px solid #2c3f66;background:#dfe6f3' : ''), onclick }, el);
  /** A slider: the logo follows while dragging; the panel is rebuilt when it is released. */
  const slider = (name: string, get: () => number, put: (v: number) => void, lo: number, hi: number, step: number, fmt: (v: number) => string) => {
    const out = h('b', { style: 'width:40px;text-align:right;flex:none;font-size:12px' }, fmt(get()));
    const i = h('input', { type: 'range', min: lo, max: hi, step, value: get(), style: 'flex:1;min-width:60px' }) as HTMLInputElement;
    i.addEventListener('input', () => { put(+i.value); out.textContent = fmt(+i.value); refresh(); });
    i.addEventListener('change', redraw);
    return h('div', { class: 'row', style: 'gap:4px;flex-wrap:nowrap' }, h('span', { style: 'width:58px;flex:none;font-size:12px' }, name), i, out);
  };
  const colours = (get: () => string, put: (v: string) => void) => h('div', { class: 'row', style: 'gap:2px;flex-wrap:wrap' },
    PALETTE.map(col => h('button', { class: 'mini', title: col, style: `width:18px;height:18px;min-width:0;min-height:0;padding:0;background:${col};border:${get() === col ? '3px solid #2c3f66' : '1px solid #555'}`, onclick: () => set(() => put(col)) })),
    (() => { const i = h('input', { type: 'color', value: get(), style: 'width:30px;height:20px;padding:0' }) as HTMLInputElement; i.addEventListener('input', () => { put(i.value); refresh(); }); i.addEventListener('change', redraw); return i; })());
  const pct = (v: number) => Math.round(v * 100) + '%', deg = (v: number) => v + '°', sgn = (v: number) => (v > 0 ? '+' : '') + v;

  // what the layer is
  let what: HTMLElement;
  if (l.kind === 'shape') what = section('Shape', h('div', { class: 'row', style: 'gap:3px;flex-wrap:wrap' }, LOGO_SHAPES.map(s => choice(l.shape === s, logoEl(c, 26, false, { ...l, shape: s, x: 0, y: 0, rot: 0, sx: 1, sy: 1, skew: 0, shadow: { ...l.shadow, on: false } }), () => set(() => { l.shape = s; }), s))));
  else if (l.kind === 'icon') what = section('Icon', h('div', { class: 'row', style: 'gap:3px;flex-wrap:wrap' }, LOGO_ICONS.map(s => choice(l.icon === s, logoEl(c, 26, false, { ...l, icon: s, x: 0, y: 0, rot: 0, sx: 1, sy: 1, skew: 0, shadow: { ...l.shadow, on: false }, fill: l.fill.type === 'none' ? { ...l.fill, type: 'flat' } : l.fill }), () => set(() => { l.icon = s; }), s))));
  else {
    const t = h('input', { type: 'text', value: l.text ?? '', maxlength: MAX_TEXT, style: 'width:150px' }) as HTMLInputElement;
    t.addEventListener('input', () => { l.text = t.value.slice(0, MAX_TEXT); refresh(); }); t.addEventListener('change', redraw);
    what = section('Text', h('div', { class: 'row', style: 'gap:6px' }, t, h('button', { class: 'mini', onclick: () => set(() => { l.text = initials(c.name); }) }, 'Initials'), h('button', { class: 'mini', onclick: () => set(() => { l.text = c.name.slice(0, MAX_TEXT); }) }, 'Name')),
      h('div', { class: 'row', style: 'gap:3px' }, LOGO_FONTS.map(f => choice(l.font === f, h('span', { style: `font-family:${FONT[f].family};font-weight:${FONT[f].weight};font-size:14px;padding:0 4px` }, FONT[f].label), () => set(() => { l.font = f; })))));
  }
  const nm = h('input', { type: 'text', value: l.name ?? '', placeholder: label({ ...l, name: '' }), maxlength: 24, style: 'width:180px' }) as HTMLInputElement;
  nm.addEventListener('change', () => set(() => { l.name = nm.value.trim() || undefined; }));

  const transform = section('Transform',
    h('div', { class: 'note' }, 'Drag the layer on the logo: inside the box to move it, a corner to resize, a side square to stretch, the orange handle to rotate (Shift: 15° steps). Click another part of the logo to select its layer.'),
    reg(() => h('div', { class: 'small' }, 'Position ', h('b', null, sgn(l.x) + ', ' + sgn(l.y)), ' · rotation ', h('b', null, deg(l.rot)), ' · size ', h('b', null, pct(l.sx) + ' × ' + pct(l.sy)))),
    slider('Width', () => l.sx, v => { if (keepRatio && l.sx) l.sy = Math.max(0.05, Math.min(3, Math.round(l.sy * v / l.sx * 100) / 100)); l.sx = v; }, 0.05, 3, 0.01, pct),
    slider('Height', () => l.sy, v => { if (keepRatio && l.sy) l.sx = Math.max(0.05, Math.min(3, Math.round(l.sx * v / l.sy * 100) / 100)); l.sy = v; }, 0.05, 3, 0.01, pct),
    slider('Skew', () => l.skew, v => { l.skew = v; }, -45, 45, 1, deg),
    h('div', { class: 'row', style: 'gap:6px' },
      h('label', { class: 'row', style: 'gap:4px' }, (() => { const i = h('input', { type: 'checkbox', checked: keepRatio }) as HTMLInputElement; i.addEventListener('change', () => { keepRatio = i.checked; }); return i; })(), 'Keep proportions'),
      h('button', { class: 'mini', onclick: () => set(() => { l.x = 0; l.y = 0; }) }, 'Centre'),
      h('button', { class: 'mini', onclick: () => set(() => { l.rot = 0; l.skew = 0; l.sy = l.sx; }) }, 'Straighten'),
      h('button', { class: 'mini', onclick: () => set(() => { Object.assign(l, { x: 0, y: 0, rot: 0, sx: 1, sy: 1, skew: 0 }); }) }, 'Reset')));
  const ft = l.fill;
  const fill = section('Fill',
    h('div', { class: 'row', style: 'gap:3px' }, (['none', 'flat', 'linear', 'radial'] as LogoFill['type'][]).map(t => choice(ft.type === t, ({ none: 'None', flat: 'Flat', linear: 'Linear gradient', radial: 'Radial gradient' })[t], () => set(() => { ft.type = t; })))),
    ft.type !== 'none' ? h('div', { class: 'col', style: 'gap:3px' }, h('span', { class: 'muted small' }, ft.type === 'flat' ? 'Colour' : 'From'), colours(() => ft.c1, v => { ft.c1 = v; })) : null,
    ft.type === 'linear' || ft.type === 'radial' ? h('div', { class: 'col', style: 'gap:3px' }, h('span', { class: 'muted small' }, 'To'), colours(() => ft.c2, v => { ft.c2 = v; }),
      ft.type === 'linear' ? slider('Direction', () => ft.angle, v => { ft.angle = v; }, 0, 359, 1, deg) : null,
      h('button', { class: 'mini', style: 'align-self:flex-start', onclick: () => set(() => { [ft.c1, ft.c2] = [ft.c2, ft.c1]; }) }, '⇄ Swap colours')) : null);
  const stroke = section('Stroke',
    slider('Width', () => l.stroke.w, v => { l.stroke.w = v; }, 0, 12, 0.5, v => v ? String(v) : 'none'),
    l.stroke.w ? colours(() => l.stroke.c, v => { l.stroke.c = v; }) : null);
  const sh = l.shadow;
  const shadow = section('Drop shadow',
    h('label', { class: 'row', style: 'gap:4px' }, (() => { const i = h('input', { type: 'checkbox', checked: sh.on }) as HTMLInputElement; i.addEventListener('change', () => set(() => { sh.on = i.checked; })); return i; })(), 'Cast a shadow'),
    sh.on ? h('div', { class: 'col', style: 'gap:3px' },
      slider('Offset X', () => sh.dx, v => { sh.dx = v; }, -12, 12, 0.5, sgn), slider('Offset Y', () => sh.dy, v => { sh.dy = v; }, -12, 12, 0.5, sgn),
      slider('Blur', () => sh.blur, v => { sh.blur = v; }, 0, 10, 0.5, String), slider('Strength', () => sh.a, v => { sh.a = v; }, 0, 1, 0.05, pct),
      colours(() => sh.c, v => { sh.c = v; })) : null);
  const below = L.slice(0, L.indexOf(l)).filter(o => o.kind === 'shape');
  const clipSel = h('select', { disabled: !below.length }, h('option', { value: '' }, below.length ? 'Not clipped' : 'No shape layer below to clip to'), below.map(o => h('option', { value: o.id, selected: o.id === l.clip }, label(o)))) as HTMLSelectElement;
  clipSel.addEventListener('change', () => set(() => { l.clip = clipSel.value; }));
  const blendSel = h('select', null, LOGO_BLENDS.map(m => h('option', { value: m, selected: (l.blend ?? 'normal') === m }, m[0].toUpperCase() + m.slice(1).replace('-', ' ')))) as HTMLSelectElement;
  blendSel.addEventListener('change', () => set(() => { l.blend = blendSel.value === 'normal' ? undefined : blendSel.value as LogoBlend; }));
  const other = section('Layer',
    h('div', { class: 'row', style: 'gap:6px' }, h('span', { style: 'width:58px' }, 'Name'), nm),
    slider('Opacity', () => l.opacity, v => { l.opacity = v; }, 0, 1, 0.05, pct),
    h('div', { class: 'row', style: 'gap:6px' }, h('span', { style: 'width:58px' }, 'Blend'), blendSel),
    h('div', { class: 'row', style: 'gap:6px' }, h('span', { style: 'width:58px' }, 'Clip to'), clipSel),
    h('div', { class: 'muted small' }, 'Clipping cuts this layer to the outline of a shape layer below it (hide that shape to use it only as a mask).'));
  return h('div', { class: 'col', style: 'gap:10px' }, what, transform, fill, stroke, shadow, other);
}
