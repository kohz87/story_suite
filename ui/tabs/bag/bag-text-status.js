// The Bag text window's status line (H20; H22 Bag v4): "✓ 16 items · Rav 32 / 40 · Ys 36 / 150 · ready to save" while every line reads (a
// person at or over their limit in red, from 80 % in amber), or "2 lines to fix" while some do not (Save waits). On a phone only "✓ ready to
// save" shows: the counts are their own span (bag-text-edit.css).

import { h } from '../../kit/dom.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The status element for `plan` (planBagText's answer) and `loads` (textLoads'): `{ el, ok }`. */
export function bagTextStatus(plan, loads = []) {
  const lines = new Set((plan?.errors ?? []).map(error => error.line)).size;
  if (lines) return { el: h('span', { class: 'bt-st bad', role: 'status' }, `${plural(lines, 'line', 'lines')} to fix`), ok: false };
  const items = plan?.parsed?.items?.length ?? 0;
  const people = (Array.isArray(loads) ? loads : []).flatMap(row => [' · ', h('span', { class: `bt-stl ${row.level ?? 'normal'}` }, `${row.name} ${row.load} / ${row.limit}`)]);
  return { el: h('span', { class: 'bt-st', role: 'status' }, '✓ ', h('span', { class: 'bt-counts' }, plural(items, 'item', 'items'), ...people, ' · '), 'ready to save'), ok: true };
}
