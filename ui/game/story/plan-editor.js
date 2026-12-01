// Builds the one plan-text editor of the Story page (editing the waiting plan, writing a new arc, or adding a plan line to the running arc): a text box, Save, Cancel and any extra button.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';

/**
 * Builds the editor. `spec` = { title, hint, text, saveWords, extra? (a button) }; `onSave(text)` may answer { ok: false, message }, which is shown and keeps the editor open;
 * `onText(text)` hears what is typed (so a redraw keeps it); `onClose()` runs after a save or Cancel.
 */
export function planEditor(spec, { onSave, onText = null, onClose = null } = {}) {
  const box = h('textarea', { class: 'gtxt gplan-text', rows: '7', 'aria-label': spec.title, onInput: event => onText?.(String(event.target?.value ?? '')) }, spec.text ?? '');
  box.value = spec.text ?? '';
  const error = h('p', { class: 'ghint gerr', role: 'status' });
  async function save() {
    const answer = await onSave?.(String(box.value ?? ''));
    if (answer?.ok === false) { error.textContent = answer.message || 'That was not saved.'; return; }
    onClose?.();
  }
  return h('div', { class: 'gbox geditor', dataset: { card: 'plan-editor' } },
    h('b', null, spec.title), spec.hint ? h('p', { class: 'ghint' }, spec.hint) : null, box, error,
    h('div', { class: 'gacts' },
      button({ label: spec.saveWords ?? 'Save', className: 'gbtn gp', dataset: { act: 'editor-save' }, onClick: save }),
      button({ label: 'Cancel', className: 'gbtn', dataset: { act: 'editor-cancel' }, onClick: () => onClose?.() }),
      spec.extra ?? null));
}
