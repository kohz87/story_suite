// Opens a Bag item in the shared edit window: its tile, details and the Wear on / Give to / Drop choices, with Edit turning the body into the item's form (Save / Cancel at the bottom).
import { openEditWindow } from '../../kit/edit-window.js';
import { itemSheet } from './item-sheet.js';

/** Opens `item`'s window; ctx = the item sheet's context (`port`, `rpg`, `members`, `givees`…, plus `doc` and `backStack` for the window). Returns the window handle. */
export function openItemWindow(ctx, item) {
  let win = null;
  const root = itemSheet(item, { ...ctx, close: () => win?.close(), window: () => win });
  win = openEditWindow(ctx, { id: 'item-sheet', title: item.name, save: null, content: root, focus: false });
  return win;
}
