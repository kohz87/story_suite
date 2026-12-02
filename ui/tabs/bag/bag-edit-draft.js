// The Bag Edit window's draft (H10): what the reader has changed, held in the window until Save (Cancel drops it), and `planBagEdit`, which turns
// the changes into the one inventory.bagEdit payload (or null when nothing changed). A ref `c<n>` / `k<n>` names a category or container this
// Save makes; the engine reads it as `new:<ref>`. Pure.

import { whereOf, keyOf } from './bag-edit-where.js';

/** The draft of a model: categories in order, each item's category and destination, the containers listed and none made yet. */
export function newDraft(model) {
  return {
    categories: model.categories.map(row => ({ id: row.id, name: row.name, was: row.name, custom: row.custom, ref: null })),
    items: Object.fromEntries(model.items.map(item => [item.stack, { group: item.group ?? '', key: keyOf(whereOf(item)) }])),
    containers: model.containers.map(row => ({ stack: row.stack, name: row.name, was: row.name, removed: false })),
    made: [],
    places: [],
  };
}

/** The payload for the changes `draft` holds against `model`, or null when there are none. */
export function planBagEdit(model, draft) {
  const payload = { categories: { add: [], rename: [], order: [], set: [] }, containers: { add: [], rename: [], remove: [] }, moves: [] };
  const named = new Map(model.items.map(item => [item.stack, item]));
  for (const row of draft.categories) {
    if (row.ref) payload.categories.add.push({ ref: row.ref, name: row.name });
    else {
      const was = model.categories.find(other => other.id === row.id);
      if (was.name !== row.name) payload.categories.rename.push({ id: row.id, name: row.name });
    }
  }
  const order = draft.categories.map(row => (row.ref ? `new:${row.ref}` : row.id));
  if (payload.categories.add.length || order.some((id, index) => id !== model.categories[index]?.id)) payload.categories.order = order;
  for (const item of model.items) {
    const now = draft.items[item.stack];
    if (!now) continue;
    if (now.group !== (item.group ?? '')) payload.categories.set.push({ stack: item.stack, group: now.group });
    if (now.key !== keyOf(whereOf(item))) payload.moves.push({ stack: item.stack, ...destinationOf(draft, now.key) });
  }
  for (const row of draft.made) payload.containers.add.push({ ref: row.ref, name: row.name });
  for (const row of draft.containers) {
    if (row.removed) payload.containers.remove.push(row.stack);
    else if (named.get(row.stack) && named.get(row.stack).name !== row.name) payload.containers.rename.push({ stack: row.stack, name: row.name });
  }
  const lists = [...Object.values(payload.categories), ...Object.values(payload.containers), payload.moves];
  return lists.some(list => list.length) ? payload : null;
}

// The move a destination key means (the engine's `to` shape): `in:` and `left:` carry their ID or place.
function destinationOf(draft, key) {
  if (key === 'loose') return { to: 'carried', container: '' };
  if (key === 'worn') return { to: 'worn' };
  if (key.startsWith('in:')) return { to: 'carried', container: key.slice(3) };
  if (key.startsWith('give:')) return { to: 'give', person: key.slice(5) };
  return { to: 'left', place: key.slice(5) };
}
