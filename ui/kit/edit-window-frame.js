// Builds the edit window's DOM: the dim overlay, the framed panel, the title row with ✕, the scrolling body and the pinned footer (an error line, Cancel and Save). Styles: ui/css/edit-window.css.
import { h } from './dom.js';

/**
 * → { overlay, frame, body, errorLine, saveBtn, cancelBtn, closeBtn }. Nothing is attached yet; the caller appends `overlay`.
 * `save` null hides the Save button and names Cancel 'Close'. The error line is hidden until `setError` gives it text.
 */
export function buildEditFrame({ title = '', label = 'Edit', id = 'edit-window', save = 'Save', cancel = 'Cancel' } = {}) {
  const closeBtn = h('button', { type: 'button', class: 'ew-x', 'aria-label': 'Close', dataset: { act: 'close' } }, '✕');
  const body = h('div', { class: 'ew-body' });
  const errorLine = h('p', { class: 'ew-err', role: 'alert', hidden: true });
  const cancelBtn = h('button', { type: 'button', class: 'ew-btn', dataset: { act: 'cancel' } }, save === null ? 'Close' : cancel);
  // (Save is always drawn, and hidden when there is none, so a window can gain or lose it later: see setActions)
  const saveBtn = h('button', { type: 'button', class: 'ew-btn ew-save', dataset: { act: 'save' }, hidden: save === null ? true : null }, save ?? '');
  const foot = h('footer', { class: 'ew-foot' }, errorLine, cancelBtn, saveBtn);
  const frame = h(
    'div',
    { class: 'ew-frame', role: 'dialog', 'aria-modal': 'true', 'aria-label': label },
    h('header', { class: 'ew-top' }, h('h3', { class: 'ew-title' }, title), closeBtn),
    body,
    foot,
  );
  const overlay = h('div', { class: 'ew-ov', dataset: { editWindow: id } }, frame);
  return { overlay, frame, body, errorLine, saveBtn, cancelBtn, closeBtn };
}
