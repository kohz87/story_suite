// Builds the Threads list: the open threads the story is following (each its words and a status), behind the spoiler switch.
// threads = [{ title, status ('open' | 'closed'), text? }].
import { h } from '../../kit/dom.js';
import { spoilerGate } from './spoiler-gate.js';

/** Builds the Threads section; an empty list says so (the count is always shown, the words only while the plan is shown). */
export function buildThreads(threads = [], { shown = false } = {}) {
  const open = threads.filter(t => t && t.status !== 'closed');
  return h('section', { class: 'gthreads', dataset: { card: 'threads' } },
    h('div', { class: 'gsh' }, 'Threads', h('small', { class: 'gsh-note' }, String(open.length))),
    open.length === 0 ? h('p', { class: 'fine' }, 'No open threads.') : spoilerGate(shown, () => h('div', { class: 'gevents' },
      open.map(t => h('div', { class: 'gevent' }, h('span', null, t.title ?? ''), h('span', { class: 'gevent-date' }, t.status ?? 'open')))), { count: open.length }));
}
