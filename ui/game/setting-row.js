// Builds one settings row for the game screen: a switch, a number with its unit, a text box, or a choice of words. Each change goes through ctx.setSetting(key, value).
// A row is { key, label, hint?, unit?, type ('sw' | 'num' | 'txt' | 'seg'), value (the stored value), default, choices? ([[stored value, words]] for 'seg') }.
import { h } from '../kit/dom.js';
import { segmented, toggle } from '../kit/controls.js';

// A choice row's pairs: [stored value, words]; a plain list of words stands for itself.
const pairsOf = row => (Array.isArray(row.choices) ? row.choices : (row.options ?? []).map(o => (Array.isArray(o) ? o : [o, o])));

/** Builds the row; the label and hint sit on the left, the control on the right. */
export function buildSettingRow(row = {}, ctx = {}) {
  const set = value => ctx.setSetting?.(row.key, value);
  const name = row.label ?? row.key;
  const label = h('span', { class: 'grow-label' }, h('b', null, name), row.hint ? h('small', null, row.hint) : null);
  let control;
  if (row.type === 'sw') {
    control = toggle({ checked: row.value === true, label: name, onChange: on => set(on) });
  } else if (row.type === 'num') {
    const input = h('input', {
      type: 'number', class: 'gnum', 'aria-label': name, value: row.value === null || row.value === undefined ? '' : String(row.value),
      placeholder: row.default === null || row.default === undefined ? '' : String(row.default),
      onChange: event => { const n = Number(event.target?.value); if (event.target?.value !== '' && Number.isFinite(n)) set(n); },
    });
    control = h('span', { class: 'gnum-wrap' }, input, row.unit ? h('small', null, row.unit) : null);
  } else if (row.type === 'txt') {
    control = h('textarea', { class: 'gtxt', 'aria-label': name, rows: '2', onChange: event => set(String(event.target?.value ?? '')) }, String(row.value ?? ''));
  } else {
    control = segmented({ items: pairsOf(row), value: row.value, label: name, className: 'gseg', onChange: next => set(next) });
  }
  return h('div', { class: 'grow', dataset: { key: row.key ?? '', type: row.type ?? '' } }, label, control);
}
