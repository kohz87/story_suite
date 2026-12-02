// The free-form Bag table's body (H17): the intro line, the table (a header Item | Qty | Description, the folding groups, "+ item") and the
// drop targets for the places an item can go that are not a group (carried loose, worn, containers, places left at). Drawn from the model and
// the draft; `change(draft, redraw)` takes each new draft.

import { h } from '../../kit/dom.js';
import { tableGroups } from './be-table-groups.js';
import { addItemRow } from './be-table-add.js';
import { attachDropZone } from './be-table-drag.js';
import { dropOn } from './be-table-drop.js';

// The drop targets: a chip per destination (carried loose, worn, each container still in the Bag, each place an item is left at).
function dropTargets(model, draft, change) {
  const targets = [{ label: 'Carried, loose', where: 'loose' }, { label: 'Worn', where: 'worn' }];
  for (const box of model.containers) if (!draft.rows[box.stack]?.deleted) targets.push({ label: `In ${box.name}`, where: `in:${box.stack}` });
  for (const place of model.places) targets.push({ label: `Left at ${place}`, where: `left:${place}` });
  return h('div', { class: 'be-drops', dataset: { section: 'drops' } }, targets.map(target => {
    const chip = h('span', { class: 'be-drop', dataset: { to: target.where } }, target.label);
    // (only gear is worn: a drop of anything else on Worn changes nothing)
    const wearable = key => model.items.find(item => item.stack === key)?.kind === 'equipment';
    attachDropZone(chip, { where: target.where }, (key, to) => { if (to.where !== 'worn' || wearable(key)) change(now => dropOn(now, key, to), true); });
    return chip;
  }));
}

/** The table body for `draft` (`model` from bagTableModel). */
export function tableEditBody(model, draft, change, folds = new Map()) {
  return h('div', { class: 'be-body', dataset: { bagEdit: 'body' } },
    h('p', { class: 'be-intro' }, 'Edit any cell. Drag an item onto a category or a place, or use Move to…. Save applies everything at once; Cancel drops it.'),
    h('section', { class: 'be-table', dataset: { section: 'table' } },
      h('div', { class: 'be-head', role: 'row' },
        h('span', { role: 'columnheader' }, 'Item'),
        h('span', { role: 'columnheader' }, 'Qty'),
        h('span', { role: 'columnheader' }, 'Description'),
        h('span', { role: 'presentation' })),
      tableGroups({ model, draft, change, folds }),
      addItemRow({ change })),
    dropTargets(model, draft, change));
}
