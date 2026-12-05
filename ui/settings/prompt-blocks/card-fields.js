// "The play card shows": one list of the card's fields in the reader's order, each with its switch and a grip to drag it; their own fields have Edit, which opens the field in the edit window; the
// last row adds one. Each own field's narrator line is a prompt block, shown in that window under the form; a dot marks a field whose line the reader changed.
import { h } from '../../kit/dom.js';
import { openFieldWindow } from './new-field.js';
import { dragToReorder } from './drag.js';
import { renderBlockRow } from './block-row.js';

const check = (field, state) => h('button', {
  type: 'button', class: field.on ? 'pb-ck on' : 'pb-ck', role: 'checkbox', 'aria-checked': field.on ? 'true' : 'false', 'aria-label': field.label,
  disabled: state.busy, onClick: () => state.card.toggle(field.id, !field.on),
}, field.on ? '✓' : '');

// A field's narrator line in its window. The window stays open under the line's own edit window, so the box is read and drawn again after each of its actions:
// it never shows the text from before a save, and its Edit never opens that old text.
function lineBox(id, state, group) {
  const box = h('div', { class: 'pb-page' });
  const draw = () => { const row = state.rowOf(id); box.replaceChildren(...(row ? [renderBlockRow(row, inBox, group)] : [])); };
  const then = action => (...args) => Promise.resolve(action(...args)).finally(draw);
  const inBox = { ...state, save: then(state.save), reset: then(state.reset), keep: then(state.keep), useNew: then(state.useNew) };
  draw();
  return box;
}

/** The box for `fields` ([{ id, label, on, own, keep }] from promptBlocksView, or null: none). `state.card` = { toggle, move, add, edit, remove }; `state.rowOf(id)`: a block's row as it is now. `own`: the group of the own fields' blocks, if any. */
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
      ? h('button', { type: 'button', class: 'pb-link', 'aria-label': `Edit ${field.label}`, onClick: () => openFieldWindow(field, state, line ? lineBox(line.id, state, own) : null) }, 'Edit')
      : h('button', { type: 'button', class: 'pb-grip', 'aria-label': `Move ${field.label} (drag, or the arrow keys)` }, '⋮⋮');
    grip(field.own ? name : end, field);
    const row = h('div', { class: 'pb-field', dataset: { field: field.id } }, check(field, state), name, end);
    return row;
  });
  list = h('div', { class: 'pb-fields' }, rows,
    h('div', { class: 'pb-adder' }, h('span', { class: 'pb-ck', 'aria-hidden': 'true' }),
      h('button', { type: 'button', class: 'pb-link pb-add', dataset: { act: 'own-field' }, 'aria-haspopup': 'dialog', onClick: () => openFieldWindow(null, state) }, '+ Add your own field')),
  );
  return h('div', { class: 'pb-blk', dataset: { card: 'play-card' } },
    h('div', { class: 'pb-bh' }, h('span', 'The play card shows'), h('small', 'drag to reorder')),
    list,
    state.error ? h('p', { class: 'pb-error', role: 'alert' }, state.error) : null);
}
