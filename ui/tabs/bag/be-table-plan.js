// The free-form table draft's plan (H17): the one Save's `{ table, moves }` for the changes the draft holds against the model, or null when
// nothing changed. `table` is parseTable's shape (add, edit, delete); `moves` is the engine's move list (bag-edit-payload.js). Pure.

import { keyOf, whereOf } from './bag-edit-where.js';

/** The move a destination key means (the engine's `to` shape). */
export function destinationOf(key) {
  if (key === 'loose') return { to: 'carried', container: '' };
  if (key === 'worn') return { to: 'worn' };
  if (key.startsWith('in:')) return { to: 'carried', container: key.slice(3) };
  if (key.startsWith('give:')) return { to: 'give', person: key.slice(5) };
  return { to: 'left', place: key.slice(5) };
}

/** `{ table, moves }` for `draft` against `model`, or null. A definition's fields are sent once, on its first row that is not deleted. */
export function planBagTable(model, draft) {
  const table = { add: [], edit: [], delete: [] };
  const moves = [];
  const edits = new Map();
  const edit = (stack, change) => edits.set(stack, { ...(edits.get(stack) ?? { stack }), ...change });
  for (const row of draft.added) {
    table.add.push({ ref: row.ref, name: row.name, qty: row.qty, desc: row.desc, path: row.path });
    if (row.where !== 'loose') moves.push({ stack: `new:${row.ref}`, ...destinationOf(row.where) });
  }
  const sent = new Set();
  for (const item of model.items) {
    const row = draft.rows[item.stack];
    if (!row) continue;
    if (row.deleted) {
      // (worn gear is taken off first, in the same Save; a bag-worn pack and a left item are deleted as they are)
      if (item.worn && item.worn !== 'bag' && !item.place) moves.push({ stack: item.stack, to: 'carried', container: '' });
      table.delete.push(item.stack);
      continue;
    }
    if (row.qty !== item.qty) edit(item.stack, { qty: row.qty });
    if (!sent.has(item.defId)) {
      sent.add(item.defId);
      const def = draft.defs[item.defId];
      if (def.name !== item.name) edit(item.stack, { name: def.name });
      if (def.desc !== item.desc) edit(item.stack, { desc: def.desc });
      if (JSON.stringify(def.path) !== JSON.stringify(item.path)) edit(item.stack, { path: def.path });
    }
    if (row.where !== keyOf(whereOf(item))) moves.push({ stack: item.stack, ...destinationOf(row.where) });
  }
  table.edit = [...edits.values()];
  const any = table.add.length || table.edit.length || table.delete.length || moves.length;
  return any ? { table, moves } : null;
}
