// The Bag Edit window's Categories section (H10): each category with its name (rename as you type), up and down, and a box to create one.
// `change(draft | fn(draft), redraw)` gives the window a new draft (or a function of its current one); typing does not redraw, so the field keeps its focus.

import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { addCategoryDraft, renameCategoryDraft, moveCategoryDraft } from './bag-edit-draft-cats.js';

/** The Categories section for `draft` (the window's draft) and `model`; `change(draft, redraw)` takes each new draft. */
export function categoriesSection(model, draft, change) {
  const rows = draft.categories.map((row, index) => h('li', { class: 'be-row be-cat', dataset: { category: row.id } },
    h('input', {
      type: 'text', class: 'be-txt', value: row.name, maxlength: '40', 'aria-label': 'Category name',
      dataset: { field: 'category-name' }, onInput: event => change(now => renameCategoryDraft(now, row.id, event.target.value), false),
    }),
    button({ label: 'Up', className: 'be-up', disabled: index === 0, ariaLabel: `Move ${row.name} up`, onClick: () => change(now => moveCategoryDraft(now, row.id, -1), true) }),
    button({ label: 'Down', className: 'be-down', disabled: index === draft.categories.length - 1, ariaLabel: `Move ${row.name} down`, onClick: () => change(now => moveCategoryDraft(now, row.id, 1), true) }),
    row.custom ? h('span', { class: 'be-tag' }, 'Yours') : null,
  ));
  const name = h('input', { type: 'text', class: 'be-txt', maxlength: '40', placeholder: 'New category', 'aria-label': 'New category name' });
  const add = () => change(now => addCategoryDraft(now, name.value), true);
  return h('section', { class: 'be-sec', dataset: { section: 'categories' } },
    h('h3', { class: 'be-h' }, 'Categories'),
    h('p', { class: 'fine' }, 'Items are listed under these, in this order. Renaming one changes its name everywhere in the Bag.'),
    h('ul', { class: 'be-list' }, rows),
    h('div', { class: 'be-new' }, name, button({ label: 'Create', className: 'be-new-cat', onClick: add })),
  );
}
