// Builds the phone home: the list the game screen opens on, one row per page with a short line beside its name.
import { h } from '../kit/dom.js';

/** Builds the home list from items ({ id, label, sub }); onOpen(id) runs when a row is tapped. Rows with no `sub` show only the label. */
export function buildPhoneHome(items = [], onOpen = null) {
  return h('ul', { class: 'ghome', role: 'list', dataset: { home: 'true' } },
    items.map(item => h('li', null, h('button', {
      type: 'button', class: 'ghome-row', dataset: { page: item.id }, onClick: () => onOpen?.(item.id),
    }, h('b', null, item.label), item.sub ? h('small', null, item.sub) : null, h('i', { 'aria-hidden': 'true' }, '›')))));
}
