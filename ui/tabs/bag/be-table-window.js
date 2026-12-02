// Opens the free-form Bag edit window (H17): the table draft of the model, the frame (bag-edit-frame.js, as H10's window), Save (one `{ table,
// moves }` through `onSave`) and Cancel (drops the draft). Escape inside a cell only reverts that cell and stays there (be-table-cell.js); anywhere else it closes the window. A cell commit
// changes the draft and syncs the other cells (be-table-sync.js) without drawing again, so focus and folds stay. Same contract as openBagEdit (the H10 window it replaced).

import { newTableDraft } from './be-table-draft.js';
import { planBagTable } from './be-table-plan.js';
import { tableEditBody } from './be-table-body.js';
import { bagEditFrame } from './bag-edit-frame.js';
import { syncCells } from './be-table-sync.js';

/**
 * Opens the window over `host` (default: the suite window's root, else any suite root, else the body). `onSave(payload)` returns the engine's
 * result, or a promise: `{ ok: false, message }` keeps the window open with the message. Returns `{ close, draft() }`.
 */
export function openTableEdit(model, { doc = globalThis.document, host = null, onSave = null, onClose = null } = {}) {
  const opener = doc.activeElement ?? null;
  let draft = newTableDraft(model);
  let open = true;
  const folds = new Map();
  const frame = bagEditFrame({ title: 'Edit the Bag', body: tableEditBody(model, draft, change, folds), onSave: save, onCancel: () => close() });

  // `next` is a new draft or a function of the current one (a handler never builds on a draft that has since changed)
  function change(next, redraw = true) {
    const made = typeof next === 'function' ? next(draft) : next;
    if (made === draft) return;
    draft = made;
    if (redraw) frame.setBody(tableEditBody(model, draft, change, folds));
    else syncCells(frame.el, model, draft);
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
    const payload = planBagTable(model, draft);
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
