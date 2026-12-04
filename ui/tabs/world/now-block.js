// Builds the Here and now box of the World tab: one plain line per world-state item (a head and its text), no highlighting.
import { h } from '../../kit/dom.js';
import { foldBlock, savedFold } from '../../kit/fold-block.js';

/** The box from nowLines' output [{ head, text }]; null when there are no lines. */
export function nowBlock(lines = [], { prefs = null } = {}) {
  if (!lines.length) return null;
  const box = foldBlock({
    title: 'Here and now', key: 'now', count: lines.length, ...savedFold(prefs, 'world.fold.now'),
    body: lines.map(line => h('div', { class: 'world-line' }, h('b', null, line.head), h('span', null, line.text))),
  });
  box.classList.add('world-now');
  return box;
}
