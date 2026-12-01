// One keepsake under a person in the Bag's Equipment group: NPC State holds it (no quantity), so the only action is Take back, which the reader
// may use on a keepsake of theirs. ctx = { onTakeBack(person, name) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';

/** → the row for `entry` ({ name, description }) held by the person `person` (their id). */
export function keepsakeLine(entry, person, ctx = {}) {
  return h('div', { class: 'bag-row bag-keep', role: 'row', dataset: { person, keepsake: entry.name } },
    h('span', { class: 'bag-name', role: 'cell' }, entry.name),
    h('span', { class: 'bag-qty', role: 'cell' }, ''),
    h('span', { class: 'bag-desc', role: 'cell' }, entry.description ?? ''),
    h('span', { class: 'bag-acts' },
      button({ label: 'Take back', className: 'bag-take', ariaLabel: `Take back ${entry.name}`, onClick: () => ctx.onTakeBack?.(person, entry.name) })));
}
