// The Bag tab's "Left behind" group (when the reader has marked a base): the places that are not a base, folded shut by default, each with a
// "Remove all" that asks once. Yes sends the stacks left there as one table delete (ctx.onRemoveAll(stacks), the Bag Edit's own path), so it replays.

import { h } from '../../kit/dom.js';
import { foldBlock, savedFold } from '../../kit/fold-block.js';

// The ask under a place's fold: Remove all, then "Remove everything left at X?" with Remove and Keep; the answer's refusal is said in the same line.
function removeAll(top, ctx) {
  const say = h('span', { class: 'bag-ra-say', role: 'status' });
  const row = h('div', { class: 'bag-removeall' });
  const ask = () => {
    const yes = h('button', { type: 'button', class: 'bag-ra-yes', onClick: async () => {
      yes.disabled = true;
      const answer = await ctx.onRemoveAll(top.stacks);
      if (answer?.ok === false) { yes.disabled = false; say.textContent = answer.message ?? 'The Bag did not take that.'; }
    } }, 'Remove');
    row.replaceChildren(h('span', null, `Remove everything left at ${top.place}?`), yes, h('button', { type: 'button', class: 'bag-ra-keep', onClick: () => start() }, 'Keep'), say);
  };
  const start = () => row.replaceChildren(h('button', { type: 'button', class: 'bag-ra-btn', onClick: ask }, 'Remove all'), say);
  start();
  return row;
}

/**
 * → the one fold "Left behind" over `tops` (the places that are not a base, each as `fold(top)` draws it), shut unless the reader opened it; with
 * `ctx.onRemoveAll` each place has its Remove all first in its body (`fold(top, lead)`: `lead` is that element, or null). null when there are none.
 */
export function leftBehind(tops, fold, ctx = {}) {
  if (!tops.length) return null;
  const body = tops.map(top => fold(top, ctx.onRemoveAll && top.stacks?.length ? removeAll(top, ctx) : null));
  const box = foldBlock({ title: 'Left behind', count: tops.reduce((sum, top) => sum + top.count, 0), key: 'bag.leftbehind', body, ...savedFold(ctx.prefs, 'bag.fold.leftbehind', false) });
  box.classList.add('bag-l1', 'bag-left-behind');
  return box;
}
