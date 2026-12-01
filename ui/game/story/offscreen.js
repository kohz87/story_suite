// Builds the Off-screen list: the people the story is not with, nearest first, each with what they are doing. Plan content: behind the spoiler switch.
// people = [{ name, doing, distance (story hours or steps away; 0 is the same place) }].
import { h } from '../../kit/dom.js';
import { spoilerGate } from './spoiler-gate.js';

/** Returns a copy sorted nearest first (a missing distance counts as farthest); ties keep their order. */
export function nearestFirst(people = []) {
  const rank = p => (Number.isFinite(p?.distance) ? p.distance : Number.POSITIVE_INFINITY);
  return people.map((p, index) => ({ p, index })).sort((a, b) => (rank(a.p) - rank(b.p)) || (a.index - b.index)).map(x => x.p);
}

const lineOf = p => h('span', null, h('b', null, p.name ?? ''), ` ${p.doing ?? ''}`.trimEnd());

/** Builds the section; the names and the lines show only while the plan is shown. */
export function buildOffscreen(people = [], { shown = false } = {}) {
  const sorted = nearestFirst(people);
  const body = () => h('div', { class: 'gevents' }, sorted.map(p => h('div', { class: 'gevent' }, lineOf(p))));
  return h('section', { class: 'goff', dataset: { card: 'offscreen' } },
    h('div', { class: 'gsh' }, 'Off-screen, nearest first'),
    sorted.length === 0 ? h('p', { class: 'fine' }, 'Everyone is with you.') : spoilerGate(shown, body, { count: sorted.length }));
}
