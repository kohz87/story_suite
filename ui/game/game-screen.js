// Composes the game screen: the frame, the phone home, and the pages (each page is a builder that returns its node, drawn fresh on each open and redraw).
import { h } from '../kit/dom.js';
import { createGameFrame } from './frame.js';
import { buildPhoneHome } from './phone-home.js';
import { gameNavItems, gamePageLabel } from './nav-items.js';

const SETUP_PAGES = new Set(['settings', 'diagnostics', 'packs']);

/**
 * Creates the game screen. Options: `title`, `pages` ({ [pageId]: (memo) => node }; `memo` is that page's own object, kept between redraws),
 * `setup` (the Setup controller, ui/game/setup-controller.js, or null: the Settings, Diagnostics and Packs pages and Settings' categories in the left column), `homeSub` (() => { [pageId]: short line }),
 * `head` (() => { portrait, name, sub }), `initial` (the page drawn at once; the phone home by default, the caller passes 'people' on a desktop), `onClose()`.
 * Returns { el, body, show(id), refresh(), current(), stepBack() }; `stepBack()` takes one step back inside a Setup page (an open editor, the search, a category) and is true when it did; show('home') shows the phone home, and a page id without a builder shows a plain "not built yet" line.
 */
export function createGameScreen(options = {}) {
  const { title = 'Game screen', pages = {}, setup = null, homeSub = () => ({}), head = () => ({}), initial = 'home', onClose = null } = options;
  let current = 'home';
  const memos = new Map();
  const memoOf = id => { if (!memos.has(id)) memos.set(id, {}); return memos.get(id); };
  const frame = createGameFrame({
    title, setup, onClose,
    onPick: id => (id === 'home' && stepBack() ? refresh() : show(id)),
    onCategory: id => { setup.pick(id); refresh(); },
  });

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

  function draw(page) {
    current = page;
    frame.setHead(head() ?? {});
    return frame.show(page, pageNode(page), gamePageLabel(page));
  }

  // A page asked for by name (the nav, the phone home, a caller): a Setup page is opened on the controller first, so a later redraw keeps the category the reader chose.
  function show(id) {
    const page = id === 'home' || gameNavItems().some(item => item.id === id) ? id : 'home';
    if (setup && SETUP_PAGES.has(page)) setup.open(page);
    return draw(page);
  }

  // The phone's ‹ and Escape on a Setup page: the controller steps back inside the page; true when it did (the page is drawn again).
  function stepBack() {
    if (!setup || !SETUP_PAGES.has(current)) return false;
    return setup.back(frame.body.querySelector('[data-dismiss]')) === false;
  }

  // The same page drawn again from a fresh read, where the reader left it: its scroll place is kept.
  function refresh() {
    const at = frame.body.scrollTop;
    draw(current);
    frame.body.scrollTop = at;
  }

  show(initial);

  return { el: frame.el, body: frame.body, show, refresh, current: () => current, stepBack: () => (stepBack() ? (refresh(), true) : false) };
}
