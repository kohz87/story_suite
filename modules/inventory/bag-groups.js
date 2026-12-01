// The Bag query's three groups (B2, bag-engine item 4): Carried (folding containers and the loose items by kind), Equipment (You, then the
// people with keepsakes) and Left at <place>. Every group's rows carry name, qty and description. Pure over the listItems rows.

import { bagRow } from './bag-row.js';
import { carriedTree } from './container-tree.js';
import { equipmentGroups } from './bag-equipment.js';
import { leftGroups } from './bag-left.js';

// The carried tree with each item shaped as a Bag row (the container rows and the kind groups' rows alike).
function shaped(tree) {
    return tree.map(node => (node.type === 'container'
        ? { type: 'container', row: bagRow(node.row), groups: shaped(node.groups) }
        : { type: 'kind', kind: node.kind, rows: node.rows.map(bagRow) }));
}

/**
 * `{ carried, equipment, left }`: `carried` holds the items carried (not worn, not left at a place); `equipment` is `equipmentGroups` over
 * the worn items and `people`; `left` is `leftGroups` over the items left at a place.
 */
export function bagGroups(rows, people = []) {
    const carried = rows.filter(row => row.equipped === null && !row.place);
    const worn = rows.filter(row => row.equipped !== null);
    return {
        carried: shaped(carriedTree(carried)),
        equipment: equipmentGroups(worn, people, bagRow),
        left: leftGroups(rows.filter(row => row.place), bagRow),
    };
}
