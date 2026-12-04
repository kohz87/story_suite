// The tab row that opens under the newest reply's card on a tap: You, Bag, Here, World, Journal. One tab is open at a time; the open tab's tap shuts it.
import { h } from '../kit/dom.js';

/** The tabs in their fixed order ([{ id, label }]); the contents are the tab components' (other lanes), not this file's. */
export const CARD_TABS = Object.freeze([
  Object.freeze({ id: 'you', label: 'You' }),
  Object.freeze({ id: 'bag', label: 'Bag' }),
  Object.freeze({ id: 'here', label: 'Here' }),
  Object.freeze({ id: 'world', label: 'World' }),
  Object.freeze({ id: 'journal', label: 'Journal' }),
]);

// The tab a change line belongs to, by its glyph (replyLines' rows).
const TOUCHES = Object.freeze({ item: 'bag', coin: 'bag', people: 'here', road: 'world', quest: 'journal', 'quest-done': 'journal', up: 'you' });

/** The tab a tap on the card opens first: the part this reply touched (its first applied change line that names one), else You. */
export function touchedTabOf(lines) {
  const hit = (Array.isArray(lines) ? lines : []).find(row => row?.applied !== false && TOUCHES[row?.glyph]);
  return hit ? TOUCHES[hit.glyph] : 'you';
}

/**
 * `{ open, onTab(id|null), panel }`: `open` the open tab's id or null, `onTab` hears a tap (null when the open tab is tapped again), `panel` the
 * node the open tab shows (drawn under the row). → the element.
 */
export function cardTabs({ open = null, onTab = () => {}, panel = null } = {}) {
  const shown = CARD_TABS.some(tab => tab.id === open) ? open : null;
  return h(
    'div',
    { class: ['ctabs', shown ? 'open' : 'shut'] },
    h('div', { class: 'tr', role: 'tablist' }, CARD_TABS.map(tab => h(
      'button',
      {
        type: 'button',
        role: 'tab',
        class: ['tb', tab.id === shown ? 'on' : null],
        'aria-selected': String(tab.id === shown),
        dataset: { tab: tab.id },
        onClick: () => onTab(tab.id === shown ? null : tab.id),
      },
      tab.label,
    ))),
    shown && panel ? h('div', { class: 'tp', role: 'tabpanel', dataset: { panel: shown } }, panel) : null,
  );
}
