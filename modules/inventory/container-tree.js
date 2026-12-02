// The Bag's Carried group (B2, bag-engine item 4): loose items grouped by kind, and each container that holds something as a folding
// group with what is inside it (containers inside containers nest the same way). Pure over the rows the list gives (`stack`, `kind`, `in`).

import { KIND_ORDER } from './state.js';
import { CATEGORY_NAMES } from './bag-categories.js';
import { bagPathTree } from './bag-path-tree.js';
import { pathOfDef } from './bag-table-model.js';

// The top group's rank in the Bag's order: the kind groups' names first (Gear, Food...), then the reader's own names by letter.
const KIND_RANK = Object.freeze(KIND_ORDER.map(kind => CATEGORY_NAMES[kind] ?? kind));
const rankOf = name => (KIND_RANK.includes(name) ? KIND_RANK.indexOf(name) : KIND_RANK.length);
/** Compares two top-level group nodes (`{ name }`) in the Bag's order: the kind groups, then the reader's names by letter. */
export const byTop = (a, b) => rankOf(a.name) - rankOf(b.name) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

// A path node of bagPathTree as a group of the Bag: its rows, and the deeper levels as groups.
const pathNode = node => ({ type: 'path', name: node.name, key: node.key, rows: node.items.map(entry => entry.row), groups: node.groups.map(pathNode) });

// The rows held directly by `holder` (null: carried loose), as groups: the containers first (in list order), then the loose ones by kind.
function groupsWithin(rows, holder, inv) {
    // (a row whose container is not among these rows is loose, so nothing drops out of the list)
    const held = rows.filter(row => (rows.some(other => other.stack === row.in) ? row.in : null) === holder);
    const containers = [];
    const loose = [];
    for (const row of held) {
        if (rows.some(other => other.in === row.stack)) containers.push({ type: 'container', row, groups: groupsWithin(rows, row.stack, inv) });
        else loose.push(row);
    }
    const tree = bagPathTree(loose.map(row => ({ row, path: inv?.defs?.[row.def] ? pathOfDef(inv.defs[row.def]) : [CATEGORY_NAMES[row.kind] ?? row.kind] })));
    const byPath = tree.groups.map(pathNode).sort(byTop);
    return [...containers, ...byPath];
}

/**
 * The Carried groups: `[{ type: 'container', row, groups }]` for a container with something inside (its `groups` the same shape, nested),
 * and `[{ type: 'path', name, key, rows, groups }]` for the loose items, by category path (H17: up to three levels; an item with no path
 * of its own is under its kind's group, Gear, Food...). A row holding nothing is an ordinary item. With no `inv` the groups are by kind.
 */
export function carriedTree(rows, inv = null) {
    return groupsWithin(rows, null, inv);
}
