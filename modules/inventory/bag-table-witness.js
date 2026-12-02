// What the free-form table's part of a Save names and changes, as the replay guard witnesses it (H17): the stacks it edits or deletes (these are
// named in bag-edit-witness.js's closure), and the fields of a definition that the table reads (name, description, category path). Pure.

import { cleanName, resolveDef } from '../scene/names.js';

/** The stack IDs a table part names as stored (edits and deletes; a new item's ref is not in the state yet). */
export function tableNamed(table) {
    const ids = new Set();
    for (const row of table?.edit ?? []) if (typeof row?.stack === 'string') ids.add(row.stack);
    for (const id of table?.delete ?? []) if (typeof id === 'string') ids.add(id);
    return ids;
}

/** The fields of a definition the table reads, as the witness takes them: `{ name, desc, path }` (null when the def has none). */
export function tableDefWitness(def) {
    return { name: def.name, desc: typeof def.desc === 'string' ? def.desc : null, path: Array.isArray(def.path) ? [...def.path] : null };
}

/**
 * The items the table's renames land on (H20: a rename onto another item's name points the stack at it): for each edit with a name,
 * `[name, the resolved item's ID or the resolution's status, that item's witness or null]`, in the order given.
 */
export function renameTargets(inv, table) {
    return (Array.isArray(table?.edit) ? table.edit : []).filter(row => typeof row?.name === 'string').map(row => {
        const found = resolveDef(inv, cleanName(row.name));
        const def = found.status === 'found' ? inv.defs?.[found.id] : null;
        return [row.name, found.status === 'found' ? found.id : found.status, def ? { ...tableDefWitness(def), kind: def.kind, stack: def.stack } : null];
    });
}
