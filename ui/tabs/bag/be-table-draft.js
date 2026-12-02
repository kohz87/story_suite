// The free-form Bag table's draft (H17): what the reader has changed in the table until Save (Cancel drops it). Rows are keyed by stack ID; a
// row added in this Save is keyed `new:<ref>`. Each change returns a new draft. Pure.

import { keyOf, whereOf } from './bag-edit-where.js';
import { pathOfDef } from '../../../modules/inventory/bag-table-model.js';

/** The draft of a table model: every item's quantity and destination, each definition's name, description and path, and no added rows. */
export function newTableDraft(model) {
  const rows = {};
  const defs = {};
  for (const item of model.items) {
    rows[item.stack] = { def: item.defId, qty: item.qty, where: keyOf(whereOf(item)), deleted: false };
    defs[item.defId] ??= { name: item.name, desc: item.desc, path: [...item.path] };
  }
  return { rows, defs, added: [], made: 0 };
}

/** Sets a row's quantity, destination (a choice key) or deleted flag (a row added in this Save has no deleted flag): `patch` names only what changes. */
export function setRowDraft(draft, key, patch) {
  if (key.startsWith('new:')) {
    const ref = key.slice(4);
    if (!draft.added.some(row => row.ref === ref)) return draft;
    return { ...draft, added: draft.added.map(row => (row.ref === ref ? { ...row, ...patch } : row)) };
  }
  const row = draft.rows[key];
  if (!row) return draft;
  return { ...draft, rows: { ...draft.rows, [key]: { ...row, ...patch } } };
}

/** Adds a row: `{ name, qty, desc, path, where }` (a blank name adds nothing; no path is the Goods group, where the engine's kind for a plain item puts it). Its key is `new:<ref>`, its ref `r<n>`. */
export function addRowDraft(draft, row) {
  const name = String(row.name ?? '').trim();
  if (!name) return draft;
  const ref = `r${draft.made + 1}`;
  const added = { ref, name, qty: Math.max(1, Number(row.qty) || 1), desc: String(row.desc ?? '').trim(), path: row.path?.length ? [...row.path] : pathOfDef({ kind: 'goods' }), where: row.where ?? 'loose' };
  return { ...draft, made: draft.made + 1, added: [...draft.added, added] };
}

/** Deletes a row: an existing one is marked deleted (Save deletes it); a row added in this Save is dropped. */
export function deleteRowDraft(draft, key) {
  if (key.startsWith('new:')) return { ...draft, added: draft.added.filter(row => `new:${row.ref}` !== key) };
  return setRowDraft(draft, key, { deleted: true });
}
