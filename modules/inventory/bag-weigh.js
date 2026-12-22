// What the lines of the Bag text weigh and what each bag, mount and cart holds, for the Bag's Weight column, its bars and its load chips. A `weigh` says
// what an item line and a carrier itself weigh: by the stacks the lines show (the Bag tab, the same numbers as load-people.js), or by the
// text as it is typed (the Edit's preview). A keepsake is 1; a story mount or cart is no item and weighs nothing. Pure over parseBagText's answer.

const low = text => String(text ?? '').toLowerCase();
const line = (unit, qty) => ({ weight: unit * qty, each: unit });
const numbered = name => String(name ?? '').replace(/ \(\d+\)$/, '');

/** By the stacks: `refs` bagText's, `items` the Bag Edit model's → `{ item(row) → { weight, each }, carrier(row) → number }`; `each` null when the pieces of one line differ. */
export function weighStacks(items, refs) {
  const at = new Map(items.map(item => [item.stack, item]));
  const unit = stack => at.get(stack)?.weight ?? 0;
  return {
    item: row => {
      const ref = refs[row.line - 1];
      if (!ref?.stack) return line(1, row.qty);
      const pieces = (ref.pile ?? [ref]).map(({ stack }) => stack);
      const weight = pieces.reduce((sum, stack) => sum + unit(stack) * (at.get(stack)?.qty ?? 0), 0);
      return { weight, each: pieces.every(stack => unit(stack) === unit(pieces[0])) ? unit(pieces[0]) : null };
    },
    // ("Sack x2" with something in it is one container of two sacks, and both weigh)
    carrier: row => { const stack = refs[row.line - 1]?.carrier; return row.story ? 0 : unit(stack) * (at.get(stack)?.qty ?? 0); },
  };
}

/** By the text: a weight written on a line of an item is every line's of that name; else what the item weighs with no words (`baseWeight`), a new one 1. */
export function weighText(parsed, model = {}) {
  const items = parsed?.items ?? [];
  const written = new Set(items.map(item => low(item.name)));
  const units = new Map((model.items ?? []).map(item => [low(item.name), (written.has(low(item.name)) ? item.baseWeight : undefined) ?? (Number.isSafeInteger(item.weight) ? item.weight : 1)]));
  const known = new Set(units.keys());
  for (const item of items) if (Number.isSafeInteger(item.weight)) units.set(low(item.name), item.weight);
  const unit = name => units.get(low(name)) ?? units.get(low(numbered(name))) ?? 1;
  const boxes = new Map((model.items ?? []).filter(item => item.carrier).map(item => [low(item.name), item.qty]));
  const lots = name => boxes.get(low(name)) ?? boxes.get(low(numbered(name))) ?? 1;
  const keepsakes = new Set((model.people ?? []).flatMap(person => (person.keepsakes ?? []).map(entry => `${person.id}\u0000${low(entry.name)}`)));
  // (a keepsake is one item whatever it is called; a stack a companion owns and wears weighs what it does)
  const kept = row => row.root.kind === 'keep' && !row.root.inventory && !row.carrier && (keepsakes.has(`${row.owner}\u0000${low(row.name)}`) || !known.has(low(row.name)));
  return { item: row => line(kept(row) ? 1 : unit(row.name), row.qty), carrier: row => (row.story ? 0 : unit(row.name) * lots(row.name)) };
}

/** What each carrier of `parsed` holds, all the way down (a bag in it with its own weight): Map key → weight. */
export function heldWeights(parsed, weigh) {
  const held = new Map([...parsed.carriers.keys()].map(key => [key, 0]));
  const put = (key, weight) => { for (let at = key; at; at = parsed.carriers.get(at)?.parent) held.set(at, (held.get(at) ?? 0) + weight); };
  for (const item of parsed.items) put(item.carrier, weigh.item(item).weight);
  for (const row of parsed.carriers.values()) put(row.parent, weigh.carrier(row));
  return held;
}
