// Builds one compact Journal row: the title on the left and a short value on the right; a tap shows its detail lines and buttons under it.
import { h } from '../../kit/dom.js';

/**
 * A row: { id, title, value, tone ('late' or null), detail: (text or element)[] }. With nothing in `detail` the row is plain text;
 * else it is a button that shows and hides the detail.
 */
export function journalRow({ id, title, value = '', tone = null, detail = [] } = {}) {
  const parts = [h('span', { class: 'jnl-ntitle' }, title), h('small', { class: ['jnl-nwhen', tone] }, value)];
  const lines = detail.filter(Boolean);
  if (!lines.length) return h('div', { class: 'jnl-nrow', dataset: { row: id } }, parts);
  const more = h('div', { class: 'jnl-more', hidden: true }, lines.map(line => (typeof line === 'string' ? h('p', null, line) : line)));
  const head = h('button', { type: 'button', class: 'jnl-nrow', 'aria-expanded': 'false', dataset: { row: id } }, parts);
  head.addEventListener('click', () => {
    const open = more.hasAttribute('hidden');
    if (open) more.removeAttribute('hidden');
    else more.setAttribute('hidden', '');
    head.setAttribute('aria-expanded', String(open));
  });
  return h('div', { class: 'jnl-item' }, head, more);
}
