// The Bag's folding groups built from item paths (H17): each item sits under its path's levels, a group with no item in it is not made, and
// the siblings keep the order they are first given (the caller passes the items in their Bag order). Pure over the item rows it is given.

import { pathKey } from './bag-path-ops.js';

/**
 * `items` are `{ path: [level...], ...rest }`. → `{ items, groups }`: `items` are the rows with an empty path (the Bag's top level), `groups`
 * the top folds `[{ name, path, key, items: [row], groups: [node] }]`, where `path` is the node's own levels and `key` its pathKey. A node's
 * `items` are the rows whose path ends at it.
 */
export function bagPathTree(items) {
    const root = { name: '', path: [], key: '', items: [], groups: [] };
    const byKey = new Map([['', root]]);
    for (const row of items) {
        const path = Array.isArray(row.path) ? row.path : [];
        let parent = root;
        for (let depth = 1; depth <= path.length; depth += 1) {
            const levels = path.slice(0, depth);
            const key = pathKey(levels);
            let node = byKey.get(key);
            if (!node) {
                node = { name: levels[depth - 1], path: levels, key, items: [], groups: [] };
                byKey.set(key, node);
                parent.groups.push(node);
            }
            parent = node;
        }
        parent.items.push(row);
    }
    return { items: root.items, groups: root.groups };
}
