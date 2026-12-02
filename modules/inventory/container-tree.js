// The Bag's Carried group (B2, bag-engine item 4): loose items grouped by kind, and each container that holds something as a folding
// group with what is inside it (containers inside containers nest the same way). Pure over the rows the list gives (`stack`, `kind`, `in`).

import { KIND_ORDER } from './state.js';
import { categoryList, categoryOf } from './bag-categories.js';

// The group an item is under (the reader's category, else its kind) and the rank of that group in the Bag's order.
const groupOf = (inv, row) => (inv?.defs?.[row.def] ? categoryOf(inv, inv.defs[row.def]) : null) ?? row.kind;
const rankIn = order => kind => (order.includes(kind) ? order.indexOf(kind) : order.length);

// The rows held directly by `holder` (null: carried loose), as groups: the containers first (in list order), then the loose ones by kind.
function groupsWithin(rows, holder, inv, order) {
    const kindRank = rankIn(order);
    // (a row whose container is not among these rows is loose, so nothing drops out of the list)
    const held = rows.filter(row => (rows.some(other => other.stack === row.in) ? row.in : null) === holder);
    const containers = [];
    const loose = [];
    for (const row of held) {
        if (rows.some(other => other.in === row.stack)) containers.push({ type: 'container', row, groups: groupsWithin(rows, row.stack, inv, order) });
        else loose.push(row);
    }
    const kinds = new Map();
    const names = inv?.groups ? Object.fromEntries(categoryList(inv).map(row => [row.id, row.name])) : null;
    for (const row of loose) {
        const key = groupOf(inv, row);
        if (!kinds.has(key)) kinds.set(key, []);
        kinds.get(key).push(row);
    }
    const byKind = [...kinds.keys()].sort((a, b) => kindRank(a) - kindRank(b) || (a < b ? -1 : a > b ? 1 : 0))
        .map(kind => ({ type: 'kind', kind, ...(names?.[kind] ? { name: names[kind] } : {}), rows: kinds.get(kind) }));
    return [...containers, ...byKind];
}

/**
 * The Carried groups: `[{ type: 'container', row, groups }]` for a container with something inside (its `groups` the same shape, nested),
 * and `[{ type: 'kind', kind, rows }]` for the loose items, by kind (H10: by the reader's category and order when `inv` has any, and then
 * with its `name`). A row holding nothing is an ordinary item. With no `inv` the groups are by kind as before.
 */
export function carriedTree(rows, inv = null) {
    return groupsWithin(rows, null, inv, inv ? categoryList(inv).map(row => row.id) : KIND_ORDER);
}
