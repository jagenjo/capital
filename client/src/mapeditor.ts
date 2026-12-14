// The world editor of the "create game" panel: preview of the map, generation settings, a height map, and tools to paint tiles and found cities by hand.
import { h, toast } from './util.js';
import type { adminApi } from './api.js';
import { TERRAIN_INFO } from '../../shared/data.js';
import { tilePop, lotPrice, TIER_OF, TIERS, TIER_NAME } from '../../shared/engine.js';
import { nearestCity } from '../../shared/world.js';

type Api = ReturnType<typeof adminApi>;
type Prev = Awaited<ReturnType<Api['preview']>>;
interface Hand { name: string; x: number; y: number; pop: number; town: boolean; moved?: string } /* moved: where the generator really put it when the spot cannot hold a city */
const W = 400, H = 240;

const PARAMS: { key: string; label: string; min: number; max: number; step: number; def: number; hint: string }[] = [
  { key: 'sea', label: 'Water', min: 0.15, max: 0.7, step: 0.01, def: 0.4, hint: 'Share of the map under water.' },
  { key: 'edge', label: 'Continent edge', min: 0, max: 1, step: 0.05, def: 0.3, hint: 'How strongly the map edges sink into the sea. High values make a single island. (No effect with a height map.)' },
  { key: 'scale', label: 'Feature size', min: 25, max: 160, step: 1, def: 70, hint: 'Small = many bays and islands, large = big landmasses. (No effect with a height map.)' },
  { key: 'mountains', label: 'Mountains', min: 0, max: 0.15, step: 0.005, def: 0.035, hint: 'Share of mountain tiles: the highest land.' },
  { key: 'forest', label: 'Forest', min: 0, max: 1, step: 0.05, def: 0.5, hint: 'How wooded the land is.' },
  { key: 'farmland', label: 'Farmland', min: 0, max: 1, step: 0.05, def: 0.5, hint: 'How much of the open land is farmland.' },
  { key: 'coastal', label: 'Port cities', min: 0, max: 1, step: 0.05, def: 0.5, hint: 'Share of the cities that sit on the coast and have a port. The metropolis always does.' },
  { key: 'towns', label: 'Small towns', min: 0, max: 24, step: 1, def: -1, hint: 'Number of small towns. Usually as many as there are cities.' },
];
const TERRAINS: [string, string, string][] = [['g', 'Grassland', 'Open grass. Farms can be planted on it next to your farmland.'], ['f', 'Farmland', 'Fertile fields for farms.'], ['t', 'Forest', 'Trees: forestry.'], ['m', 'Mountain', 'Quarries. Nothing else grows here.'],
  ['a', 'Shallow sea', 'Water ships and ports can use. Painted water counts as open sea.'], ['d', 'Deep sea', 'Deep water.']];
const RESOURCES: [string, string, string][] = [['o', 'Oil field', 'An oil field on land: oil wells.'], ['e', 'Iron ore', 'Iron deposit: iron mines. Only on land.'], ['c', 'Copper', 'Copper deposit. Only on land.'], ['x', 'Rare ore', 'Rare ore deposit. Only on land.'], ['v', 'Phosphate', 'Phosphate deposit for fertilizer. Only on land.'], ['k', 'Offshore oil', 'Oil field in the shallow sea: oil rigs. Only on shallow sea.']];
const BRUSHES: [number, string][] = [[1, '1×1'], [3, '3×3'], [5, '5×5'], [9, '9×9'], [15, '15×15']];

export function createMapEditor(api: Api, inputs: { seed: HTMLInputElement; cityCount: HTMLInputElement; citySize: HTMLSelectElement }) {
  const range: Record<string, HTMLInputElement> = {}, out: Record<string, HTMLElement> = {}; let townsSet = false;
  for (const m of PARAMS) { range[m.key] = h('input', { type: 'range', min: m.min, max: m.max, step: m.step, value: m.def < 0 ? 8 : m.def, style: 'width:100%' }) as HTMLInputElement; out[m.key] = h('span', { class: 'muted small', style: 'min-width:42px;text-align:right' }); }
  const syncOut = () => { for (const m of PARAMS) out[m.key].textContent = m.def < 0 && !townsSet ? 'auto' : String(Math.round(Number(range[m.key].value) * 1000) / 1000); };
  range.towns.addEventListener('input', () => { townsSet = true; });

  const canvas = h('canvas', { width: 1600, height: 960, style: 'width:100%;aspect-ratio:5/3;display:block;border:1px solid #888;background:#10345f;cursor:grab;touch-action:none' }) as HTMLCanvasElement;
  const status = h('div', { class: 'small muted', style: 'min-height:18px' }, 'Press "Preview map" to see the map these settings make.');
  const tilePanel = h('div', { class: 'col', style: 'gap:8px' }); const citiesBox = h('div', { class: 'col', style: 'gap:4px' }); const heightBox = h('div', { class: 'col', style: 'gap:4px' });
  let last: Prev | null = null, cells: string[] = [], armed: string | null = null, hover = -1, picked: number | null = null, previewed = false, busy = false, timer = 0, brush = 1;
  let heightB64: string | null = null, heightName = ''; const hand: Hand[] = []; const paint = new Map<number, string>(); const renames = new Map<number, string>(); /* generated cities renamed by hand, by the tile of their town hall */
  const view = { z: 1, x: 0, y: 0 };
  const clamp = () => { view.z = Math.min(14, Math.max(1, view.z)); view.x = Math.min(0, Math.max(canvas.width * (1 - view.z), view.x)); view.y = Math.min(0, Math.max(canvas.height * (1 - view.z), view.y)); };
  const tileAt = (e: { clientX: number; clientY: number }) => { const b = canvas.getBoundingClientRect(), k = canvas.width / b.width, z = canvas.width / W * view.z; const x = Math.floor(((e.clientX - b.left) * k - view.x) / z), y = Math.floor(((e.clientY - b.top) * k - view.y) / z); return x >= 0 && y >= 0 && x < W && y < H ? y * W + x : -1; };

  function draw() {
    const r = last; if (!r) return; clamp(); const g = canvas.getContext('2d')!; const z = canvas.width / r.w * view.z;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#10345f'; g.fillRect(0, 0, canvas.width, canvas.height); g.setTransform(1, 0, 0, 1, view.x, view.y);
    const x0 = Math.max(0, Math.floor(-view.x / z)), y0 = Math.max(0, Math.floor(-view.y / z)), x1 = Math.min(r.w, Math.ceil((canvas.width - view.x) / z)), y1 = Math.min(r.h, Math.ceil((canvas.height - view.y) / z));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { g.fillStyle = TERRAIN_INFO[cells[y * r.w + x] as keyof typeof TERRAIN_INFO]?.color ?? '#f0f'; g.fillRect(x * z, y * z, z + 0.5, z + 0.5); }
    g.font = 'bold 22px sans-serif'; g.textBaseline = 'middle';
    for (const c of r.cities) { const px = c.x / 2.5 * z, py = c.y / 2.5 * z; g.fillStyle = c.town ? '#fff' : '#c0201a'; g.strokeStyle = '#000'; g.lineWidth = 2.5; g.beginPath(); g.arc(px, py, c.town ? 5 : 10, 0, 7); g.fill(); g.stroke();
      if (!c.town || view.z >= 3) { g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 5; const lb = (c.port ? '⚓ ' : '') + c.name; g.strokeText(lb, px + 14, py); g.fillText(lb, px + 14, py); } }
    if (armed && hover >= 0) { const hf = (brush - 1) / 2, cx = hover % r.w, cy = (hover / r.w) | 0; g.strokeStyle = '#ffffffcc'; g.lineWidth = 2; g.strokeRect((cx - hf) * z, (cy - hf) * z, brush * z, brush * z); }
    if (picked != null) { const s = brush; g.strokeStyle = '#ffeb3b'; g.lineWidth = 3; const cx = picked % r.w, cy = (picked / r.w) | 0, hf = (s - 1) / 2; g.strokeRect((cx - hf) * z - 1, (cy - hf) * z - 1, s * z + 2, s * z + 2); }
  }
  const setTile = (i: number, ch: string) => { cells[i] = ch; paint.set(i, ch); };
  /** One brush stamp centred on tile `c`: land and sea are painted, cities and roads are left alone, resources only go where they fit. */
  function stamp(c: number, ch: string) {
    const hf = (brush - 1) / 2, cx = c % W, cy = (c / W) | 0; const res = 'oecxvk'.includes(ch);
    for (let y = cy - hf; y <= cy + hf; y++) for (let x = cx - hf; x <= cx + hf; x++) { if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x, cur = cells[i];
      if ('ushwlpiryzj'.includes(cur)) continue; if (res && (ch === 'k' ? cur !== 'a' : !'gftmoecxv'.includes(cur))) continue; if (cur !== ch) setTile(i, ch); }
  }
  /** A drag draws a line of stamps, so a fast mouse leaves no gaps. */
  function stroke(from: number, to: number, ch: string) {
    if (from < 0) { stamp(to, ch); return; } const x0 = from % W, y0 = (from / W) | 0, x1 = to % W, y1 = (to / W) | 0, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) stamp(Math.round(y0 + (y1 - y0) * k / n) * W + Math.round(x0 + (x1 - x0) * k / n), ch);
  }
  const arm = (ch: string | null) => { armed = armed === ch ? null : ch; canvas.style.cursor = armed ? 'crosshair' : 'grab'; draw(); showTile(); };
  const handAt = (i: number) => hand.find(c => c.y * W + c.x === i);
  function foundCity(town: boolean) {
    if (picked == null) return; const n = hand.filter(c => c.town === town).length + 1; const c: Hand = { name: (town ? 'New town ' : 'New city ') + n, x: picked % W, y: (picked / W) | 0, pop: town ? 20000 : 300000, town };
    hand.push(c); hand.sort((a, b) => +a.town - +b.town); renderCities(); showTile(); refreshSoon();
  }

  const swatch = (ch: string) => h('i', { style: `display:inline-block;width:12px;height:12px;margin-right:5px;vertical-align:-1px;border:1px solid #0006;background:${TERRAIN_INFO[ch as keyof typeof TERRAIN_INFO]?.color ?? '#999'}` });
  const tool = (ch: string, label: string, help: string, run: () => void) => h('button', { class: 'tool' + (armed === ch ? ' primary' : ''), 'data-help': help + ' Click to pick it, then drag over the map to draw.', onclick: run }, swatch(ch), label);
  function showTile() {
    const r = last; if (!r) { tilePanel.replaceChildren(h('div', { class: 'muted small' }, 'Press "Preview map" first, then click a tile to see it and to change what is built there.')); return; }
    const brushRow = h('div', { class: 'row', style: 'gap:4px', 'data-help': 'How many tiles one click paints: a square around the selected tile. Cities and single resources always use one tile.' }, h('span', { class: 'muted small' }, 'Brush'),
      ...BRUSHES.map(([n, label]) => h('button', { class: 'mini' + (brush === n ? ' primary' : ''), onclick: () => { brush = n; draw(); showTile(); } }, label)));
    const sel: (HTMLElement | null)[] = picked == null ? [h('div', { class: 'muted small' }, 'Click a tile on the map to see it, rename a city at its town hall, or found a city.')] : (() => {
    const ctx = { cities: r.cities, world: { w: r.w, h: r.h, tiles: cells.join('') } } as never; const ch = cells[picked!], info = TERRAIN_INFO[ch as keyof typeof TERRAIN_INFO]; const c = r.cities[nearestCity(r.cities as never, picked!)];
    const d = Math.round(Math.hypot((picked! % r.w) - c.x / 2.5, ((picked! / r.w) | 0) - c.y / 2.5) * 10) / 10, tier = TIER_OF[ch], pop = tilePop(ctx, picked!), mine = handAt(picked!);
    const at = picked!, hall = ch === 'h' && !mine ? r.cities.find(x => Math.floor(x.x / 2.5) === at % W && Math.floor(x.y / 2.5) === ((at / W) | 0)) : undefined; /* a town hall tile: the city can be renamed */
    const rows: [string, string][] = [['Tile', `${info?.name ?? ch}`], ['Position', `${picked! % r.w}, ${(picked! / r.w) | 0}`], ['Land price', info?.price ? '$' + lotPrice(ctx, picked!).toLocaleString() : 'not for sale'],
      ['People', pop ? pop.toLocaleString() + (tier !== undefined ? ' · ' + TIER_NAME[TIERS[tier]] : '') : 'nobody'], ['Nearest ' + (c.town ? 'town' : 'city'), `${c.name}, ${d} tiles${c.port ? ', port' : ''}`]];
    return [
      h('div', { class: 'kv', style: 'grid-template-columns:96px 1fr;gap:1px 8px' }, ...rows.flatMap(([k, v]) => [h('span', { class: 'muted' }, k), h('b', null, v)])),
      hall ? h('div', { class: 'col', style: 'gap:4px;background:#fff7d6;padding:6px;border:1px solid #d8c36a' }, h('b', null, '🏛 Town hall of ' + hall.name),
        h('input', { type: 'text', value: hall.name, maxLength: 24, 'data-help': 'Rename the city: type a new name and press Enter.', onchange: (e: Event) => { const v = (e.target as HTMLInputElement).value.trim(); if (!v) return; const hc = hand.find(x => x.name === hall.name); if (hc) hc.name = v; else renames.set(at, v); renderCities(); refreshNow(); } })) : h('span'),
      h('div', { class: 'small muted' }, 'Build here'),
      mine ? h('div', { class: 'col', style: 'gap:4px;background:#fff7d6;padding:6px;border:1px solid #d8c36a' }, h('b', null, '🏛 ' + (mine.town ? 'Town' : 'City') + ' founded here'),
        h('div', { class: 'row' }, h('input', { type: 'text', value: mine.name, maxLength: 24, style: 'flex:1;min-width:0', 'data-help': 'The name of this ' + (mine.town ? 'town' : 'city') + '.', onchange: (e: Event) => { mine.name = (e.target as HTMLInputElement).value.trim() || mine.name; renderCities(); refreshSoon(); } })),
        h('div', { class: 'row' }, h('span', { class: 'muted small' }, 'People'), h('input', { type: 'number', value: Math.round(mine.pop / 100) / 10, style: 'width:90px', 'data-help': 'Population in thousands. It sets how big the ' + (mine.town ? 'town' : 'city') + ' is on the map.', onchange: (e: Event) => { mine.pop = Math.round(Math.min(3000, Math.max(1, Number((e.target as HTMLInputElement).value))) * 1000); renderCities(); refreshSoon(); } }), h('span', { class: 'muted small' }, 'thousand')),
        h('button', { class: 'danger', onclick: () => { hand.splice(hand.indexOf(mine), 1); renderCities(); showTile(); refreshSoon(); } }, 'Remove it'))
      : h('div', { class: 'row', style: 'gap:6px' },
        h('button', { class: 'tool', 'data-help': 'Build a town hall here: a new city grows around it, with downtown, suburbs and, if the sea is near, a port. The first city you found is the metropolis.', onclick: () => foundCity(false) }, '🏛 Town hall (new city)'),
        h('button', { class: 'tool', 'data-help': 'Build a small town here: a village that can grow later.', onclick: () => foundCity(true) }, '🏘 Small town'))
    ]; })();
    tilePanel.replaceChildren(...sel.filter((k): k is HTMLElement => !!k),
      brushRow,
      h('div', { class: 'row small muted', 'data-help': 'Pick a terrain, then drag over the map to draw it. Pick it again (or press the hand) to stop drawing. Cities that are generated later cover painted tiles under them.' }, 'Terrain', armed ? h('button', { class: 'mini', onclick: () => arm(null) }, '✋ stop drawing') : h('span')),
      h('div', { class: 'toolgrid' }, TERRAINS.map(([c2, label, help]) => tool(c2, label, help, () => arm(c2)))),
      h('div', { class: 'small muted', 'data-help': 'Resources can be put on matching land only. Hidden deposits that companies find with R&D are still generated.' }, 'Resources'),
      h('div', { class: 'toolgrid' }, RESOURCES.map(([c2, label, help]) => tool(c2, label, help, () => arm(c2)))),
      paint.size ? h('button', { class: 'mini', 'data-help': 'Forget every painted tile and let the generator decide again.', onclick: () => { paint.clear(); refreshNow(); } }, `Clear ${paint.size.toLocaleString()} painted tiles`) : h('span'));
  }
  function renderCities() {
    citiesBox.replaceChildren(hand.length ? h('table', { class: 'compact' }, h('tbody', null, hand.map((c, i) => h('tr', null,
      h('td', null, h('button', { class: 'mini', title: 'Show on the map', onclick: () => { picked = c.y * W + c.x; draw(); showTile(); } }, c.town ? '🏘' : i === hand.findIndex(x => !x.town) ? '★' : '🏛')),
      h('td', null, h('input', { type: 'text', value: c.name, maxLength: 24, style: 'width:100%;min-width:90px', 'data-help': 'Name of the city or town.', onchange: (e: Event) => { c.name = (e.target as HTMLInputElement).value.trim() || c.name; showTile(); refreshSoon(); } })),
      h('td', null, h('input', { type: 'number', value: Math.round(c.pop / 100) / 10, style: 'width:70px', 'data-help': 'Population in thousands.', onchange: (e: Event) => { c.pop = Math.round(Math.min(3000, Math.max(1, Number((e.target as HTMLInputElement).value))) * 1000); showTile(); refreshSoon(); } })),
      h('td', { class: c.moved ? 'bad small' : 'muted small', title: c.moved ? 'This spot cannot hold a city (sea, mountain, deposit): it was built at ' + c.moved + ' instead.' : '' }, c.moved ? '⚠ ' + c.moved : `${c.x},${c.y}`),
      h('td', null, h('button', { class: 'danger mini', onclick: () => { hand.splice(i, 1); renderCities(); showTile(); refreshSoon(); } }, '✕')))))) : h('div', { class: 'muted small' }, 'No cities placed by hand: all of them are generated. Select a tile and build a town hall to found one.'));
  }
  async function loadHeight(file: File) {
    const img = new Image(), url = URL.createObjectURL(file);
    try { await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('Not an image')); img.src = url; }); } catch (e: any) { toast(e.message, 'err'); return; } finally { URL.revokeObjectURL(url); }
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; g.drawImage(img, 0, 0, W, H); const px = g.getImageData(0, 0, W, H).data;
    const bytes = new Uint8Array(W * H); for (let i = 0; i < bytes.length; i++) bytes[i] = Math.round(px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114);
    let s = ''; for (let i = 0; i < bytes.length; i += 8000) s += String.fromCharCode(...bytes.subarray(i, i + 8000));
    heightB64 = btoa(s); heightName = file.name; renderHeight(); refreshNow();
  }
  function renderHeight() {
    const pick = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: (e: Event) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) loadHeight(f); } }) as HTMLInputElement;
    heightBox.replaceChildren(h('div', { class: 'row' }, h('button', { 'data-help': 'A grey-scale picture sets the land shape: dark = sea, bright = mountains. It is stretched over the whole map. The water and mountain sliders still decide where the sea line and the mountain line fall.', onclick: () => pick.click() }, heightB64 ? 'Load another image…' : 'Load height map…'), pick,
      ...(heightB64 ? [h('span', { class: 'small' }, '🗻 ' + heightName), h('button', { class: 'mini', onclick: () => { heightB64 = null; heightName = ''; renderHeight(); refreshNow(); } }, 'Remove')] : [])));
  }
  const values = (): Record<string, unknown> => {
    const o: Record<string, unknown> = {}; for (const m of PARAMS) { const v = Number(range[m.key].value); if (m.def >= 0 ? Math.abs(v - m.def) > 1e-9 : townsSet) o[m.key] = v; }
    if (heightB64) o.height = heightB64; if (hand.length) o.cities = hand.map(({ moved, ...c }) => (void moved, c)); if (paint.size) o.paint = [...paint]; if (renames.size) o.names = [...renames].map(([i, name]) => ({ x: i % W, y: (i / W) | 0, name })); return o;
  };
  async function preview() {
    if (busy) { timer = window.setTimeout(preview, 300); return; } busy = true;
    try {
      const r = await api.preview({ seed: inputs.seed.value, cityCount: inputs.cityCount.value, citySize: inputs.citySize.value, map: values() }); previewed = true; if (!inputs.seed.value) inputs.seed.value = String(r.seed);
      last = r; cells = r.tiles.split(''); for (const c of hand) { const o = r.cities.find(x => x.name === c.name); const at = o ? Math.round(o.x / 2.5 - 0.5) + ', ' + Math.round(o.y / 2.5 - 0.5) : ''; c.moved = o && Math.hypot(o.x / 2.5 - 0.5 - c.x, o.y / 2.5 - 0.5 - c.y) > 9.5 ? at : undefined; }
      renderCities(); showTile(); draw(); const big = r.cities.filter(c => !c.town);
      status.textContent = `Seed ${r.seed} · ${big.length} cities (${big.filter(c => c.port).length} ports), ${r.cities.length - big.length} towns · metropolis ${big[0]?.name}, ${Math.round((big[0]?.pop ?? 0) / 1000).toLocaleString()}k people`;
    } catch (e: any) { toast(e.message, 'err'); } finally { busy = false; }
  }
  const refreshSoon = () => { if (previewed) { clearTimeout(timer); timer = window.setTimeout(preview, 700); } };
  const refreshNow = () => { clearTimeout(timer); preview(); };
  for (const m of PARAMS) range[m.key].addEventListener('input', () => { syncOut(); refreshSoon(); });
  for (const el of [inputs.seed, inputs.cityCount, inputs.citySize]) el.addEventListener('change', refreshSoon);
  syncOut(); renderHeight(); renderCities(); showTile();

  /* the map: wheel zooms toward the pointer, drag pans, click selects a tile, double click shows everything */
  canvas.addEventListener('wheel', e => { e.preventDefault(); const b = canvas.getBoundingClientRect(), k = canvas.width / b.width, px = (e.clientX - b.left) * k, py = (e.clientY - b.top) * k; const z0 = view.z; view.z *= e.deltaY < 0 ? 1.25 : 0.8; clamp(); const f = view.z / z0; view.x = px - (px - view.x) * f; view.y = py - (py - view.y) * f; draw(); }, { passive: false });
  let drag: { x: number; y: number } | null = null, down: { x: number; y: number } | null = null, drawing = false, lastTile = -1;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); down = { x: e.clientX, y: e.clientY };
    if (armed && e.button === 0 && !e.shiftKey) { drawing = true; lastTile = -1; const i = tileAt(e); if (i >= 0) { stroke(-1, i, armed); lastTile = i; draw(); } return; } /* a tool is in hand: dragging draws */
    drag = { x: e.clientX, y: e.clientY }; /* otherwise (or with the right button / shift) dragging moves the map */
  });
  canvas.addEventListener('pointermove', e => {
    if (drawing && armed) { const i = tileAt(e); hover = i; if (i >= 0 && i !== lastTile) { stroke(lastTile, i, armed); lastTile = i; } draw(); return; }
    if (drag) { const k = canvas.width / canvas.getBoundingClientRect().width; view.x += (e.clientX - drag.x) * k; view.y += (e.clientY - drag.y) * k; drag = { x: e.clientX, y: e.clientY }; draw(); return; }
    const i = tileAt(e); if (armed && i !== hover) { hover = i; draw(); } if (i >= 0 && last) status.textContent = `${i % W}, ${(i / W) | 0} · ${TERRAIN_INFO[cells[i] as keyof typeof TERRAIN_INFO]?.name ?? ''}${armed ? ' · drawing ' + (TERRAIN_INFO[armed as keyof typeof TERRAIN_INFO]?.name ?? '') : ''}`;
  });
  canvas.addEventListener('pointerup', e => {
    if (drawing) { drawing = false; drag = null; showTile(); refreshSoon(); return; }
    const was = drag; drag = null; if (!was || !down || !last || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4 || e.button !== 0) return; const i = tileAt(e); if (i >= 0) { picked = i; draw(); showTile(); } });
  canvas.addEventListener('pointerleave', () => { if (hover >= 0) { hover = -1; draw(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && armed && !(e.target as HTMLElement)?.matches?.('input,textarea,select')) arm(null); });
  canvas.addEventListener('dblclick', () => { view.z = 1; view.x = view.y = 0; draw(); });

  const sec = (title: string, ...kids: (HTMLElement | null)[]) => h('div', { class: 'panel col', style: 'gap:8px;padding:10px;margin:0' }, h('b', null, title), ...kids.filter((k): k is HTMLElement => !!k));
  const row = (label: string, ctl: HTMLElement, help: string) => h('div', { class: 'row', style: 'gap:8px;flex-wrap:nowrap', 'data-help': help }, h('span', { class: 'muted', style: 'width:110px;flex:none' }, label), ctl);
  const el = h('div', { class: 'mapeditor' },
    h('div', { class: 'col', style: 'gap:6px;min-width:0' },
      h('div', { class: 'row' }, h('button', { class: 'primary', 'data-help': 'Generate the map from the settings, the height map and everything you placed or painted.', onclick: refreshNow }, 'Preview map'),
        h('button', { 'data-help': 'Pick another random seed: a completely different map. Painted tiles and cities you placed stay where you put them.', onclick: () => { inputs.seed.value = String(1 + Math.floor(Math.random() * 2 ** 30)); refreshNow(); } }, '🎲 New random seed'),
        h('button', { 'data-help': 'Put every generation slider back to its usual value.', onclick: () => { for (const m of PARAMS) range[m.key].value = String(m.def < 0 ? 8 : m.def); townsSet = false; syncOut(); if (previewed) refreshNow(); } }, 'Reset sliders'),
        h('span', { class: 'grow' }), h('span', { class: 'muted small', 'data-help': 'Mouse wheel zooms toward the pointer, dragging moves the map (with a drawing tool in hand: right button or Shift + drag), double click shows the whole map, a click selects a tile.' }, 'wheel: zoom · drag: move · click: select · tool: drag to draw')),
      canvas, status),
    h('div', { class: 'col', style: 'gap:10px;min-width:0' },
      sec('Selected tile', tilePanel),
      sec('Generation', row('Seed', inputs.seed, 'The map seed. Empty = random; the preview fills it in so the game is created with exactly this map.'), row('Cities', inputs.cityCount, 'How many big cities there are (3 - 16), the ones you found by hand count among them.'),
        row('City size', inputs.citySize, 'How many people live in the cities and towns at the start: the metropolis, cities and towns all scale.'),
        ...PARAMS.map(m => h('div', { class: 'row', style: 'gap:8px;flex-wrap:nowrap', 'data-help': m.hint }, h('span', { class: 'muted', style: 'width:110px;flex:none' }, m.label), range[m.key], out[m.key])), heightBox),
      sec('Cities placed by hand', citiesBox)));
  return { el, values, hasMap: () => previewed };
}
