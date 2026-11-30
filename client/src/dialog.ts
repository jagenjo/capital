// Questions inside the game: a panel in the game's own style instead of the browser's confirm() / prompt() boxes.
// `ask` resolves to true (the main button) or false (Cancel, Escape, a click outside); `askText` to what was typed, or null.
import { h, cash } from './util.js';
import { tr } from './i18n.js';

export interface AskOpts {
  title: string;
  text?: string;                                  // paragraphs, separated by a blank line (\n\n)
  rows?: [string, string | Node][];               // facts shown as a small table (price, delay...)
  warn?: string;                                  // a red warning line
  ok?: string; cancel?: string;                   // button labels
  danger?: boolean;                               // the main button is dangerous (red)
  disabled?: boolean;                             // the main button cannot be pressed (e.g. not enough cash)
}
let current: { close: (v: unknown) => void } | null = null;

function open<T>(build: (done: (v: T) => void) => { body: (Node | null)[]; focus?: HTMLElement; confirm?: () => void }, cancelValue: T): Promise<T> {
  current?.close(cancelValue);
  return new Promise<T>(resolve => {
    let ov: HTMLElement; const finish = (v: T) => { document.removeEventListener('keydown', key, true); ov.remove(); if (current?.close === close) current = null; resolve(v); }; const close = (v: unknown) => finish(v as T);
    const parts = build(finish);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); finish(cancelValue); } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && parts.confirm) { e.preventDefault(); parts.confirm(); } };
    ov = h('div', { class: 'modal dlgmodal', onclick: (e: Event) => { if (e.target === ov) finish(cancelValue); } }, h('div', { class: 'panel col dlg' }, ...parts.body.filter((x): x is Node => !!x)));
    document.body.append(ov); document.addEventListener('keydown', key, true); current = { close }; setTimeout(() => parts.focus?.focus(), 0);
  });
}

/** A yes / no question. */
export function ask(o: AskOpts): Promise<boolean> {
  return open<boolean>(done => {
    const okBtn = h('button', { class: o.danger ? 'danger' : 'primary', disabled: !!o.disabled, onclick: () => done(true) }, tr(o.ok ?? 'OK')) as HTMLButtonElement;
    return { focus: o.danger ? undefined : okBtn, confirm: () => { if (!o.disabled) done(true); }, body: [
      h('div', { class: 'deptname' }, tr(o.title)),
      ...(o.text ? tr(o.text).split('\n\n').map(t => h('div', null, t)) : []),
      o.rows?.length ? h('div', { class: 'dlgrows' }, o.rows.flatMap(([k, v]) => [h('span', { class: 'muted' }, tr(k)), h('b', null, typeof v === 'string' ? tr(v) : v)])) : null,
      o.warn ? h('div', { class: 'dlgwarn' }, '⚠ ' + tr(o.warn)) : null,
      h('div', { class: 'dlgbtns' }, h('button', { onclick: () => done(false) }, tr(o.cancel ?? 'Cancel')), okBtn)] };
  }, false);
}

export interface AskTextOpts { money?: boolean; title: string; label?: string; text?: string; value?: string; ok?: string; number?: boolean; min?: number; max?: number; step?: number; maxlength?: number }
/** Asks for a line of text (or a number). */
export function askText(o: AskTextOpts): Promise<string | null> {
  return open<string | null>(done => {
    const inp = (o.money ? cash : <T,>(x: T) => x)(h('input', { type: o.number ? 'number' : 'text', value: o.value ?? '', style: 'width:100%;box-sizing:border-box', ...(o.number ? { min: o.min, max: o.max, step: o.step ?? 1 } : { maxlength: o.maxlength ?? 60 }) }) as HTMLInputElement);
    const go = () => { const v = inp.value.trim(); done(v === '' ? null : v); };
    return { focus: inp, confirm: go, body: [
      h('div', { class: 'deptname' }, tr(o.title)), ...(o.text ? [h('div', null, tr(o.text))] : []),
      h('label', { class: 'col', style: 'gap:4px' }, o.label ? h('span', { class: 'muted' }, tr(o.label)) : null, inp),
      h('div', { class: 'dlgbtns' }, h('button', { onclick: () => done(null) }, tr('Cancel')), h('button', { class: 'primary', onclick: go }, tr(o.ok ?? 'OK')))] };
  }, null);
}
