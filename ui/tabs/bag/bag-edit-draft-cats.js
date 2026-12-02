// The Bag Edit draft's category changes (H10): make one, rename one, move one up or down the list, and put an item in another category. Each returns
// a new draft; the window keeps the last one it was given.

const withList = (draft, categories) => ({ ...draft, categories });

/** A category made in this Save, at the end of the list; its ref is `c<n>` and its ID `new:c<n>` (the engine's form). */
export function addCategoryDraft(draft, name) {
  const cleaned = String(name ?? '').trim();
  if (!cleaned) return draft;
  const ref = `c${draft.categories.filter(row => row.ref).length + 1}`;
  return withList(draft, [...draft.categories, { id: `new:${ref}`, name: cleaned, custom: true, ref }]);
}

/** Renames the category `id` (its ID, or its `ref` when it was made in this Save); an empty name keeps the name it had when the window opened. */
export function renameCategoryDraft(draft, id, name) {
  const cleaned = String(name ?? '').trim();
  return withList(draft, draft.categories.map(row => (row.id === id ? { ...row, name: cleaned || row.was || row.name } : row)));
}

/** Moves the category `id` by `delta` places (-1 up, 1 down); a move past either end is no change. */
export function moveCategoryDraft(draft, id, delta) {
  const from = draft.categories.findIndex(row => row.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= draft.categories.length) return draft;
  const list = [...draft.categories];
  [list[from], list[to]] = [list[to], list[from]];
  return withList(draft, list);
}

/** Puts the item `stack` in category `group` (a category's ID or ref). */
export function setItemGroup(draft, stack, group) {
  const item = draft.items[stack];
  if (!item) return draft;
  return { ...draft, items: { ...draft.items, [stack]: { ...item, group } } };
}
