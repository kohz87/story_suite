// Composes the game screen: the frame, the phone home, and the pages (each page is a builder that returns its node, drawn fresh on each open and redraw).
import { h } from '../kit/dom.js';
import { createGameFrame } from './frame.js';
import { buildPhoneHome } from './phone-home.js';
import { gameNavItems, gamePageLabel } from './nav-items.js';

/**
 * Creates the game screen. Options: `title`, `pages` ({ [pageId]: (memo) => node }; `memo` is that page's own object, kept between redraws),
 * `links` ({ [pageId]: () => void }: a nav item that opens another window instead of a page), `homeSub` (() => { [pageId]: short line }),
 * `head` (() => { portrait, name, sub }), `initial` (the page drawn at once; the phone home by default, the caller passes 'people' on a desktop), `onClose()`.
 * Returns { el, body, show(id), refresh(), current() }; show('home') shows the phone home, and a page id without a builder shows a plain "not built yet" line.
 */
export function createGameScreen(options = {}) {
  const { title = 'Game screen', pages = {}, links = {}, homeSub = () => ({}), head = () => ({}), initial = 'home', onClose = null } = options;
  let current = 'home';
  const memos = new Map();
  const memoOf = id => { if (!memos.has(id)) memos.set(id, {}); return memos.get(id); };
  const frame = createGameFrame({ title, onPick: id => show(id), onClose });

  function homeNode() {
    const subs = homeSub() ?? {};
    return buildPhoneHome(gameNavItems().map(item => ({ id: item.id, label: item.label, sub: subs[item.id] ?? null })), id => show(id));
  }

  function pageNode(id) {
    if (id === 'home') return homeNode();
    const build = pages[id];
    if (typeof build === 'function') return build(memoOf(id)) ?? null;
    return h('p', { class: 'ghint', dataset: { pending: id } }, 'This page is not built yet.');
  }

  function show(id) {
    if (typeof links[id] === 'function') { links[id](); return frame.body; }
    const page = id === 'home' || gameNavItems().some(item => item.id === id) ? id : 'home';
    current = page;
    frame.setHead(head() ?? {});
    return frame.show(page, pageNode(page), gamePageLabel(page));
  }

  // The same page drawn again from a fresh read, where the reader left it: its scroll place is kept.
  function refresh() {
    const at = frame.body.scrollTop;
    show(current);
    frame.body.scrollTop = at;
  }

  show(initial);

  return { el: frame.el, body: frame.body, show, refresh, current: () => current };
}
