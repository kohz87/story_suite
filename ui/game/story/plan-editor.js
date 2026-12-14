// Builds the one plan-text editor of the Story page (editing the waiting plan, writing a new arc, or editing the running arc): a text box, with any extra button, for the edit window.
import { h } from '../../kit/dom.js';
import { editArea } from '../../kit/edit-field.js';

/**
 * Builds the editor's fields. `spec` = { title, hint, text, extra? (a button), box? (false: no text box) }. → the root, with `text()` (what is typed now, for the window's Save).
 * The window's title and Save words come from the spec; a refusal ({ ok: false, message }) is shown by the window's error line and keeps it open.
 */
export function planEditor(spec) {
  const box = editArea({ value: spec.text ?? '', rows: 9 });
  box.classList.add('gplan-text');
  box.setAttribute('aria-label', spec.title);
  const root = h('div', { class: 'geditor', dataset: { card: 'plan-editor' } },
    spec.hint ? h('p', { class: 'ew-hint' }, spec.hint) : null, spec.box === false ? null : box,
    spec.extra ? h('div', { class: 'gacts' }, spec.extra) : null);
  root.text = () => String(box.value ?? '');
  return root;
}
