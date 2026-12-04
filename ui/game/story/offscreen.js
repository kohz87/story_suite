// Builds the Off-screen list: the people and plans the story is not with, nearest first, each with what they are doing. Plan content: behind the spoiler switch.
// offscreen = { count, items: [{ name, doing, distance (days of travel; null: unknown) }] } (no items while the plan is hidden).
import { h } from '../../kit/dom.js';
import { spoilerGate } from './spoiler-gate.js';

/** Returns a copy sorted nearest first (a missing distance counts as farthest); ties keep their order. */
export function nearestFirst(people = []) {
  const rank = p => (Number.isFinite(p?.distance) ? p.distance : Number.POSITIVE_INFINITY);
  return people.map((p, index) => ({ p, index })).sort((a, b) => (rank(a.p) - rank(b.p)) || (a.index - b.index)).map(x => x.p);
}

/** Builds the list; the names and the lines show only while the plan is shown. */
export function buildOffscreen(offscreen = {}, { shown = false } = {}) {
  const count = offscreen.count ?? 0;
  const body = count === 0 ? h('div', { class: 'gbox' }, h('p', { class: 'ghint' }, 'No one is off-screen.'))
    : spoilerGate(shown, () => nearestFirst(offscreen.items ?? []).map(p => h('div', { class: 'gaway' }, h('b', null, p.name ?? ''), h('small', null, p.doing ?? ''))), { count });
  return h('div', { class: 'goff', dataset: { card: 'offscreen' } }, body);
}
