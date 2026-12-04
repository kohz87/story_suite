// The free-form Bag table's model (H17): the Bag Edit model (bag-edit-model.js) with each item's category path and description. An item with
// no path of its own sits under its kind's group name (Gear, Food...). Pure over the inventory and the people passed in.

import { bagEditModel } from './bag-edit-model.js';
import { CATEGORY_NAMES } from './bag-categories.js';
import { cleanDesc } from './desc.js';

/** The path an item definition is in: its own `path` when it has one, else the one-level path of its kind's group. */
export function pathOfDef(def) {
    if (Array.isArray(def?.path) && def.path.length) return [...def.path];
    return [CATEGORY_NAMES[def?.kind] ?? def?.kind ?? 'Other'];
}

/**
 * `bagEditModel` plus, per item, `defId` (the definition's ID: name, description and path belong to it, not to the stack), `path` (its
 * category levels, see pathOfDef), `ownPath` (the levels the reader gave it, [] for none: the Bag text writes those) and `desc` (the
 * description, '' when none). Other fields are bagEditModel's.
 */
export function bagTableModel(inv, opts = {}) {
    const model = bagEditModel(inv, opts);
    const items = model.items.map(item => {
        const def = inv.defs[item.def];
        return { ...item, defId: def.id, path: pathOfDef(def), ownPath: Array.isArray(def.path) ? [...def.path] : [], desc: cleanDesc(def.desc) ?? '' };
    });
    return { ...model, items };
}
