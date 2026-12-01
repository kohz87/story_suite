// "The play card shows": one list of the card's fields in the reader's order, each with its switch and a grip to drag it; their own fields have Edit; the
// last row adds one. Each own field's narrator line is a prompt block, shown under the field's Edit form; a dot marks a field whose line the reader changed.
import { h } from '../../kit/dom.js';
import { renderNewField } from './new-field.js';
import { dragToReorder } from './drag.js';
import { renderBlockRow } from './block-row.js';

const check = (field, state) => h('button', {
  type: 'button', class: field.on ? 'pb-ck on' : 'pb-ck', role: 'checkbox', 'aria-checked': field.on ? 'true' : 'false', 'aria-label': field.label,
  disabled: state.busy, onClick: () => state.card.toggle(field.id, !field.on),
}, field.on ? '✓' : '');

/** The box for `fields` ([{ id, label, on, own, keep }] from promptBlocksView, or null: none). `state.card` = { toggle, move, add, edit, remove, openForm }; `state.form` (null, or the open form). `own`: the group of the own fields' blocks, if any. */
export function renderCardFields(fields, state, own = undefined) {
  if (!fields) return null;
  let list = null;
  const grip = (el, field) => dragToReorder(el, { id: field.id, list: () => list, move: state.card.move });
  const lineOf = field => own?.rows.find(row => row.id === `card.${field.id}`);
  const rows = fields.map(field => {
    const line = field.own ? lineOf(field) : undefined;
    const name = h('span', { class: field.own ? 'pb-name pb-grab' : 'pb-name', tabindex: field.own ? '0' : null, title: field.own ? 'Drag to reorder (or the arrow keys)' : null },
      field.label, field.own ? h('small', ' (your field)') : null, line?.overridden ? h('i', { class: 'pb-dot pb-ed', title: 'Its narrator line is changed' }) : null);
    const end = field.own
      ? h('button', { type: 'button', class: 'pb-link', 'aria-label': `Edit ${field.label}`, onClick: () => state.card.openForm(field) }, 'Edit')
      : h('button', { type: 'button', class: 'pb-grip', 'aria-label': `Move ${field.label} (drag, or the arrow keys)` }, '⋮⋮');
    grip(field.own ? name : end, field);
    const row = h('div', { class: 'pb-field', dataset: { field: field.id } }, check(field, state), name, end);
    return state.form?.id === field.id ? [row, renderNewField(state), line ? renderBlockRow(line, state, own) : null] : row;
  });
  list = h('div', { class: 'pb-fields' }, rows,
    h('div', { class: 'pb-adder' }, h('span', { class: 'pb-ck', 'aria-hidden': 'true' }),
      h('button', { type: 'button', class: 'pb-link pb-add', dataset: { act: 'own-field' }, 'aria-expanded': state.form && !state.form.id ? 'true' : 'false', onClick: () => state.card.openForm(null) }, '+ Add your own field')),
    state.form && !state.form.id ? renderNewField(state) : null);
  return h('div', { class: 'pb-blk', dataset: { card: 'play-card' } },
    h('div', { class: 'pb-bh' }, h('span', 'The play card shows'), h('small', 'drag to reorder')),
    list,
    state.error && !state.form ? h('p', { class: 'pb-error', role: 'alert' }, state.error) : null);
}
