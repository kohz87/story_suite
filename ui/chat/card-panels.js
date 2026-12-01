// What each tab under the newest reply's card shows: Here draws the people here and their thoughts; You, Bag, World and Journal are the suite's own
// tab views, drawn in the chat on a light panel. A tab that wants another screen opens the suite there.
import { h } from '../kit/dom.js';
import { hereCard } from './here-card.js';
import { createTabViews } from '../shell/tab-views.js';
import { applyTheme } from '../theme/apply.js';
import { GLASS_LIGHT } from '../theme/tokens.js';

const VIEW = Object.freeze({ you: 'party', bag: 'bag', world: 'world', journal: 'journal' });
const empty = () => h('p', { class: 'cp-none' }, 'Nothing here yet.');

function herePanel(card, onOpenPerson) {
  const people = Array.isArray(card?.here) ? card.here : [];
  const thoughts = Array.isArray(card?.chatter) ? card.chatter : [];
  if (!people.length && !thoughts.length) return empty();
  return [
    people.length ? h('div', { class: 'here' }, people.map(person => hereCard(person, onOpenPerson))) : null,
    thoughts.map(row => h('p', { class: 'ch' }, h('b', `${row.name}:`), ' ', h('q', row.text))),
  ];
}

/**
 * The panels of the card's tabs → { sig(tab, card) → what the panel was drawn from (a change draws it again), node(tab, card) → its content }.
 * `port` the suite's port (none: only Here has content); `prefs`, `backStack`, `doc` as the suite's tabs take them;
 * `onSuite(tab)` opens the suite on a tab; `onOpenPerson(id, name)` opens a person's page.
 */
export function createCardPanels({ port = null, prefs = null, backStack = null, doc = globalThis.document, onSuite = () => {}, onOpenPerson = () => {} } = {}) {
  const viewOf = tab => (VIEW[tab] ? port?.view(VIEW[tab]) ?? null : null);

  function suiteTab(tab) {
    const vm = viewOf(tab);
    if (!vm) return empty();
    // (the suite's styles are scoped to its root class, so the panel wears it; `su-embed` takes the window's own box away again: reply-card.css)
    const root = h('div', { class: 'su-root su-embed' });
    applyTheme(root, GLASS_LIGHT, { scheme: 'light' });
    const go = (to, args) => {
      if (to === 'people' && args?.personId) onOpenPerson(args.personId, '');
      else if (to && to !== VIEW[tab]) onSuite(to);
      if (args && to !== 'people') port.command('suite.go', { tab: to, ...args });
    };
    const build = createTabViews({ port, prefs, backStack, back: backStack, doc, go, sheetHost: root, width: () => root.clientWidth ?? 0, refresh: () => {} });
    const body = build(VIEW[tab], vm);
    if (body) root.appendChild(body);
    return body ? root : empty();
  }

  return {
    sig: (tab, card) => JSON.stringify(tab === 'here' ? [card?.here, card?.chatter] : viewOf(tab)),
    node: (tab, card) => (tab === 'here' ? herePanel(card, onOpenPerson) : suiteTab(tab)),
  };
}
