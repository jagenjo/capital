// The transform gizmo of the logo designer: a box around the selected layer, drawn over the big preview.
// Drag inside the box to move the layer, a corner to resize it (keeping proportions if asked), a side square to stretch it (about its centre), the round handle to rotate it (Shift: 15° steps).
import type { LogoLayer } from '../../shared/types.js';
import { ICON, SHAPE, FONT } from './logo.js';
import { S } from './state.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag: string, attrs: Record<string, string | number>): SVGElement => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); return e; };
type Box = { x: number; y: number; w: number; h: number };

/** The untransformed bounding box of a layer's drawing (measured once per shape / icon / text and font). */
const boxCache = new Map<string, Box>(); let meter: SVGSVGElement | null = null;
function localBox(l: LogoLayer): Box {
  const key = l.kind + '|' + (l.kind === 'text' ? l.font + '|' + l.text : l.kind === 'icon' ? l.icon : l.shape);
  const hit = boxCache.get(key); if (hit) return hit;
  if (!meter) { meter = el('svg', { width: 100, height: 100, viewBox: '0 0 100 100' }) as SVGSVGElement; meter.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden'; document.body.appendChild(meter); }
  let e: SVGGraphicsElement;
  if (l.kind === 'text') { const f = FONT[l.font ?? 'sans']; e = el('text', { x: 50, y: 52, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': f.family, 'font-weight': f.weight, 'font-size': 40 }) as SVGGraphicsElement; e.textContent = l.text || ' '; }
  else e = el('path', { d: l.kind === 'icon' ? ICON[l.icon ?? 'star'] : SHAPE[l.shape ?? 'circle'] }) as SVGGraphicsElement;
  meter.appendChild(e); const r = e.getBBox(); e.remove();
  const b = r.width > 0.5 ? { x: r.x, y: r.y, w: r.width, h: r.height } : { x: 40, y: 40, w: 20, h: 20 };
  boxCache.set(key, b); return b;
}

/** Where a point of the layer's own box ends up on the logo (the same maths as layerTransform). */
function toWorld(l: Pick<LogoLayer, 'x' | 'y' | 'rot' | 'sx' | 'sy' | 'skew'>, px: number, py: number) {
  const t = Math.tan(-l.skew * Math.PI / 180), r = l.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  let u = (px - 50) * l.sx; const v = (py - 50) * l.sy; u += t * v;
  return { x: u * c - v * s + 50 + l.x, y: u * s + v * c + 50 + l.y };
}
/** A logo point in the layer's frame, before its scale (inverse of toWorld without the scale). */
function toFrame(l: Pick<LogoLayer, 'x' | 'y' | 'rot' | 'skew'>, X: number, Y: number) {
  const t = Math.tan(-l.skew * Math.PI / 180), r = l.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  const dx = X - 50 - l.x, dy = Y - 50 - l.y; let u = dx * c + dy * s; const v = -dx * s + dy * c; u -= t * v; return { u, v };
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r2 = (v: number) => Math.round(v * 100) / 100;

export interface Gizmo { el: SVGSVGElement; update(): void; beginMove(e: PointerEvent): void }
export function makeGizmo(size: number, get: () => LogoLayer | undefined, o: { change(): void; done(): void; keepRatio(): boolean }): Gizmo {
  const svg = el('svg', { viewBox: '0 0 100 100', width: size, height: size, class: 'gizmo' }) as SVGSVGElement;
  svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none';
  const k = 100 / size; // logo units per screen pixel
  const toLogo = (e: PointerEvent, inv: DOMMatrix) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(inv); return { x: p.x, y: p.y }; };

  type Mode = { kind: 'move' } | { kind: 'rot' } | { kind: 'scale'; hx: number; hy: number };
  function begin(mode: Mode, e: PointerEvent) {
    const l = get(); if (!l) return; e.preventDefault(); e.stopPropagation();
    const ctm = svg.getScreenCTM(); if (!ctm) return; const inv = ctm.inverse(); // fixed for the whole drag: the panel may be redrawn meanwhile
    const L0 = { x: l.x, y: l.y, rot: l.rot, sx: l.sx, sy: l.sy, skew: l.skew }; const P0 = toLogo(e, inv); const b = localBox(l);
    S.hold = true;
    const move = (ev: PointerEvent) => {
      const P = toLogo(ev, inv);
      if (mode.kind === 'move') {
        let x = L0.x + P.x - P0.x, y = L0.y + P.y - P0.y; if (Math.abs(x) < 1.5) x = 0; if (Math.abs(y) < 1.5) y = 0; // snaps to the centre
        l.x = clamp(Math.round(x * 2) / 2, -60, 60); l.y = clamp(Math.round(y * 2) / 2, -60, 60);
      } else if (mode.kind === 'rot') {
        const C = { x: 50 + L0.x, y: 50 + L0.y }; const a0 = Math.atan2(P0.y - C.y, P0.x - C.x), a = Math.atan2(P.y - C.y, P.x - C.x);
        let r = L0.rot + (a - a0) * 180 / Math.PI; r = ((r + 180) % 360 + 360) % 360 - 180; l.rot = ev.shiftKey ? Math.round(r / 15) * 15 : Math.round(r);
      } else {
        const q = toFrame(L0, P.x, P.y); const ox = (mode.hx < 0 ? b.x : b.x + b.w) - 50, oy = (mode.hy < 0 ? b.y : b.y + b.h) - 50;
        let sx = mode.hx && Math.abs(ox) > 0.5 ? q.u / ox : L0.sx, sy = mode.hy && Math.abs(oy) > 0.5 ? q.v / oy : L0.sy;
        if (mode.hx && mode.hy && o.keepRatio()) { const f = (sx / L0.sx + sy / L0.sy) / 2; sx = L0.sx * f; sy = L0.sy * f; }
        l.sx = r2(clamp(sx, 0.05, 3)); l.sy = r2(clamp(sy, 0.05, 3));
      }
      if (svg.isConnected) { update(); o.change(); } else S.render(); // the screen was rebuilt under the drag: draw the new one
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); S.hold = false; o.done(); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }

  function update() {
    svg.replaceChildren(); const l = get(); if (!l) return; const b = localBox(l);
    const W = (px: number, py: number) => toWorld(l, px, py);
    const cs = [W(b.x, b.y), W(b.x + b.w, b.y), W(b.x + b.w, b.y + b.h), W(b.x, b.y + b.h)];
    const frame = el('polygon', { points: cs.map(p => p.x + ',' + p.y).join(' '), fill: 'rgba(0,0,0,0)', stroke: '#2c3f66', 'stroke-width': 1.2 * k, 'stroke-dasharray': `${4 * k} ${3 * k}`, style: 'pointer-events:all;cursor:move' });
    frame.addEventListener('pointerdown', e => begin({ kind: 'move' }, e as PointerEvent)); svg.appendChild(frame);
    // rotation handle: out of the middle of the top edge
    const top = W(b.x + b.w / 2, b.y), mid = W(b.x + b.w / 2, b.y + b.h / 2); let dx = top.x - mid.x, dy = top.y - mid.y; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
    const rh = { x: top.x + dx * 20 * k, y: top.y + dy * 20 * k };
    svg.appendChild(el('line', { x1: top.x, y1: top.y, x2: rh.x, y2: rh.y, stroke: '#2c3f66', 'stroke-width': 1.2 * k }));
    const rot = el('circle', { cx: rh.x, cy: rh.y, r: 5.5 * k, fill: '#ffb000', stroke: '#1b1b18', 'stroke-width': 1.2 * k, style: 'pointer-events:all;cursor:grab' });
    const tt = el('title', {}); tt.textContent = 'Drag to rotate (Shift: 15° steps)'; rot.appendChild(tt);
    rot.addEventListener('pointerdown', e => begin({ kind: 'rot' }, e as PointerEvent)); svg.appendChild(rot);
    // resize handles: corners and the middle of each side
    for (const [hx, hy] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as [number, number][]) {
      const p = W(hx < 0 ? b.x : hx > 0 ? b.x + b.w : b.x + b.w / 2, hy < 0 ? b.y : hy > 0 ? b.y + b.h : b.y + b.h / 2); const s = (hx && hy ? 9 : 7) * k;
      const cur = hx && hy ? (hx * hy > 0 ? 'nwse-resize' : 'nesw-resize') : hx ? 'ew-resize' : 'ns-resize';
      const hd = el('rect', { x: p.x - s / 2, y: p.y - s / 2, width: s, height: s, fill: '#ffffff', stroke: '#2c3f66', 'stroke-width': 1.2 * k, style: `pointer-events:all;cursor:${cur}` });
      hd.addEventListener('pointerdown', e => begin({ kind: 'scale', hx, hy }, e as PointerEvent)); svg.appendChild(hd);
    }
  }
  update();
  return { el: svg, update, beginMove: e => begin({ kind: 'move' }, e) };
}
