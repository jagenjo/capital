// Company logos made of layers (shared by the server, which validates them, and the client, which draws and edits them).
import type { Logo, LogoLayer, LogoShape, LogoIcon, LogoFont, LogoFill, LogoBlend } from './types.js';

export const MAX_LAYERS = 10, MAX_TEXT = 12;
export const LOGO_SHAPES: LogoShape[] = ['circle', 'square', 'rounded', 'shield', 'diamond', 'hexagon', 'triangle', 'pentagon', 'octagon', 'ring', 'band', 'half', 'chevron', 'banner'];
export const LOGO_ICONS: LogoIcon[] = ['star', 'bolt', 'leaf', 'gear', 'crown', 'wave', 'drop', 'arrow', 'fire', 'heart', 'anchor', 'mountain', 'tree', 'sun', 'key', 'check', 'cross', 'globe', 'factory', 'coin'];
export const LOGO_FONTS: LogoFont[] = ['sans', 'serif', 'mono', 'script', 'slab', 'condensed'];
export const LOGO_BLENDS: LogoBlend[] = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity'];
export const FILL_TYPES: LogoFill['type'][] = ['none', 'flat', 'linear', 'radial'];

let seq = 0;
export const layerId = () => 'L' + Date.now().toString(36).slice(-4) + (++seq).toString(36);
const flat = (c: string, c2 = '#1b1b18'): LogoFill => ({ type: 'flat', c1: c, c2, angle: 90 });
const NO_SHADOW = { on: false, dx: 2, dy: 3, blur: 2, c: '#000000', a: 0.5 };
/** A new layer of a kind, with sensible defaults. */
export function newLayer(kind: LogoLayer['kind'], o: Partial<LogoLayer> = {}): LogoLayer {
  const base: LogoLayer = { id: layerId(), kind, x: 0, y: 0, rot: 0, sx: 1, sy: 1, skew: 0, opacity: 1, fill: flat('#2c3f66'), stroke: { w: 0, c: '#1b1b18' }, shadow: { ...NO_SHADOW }, clip: '' };
  if (kind === 'shape') Object.assign(base, { shape: 'circle', stroke: { w: 3, c: '#1b1b18' } });
  if (kind === 'text') Object.assign(base, { text: 'ABC', font: 'sans', fill: flat('#ffffff') });
  if (kind === 'icon') Object.assign(base, { icon: 'star', sx: 0.6, sy: 0.6, fill: flat('#ffffff') });
  return { ...base, ...o, fill: { ...base.fill, ...o.fill }, stroke: { ...base.stroke, ...o.stroke }, shadow: { ...base.shadow, ...o.shadow } };
}
export const initials = (name: string) => name.split(/\s+/).filter(w => w && !/^(inc|ltd|co|corp|the|and|&)\.?$/i.test(w)).map(w => w[0]).join('').slice(0, 3).toUpperCase() || name.slice(0, 2).toUpperCase();
/** The plain badge of a company without a designed logo: a disc in its colour with its initials. */
export const defaultLogo = (c: { name: string; color: string }): Logo => ({ layers: [
  newLayer('shape', { id: 'base', shape: 'circle', fill: flat(c.color) }),
  newLayer('text', { id: 'name', text: initials(c.name), sx: initials(c.name).length >= 3 ? 0.75 : 1, sy: initials(c.name).length >= 3 ? 0.75 : 1 }),
] });

/** The layers of a logo (logos of the first designer are converted). */
export function toLayers(l: Logo): LogoLayer[] {
  if (l.layers) return l.layers;
  const out: LogoLayer[] = []; const shape = (LOGO_SHAPES.includes(l.shape as LogoShape) ? l.shape : 'circle') as LogoShape; const bg = l.bg ?? '#2c3f66', fg = l.fg ?? '#ffffff';
  const g = l.grad && l.grad !== 'none' ? l.grad : null;
  out.push(newLayer('shape', { id: 'base', shape, fill: g ? { type: g === 'radial' ? 'radial' : 'linear', c1: bg, c2: l.bg2 ?? '#1b1b18', angle: g === 'horizontal' ? 0 : g === 'diagonal' ? 45 : 90 } : flat(bg) }));
  if (l.stripe) { const a = (l.stripeAngle ?? 0) * Math.PI / 180, off = l.stripeOff ?? 0;
    out.push(newLayer('shape', { id: 'stripe', shape: 'band', rot: l.stripeAngle ?? 0, x: -Math.sin(a) * off, y: Math.cos(a) * off, sx: 2.2, sy: (l.stripeW ?? 20) / 20, fill: flat(l.stripeCol ?? '#ffffff'), stroke: { w: 0, c: '#000000' }, clip: 'base' })); }
  if (l.ring) out.push(newLayer('shape', { id: 'ring', shape, sx: 0.84, sy: 0.84, fill: { ...flat(fg), type: 'none' }, stroke: { w: 3, c: fg }, opacity: 0.85 }));
  if (l.symbol) out.push(newLayer('icon', { id: 'icon', icon: l.symbol, sx: 0.62, sy: 0.62, fill: flat(fg), opacity: l.text ? 0.3 : 1 }));
  if (l.text) { const k = l.text.length >= 3 ? 0.75 : l.text.length === 2 ? 0.95 : 1.25;
    out.push(newLayer('text', { id: 'text', text: l.text, font: l.font ?? 'sans', sx: k, sy: k, skew: l.skew ?? 0, fill: flat(fg), stroke: { w: l.textStroke ?? 0, c: l.textStrokeCol ?? '#1b1b18' } })); }
  return out;
}

const col = (x: unknown, d: string) => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : d;
const num = (v: unknown, lo: number, hi: number, d: number, dec = 0) => { const n = +(v as number); if (!Number.isFinite(n)) return d; const k = 10 ** dec; return Math.round(Math.max(lo, Math.min(hi, n)) * k) / k; };
/** A logo as the client sent it, cleaned up: at most 10 layers, known kinds and parts, numbers in range, clips only to shape layers below. Null if unusable. */
export function validLogo(raw: Logo): Logo | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = Array.isArray(raw.layers) ? raw.layers : toLayers(raw);
  const out: LogoLayer[] = []; const ids = new Set<string>();
  for (const r of src.slice(0, MAX_LAYERS) as Partial<LogoLayer>[]) {
    if (!r || !['shape', 'text', 'icon'].includes(r.kind as string)) continue;
    let id = String(r.id ?? '').replace(/[^\w-]/g, '').slice(0, 16) || layerId(); while (ids.has(id)) id = layerId();
    const f = (r.fill ?? {}) as Partial<LogoFill>, st = (r.stroke ?? {}) as Partial<LogoLayer['stroke']>, sh = (r.shadow ?? {}) as Partial<LogoLayer['shadow']>;
    const L: LogoLayer = { id, kind: r.kind!, x: num(r.x, -60, 60, 0, 1), y: num(r.y, -60, 60, 0, 1), rot: num(r.rot, -180, 180, 0), sx: num(r.sx, 0.05, 3, 1, 2), sy: num(r.sy, 0.05, 3, 1, 2), skew: num(r.skew, -45, 45, 0), opacity: num(r.opacity, 0, 1, 1, 2),
      fill: { type: FILL_TYPES.includes(f.type as LogoFill['type']) ? f.type! : 'flat', c1: col(f.c1, '#2c3f66'), c2: col(f.c2, '#1b1b18'), angle: num(f.angle, 0, 359, 90) },
      stroke: { w: num(st.w, 0, 12, 0, 1), c: col(st.c, '#1b1b18') },
      shadow: { on: !!sh.on, dx: num(sh.dx, -12, 12, 2, 1), dy: num(sh.dy, -12, 12, 3, 1), blur: num(sh.blur, 0, 10, 2, 1), c: col(sh.c, '#000000'), a: num(sh.a, 0, 1, 0.5, 2) },
      clip: '' };
    if (r.hidden) L.hidden = true;
    if (r.blend && r.blend !== 'normal' && LOGO_BLENDS.includes(r.blend)) L.blend = r.blend;
    if (r.name) L.name = String(r.name).slice(0, 24);
    if (L.kind === 'shape') L.shape = LOGO_SHAPES.includes(r.shape as LogoShape) ? r.shape : 'circle';
    if (L.kind === 'icon') L.icon = LOGO_ICONS.includes(r.icon as LogoIcon) ? r.icon : 'star';
    if (L.kind === 'text') { L.text = String(r.text ?? '').replace(/[\u0000-\u001f<>]/g, '').slice(0, MAX_TEXT); L.font = LOGO_FONTS.includes(r.font as LogoFont) ? r.font : 'sans'; }
    const target = out.find(o => o.id === r.clip); if (target && target.kind === 'shape') L.clip = target.id; // only a shape layer below
    ids.add(id); out.push(L);
  }
  return out.length ? { layers: out } : null;
}
