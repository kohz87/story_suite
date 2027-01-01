// The "From the opening" row of the You tab (skills) and the Bag (things): what the greeting gives the reader's character with their first message. Only shown, never changed here.
import { h } from '../kit/dom.js';

/** `rows` [{ name, note, desc }] (none: null). → the row's element. */
export function startRow(rows) {
  if (!Array.isArray(rows) || !rows.length) return null;
  return h('div', { class: 'you-always', dataset: { part: 'start' } },
    h('div', { class: 'you-al-text' },
      h('b', null, 'From the opening'),
      rows.map(({ name, note, desc }) => h('p', null, `${name}${note ? ` (${note})` : ''}${desc ? `: ${desc}` : ''}`)),
      h('small', null, 'Yours once you send your first message.')));
}
