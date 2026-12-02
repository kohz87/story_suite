// The "+ item" row of the free-form table (H17): a small form (name, quantity, description, category) that adds a row to the draft. The category
// is optional; an item with none sits under Goods. Blank names add nothing, and a category that does not parse says why.

import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { parseBagPath } from '../../../modules/inventory/bag-path.js';
import { addRowDraft } from './be-table-draft.js';

/** The "+ item" control: a button that opens the form, then Add (`change(next, true)`) and a message for a category that does not parse. */
export function addItemRow({ change }) {
  const message = h('p', { class: 'fine err', role: 'alert', hidden: true });
  const name = h('input', { type: 'text', class: 'be-txt', maxlength: '120', placeholder: 'Item', 'aria-label': 'New item name' });
  const qty = h('input', { type: 'number', class: 'be-txt be-num', min: '1', value: '1', 'aria-label': 'New item quantity' });
  const desc = h('input', { type: 'text', class: 'be-txt', maxlength: '120', placeholder: 'Description', 'aria-label': 'New item description' });
  const path = h('input', { type: 'text', class: 'be-txt', maxlength: '120', placeholder: 'Category, e.g. Gear / Weapons / Bows', 'aria-label': 'New item category' });
  const form = h('div', { class: 'be-add-form', hidden: true },
    h('div', { class: 'be-new' }, name, qty),
    h('div', { class: 'be-new' }, desc, path),
    message,
    h('div', { class: 'be-new' }, button({ label: 'Add item', tone: 'primary', className: 'be-add-go', onClick: () => {
      const parsed = parseBagPath(path.value);
      if (!parsed.ok) {
        message.textContent = parsed.reason;
        message.removeAttribute('hidden');
        return;
      }
      if (!name.value.trim()) return;
      change(now => addRowDraft(now, { name: name.value, qty: Number(qty.value) || 1, desc: desc.value, path: parsed.path }), true);
    } })));
  const toggle = button({ label: '+ item', className: 'be-add', onClick: () => {
    form.toggleAttribute('hidden');
    if (!form.hasAttribute('hidden')) name.focus();
  } });
  return h('div', { class: 'be-add-row', dataset: { add: 'item' } }, toggle, form);
}
