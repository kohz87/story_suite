// Builds one folding section under a reply: a header button (its title, then its one-line summary, which shows folded or open) and, while open, its body.
import { h } from '../kit/dom.js';

/**
 * `{ id, title, summary, open, onToggle(id, open), body }`: `summary` is the child nodes of the one-line summary (chips, a count), `body` the nodes
 * of the open part (drawn only while open). → the section element; a tap calls onToggle(id, the new state).
 */
export function foldSection({ id, title, summary = null, open = false, onToggle = () => {}, body = null } = {}) {
  const head = h(
    'button',
    { type: 'button', class: 'rfold-h', 'aria-expanded': String(open === true), dataset: { fold: id }, onClick: () => onToggle(id, open !== true) },
    h('span', { class: 'rfold-t' }, title),
    h('span', { class: 'rfold-s' }, summary),
  );
  return h(
    'section',
    { class: ['rfold', open ? 'open' : 'shut'], dataset: { section: id } },
    head,
    open ? h('div', { class: 'rfold-b' }, body) : null,
  );
}
