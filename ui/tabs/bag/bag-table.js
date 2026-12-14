// Composes the Bag tab as a table: Edit, what you wear in the story's words, each person's load (H22), a header (Item | Qty | Description), then the folding groups. With the
// Bag v4 tree (vm.tree) the groups are its owners with their carriers and categories folded in (bag-tree-table.js), as the Edit's preview
// shows them; without it, the older top categories: Carried, Equipment (You, then each person with keepsakes) and one "Left at <place>" per
// place. A category with nothing in it is left out. Draws the `bagView` view-model.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { bagGroup } from './bag-group.js';
import { bagTreeFolds } from './bag-tree-table.js';
import { bagLoadChips } from './bag-load-chips.js';

/** → the table for `vm` ({ carried, equipment, left, tree?, loads?, wearing? }); ctx = { prefs, onOpen(row)? (none since 3 Dec: a row opens nothing), onBagEdit() (the Bag's Edit) }. */
export function bagTable(vm = {}, ctx = {}) {
  const tops = Array.isArray(vm.tree) ? bagTreeFolds(vm.tree, ctx) : [vm.carried, vm.equipment]
    .filter(top => top && top.count > 0)
    .map(top => bagGroup({ type: 'top', key: top.title.toLowerCase(), title: top.title, count: top.count, groups: top.groups }, 1, ctx));
  const left = Array.isArray(vm.tree) ? [] : (Array.isArray(vm.left) ? vm.left : []).map(place => bagGroup(place, 1, ctx));
  const loads = Array.isArray(vm.loads) && vm.loads.length ? bagLoadChips(vm.loads) : null;
  return h('section', { class: 'bag-table', dataset: { tab: 'bag' } },
    ctx.onBagEdit ? h('div', { class: 'bag-tools' }, button({ label: 'Edit', className: 'bag-edit-btn', onClick: () => ctx.onBagEdit() })) : null,
    vm.wearing ? h('p', { class: 'bag-wearing' }, h('small', null, 'Wearing'), ' ', h('span', null, vm.wearing)) : null,
    loads,
    h('div', { class: 'bag-head', role: 'row' },
      h('span', { role: 'columnheader' }, 'Item'),
      h('span', { role: 'columnheader' }, 'Qty'),
      h('span', { role: 'columnheader' }, 'Description')),
    tops,
    left);
}
