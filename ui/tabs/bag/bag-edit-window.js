// Opens the Bag Edit window (H10): the draft of the model, the frame and body, Save (one inventory.bagEdit through `onSave`) and Cancel
// (drops the draft). A Save the engine refuses shows its reason and stays open; nothing else is kept.

import { newDraft, planBagEdit } from './bag-edit-draft.js';
import { bagEditBody } from './bag-edit-body.js';
import { bagEditFrame } from './bag-edit-frame.js';

/**
 * Opens the window over `host` (default: the suite window's root, else any suite root, else the body). `onSave(payload)` returns the engine's result, or a promise of it:
 * `{ ok: false, message }` keeps the window open with the message. Returns `{ close, draft() }`.
 */
export function openBagEdit(model, { doc = globalThis.document, host = null, onSave = null, onClose = null } = {}) {
  const opener = doc.activeElement ?? null;
  let draft = newDraft(model);
  let open = true;
  const frame = bagEditFrame({ title: 'Edit the Bag', body: bagEditBody(model, draft, change), onSave: save, onCancel: () => close() });

  // `next` is a new draft or a function of the current one (so a handler never builds on a draft that has since changed)
  function change(next, redraw = true) {
    const made = typeof next === 'function' ? next(draft) : next;
    if (made === draft) return;
    draft = made;
    if (redraw) frame.setBody(bagEditBody(model, draft, change));
  }

  function close() {
    if (!open) return false;
    open = false;
    frame.el.remove();
    opener?.focus?.();
    onClose?.();
    return true;
  }

  async function save() {
    const payload = planBagEdit(model, draft);
    if (!payload) {
      close();
      return;
    }
    const result = await onSave?.(payload);
    if (result && result.ok === false) frame.setMessage(result.message || 'The Bag could not be changed.');
    else close();
  }

  frame.el.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
  (host ?? doc.querySelector?.('.su-layer .su-root') ?? doc.querySelector?.('.su-root') ?? doc.body).appendChild(frame.el);
  frame.el.querySelector?.('.be-save')?.focus?.();
  return { close, draft: () => draft };
}
