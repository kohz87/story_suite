// The Bag query's three groups (B2, bag-engine item 4): Carried (folding containers and the loose items by category path), Equipment (You, then the
// travelling people with keepsakes) and Left at <place>. Every group's rows carry name, qty and description. Pure over the listItems rows.

import { bagRow } from './bag-row.js';
import { carriedTree } from './container-tree.js';
import { equipmentGroups } from './bag-equipment.js';
import { leftGroups } from './bag-left.js';

// The carried tree with each item shaped as a Bag row (the container rows and the kind groups' rows alike).
function shaped(tree) {
    return tree.map(node => (node.type === 'container'
        ? { type: 'container', row: bagRow(node.row), groups: shaped(node.groups) }
        : { type: 'path', name: node.name, key: node.key, rows: node.rows.map(bagRow), groups: shaped(node.groups) }));
}

/**
 * `{ carried, equipment, left }`: `carried` holds your items carried (not worn, not left at a place; a worn bag that holds something is there
 * too, with what is in it); `equipment` is `equipmentGroups` over your worn items and `people`; `left` is `leftGroups` over the items left at a
 * place. `inv` (the inventory) gives the reader's categories; without it the loose items are grouped by kind. A row another owner holds (a party member's) is in none of them.
 */
export function bagGroups(rows, people = [], inv = null) {
    const yours = rows.filter(row => (row.owner ?? 'party') === 'party');
    const holds = row => yours.some(other => !other.place && other.in === row.stack);
    const carried = yours.filter(row => !row.place && (row.equipped === null || holds(row)));
    const worn = yours.filter(row => row.equipped !== null && !row.place);
    return {
        carried: shaped(carriedTree(carried, inv)),
        equipment: equipmentGroups(worn, people, bagRow),
        left: leftGroups(yours.filter(row => row.place), bagRow),
    };
}
