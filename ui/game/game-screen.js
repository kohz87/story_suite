// Composes the game screen: the frame, the phone home, and the pages (each page is a builder that returns its node, drawn fresh on each open and redraw).
import { h } from '../kit/dom.js';
import { createGameFrame } from './frame.js';
import { buildPhoneHome } from './phone-home.js';
import { gameNavItems, gamePageLabel } from './nav-items.js';
import { createBudgetBar } from './budget-bar.js';
import { showsBudgetBar } from './budget-bar-pages.js';

const SETUP_PAGES = new Set(['settings', 'diagnostics', 'packs']);
// Every figure of the bar is known (a missing one is a dash).
const complete = model => Boolean(model?.items?.length) && !model.items.some(item => String(item.text).startsWith('—'));

/**
 * Creates the game screen. Options: `title`, `pages` ({ [pageId]: (memo) => node }; `memo` is that page's own object, kept between redraws),
 * `setup` (the Setup controller, ui/game/setup-controller.js, or null: the Settings, Diagnostics and Packs pages and Settings' categories in the left column), `budget` (() => the budgetBar view, read only while the bar shows, through `later(fn)` (after the paint: the figures are slow to read; at once by default); the bar under Settings and Diagnostics, tap opens Diagnostics › This reply), `settle` (ms after a change in which the figures read are not kept yet) and `clock`, `homeSub` (() => { [pageId]: short line }),
 * `head` (() => { portrait, name, sub }), `initial` (the page drawn at once; the phone home by default, the caller passes 'people' on a desktop), `onClose()`.
 * Returns { el, body, show(id), refresh(), refreshBar(), staleBar(), barShown(), current(), stepBack() }; `stepBack()` takes one step back inside a Setup page (an open editor, the search, a category) and is true when it did; show('home') shows the phone home, and a page id without a builder shows a plain "not built yet" line.
 */
export function createGameScreen(options = {}) {
  const { title = 'Game screen', pages = {}, setup = null, homeSub = () => ({}), budget = () => null, later = fn => fn(), settle = 5000, clock = () => Date.now(), head = () => ({}), initial = 'home', onClose = null } = options;
  let current = 'home';
  const memos = new Map();
  const memoOf = id => { if (!memos.has(id)) memos.set(id, {}); return memos.get(id); };
  const frame = createGameFrame({
    title, setup, onClose,
    onPick: id => (id === 'home' && stepBack() ? refresh() : show(id)),
    onCategory: id => { setup.pick(id); refresh(); },
  });

  const bar = createBudgetBar({ onOpen: () => openReply() });
  frame.el.appendChild(bar.el);
  // The bar is on for Settings and Diagnostics, off while an editor or a tool page is open (its own back button is on the page).
  const barOn = () => showsBudgetBar(current) && !frame.body.querySelector('[data-dismiss]');
  const barShown = () => barOn();
  // The figures drawn are kept from page to page until something changes (a read that failed, or that lacks a figure, is tried again on the next page shown): refreshBar() reads them again now, staleBar() when the bar is next drawn.
  // (a chat just opened gets its people a moment after its messages, with no word of it: figures read that soon after a change are read again on the next page shown)
  let figures = false;
  let changedAt = clock();
  let asked = false;
  function drawBar() {
    bar.show(barOn());
    if (!barOn() || figures || asked) return;
    asked = true;
    later(() => {
      asked = false;
      if (!barOn()) return;
      const model = budget();
      figures = complete(model) && clock() - changedAt >= settle;
      bar.set(model);
    });
  }
  const staleBar = () => { figures = false; changedAt = clock(); };
  function refreshBar() { staleBar(); drawBar(); }
  // A tap on the bar: Diagnostics, scrolled to This reply (after show, which puts the page at the top).
  function openReply() {
    show('diagnostics');
    frame.body.querySelector('[data-card="reply"]')?.scrollIntoView?.({ block: 'start' });
  }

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
    const body = frame.show(page, pageNode(page), gamePageLabel(page));
    drawBar();
    return body;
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

  return { el: frame.el, body: frame.body, show, refresh, refreshBar, staleBar, barShown, current: () => current, stepBack: () => (stepBack() ? (refresh(), true) : false) };
}
