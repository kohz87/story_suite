// A Rules row for a long text (a plug-in's prompt): an Edit button that opens the text in the edit window: a box prefilled with the built-in text while the setting is empty, Save, and Reset to default.
import { h } from '../kit/dom.js';
import { openTextWindow } from './text-window.js';

/**
 * The controls of a `prompt` row ({ value, builtin, max, label }): `emit(text)` stores what was typed; text equal to the built-in one (or empty) is stored as '',
 * which means "use the built-in text". Reset to default stores '' and puts the built-in text back in the box.
 */
export function promptControl(row, emit) {
  const builtin = String(row.builtin ?? '');
  const own = typeof row.value === 'string' && row.value.trim() !== '';
  const box = h('textarea', { class: 'txt2 area2 prompt-box', rows: '12', spellcheck: 'false', maxlength: row.max ? String(row.max) : null, 'aria-label': row.label, hidden: true });
  box.value = own ? row.value : builtin;
  const reset = h('button', { type: 'button', class: 'ew-btn', dataset: { act: 'reset' }, title: 'Put the built-in text back' });
  reset.disabled = !own;
  reset.textContent = 'Reset to default';
  const save = text => {
    const stored = text.trim() === builtin.trim() ? '' : text;
    reset.disabled = stored === '';
    emit(stored);
  };
  let win = null;
  // (Reset writes at once and closes the window, as the prompt block's Reset does, so a Cancel cannot put the old text back)
  reset.addEventListener('click', () => {
    reset.disabled = true;
    emit('');
    win?.close();
    box.value = builtin;
  });
  const open = h('button', { type: 'button', class: 'btn2 edit-text', 'aria-haspopup': 'dialog', onClick: () => { win = openTextWindow({ title: row.label, box, save, extra: reset }); } }, 'Edit');
  return [open, box];
}
