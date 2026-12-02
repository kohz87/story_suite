// What the free-form table's part of a Save names and changes, as the replay guard witnesses it (H17): the stacks it edits or deletes (these are
// named in bag-edit-witness.js's closure), and the fields of a definition that the table reads (name, description, category path). Pure.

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
