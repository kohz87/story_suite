// Builds one People section: a folding box with its title and count over the section's portrait cards. Dead starts folded (open: false) and remembers the reader's choice through onToggle.
import { h } from '../../kit/dom.js';
import { foldBlock } from '../../kit/fold-block.js';

/**
 * `section` = { key, title, count }; `cards` = the built card nodes; `open` = whether the box starts open; `onToggle(open)` runs when the reader opens or closes it.
 */
export function peopleSection({ key, title, count = 0, cards = [], open = true, onToggle = null } = {}) {
  const grid = h('div', { class: 'pgrid', role: 'list', dataset: { section: key } }, cards.map(card => h('div', { role: 'listitem' }, card)));
  return foldBlock({ title, count, open, key: `people-${key}`, body: grid, onToggle });
}
