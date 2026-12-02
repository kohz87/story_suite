// What a drop on a target means in the free-form table draft (H17): a group (its levels become the row's definition's path) or a destination
// (a choice key from bag-edit-where.js: loose, in:<container>, worn, give:<person>, left:<place>). Pure.

import { setRowDraft } from './be-table-draft.js';
import { setRowFieldDraft } from './be-table-draft-fields.js';

/** `target` is `{ group: [levels] }` or `{ where: key }`; returns the draft with the row `key` moved there (an unknown target is no change). */
export function dropOn(draft, key, target) {
  if (target.group) return setRowFieldDraft(draft, key, 'path', [...target.group]);
  if (target.where) return key.startsWith('new:') ? moveAdded(draft, key, target.where) : setRowDraft(draft, key, { where: target.where });
  return draft;
}

function moveAdded(draft, key, where) {
  const ref = key.slice(4);
  if (!draft.added.some(row => row.ref === ref)) return draft;
  return { ...draft, added: draft.added.map(row => (row.ref === ref ? { ...row, where } : row)) };
}
