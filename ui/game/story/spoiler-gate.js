// Shows plan content only while the plan is shown (the spoiler switch); while it is hidden, a lock line says what is there, with no content in the DOM.
import { h } from '../../kit/dom.js';

/** Returns `render()` when shown, else a locked line ("3 beats are hidden"). `count` (optional) gives the number in the line. */
export function spoilerGate(shown, render, { label = 'The plan is hidden', count = null } = {}) {
  if (shown === true) return render();
  const words = Number.isFinite(count) ? `${count} ${count === 1 ? 'item is' : 'items are'} hidden` : label;
  return h('div', { class: 'hiddenrow', dataset: { locked: 'true' } }, h('i', { 'aria-hidden': 'true' }, '🔒'), words);
}
