// The Bag tab's folding groups (H22, Bag v4), the nesting of the Edit's preview: one fold per person (you, each
// companion) and per place (Place › each place) with its tags ("base 30", "here" / "not here"), and inside it each carrier and category as a tinted bar
// indented 18px a level ("bag 7 / 10", "mount 25 / 120", "mount 1 / 50, stabled": what it holds of its room, red when over; then what it weighs itself) that folds on its own, then the rows with their names indented by
// level, each with Edit and Drop (a keepsake with Take back). Every fold keeps its open state on this device. Draws ui/select/bag-tree-view.js.

import { h } from '../../kit/dom.js';
import { foldBlock, savedFold } from '../../kit/fold-block.js';
import { bagLine } from './bag-line.js';
import { keepsakeLine } from './keepsake-line.js';
import { leftBehind } from './bag-left-behind.js';
import { baseTap } from './bag-base-tap.js';

const TAG = { base: 'bag-tag base', away: 'bag-tag away', here: 'bag-tag here', car: 'bag-tag car', own: 'bag-tag own' };
const tagsOf = node => node.tags.map(tag => h('small', { class: `${TAG[tag.tone] ?? 'bag-tag'}${tag.over ? ' over' : ''}` }, tag.text));

// One row at its level, an item or a keepsake: tapping it opens its details (H26: no buttons on a row).
function rowOf(row, ctx) {
  const el = row.keep ? keepsakeLine({ name: row.name, description: row.desc }, row.keep.person, ctx, row) : bagLine({ ...row, stack: row.stack ?? '' }, ctx);
  el.style.setProperty('--lv', String(row.level));
  return el;
}

// A carrier's or a category's bar and what is under it, folding on its own (a stabled mount starts folded).
function subOf(node, ctx, asset) {
  const key = `bag.fold.${node.key}`;
  const fold = savedFold(ctx.prefs, key, !(asset && node.carrier));
  const details = h('details', { class: node.carrier ? 'bag-sub bag-carrier' : 'bag-sub', open: fold.open ? true : null, dataset: { fold: node.key } },
    h('summary', { style: `--lv:${node.level}` }, h('span', { class: 'bag-sub-title' }, node.title), ...tagsOf(node), h('small', { class: 'bag-sub-count' }, String(node.count)), node.about ? h('span', { class: 'bag-desc' }, node.about) : null),
    h('div', { class: 'bag-sub-body' }, node.rows.map(row => rowOf(row, ctx)), node.subs.map(child => subOf(child, ctx, asset))));
  details.addEventListener('toggle', () => fold.onToggle(details.open === true));
  return details;
}

// One top group's fold: its tags (with a base's "Base"), its rows, then its carriers and categories.
function topFold(top, ctx, lead = null) {
  const fold = foldBlock({
    title: top.title, count: top.count, key: `bag.${top.key}`,
    body: [...(lead ? [lead] : []), ...(ctx.onBase && top.place ? [baseTap(top, ctx)] : []), ...top.rows.map(row => rowOf(row, ctx)), ...top.subs.map(node => subOf(node, ctx, top.kind === 'asset'))],
    ...savedFold(ctx.prefs, `bag.fold.${top.key}`, true),
  });
  fold.classList.add('bag-l1', 'bag-tree', `bag-${top.kind}`);
  const count = fold.querySelector('summary > .su-fold-count');
  for (const tag of tagsOf(top)) fold.querySelector('summary').insertBefore(tag, count);
  return fold;
}

/**
 * → the folds of `tree` (`[top]`); ctx = { prefs, onOpen(row), onRemoveAll(stacks)?, onBase(place, on)? }. A group with nothing in it is left out. When the reader has marked
 * a base (a place's top with `base`): the people first as always, then the bases (open, marked "Base"), then "Left behind" with the other places, folded shut.
 */
export function bagTreeFolds(tree, ctx = {}) {
  const tops = (Array.isArray(tree) ? tree : []).filter(top => top.count || top.subs.length);
  if (!tops.some(top => top.base !== undefined)) return tops.map(top => topFold(top, ctx));
  const places = tops.filter(top => top.kind === 'asset');
  return [...tops.filter(top => top.kind !== 'asset').map(top => topFold(top, ctx)), ...places.filter(top => top.base).map(top => topFold(top, ctx)),
    leftBehind(places.filter(top => !top.base), (top, lead) => topFold(top, ctx, lead), ctx)].filter(Boolean);
}
