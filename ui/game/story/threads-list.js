// Builds the Threads box: the open threads the story is following (each its words and a status), behind the spoiler switch.
// threads = { count, items: [{ title, status }] } (no items while the plan is hidden).
import { h } from '../../kit/dom.js';
import { spoilerGate } from './spoiler-gate.js';

/** Builds the box; with no open thread it says so. */
export function buildThreads(threads = {}, { shown = false } = {}) {
  const count = threads.count ?? 0;
  const body = count === 0 ? h('p', { class: 'ghint' }, 'No open threads.') : spoilerGate(shown, () => (threads.items ?? []).map(t => h('div', { class: 'gline' }, h('span', null, t.title ?? ''), h('span', { class: 'gside-note' }, t.status ?? 'open'))), { count });
  return h('div', { class: 'gbox gevl', dataset: { card: 'threads' } }, body);
}
