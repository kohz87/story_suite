// The window for one of the reader's own card fields: a name and what the narrator should keep. Add, or Save and Remove for one that exists, with its narrator line (a prompt block) under it.
// Validation is core's (card-custom.js); the error it returns is shown in the window.
import { h } from '../../kit/dom.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { editField, editInput, editArea } from '../../kit/edit-field.js';
import { CUSTOM_KEEP_MAX, CUSTOM_NAME_MAX } from '../../../core/prompt-blocks/card-custom-limits.js';

/**
 * Opens the window for `field` ({ id, label, keep }, or null for a new field). `state.card` = { add, edit, remove } (each → a promise of the failure's words, or null); `state.window` is the window's context.
 * `narrator` is the field's narrator-line box (a node, or null), shown under the form. → the window handle.
 */
export function openFieldWindow(field, state, narrator = null) {
  let win = null;
  const name = editInput({ maxLength: CUSTOM_NAME_MAX, placeholder: 'Name, e.g. Hunger', value: field?.label ?? '' });
  name.setAttribute('aria-label', 'Field name');
  const keep = editArea({ rows: 4, maxLength: CUSTOM_KEEP_MAX, placeholder: 'What the narrator should keep for this field', value: field?.keep ?? '' });
  keep.setAttribute('aria-label', 'What the narrator should keep');
  const typed = () => ({ name: name.value, keep: keep.value });
  const remove = field ? h('button', { type: 'button', class: 'ew-btn', dataset: { act: 'remove-field' }, onClick: async () => {
    const failed = await state.card.remove(field.id);
    if (failed) win.setError(failed); else win.close();
  } }, 'Remove') : null;
  win = openEditWindow(state.window ?? {}, {
    id: 'card-field',
    title: field ? `Edit ${field.label}` : 'Add your own field',
    save: field ? 'Save' : 'Add',
    content: [editField('Name', name), editField('What the narrator should keep', keep), remove ? h('div', { class: 'ew-row' }, remove) : null, narrator],
    onSave: async ({ setError }) => {
      const failed = await (field ? state.card.edit(field.id, typed()) : state.card.add(typed()));
      if (failed) { setError(failed); return false; }
      return true;
    },
  });
  return win;
}
