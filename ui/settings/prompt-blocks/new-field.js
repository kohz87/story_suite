// "+ Add your own field": a name and what the narrator should keep. Validation is core's (card-custom.js); the error it returns is shown here.
import { h } from '../../kit/dom.js';
import { CUSTOM_KEEP_MAX, CUSTOM_NAME_MAX } from '../../../core/prompt-blocks/card-custom-limits.js';

/** The form for a new own field: `state.card.add({ name, keep })`; `state.error` (the last answer) is shown under it. */
export function renderNewField(state) {
  const name = h('input', { type: 'text', class: 'pb-input', maxlength: String(CUSTOM_NAME_MAX), 'aria-label': 'Field name', placeholder: 'Name, e.g. Hunger' });
  const keep = h('textarea', { class: 'txt2', rows: '3', maxlength: String(CUSTOM_KEEP_MAX), 'aria-label': 'What the narrator should keep', placeholder: 'What the narrator should keep for this field' });
  return h('div', { class: 'pb-new', dataset: { act: 'own-field' } },
    h('div', { class: 'pb-new-row' }, name),
    keep,
    h('div', { class: 'ctl' }, h('button', { type: 'button', class: 'btn2', onClick: () => state.card.add({ name: name.value, keep: keep.value }) }, '+ Add your own field')),
    state.error ? h('p', { class: 'pb-error', role: 'alert' }, state.error) : null);
}
