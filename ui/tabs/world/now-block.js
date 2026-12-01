// Builds the Here and now block of the World tab: one plain line per world-state item (a head and its text), no highlighting.
import { h } from '../../kit/dom.js';

/** The block from nowLines' output [{ head, text }]; null when there are no lines. */
export function nowBlock(lines = []) {
  if (!lines.length) return null;
  return h('section', { class: 'world-now card glass', dataset: { card: 'now' } },
    h('div', { class: 'ch' }, h('h3', null, 'Here and now')),
    h('div', { class: 'world-lines' }, lines.map(line => h('div', { class: 'world-line' }, h('b', null, line.head), h('span', null, line.text)))));
}
