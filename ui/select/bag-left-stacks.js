// The stacks "Remove all" takes from one place of the Bag tab: everything the Bag Edit model has left at that place (a left container with what is
// in it too), and what lies on a story mount stabled there, as the tab's rows show it, with the alike stacks that row joins. Pure.

const low = text => String(text ?? '').toLowerCase();

// Every row's `stack` in a place's top, its carriers' bars and categories too.
const rowStacks = node => [...node.rows.map(row => row.stack), ...node.subs.flatMap(rowStacks)].filter(Boolean);

/** `edit` (the inventory.bagEdit answer) and `top` (a place's top of the tab's tree, with its `place`) → the stack IDs, each once. */
export function stacksLeftAt(edit, top) {
  const items = Array.isArray(edit?.items) ? edit.items : [];
  const byStack = new Map(items.map(item => [item.stack, item]));
  const out = new Set(items.filter(item => item.place !== null && low(item.place) === low(top.place)).map(item => item.stack));
  for (const stack of rowStacks(top)) {
    const row = byStack.get(stack);
    out.add(stack);
    if (!row?.pile) continue;
    for (const mate of items) if (mate.pile === row.pile && mate.owner === row.owner && (mate.mount ?? null) === (row.mount ?? null) && (mate.place ?? null) === (row.place ?? null)) out.add(mate.stack);
  }
  return [...out];
}
