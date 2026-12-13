// What each tab under the newest reply's card shows: the suite's own tab views (You, Bag, Here, World, Journal), drawn in the chat in the suite's
// dark look. A tab that wants another screen opens the suite there.
import { h } from '../kit/dom.js';
import { createTabViews } from '../shell/tab-views.js';
import { applyTheme } from '../theme/apply.js';
import { GLASS_DARK } from '../theme/tokens.js';

const VIEW = Object.freeze({ you: 'you', bag: 'bag', here: 'here', world: 'world', journal: 'journal' });
const GAME_PAGES = new Set(['people', 'calendar', 'story', 'pulse']);
const empty = () => h('p', { class: 'cp-none' }, 'Nothing here yet.');

/**
 * The panels of the card's tabs → { sig(tab) → what the panel was drawn from (a change draws it again), node(tab, focusPerson?) → its content }.
 * `port` the suite's port (none: every tab is empty); `prefs`, `backStack`, `doc` as the suite's tabs take them;
 * `onSuite(page)` opens the game screen on a page; `openWindow({ title, fill })` opens a window of the game screen's size over the dimmed page (the Skills Edit); `lift()` gives the suite's layer
 * for every other Edit window a tab opens (the Bag, an item, a quest, the World), so they float over the page too and not inside the card; `onOpenPerson(id, name)` opens a person's page. `focusPerson()` answers once with the person Here shows first.
 */
export function createCardPanels({ port = null, prefs = null, backStack = null, doc = globalThis.document, onSuite = () => {}, onOpenPerson = () => {}, openWindow = null, lift = null } = {}) {
  const viewOf = tab => (VIEW[tab] ? port?.view(VIEW[tab]) ?? null : null);

  // (`sig` read the view a moment ago, in the same draw: `node` takes that answer. It is let go when the draw is over, so a later draw reads again.)
  let held = null;
  const readFor = tab => { const vm = viewOf(tab); const mine = { tab, vm }; held = mine; queueMicrotask(() => { if (held === mine) held = null; }); return vm; };
  const take = tab => { const mine = held; held = null; return mine?.tab === tab ? mine.vm : viewOf(tab); };

  function node(tab, focusPerson = null) {
    const vm = take(tab);
    if (!vm) return empty();
    // (the suite's styles are scoped to its root class, so the panel wears it; `su-embed` takes the window's own box away again: reply-card.css)
    const root = h('div', { class: 'su-root su-embed' });
    applyTheme(root, GLASS_DARK, { scheme: 'dark' });
    const go = (to, args) => {
      if (to === 'people' && args?.personId) onOpenPerson(args.personId, '');
      else if (GAME_PAGES.has(to)) onSuite(to);   // (a tab stays in the chat row: the full tab host is not opened from a card)
      if (args && to !== 'people') port.command('suite.go', { tab: to, ...args });
    };
    const build = createTabViews({ port, prefs, backStack, back: backStack, doc, go, focusPerson, sheetHost: root, openWindow, ...(lift ? { lift } : {}), width: () => root.clientWidth ?? 0, refresh: () => {} });
    const body = build(VIEW[tab], vm);
    if (body) root.appendChild(body);
    return body ? root : empty();
  }

  return { sig: tab => JSON.stringify(readFor(tab)), node };
}
