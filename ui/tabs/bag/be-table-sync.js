// Keeps the free-form table's cells in step with the draft without drawing it again (H17): a cell commit changes the draft, and the other rows
// of the same item (they share one name, description and category) show it at once. Nothing is rebuilt, so the focus, the folds and a click in
// progress stay where they are. A cell is `data-cell="<row key>:<name|qty|desc>"`.

import { visibleViews } from './be-table-groups.js';

/** Sets every cell under `root` that differs from the draft's row (the one with the focus is left alone). */
export function syncCells(root, model, draft) {
  const views = new Map(visibleViews(model, draft).map(view => [view.key, view]));
  for (const input of root.querySelectorAll('[data-cell]')) {
    const at = input.dataset.cell.lastIndexOf(':');
    const view = views.get(input.dataset.cell.slice(0, at));
    if (!view || input === input.ownerDocument.activeElement) continue;
    const field = input.dataset.cell.slice(at + 1);
    const text = String(view[field] ?? '');
    if (input.value !== text) input.sync?.(text);
    if (field === 'name') input.setAttribute('aria-label', `Name of ${text}`);
  }
}
