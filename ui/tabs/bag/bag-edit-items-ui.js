// The Bag Edit window's Items section (H10): each item you hold with its category (a select) and where it goes (a select: carried loose or in a
// container, worn, given to someone travelling with you, or left at a place). Changes apply to the draft; Save sends them.

import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { choicesOf } from './bag-edit-where.js';
import { setItemGroup } from './bag-edit-draft-cats.js';
import { setItemWhere } from './bag-edit-draft-boxes.js';
import { addPlaceDraft } from './bag-edit-draft-places.js';

/** The Items section for `draft`; `change(draft, redraw)` takes each new draft. */
export function itemsSection(model, draft, change) {
  const made = draft.made.map(row => ({ stack: `new:${row.ref}`, name: row.name }));
  const rows = model.items.map(item => {
    const now = draft.items[item.stack] ?? { group: item.group ?? '', key: 'loose' };
    const choices = choicesOf(model, item, made, draft.places);
    const group = h('select', { class: 'be-sel', 'aria-label': `Category of ${item.name}`, dataset: { field: 'group' },
      onChange: event => change(now => setItemGroup(now, item.stack, event.target.value), true) },
    draft.categories.map(cat => h('option', { value: cat.id, selected: cat.id === now.group }, cat.name)));
    group.value = now.group;
    const where = h('select', { class: 'be-sel', 'aria-label': `Where ${item.name} goes`, dataset: { field: 'where' },
      onChange: event => change(now => setItemWhere(now, item.stack, event.target.value), true) },
    choices.map(choice => h('option', { value: choice.key, selected: choice.key === now.key }, choice.label)));
    where.value = now.key;
    return h('li', { class: 'be-row be-item', dataset: { stack: item.stack } },
      h('div', { class: 'be-iname' }, h('span', { class: 'be-name' }, item.name), h('span', { class: 'be-qty' }, `×${item.qty}`)),
      h('label', { class: 'be-f' }, h('span', null, 'Category'), group),
      h('label', { class: 'be-f' }, h('span', null, 'Where'), where));
  });
  const place = h('input', { type: 'text', class: 'be-txt', maxlength: '120', placeholder: 'A place to leave things, e.g. the cabin', 'aria-label': 'New place name' });
  return h('section', { class: 'be-sec', dataset: { section: 'items' } },
    h('h3', { class: 'be-h' }, 'Items'),
    h('div', { class: 'be-new' }, place, button({ label: 'Add place', className: 'be-new-place', onClick: () => change(now => addPlaceDraft(now, place.value), true) })),
    rows.length ? h('ul', { class: 'be-list' }, rows) : h('p', { class: 'fine', dataset: { none: 'items' } }, 'Nothing in the Bag yet.'),
  );
}
