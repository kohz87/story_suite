// The Bag Edit window's body (H10): the intro line and the three sections (Containers, Categories, Items), drawn from the model and the draft.
// It knows nothing of the window's frame (bag-edit-frame.js), so the frame can change without touching it.

import { h } from '../../kit/dom.js';
import { containersSection } from './bag-edit-containers-ui.js';
import { categoriesSection } from './bag-edit-categories-ui.js';
import { itemsSection } from './bag-edit-items-ui.js';

/** The body for `draft`; `change(draft, redraw)` is how a section gives the window a new draft. */
export function bagEditBody(model, draft, change) {
  return h('div', { class: 'be-body', dataset: { bagEdit: 'body' } },
    h('p', { class: 'be-intro' }, 'Make containers, sort items into categories and move them. Save applies everything at once; Cancel drops it.'),
    containersSection(model, draft, change),
    categoriesSection(model, draft, change),
    itemsSection(model, draft, change),
  );
}
