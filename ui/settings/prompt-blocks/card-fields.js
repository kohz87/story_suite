// What the play card shows: the eight built-in fields as a checklist, then the reader's own fields, then "+ Add your own field". Each own field's narrator
// line is a prompt block (listed above under The play card).
import { h } from '../../kit/dom.js';
import { renderNewField } from './new-field.js';

/** The section for `card` ({ fields: [{ id, label, on }], custom: [{ id, name, keep }] }, or null). `state.card` = { toggle, add, remove }; `state.error`. */
export function renderCardFields(card, state) {
  if (!card) return null;
  const fields = card.fields.map(field => h('div', { class: 'pb-field', dataset: { field: field.id } },
    h('button', { type: 'button', class: field.on ? 'pb-ck on' : 'pb-ck', role: 'checkbox', 'aria-checked': field.on ? 'true' : 'false',
      'aria-label': field.label, onClick: () => state.card.toggle(field.id, !field.on) }, field.on ? '✓' : ''),
    h('span', null, field.label)));
  const own = card.custom.map(item => h('div', { class: 'pb-field pb-own', dataset: { field: item.id } },
    h('span', { class: 'pb-ck on', 'aria-hidden': 'true' }, '✓'),
    h('span', null, item.name),
    h('span', { class: 'pb-you' }, 'your field'),
    h('button', { type: 'button', class: 'btn2', onClick: () => state.card.remove(item.id) }, 'Remove')));
  return h('div', { class: 'sgrp', dataset: { card: 'play-card' } },
    h('div', { class: 'gt' }, 'What the play card shows'),
    h('div', { class: 'pb-fields' }, fields, own),
    renderNewField(state));
}
