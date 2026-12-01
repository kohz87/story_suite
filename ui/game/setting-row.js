// Builds one settings row for the game screen: a switch, a number with its unit, a text box, or a choice of words. Each change goes through ctx.setSetting(key, value).
// A row is { key, label, hint?, unit?, type ('sw' | 'num' | 'txt' | 'seg'), value (the stored value), default, choices? ([[value, words]] for 'seg'), bare? (no label drawn), rows? (a text box's height) }.
import { h } from '../kit/dom.js';
import { segmented, toggle } from '../kit/controls.js';

// A choice row's pairs: [value, words]; a plain list of words stands for itself.
const pairsOf = row => (Array.isArray(row.choices) ? row.choices : (row.options ?? []).map(o => (Array.isArray(o) ? o : [o, o])));

/** Builds the row; the label and hint sit on the left, the control on the right (a text box sits under its label). */
export function buildSettingRow(row = {}, ctx = {}) {
  // (the row remembers what was just written: a Reset pressed before the held redraw must still see the change)
  const set = value => { row.value = value; return ctx.setSetting?.(row.key, value); };
  const name = row.label ?? row.key;
  const label = row.bare ? null : h('span', { class: 'grow-label' }, h('b', null, name), row.hint ? h('small', null, row.hint) : null);
  let control;
  if (row.type === 'sw') {
    control = toggle({ checked: row.value === true, label: name, className: 'gsw', onChange: on => set(on) });
  } else if (row.type === 'num') {
    const shown = row.value === null || row.value === undefined ? '' : String(row.value);
    const input = h('input', {
      type: 'text', inputmode: 'numeric', class: 'gnum', 'aria-label': name, value: shown, size: String(Math.max(2, shown.length)),
      placeholder: row.default === null || row.default === undefined ? '' : String(row.default),
      onChange: event => { const raw = String(event.target?.value ?? '').trim(); const n = Number(raw); if (raw !== '' && Number.isFinite(n)) set(n); },
    });
    control = h('label', { class: row.unit === '%' ? 'gpill-in gpercent' : 'gpill-in' }, input, row.unit ? h('span', null, row.unit) : null);
  } else if (row.type === 'txt') {
    control = h('textarea', { class: 'gtxt', 'aria-label': name, rows: String(row.rows ?? 2), onChange: event => set(String(event.target?.value ?? '')) }, String(row.value ?? ''));
  } else {
    control = segmented({ items: pairsOf(row), value: row.value, label: name, className: 'gseg', onChange: next => set(next) });
  }
  return h('div', { class: ['grow', row.type === 'txt' || row.bare ? 'gstack' : null].filter(Boolean).join(' '), dataset: { key: row.key ?? '', type: row.type ?? '' } }, label, control);
}
