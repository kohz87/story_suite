// The Bag Edit window's Containers section (H10): the carried items that hold something, and the ones made in this Save, each renamed as you
// type or removed (its contents go to Carried, loose); a box to make one. A container is any carried item something can go inside.

import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { addContainerDraft, renameContainerDraft, removeContainerDraft } from './bag-edit-draft-boxes.js';

/** The containers the draft lists (not removed), existing first, then those made in this Save. */
export const containersOf = draft => [
  ...draft.containers.filter(row => !row.removed).map(row => ({ stack: row.stack, name: row.name, made: false })),
  ...draft.made.map(row => ({ stack: `new:${row.ref}`, name: row.name, made: true })),
];

/** The Containers section for `draft`; `change(draft, redraw)` takes each new draft. */
export function containersSection(model, draft, change) {
  const rows = containersOf(draft).map(row => h('li', { class: 'be-row be-box', dataset: { container: row.stack } },
    h('input', {
      type: 'text', class: 'be-txt', value: row.name, maxlength: '120', 'aria-label': 'Container name',
      dataset: { field: 'container-name' }, onInput: event => change(renameContainerDraft(draft, row.stack, event.target.value), false),
    }),
    row.made ? h('span', { class: 'be-tag' }, 'New') : null,
    button({ label: 'Remove', className: 'be-rm', ariaLabel: `Remove ${row.name}`, onClick: () => change(removeContainerDraft(draft, row.stack), true) }),
  ));
  const name = h('input', { type: 'text', class: 'be-txt', maxlength: '120', placeholder: 'New container, e.g. Quiver', 'aria-label': 'New container name' });
  const add = () => {
    const next = addContainerDraft(draft, name.value);
    if (next !== draft) change(next, true);
  };
  return h('section', { class: 'be-sec', dataset: { section: 'containers' } },
    h('h3', { class: 'be-h' }, 'Containers'),
    h('p', { class: 'fine' }, 'Pack, quiver or pouch. Removing one puts what is in it back in Carried.'),
    rows.length ? h('ul', { class: 'be-list' }, rows) : h('p', { class: 'fine', dataset: { none: 'containers' } }, 'No containers yet.'),
    h('div', { class: 'be-new' }, name, button({ label: 'Create', className: 'be-new-box', onClick: add })),
  );
}
