// The load chips (H22, Bag v4): one per person, "Rav 32 / 40" with how the limit is made ("30 + pack 10"); right at the limit the numbers
// turn amber, over it red. The Edit's preview and the Bag tab draw them.

import { h } from '../../kit/dom.js';
import { shortName } from '../../../modules/inventory/bag-tree-loads.js';

/** How a person's limit is made: "30 + pack 10 + mare 120". */
export const limitParts = row => [String(row.base), ...(row.carriers ?? []).map(part => `${shortName(part.name)} ${part.carry}`)].join(' + ');

/** → the chips for `loads` (`[{ name, load, limit, base, carriers, level }]`, textLoads or inventory.loads). */
export function bagLoadChips(loads = []) {
  return h('div', { class: 'bt-loads', role: 'list' }, (Array.isArray(loads) ? loads : []).map(row => h('span', { class: 'bt-who', role: 'listitem', dataset: { level: row.level ?? 'normal' } },
    row.name, ' ', h('b', null, `${row.load} / ${row.limit}`), h('small', null, limitParts(row)))));
}
