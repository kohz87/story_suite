// Composes the game screen: the frame, the phone home, and the pages (each page is a builder that returns its node, drawn fresh on each open).
import { h } from '../kit/dom.js';
import { createGameFrame } from './frame.js';
import { buildPhoneHome } from './phone-home.js';
import { gameNavItems, gamePageLabel } from './nav-items.js';

/**
 * Creates the game screen. Options: `doc`, `title`, `pages` ({ [pageId]: () => node }), `homeSub` (() => { [pageId]: short line }),
 * `initial` (the page drawn at once; the phone home by default, the caller passes 'people' on a desktop), `onClose()`.
 * Returns { el, open(id), show(id), refresh(), current() }; open('home') shows the phone home, and a page id without a builder shows a plain "not built yet" line.
 */
export function createGameScreen(options = {}) {
  const { doc = globalThis.document, title = 'Game screen', pages = {}, homeSub = () => ({}), initial = 'home', onClose = null } = options;
  let current = 'home';
  const frame = createGameFrame({ doc, title, onPick: id => show(id), onClose });

  function homeNode() {
    const subs = homeSub() ?? {};
    return buildPhoneHome(gameNavItems().map(item => ({ id: item.id, label: item.label, sub: subs[item.id] ?? null })), id => show(id));
  }

  function pageNode(id) {
    if (id === 'home') return homeNode();
    const build = pages[id];
    if (typeof build === 'function') return build() ?? null;
    return h('p', { class: 'fine', dataset: { pending: id } }, 'This page is not built yet.');
  }

  function show(id) {
    const page = id === 'home' || gameNavItems().some(item => item.id === id) ? id : 'home';
    current = page;
    frame.show(page, pageNode(page), gamePageLabel(page));
    return frame.body;
  }

  show(initial);

  return {
    el: frame.el,
    open: show,
    show,
    refresh: () => show(current),
    current: () => current,
  };
}
