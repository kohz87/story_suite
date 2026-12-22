// What the lines of the Bag text weigh and what each bag, mount and cart holds, for the Bag's Weight column, its bars and its load chips. A `weigh` says
// what an item line and a carrier itself weigh: by the stacks the lines show (the Bag tab, the same numbers as load-people.js), or by the
// text as it is typed (the Edit's preview). A keepsake is 1; a story mount or cart is no item and weighs nothing. Pure over parseBagText's answer.

import { weightFor, gearDefine } from './gear/stats.js';
import { defaultDef } from './state-parts/shape.js';
import { resolveDef } from '../scene/names-parts/resolve.js';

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

// What one of a name the Bag has nothing of weighs once saved: the item it was before (`gone`, bag-answers.js), else a new one by what its name says it is
// (defineByName's own steps; a pack's item or a module's rules for a new thing are not known here).
const goneOf = (gone, name) => (gone ? gone.defs[resolveDef(gone, name).ids[0]] : undefined);
const newWeight = name => weightFor(gearDefine(defaultDef('story/new', String(name))));

/**
 * By the text, as the Save leaves it: a weight written on a line is that line's, and that of a new line of the same name; an item with no words weighs its default;
 * a renamed one by its new name, a new one by its name. `was` (planBagText's, undefined in a text not matched to the Bag): what each line and header was.
 */
export function weighText(parsed, model = {}) {
  const items = parsed?.items ?? [];
  const written = new Set(items.map(item => low(item.name)));
  const typed = new Map(items.filter(item => Number.isSafeInteger(item.weight)).map(item => [low(item.name), item.weight]));
  const byName = new Map((model.items ?? []).map(item => [low(item.name), item]));
  const boxes = new Map((model.items ?? []).filter(item => item.carrier).map(item => [low(item.name), item]));
  const named = name => byName.get(low(name)) ?? byName.get(low(numbered(name)));
  const plain = item => item.baseWeight ?? (Number.isSafeInteger(item.weight) ? item.weight : 1);
  const again = name => { const def = goneOf(model.gone, name); return def ? weightFor(def) : undefined; };
  const renamed = (item, name) => again(name) ?? weightFor({ kind: item.kind, slot: item.slot, name });
  const unit = row => {
    if (Number.isSafeInteger(row.weight)) return row.weight;
    const { item, newName } = row.was ?? {};
    if (item && !newName) return plain(item);
    // (its own weight taken off with the new name: the default of the item the name is)
    if (item) return item.ownWeight === undefined ? renamed(item, row.name) : weightFor({ ...(goneOf(model.gone, row.name) ?? { kind: item.kind, slot: item.slot }), name: row.name, weight: undefined });
    const other = named(row.name);
    return typed.get(low(row.name)) ?? (other ? plain(other) : again(row.name) ?? newWeight(row.name));
  };
  const box = row => {
    const { item, newName } = row.was ?? {};
    if (item) return newName ? item.ownWeight ?? renamed(item, row.plain ?? row.name) : item.weight;
    const other = named(row.name);
    if (!other) return again(row.name) ?? newWeight(row.name);
    return written.has(low(row.name)) ? typed.get(low(row.name)) ?? plain(other) : other.weight;
  };
  // (a keepsake is one item whatever it is called, and so is what is given; a stack a companion owns and wears weighs what it does)
  const worn = new Set((model.items ?? []).filter(item => item.owner !== 'party' && item.worn && item.place === null).map(item => `${item.owner}\u0000${low(item.name)}`));
  const kept = row => isWorn(row) && row.root.kind === 'keep' && (row.was === undefined ? !worn.has(`${row.owner}\u0000${low(row.name)}`) : row.was?.stays !== true);
  const lots = row => (row.was ? row.was.item?.qty : (boxes.get(low(row.name)) ?? boxes.get(low(numbered(row.name))))?.qty) ?? 1;
  return { item: row => line(kept(row) ? 1 : unit(row), row.qty), carrier: row => (row.story ? 0 : box(row) * lots(row)) };
}

const isWorn = row => !row.root.inventory && !row.carrier;

/** Marks each line and header of the edited text with what it was (`was`: `{ item, newName, stays? }`, null for a new one), for weighText. `pairs` the lines matched, `ids` Map header key → stack, `renamed` the stacks a header renames, `items` Map stack → the model's. */
export function markWas(parsed, { pairs, ids, renamed, items }) {
  const starts = new Map(pairs.map(([start, now]) => [now.line, start]));
  for (const row of parsed.items) {
    const start = starts.get(row.line);
    const item = items.get(start?.ref?.stack);
    row.was = item ? { item, newName: row.name !== start.name, stays: start.root.kind === 'keep' && isWorn(start) && start.owner === row.owner } : null;
  }
  for (const row of parsed.carriers.values()) {
    const item = items.get(ids.get(row.key));
    row.was = item ? { item, newName: renamed.has(item.stack) } : null;
  }
}

/** What each carrier of `parsed` holds, all the way down (a bag in it with its own weight): Map key → weight. */
export function heldWeights(parsed, weigh) {
  const held = new Map([...parsed.carriers.keys()].map(key => [key, 0]));
  const put = (key, weight) => { for (let at = key; at; at = parsed.carriers.get(at)?.parent) held.set(at, (held.get(at) ?? 0) + weight); };
  for (const item of parsed.items) put(item.carrier, weigh.item(item).weight);
  for (const row of parsed.carriers.values()) put(row.parent, weigh.carrier(row));
  return held;
}
