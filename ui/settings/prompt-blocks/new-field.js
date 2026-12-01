// The form for one of the reader's own card fields: a name and what the narrator should keep. Add, or Save and Remove for one that exists. Validation is
// core's (card-custom.js); the error it returns is shown here.
import { h } from '../../kit/dom.js';
import { CUSTOM_KEEP_MAX, CUSTOM_NAME_MAX } from '../../../core/prompt-blocks/card-custom-limits.js';

/** `state.form` = { id (null: a new field), name, keep }; typing is kept in it. `state.card` = { add, edit, remove, closeForm }; `state.error` is shown under it. */
export function renderNewField(state) {
  const form = state.form;
  const name = h('input', { type: 'text', class: 'txt2', maxlength: String(CUSTOM_NAME_MAX), 'aria-label': 'Field name', placeholder: 'Name, e.g. Hunger', value: form.name });
  const keep = h('textarea', { class: 'pb-ta', rows: '3', maxlength: String(CUSTOM_KEEP_MAX), 'aria-label': 'What the narrator should keep', placeholder: 'What the narrator should keep for this field', value: form.keep });
  name.addEventListener('input', () => { form.name = name.value; });
  keep.addEventListener('input', () => { form.keep = keep.value; });
  const typed = () => ({ name: name.value, keep: keep.value });
  const act = (label, onClick, extra = {}) => h('button', { type: 'button', ...extra, class: ['btn2', extra.class], onClick }, label);
  return h('div', { class: 'pb-new' }, name, keep,
    h('div', { class: 'pb-acts' },
      form.id ? act('Save', () => state.card.edit(form.id, typed()), { class: 'pri', disabled: state.busy }) : act('Add', () => state.card.add(typed()), { class: 'pri', disabled: state.busy }),
      form.id ? act('Remove', () => state.card.remove(form.id), { disabled: state.busy }) : null,
      act('Cancel', () => state.card.closeForm(), { dataset: { dismiss: 'editor' } })),
    state.error ? h('p', { class: 'pb-error', role: 'alert' }, state.error) : null);
}
