// Company logos: a stack of layers (shapes, texts, icons) drawn as SVG on a 100x100 box. Companies without one get a plain badge in their colour.
import type { Logo, LogoLayer, LogoShape, LogoIcon, LogoFont } from '../../shared/types.js';
import { defaultLogo, toLayers } from '../../shared/logo.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag: string, attrs: Record<string, string | number>): SVGElement => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v !== '') e.setAttribute(k, String(v)); return e; };
const poly = (n: number, r: number, rot = -90) => 'M' + Array.from({ length: n }, (_, i) => { const a = (rot + i * 360 / n) * Math.PI / 180; return (50 + r * Math.cos(a)).toFixed(1) + ' ' + (50 + r * Math.sin(a)).toFixed(1); }).join(' L') + ' Z';
const circ = (cx: number, cy: number, r: number, ccw = false) => `M${cx} ${cy - r} A${r} ${r} 0 1 ${ccw ? 0 : 1} ${ccw ? cx + 0.01 : cx - 0.01} ${cy - r} Z`; // a hole is drawn counter-clockwise
const ell = (cx: number, cy: number, rx: number, ry: number, ccw = false) => `M${cx} ${cy - ry} A${rx} ${ry} 0 1 ${ccw ? 0 : 1} ${ccw ? cx + 0.01 : cx - 0.01} ${cy - ry} Z`;

/** Outlines of the shapes on the 100x100 box. */
export const SHAPE: Record<LogoShape, string> = {
  circle: circ(50, 50, 46),
  square: 'M4 4 H96 V96 H4 Z',
  rounded: 'M22 4 H78 Q96 4 96 22 V78 Q96 96 78 96 H22 Q4 96 4 78 V22 Q4 4 22 4 Z',
  shield: 'M50 3 L94 16 V48 Q94 80 50 97 Q6 80 6 48 V16 Z',
  diamond: 'M50 2 L98 50 L50 98 L2 50 Z',
  hexagon: 'M50 3 L91 26.5 V73.5 L50 97 L9 73.5 V26.5 Z',
  triangle: 'M50 6 L96 90 H4 Z',
  pentagon: poly(5, 48),
  octagon: poly(8, 48, -112.5),
  ring: circ(50, 50, 46) + ' ' + circ(50, 50, 32, true),
  band: 'M0 40 H100 V60 H0 Z',
  half: 'M4 62 A46 46 0 0 1 96 62 Z',
  chevron: 'M6 52 L50 24 L94 52 V76 L50 48 L6 76 Z',
  banner: 'M2 34 H98 L86 50 L98 66 H2 L14 50 Z',
};
const sunRays = Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, b = 0.22; const p = (r: number, t: number) => (50 + r * Math.cos(t)).toFixed(1) + ' ' + (50 + r * Math.sin(t)).toFixed(1); return `M${p(30, a - b)} L${p(47, a)} L${p(30, a + b)} Z`; }).join(' ');
/** Icons on the 100x100 box (filled). */
export const ICON: Record<LogoIcon, string> = {
  star: 'M50 6 L62 37 L95 38 L69 59 L78 92 L50 73 L22 92 L31 59 L5 38 L38 37 Z',
  bolt: 'M60 4 L18 56 H46 L36 96 L82 38 H54 Z',
  leaf: 'M16 86 Q14 22 88 12 Q86 82 22 88 Q46 58 66 34 Q40 56 16 86 Z',
  gear: 'M44 6 H56 L58 19 L69 23 L79 15 L87 23 L79 33 L83 44 L96 46 V58 L83 60 L79 70 L87 80 L79 88 L69 80 L58 84 L56 96 H44 L42 84 L31 80 L21 88 L13 80 L21 70 L17 60 L4 58 V46 L17 44 L21 33 L13 23 L21 15 L31 23 L42 19 Z ' + circ(50, 52, 16, true),
  crown: 'M8 78 L14 26 L34 50 L50 16 L66 50 L86 26 L92 78 Z M8 84 H92 V94 H8 Z',
  wave: 'M2 58 Q18 38 34 58 T66 58 T98 58 V76 Q82 56 66 76 T34 76 T2 76 Z M2 30 Q18 10 34 30 T66 30 T98 30 V46 Q82 26 66 46 T34 46 T2 46 Z',
  drop: 'M50 4 Q86 50 80 66 A30 30 0 1 1 20 66 Q14 50 50 4 Z',
  arrow: 'M50 4 L92 46 H66 V96 H34 V46 H8 Z',
  fire: 'M50 4 Q62 28 74 38 Q92 56 82 78 Q72 96 50 96 Q28 96 18 78 Q10 58 28 42 Q30 58 42 60 Q32 32 50 4 Z',
  heart: 'M50 90 L12 52 Q0 38 10 22 Q24 6 40 16 Q46 20 50 28 Q54 20 60 16 Q76 6 90 22 Q100 38 88 52 Z',
  anchor: circ(50, 15, 10) + ' ' + circ(50, 15, 5, true) + ' M46 25 H54 V82 Q70 80 77 63 L69 60 H91 V80 L84 71 Q72 93 50 95 Q28 93 16 71 L9 80 V60 H31 L23 63 Q30 80 46 82 Z M30 34 H70 V42 H30 Z',
  mountain: 'M2 88 L36 26 L52 54 L64 38 L98 88 Z',
  tree: 'M50 4 L80 42 H66 L88 70 H56 V96 H44 V70 H12 L34 42 H20 Z',
  sun: circ(50, 50, 24) + ' ' + sunRays,
  key: circ(28, 50, 20) + ' ' + circ(28, 50, 9, true) + ' M46 45 H96 V55 H88 V68 H79 V55 H71 V64 H62 V55 H46 Z',
  check: 'M8 52 L23 37 L42 56 L78 18 L93 33 L42 84 Z',
  cross: 'M37 6 H63 V37 H94 V63 H63 V94 H37 V63 H6 V37 H37 Z',
  globe: circ(50, 50, 45) + ' ' + circ(50, 50, 39, true) + ' ' + ell(50, 50, 20, 45) + ' ' + ell(50, 50, 13, 39, true) + ' M6 47 H94 V53 H6 Z M14 28 H86 V32 H14 Z M14 68 H86 V72 H14 Z',
  factory: 'M4 94 V50 L28 36 V50 L52 36 V50 L72 36 V12 H88 V94 Z',
  coin: circ(50, 50, 45) + ' ' + circ(50, 50, 37, true) + ' ' + circ(50, 50, 30),
};
/** Font of a text layer: CSS family and weight. */
export const FONT: Record<LogoFont, { family: string; weight: number; label: string }> = {
  sans: { family: 'Arial Black, Arial, sans-serif', weight: 900, label: 'Sans' },
  serif: { family: 'Georgia, Times New Roman, serif', weight: 700, label: 'Serif' },
  mono: { family: 'Courier New, monospace', weight: 700, label: 'Mono' },
  script: { family: 'Brush Script MT, Segoe Script, cursive', weight: 400, label: 'Script' },
  slab: { family: 'Rockwell, Roboto Slab, Courier New, serif', weight: 800, label: 'Slab' },
  condensed: { family: 'Impact, Arial Narrow, sans-serif', weight: 400, label: 'Condensed' },
};
export const layerTransform = (l: LogoLayer) => `translate(${50 + l.x} ${50 + l.y}) rotate(${l.rot}) skewX(${-l.skew}) scale(${l.sx} ${l.sy}) translate(-50 -50)`;

let uid = 0;
/** The drawable element of a layer, in its own (untransformed) box. */
function body(l: LogoLayer, fill: string): SVGElement {
  const sw = l.stroke.w > 0 ? l.stroke.w / Math.max(0.05, (Math.abs(l.sx) + Math.abs(l.sy)) / 2) : 0; // the stroke keeps its width whatever the scale
  const paint = { fill, stroke: sw ? l.stroke.c : 'none', 'stroke-width': sw ? +sw.toFixed(2) : '', 'stroke-linejoin': 'round', 'paint-order': 'stroke' };
  if (l.kind === 'text') { const f = FONT[l.font ?? 'sans']; const t = el('text', { x: 50, y: 52, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': f.family, 'font-weight': f.weight, 'font-size': 40, ...paint }); t.textContent = l.text ?? ''; return t; }
  return el('path', { d: l.kind === 'icon' ? ICON[l.icon ?? 'star'] : SHAPE[l.shape ?? 'circle'], ...paint });
}
/** A company logo as an SVG element of `size` pixels. `only` draws just that layer (thumbnails in the editor). */
export function logoEl(c: { name: string; color: string; logo?: Logo }, size = 32, title = true, only?: LogoLayer): SVGSVGElement {
  const layers = only ? [{ ...only, clip: '', hidden: false }] : toLayers(c.logo ?? defaultLogo(c)); const id = 'lg' + (++uid);
  const svg = el('svg', { viewBox: '0 0 100 100', width: size, height: size, class: 'clogo', overflow: 'visible' }) as SVGSVGElement;
  svg.style.flex = 'none'; svg.style.verticalAlign = 'middle'; svg.style.isolation = 'isolate'; // blend modes mix only inside the logo
  if (title) { const t = el('title', {}); t.textContent = c.name; svg.appendChild(t); }
  const defs = el('defs', {}); svg.appendChild(defs);
  layers.forEach((l, i) => {
    if (l.hidden) return; // a hidden shape can still clip other layers
    const k = id + '_' + i; let fill = 'none';
    if (l.fill.type === 'flat') fill = l.fill.c1;
    else if (l.fill.type !== 'none') {
      const a = l.fill.angle * Math.PI / 180, dx = Math.cos(a) / 2, dy = Math.sin(a) / 2;
      const g = l.fill.type === 'radial' ? el('radialGradient', { id: k + 'g', cx: 0.4, cy: 0.35, r: 0.75 }) : el('linearGradient', { id: k + 'g', x1: +(0.5 - dx).toFixed(3), y1: +(0.5 - dy).toFixed(3), x2: +(0.5 + dx).toFixed(3), y2: +(0.5 + dy).toFixed(3) });
      g.appendChild(el('stop', { offset: '0%', 'stop-color': l.fill.c1 })); g.appendChild(el('stop', { offset: '100%', 'stop-color': l.fill.c2 })); defs.appendChild(g); fill = `url(#${k}g)`;
    }
    const outer = el('g', { opacity: l.opacity < 1 ? l.opacity : '', 'data-layer': l.id, style: l.blend && l.blend !== 'normal' ? 'mix-blend-mode:' + l.blend : '' });
    const clipTo = l.clip ? layers.findIndex(o => o.id === l.clip) : -1;
    if (clipTo >= 0 && clipTo < i) { const t = layers[clipTo]; const cp = el('clipPath', { id: k + 'c' }); cp.appendChild(el('path', { d: SHAPE[t.shape ?? 'circle'], transform: layerTransform(t) })); defs.appendChild(cp); outer.setAttribute('clip-path', `url(#${k}c)`); }
    const inner = el('g', { transform: layerTransform(l) });
    if (l.shadow.on) { // cast in the logo's frame: it falls the same way however the layer is turned
      const f = el('filter', { id: k + 's', x: -1, y: -1, width: 3, height: 3 }); f.appendChild(el('feDropShadow', { dx: l.shadow.dx, dy: l.shadow.dy, stdDeviation: l.shadow.blur, 'flood-color': l.shadow.c, 'flood-opacity': l.shadow.a })); defs.appendChild(f);
      const sh = el('g', { filter: `url(#${k}s)` }); sh.appendChild(inner); outer.appendChild(sh);
    } else outer.appendChild(inner);
    inner.appendChild(body(l, fill)); svg.appendChild(outer);
  });
  return svg;
}
