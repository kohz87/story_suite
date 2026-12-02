// Composes the Bag tab as a table: a header (Item | Qty | Description), then the folding top categories: Carried, Equipment (You, then each
// person with keepsakes) and one "Left at <place>" per place. A category with nothing in it is left out. Draws the `bagView` view-model.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { bagGroup } from './bag-group.js';

/** → the table for `vm` ({ carried, equipment, left }); ctx = { prefs, onEdit(stack), onDrop(stack), onTakeBack(person, name) }. */
export function bagTable(vm = {}, ctx = {}) {
  const tops = [vm.carried, vm.equipment]
    .filter(top => top && top.count > 0)
    .map(top => bagGroup({ type: 'top', key: top.title.toLowerCase(), title: top.title, count: top.count, groups: top.groups }, 1, ctx));
  const left = (Array.isArray(vm.left) ? vm.left : []).map(place => bagGroup(place, 1, ctx));
  return h('section', { class: 'bag-table', dataset: { tab: 'bag' } },
    ctx.onBagEdit ? h('div', { class: 'bag-tools' }, button({ label: 'Edit', className: 'bag-edit-btn', onClick: () => ctx.onBagEdit() })) : null,
    h('div', { class: 'bag-head', role: 'row' },
      h('span', { role: 'columnheader' }, 'Item'),
      h('span', { role: 'columnheader' }, 'Qty'),
      h('span', { role: 'columnheader' }, 'Description'),
      h('span', { 'aria-hidden': 'true' })),
    tops,
    left);
}
