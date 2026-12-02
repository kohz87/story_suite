// The Bag text window's status line (H20): "✓ 13 items in 6 groups · 1 new group · ready to save" while every line reads, or "2 lines to
// fix" while some do not (Save waits). On a phone only "✓ ready to save" shows: the counts are their own span (bag-text-edit.css).

import { h } from '../../kit/dom.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The status element for `plan` (planBagText's answer): `{ el, ok }`. */
export function bagTextStatus(plan) {
  const lines = new Set((plan?.errors ?? []).map(error => error.line)).size;
  if (lines) return { el: h('span', { class: 'bt-st bad', role: 'status' }, `${plural(lines, 'line', 'lines')} to fix`), ok: false };
  const groups = new Set((plan?.parsed?.groups ?? []).filter(group => group.items.length).map(group => group.key));
  const items = plan?.parsed?.items?.length ?? 0;
  const fresh = [...(plan?.fresh ?? [])].filter(key => groups.has(key)).length;
  const counts = `${plural(items, 'item', 'items')} in ${plural(groups.size, 'group', 'groups')} · ${fresh ? `${plural(fresh, 'new group', 'new groups')} · ` : ''}`;
  return { el: h('span', { class: 'bt-st', role: 'status' }, '✓ ', h('span', { class: 'bt-counts' }, counts), 'ready to save'), ok: true };
}
