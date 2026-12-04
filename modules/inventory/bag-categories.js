// The Bag's categories (H10): the kind groups the Bag lists items under, with the names and order the reader gave them, and the category of each
// item. A reader's category is for display only: `def.kind` (what the rules read) is never changed by it. The reader's groups live in
// `inv.groups` (`{ order: [id], names: { id: name } }`, absent until the reader edits one) and an item's own category in `def.group`. Pure.

import { KIND_ORDER } from './state.js';

/** The names the Bag shows for the kind groups until the reader renames one. */
export const CATEGORY_NAMES = Object.freeze({ quest: 'Quest', equipment: 'Gear', consumable: 'Food', supply: 'Supplies', material: 'Materials', goods: 'Goods' });

// The kind groups, in the order the Bag lists them by default (money is not an item the Bag lists).
const KIND_GROUPS = Object.freeze(KIND_ORDER.filter(kind => kind !== 'money'));

/**
 * The Bag's categories in display order: `[{ id, name, custom }]`. The reader's order comes first (what it names and still exists), then the
 * rest in their default order; a category the reader created is `custom`.
 */
export function categoryList(inv) {
    const groups = inv?.groups && typeof inv.groups === 'object' ? inv.groups : {};
    const names = groups.names && typeof groups.names === 'object' ? groups.names : {};
    const custom = Object.keys(names).filter(id => !KIND_GROUPS.includes(id));
    const all = [...KIND_GROUPS, ...custom];
    const order = Array.isArray(groups.order) ? groups.order.filter(id => all.includes(id)) : [];
    const rest = all.filter(id => !order.includes(id));
    return [...new Set([...order, ...rest])].map(id => ({
        id, name: typeof names[id] === 'string' && names[id] ? names[id] : (CATEGORY_NAMES[id] ?? id), custom: !KIND_GROUPS.includes(id),
    }));
}

/** The category an item's definition is in: its own `group` when that is a category, else its kind's group; null when neither is listed. */
export function categoryOf(inv, def) {
    const ids = categoryList(inv).map(row => row.id);
    if (typeof def?.group === 'string' && ids.includes(def.group)) return def.group;
    return ids.includes(def?.kind) ? def.kind : null;
}
