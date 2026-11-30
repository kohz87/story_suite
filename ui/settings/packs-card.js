// Renders a world pack's character card row on Settings › Packs: "Make a card from this pack" (off with its reason), the question when a
// character of that name is there (make another with a suffix, or cancel) and the result line.
import { h } from '../kit/dom.js';

const MAKE = 'Make a card from this pack';

/**
 * `card` = the installed row's `card` view ({ id, on, note }); `state.card` = { asking ({ id, taken, other } or null), busy (pack id),
 * result ({ id, text }) } with `state.setCard(patch)` and `state.makeCard({ id, another })` (the page sends `packs.card.make`).
 * → the rows under the pack's own row.
 */
export function cardRows(card, state) {
  const own = state.card ?? {};
  const set = patch => state.setCard?.(patch);
  const busy = Boolean(own.busy);
  const button = h('button', { type: 'button', class: ['btn2', 'pri'], disabled: !card.on || busy, onClick: () => state.makeCard?.({ id: card.id, another: false }) }, MAKE);
  const row = h('div', { class: ['srow', 'pkcard'], dataset: { card: card.id } }, h('span', { class: 'lb' }, h('b', 'Character card'), h('small', card.note)), h('span', { class: 'ctl' }, button));
  const asking = own.asking?.id === card.id ? own.asking : null;
  const ask = asking ? h('div', { class: ['cfm', 'rec'] }, h('b', `A character named ${asking.taken} is already there`), h('small', `It is left as it is. You can make another one, named ${asking.other}.`),
    h('span', { class: 'ctl' }, h('button', { type: 'button', class: ['btn2', 'pri'], disabled: busy, onClick: () => state.makeCard?.({ id: card.id, another: true }) }, `Make ${asking.other}`),
      h('button', { type: 'button', class: 'btn2', onClick: () => set({ asking: null }) }, 'Cancel'))) : null;
  const words = own.busy === card.id ? 'Making the card…' : own.result?.id === card.id ? own.result.text : '';
  const result = words ? h('div', { class: 'srow wide' }, h('span', { class: 'lb' }, h('small', { role: 'status' }, words))) : null;
  return [row, ask, result];
}
