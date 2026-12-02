// Opens a Bag item's details (H26) in the shared edit window: read-only, with one button, "Edit the Bag", that closes it and opens the Bag's
// Edit (the one place the Bag is changed). With no Edit to open, the window only closes.
import { openEditWindow } from '../../kit/edit-window.js';
import { itemDetails } from './item-details.js';

/**
 * Opens the details of `row` (a Bag tab row) with `item` (the Bag's item for its stack, or null); ctx = the window's (`doc`, `backStack`…)
 * plus `onBagEdit()` (opens the Bag's Edit; null for none). Returns the window handle.
 */
export function openItemWindow(ctx, row, item = null) {
  let editBag = false;
  const edit = typeof ctx.onBagEdit === 'function' ? ctx.onBagEdit : null;
  const win = openEditWindow(ctx, {
    id: 'item-details', title: row.name, save: edit ? 'Edit the Bag' : null, content: itemDetails(row, item), focus: false,
    onSave: () => { editBag = true; return true; },
    // (the Bag's Edit opens once this window is gone, so the focus and the back-stack follow the new window)
    onClose: () => { if (editBag) edit?.(); },
  });
  if (edit) win.el.querySelector('.ew-foot [data-act="cancel"]')?.setAttribute('hidden', '');
  return win;
}
