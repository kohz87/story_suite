// The Bag's Carried group (B2, bag-engine item 4): loose items grouped by kind, and each container that holds something as a folding
// group with what is inside it (containers inside containers nest the same way). Pure over the rows the list gives (`stack`, `kind`, `in`).

import { KIND_ORDER } from './state.js';

const kindRank = kind => (KIND_ORDER.includes(kind) ? KIND_ORDER.indexOf(kind) : KIND_ORDER.length);

// The rows held directly by `holder` (null: carried loose), as groups: the containers first (in list order), then the loose ones by kind.
function groupsWithin(rows, holder) {
    // (a row whose container is not among these rows is loose, so nothing drops out of the list)
    const held = rows.filter(row => (rows.some(other => other.stack === row.in) ? row.in : null) === holder);
    const containers = [];
    const loose = [];
    for (const row of held) {
        if (rows.some(other => other.in === row.stack)) containers.push({ type: 'container', row, groups: groupsWithin(rows, row.stack) });
        else loose.push(row);
    }
    const kinds = new Map();
    for (const row of loose) {
        if (!kinds.has(row.kind)) kinds.set(row.kind, []);
        kinds.get(row.kind).push(row);
    }
    const byKind = [...kinds.keys()].sort((a, b) => kindRank(a) - kindRank(b) || (a < b ? -1 : a > b ? 1 : 0))
        .map(kind => ({ type: 'kind', kind, rows: kinds.get(kind) }));
    return [...containers, ...byKind];
}

/**
 * The Carried groups: `[{ type: 'container', row, groups }]` for a container with something inside (its `groups` the same shape, nested),
 * and `[{ type: 'kind', kind, rows }]` for the loose items, by kind. A row holding nothing is an ordinary item.
 */
export function carriedTree(rows) {
    return groupsWithin(rows, null);
}
