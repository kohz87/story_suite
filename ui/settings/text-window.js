// Opens a Settings long-text box (a text area, a list of lines, a plug-in's prompt) in the shared edit window: the box and either Save / Cancel (a row that writes on Save) or Close (a row that writes as the text changes).
import { openEditWindow } from '../kit/edit-window.js';

/**
 * Opens the window for `box` (a textarea the row owns; it is moved into the window while open and back to the row's holder when closed).
 * `title` names it; `save(text)` is a row that writes on Save (Save calls it with the box's text; Cancel puts back the text the box had on opening); without it the window has Close only and `onClose()` lets the row
 * write what is typed (a row that writes as the text changes); `extra` is a node (for example Reset to default) shown under the box. → the window handle.
 */
export function openTextWindow({ title, box, save = null, onClose = null, extra = null }) {
  const first = box.value;
  box.hidden = false;
  box.classList.add('ew-input', 'ew-area');
  const holder = box.parentNode ?? null;
  return openEditWindow({}, {
    id: 'settings-text',
    title,
    content: [box, extra],
    save: save ? 'Save' : null,
    onSave: () => { save?.(box.value); return true; },
    onCancel: () => { if (save) box.value = first; },
    onClose: () => { onClose?.(); box.hidden = true; box.classList.remove('ew-input', 'ew-area'); holder?.appendChild(box); },
  });
}
