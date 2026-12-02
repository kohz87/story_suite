// The free-form table draft's text changes (H17): a row's name, description or category path (for an existing row, its definition's, so every
// row of that definition shows it), and a group renamed (every item whose path lies in it gets the new levels). Each returns a new draft.

import { renameUnder } from '../../../modules/inventory/bag-path-ops.js';

/** Sets `field` ('name', 'desc' or 'path') of the row `key`. A blank name is no change; a path is a list of levels. */
export function setRowFieldDraft(draft, key, field, value) {
  if (field === 'name' && !String(value ?? '').trim()) return draft;
  if (key.startsWith('new:')) {
    const ref = key.slice(4);
    return { ...draft, added: draft.added.map(row => (row.ref === ref ? { ...row, [field]: field === 'name' ? String(value).trim() : value } : row)) };
  }
  const row = draft.rows[key];
  if (!row) return draft;
  const now = field === 'name' ? String(value).trim() : value;
  return { ...draft, defs: { ...draft.defs, [row.def]: { ...draft.defs[row.def], [field]: now } } };
}

/** Renames the group `from` (a path of levels) to `to` (a path of levels): every definition and added row inside it takes the new levels. */
export function renamePathDraft(draft, from, to) {
  const defs = Object.fromEntries(Object.entries(draft.defs).map(([id, def]) => [id, { ...def, path: renameUnder(def.path, from, to) }]));
  const added = draft.added.map(row => ({ ...row, path: renameUnder(row.path, from, to) }));
  return { ...draft, defs, added };
}
