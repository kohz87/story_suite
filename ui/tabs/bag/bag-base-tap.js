// The Bag tab's tap on a place fold: "Make my base" (or "Not my base" on a base), sent as one guarded Bag Edit (ctx.onBase(place, on)), so it replays.
// A refusal (a ninth base) is said in the same line.

import { h } from '../../kit/dom.js';

/** `top` (a place's top, with `place` and, once a base is marked, `base`), ctx.onBase → the row with its one button. */
export function baseTap(top, ctx) {
  const say = h('span', { class: 'bag-bt-say', role: 'status' });
  const on = !top.base;
  const button = h('button', { type: 'button', class: 'bag-bt-btn', onClick: async () => {
    button.disabled = true;
    say.textContent = '';
    const answer = await ctx.onBase(top.place, on);
    if (answer?.ok === false) { button.disabled = false; say.textContent = answer.message ?? 'The Bag did not take that.'; }
  } }, on ? 'Make my base' : 'Not my base');
  return h('div', { class: 'bag-basetap' }, button, say);
}
