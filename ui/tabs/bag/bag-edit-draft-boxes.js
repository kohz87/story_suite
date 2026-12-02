// The Bag Edit draft's container and destination changes (H10): make a container, rename one, remove one (what is in it goes Carried, loose), and
// move an item to another destination. Each returns a new draft.

/** A container made in this Save; its ref is `k<n>` and its stack ID `new:k<n>` (the engine makes it as a new carried item). */
export function addContainerDraft(draft, name) {
  const cleaned = String(name ?? '').trim();
  if (!cleaned) return draft;
  const ref = `k${draft.made.length + 1}`;
  return { ...draft, made: [...draft.made, { ref, name: cleaned }] };
}

/** Renames the container `stack` (its stack ID, or its ref when made in this Save); an empty name keeps the name it had when the window opened. */
export function renameContainerDraft(draft, stack, name) {
  const cleaned = String(name ?? '').trim();
  return {
    ...draft,
    containers: draft.containers.map(row => (row.stack === stack ? { ...row, name: cleaned || row.was || row.name } : row)),
    made: draft.made.map(row => (`new:${row.ref}` === stack ? { ...row, name: cleaned } : row)),
  };
}

/** Removes the container `stack`: what is in it goes Carried, loose; a container made in this Save is simply not made. */
export function removeContainerDraft(draft, stack) {
  const key = `in:${stack}`;
  const items = Object.fromEntries(Object.entries(draft.items).map(([id, item]) => [id, item.key === key ? { ...item, key: 'loose' } : item]));
  return {
    ...draft,
    items,
    containers: draft.containers.map(row => (row.stack === stack ? { ...row, removed: true } : row)),
    made: draft.made.filter(row => `new:${row.ref}` !== stack),
  };
}

/** Puts the item `stack` where `key` says (a choice key from bag-edit-where.js). */
export function setItemWhere(draft, stack, key) {
  const item = draft.items[stack];
  if (!item) return draft;
  return { ...draft, items: { ...draft.items, [stack]: { ...item, key } } };
}
