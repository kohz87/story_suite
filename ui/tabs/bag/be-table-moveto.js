// The "Move to…" panel of one row of the free-form table (H17, phone; desktop has drag too): the groups already in the table, a category typed
// (a new one is made by typing its path), a new place to leave it at, and the destinations the item is offered (bag-edit-where.js). Each pick
// calls `change` with the draft that move makes.

import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { parseBagPath, pathText } from '../../../modules/inventory/bag-path.js';
import { choicesOf } from './bag-edit-where.js';
import { setRowFieldDraft } from './be-table-draft-fields.js';
import { dropOn } from './be-table-drop.js';

/** The distinct group paths the draft has now (as text), for the picker's list. */
export function groupsNow(draft) {
  const paths = [...Object.values(draft.defs).map(def => def.path), ...draft.added.map(row => row.path)];
  return [...new Set(paths.map(path => pathText(path)).filter(text => text))].sort();
}

/**
 * The panel for the row `key` (`item` is the model item, `qty` the row's quantity now). `change(next, redraw)` takes each new draft; `done()` closes
 * the panel after a pick.
 */
export function moveToPanel({ key, item, qty, model, draft, change, done }) {
  const message = h('p', { class: 'fine err', role: 'alert', hidden: true });
  const fail = text => { message.textContent = text; message.removeAttribute('hidden'); };
  const pick = next => { change(next, true); done?.(); }; // (`next` is a function of the current draft)
  const typed = h('input', { type: 'text', class: 'be-txt', maxlength: '120', placeholder: 'Gear / Weapons / Bows', 'aria-label': 'Category' });
  const place = h('input', { type: 'text', class: 'be-txt', maxlength: '120', placeholder: 'A place to leave it', 'aria-label': 'New place' });
  const choices = choicesOf(model, { ...item, qty });
  return h('div', { class: 'be-move', dataset: { moveTo: key } },
    h('p', { class: 'be-move-h' }, 'Move to'),
    h('div', { class: 'be-move-groups' }, groupsNow(draft).map(text => button({ label: text, className: 'be-chip', onClick: () => pick(now => setRowFieldDraft(now, key, 'path', parseBagPath(text).path)) }))),
    h('div', { class: 'be-new' }, typed, button({ label: 'Set category', className: 'be-move-path', onClick: () => {
      const parsed = parseBagPath(typed.value);
      if (!parsed.ok) return fail(parsed.reason);
      if (!parsed.path.length) return fail('Type a category, e.g. Gear / Weapons / Bows.');
      return pick(now => setRowFieldDraft(now, key, 'path', parsed.path));
    } })),
    h('div', { class: 'be-move-dest' }, choices.map(choice => button({ label: choice.label, className: 'be-chip', onClick: () => pick(now => dropOn(now, key, { where: choice.key })) }))),
    h('div', { class: 'be-new' }, place, button({ label: 'Leave here', className: 'be-move-place', onClick: () => {
      const text = place.value.trim();
      if (!text) return fail('Say where to leave it.');
      return pick(now => dropOn(now, key, { where: `left:${text}` }));
    } })),
    message);
}
