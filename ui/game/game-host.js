// Holds the game screen over the suite: opens and closes it, draws its pages from the port's `game` view, sends what they ask for, and redraws after each answer.
import { createGameScreen } from './game-screen.js';
import { gameParts } from './game-parts.js';
import { setupPageBuilders } from './setup-pages.js';
import { createPressHold } from './press-hold.js';
import { buildPeoplePage } from './people/people-page.js';
import { buildCalendarPage } from './calendar/calendar-page.js';
import { buildStoryPage } from './story/story-page.js';
import { openTrackersSheet } from './trackers-sheet.js';
import { buildPulsePage } from './pulse/pulse-page.js';
import { lazySetup } from './lazy-setup.js';
import { tabTrap } from '../kit/trap.js';
import { can } from '../runtime/can.js';
import { h } from '../kit/dom.js';
import { scheduleWarm } from '../shell/warm-up.js';
import { SCENE_SPOILERS } from '../select/director-rows.js';

const PHONE = 720;
const SETUP_PAGES = new Set(['settings', 'diagnostics', 'packs']);
const PLAY_PAGES = ['people', 'calendar', 'story', 'pulse'];
const TYPING = new Set(['TEXTAREA', 'INPUT', 'SELECT']);

/**
 * Options: `doc`, `host` (where the screen is drawn), `port`, `prefs`, `backStack`, `narrow()` (the phone layout is on), `behind()` (elements made inert while the screen is open),
 * `openPerson(personId)` (the dossier opens over the screen), `makeSetup(repaint, wrote)` (a fresh Setup controller, ui/game/setup-controller.js; it calls `wrote()` around each write; made the first time a Setup page shows after the screen opens: Settings, Diagnostics and Packs are its pages),
 * `later(fn)` (runs `fn` after the next paint: the budget bar's figures are slow to read; at once without it), `onOpen()` / `onClose()` (the screen came up / went away), `onChanged()` (something was written: the suite redraws).
 * Returns { open(page?), warm(), close(), isOpen(), update(vm), view() } (`warm()` builds the screen off the page and drops it).
 */
export function createGameHost(options = {}) {
  const { doc = globalThis.document, host, port, prefs = null, backStack = null, narrow = () => false, behind = () => [], openPerson = null, makeSetup = null, later, onOpen = null, onClose = null, onChanged = null } = options;
  let vm = null;           // the view-model's parts (game-parts.js), made new after every change
  let screen = null;
  let prepared = null;     // stops the idle reading of the pages not on show
  let turns = 0;
  let live = null;         // { open } of the screen on show
  // The engine's first preview of the next prompt after a chat opens still has the chat before in it (a few per cent off), so one is read and dropped before the first figure shows.
  let settled = false;
  const settle = () => { if (!settled) { settled = true; port.view('budgetBar'); } };
  let release = null;
  let opener = null;
  let stilled = [];
  let hold = null;
  let setup = null;
  // (Setup pages draw themselves after a write, so a typed field keeps its focus: only Story and Pulse writes redraw the screen)
  const onSetup = () => Boolean(setup) && ['settings', 'diagnostics', 'packs'].includes(screen?.current());

  // After the next paint, if the screen is still open then.
  const ahead = (mine, fn) => later(() => { if (mine.open) fn(); });

  // The pages not on show are read while the page is idle, so a tap on one draws at once (a change meanwhile makes new parts and starts over).
  function prepare() {
    prepared?.();
    const mine = vm;
    prepared = scheduleWarm(doc?.defaultView ?? null, PLAY_PAGES.filter(name => name !== screen?.current()).map(name => () => { if (screen && vm === mine) mine.part(name); }));
  }

  // A Setup page wrote something: the pages read before it and the bar's figures are old.
  function wrote() {
    if (!screen) return;
    vm = gameParts(port, vm);
    screen.staleBar();
  }

  function changed() {
    if (!screen) return;
    vm = gameParts(port, vm);
    screen.refreshBar();
    if (!onSetup()) hold.redraw();
    onChanged?.();
  }
  const send = async (name, payload) => {
    const answer = await port.command(name, payload);
    changed();
    return answer;
  };
  async function setSetting(key, value) {
    // (this chat's Scene spoilers is a view pref, not a module setting)
    const answer = key === SCENE_SPOILERS.key ? { ok: prefs?.setSpoiler?.('scene', value !== true) !== undefined } : await port.command('settings.set', { key, value });
    changed();
    return answer;
  }
  const setSpoiler = on => { prefs?.setSpoiler?.('plan', on); changed(); };
  const reset = async rows => {
    for (const row of rows.filter(r => r.default !== null && r.value !== r.default)) await port.command('settings.set', { key: row.key, value: row.default });
    changed();
  };

  // (a page whose view cannot be read: the Problems list in Diagnostics says why)
  const page = (name, draw) => memo => (vm.has(name) ? draw(vm.part(name), memo) : h('p', { class: 'ghint', role: 'status' }, 'This page could not be read. Diagnostics lists the problem.'));
  const pages = {
    people: page('people', (people, memo) => buildPeoplePage(people, { memo, openPerson, addPerson: can({ port }, 'npc.add') ? name => send('npc.add', name ? { name } : {}) : null })),
    calendar: page('calendar', (calendar, memo) => buildCalendarPage(calendar, { memo, command: send, window: { doc, backStack } })),
    story: page('story', story => buildStoryPage(story, { command: send, setSetting, setSpoiler, window: { doc, backStack }, openTrackers: where => openTrackersSheet(where, { port, doc, backStack }) })),
    pulse: page('pulse', (pulse, memo) => buildPulsePage(pulse, { memo, setSetting, onReset: reset, window: { doc, backStack } })),
  };

  function close(fromStack = false) {
    if (!screen) return false;
    const active = doc?.activeElement ?? null;
    const mine = !active || active === doc.body || screen.el.contains?.(active) === true;
    hold.stop();
    live.open = false;       // (a figure still waiting for its paint is not read for a closed screen)
    prepared?.();
    prepared = null;
    screen.el.remove();
    screen = null;
    vm = null;
    setup = null;
    for (const node of stilled) node.removeAttribute('inert');
    stilled = [];
    if (release && !fromStack) release();
    release = null;
    if (mine) opener?.focus?.({ preventScroll: true });
    opener = null;
    onClose?.();
    return true;
  }

  // Escape and the browser's Back: a Setup page steps back first (an open editor, the search, a category), then on a phone a page goes back to the home list, then the screen closes.
  function back() {
    if (screen?.stepBack()) return false;
    if (screen && narrow() && screen.current() !== 'home') { screen.show('home'); return false; }
    close(true);
    return true;
  }

  function open(page = null) {
    const fresh = gameParts(port);
    const first = page ?? (narrow() ? 'home' : 'people');
    const readable = fresh.has('head') && (screen !== null || SETUP_PAGES.has(first) || fresh.has(first));
    // (no game view, say a selector threw: Settings, Diagnostics and Packs still open, so the reader can reach what lists the error; the story pages need the view)
    if (!readable && (!makeSetup || !SETUP_PAGES.has(page ?? 'settings'))) return false;
    vm = fresh;
    if (screen) { screen.show(page ?? screen.current()); return true; }
    opener = doc?.activeElement ?? null;
    // (made when a Setup page is first shown: People and the phone home open without reading the settings)
    setup = makeSetup ? lazySetup(() => makeSetup(() => screen?.refresh(), wrote)) : null;
    const mine = { open: true };
    live = mine;
    const setupPages = setup ? setupPageBuilders(setup, { repaint: () => screen?.refresh() }) : {};
    screen = createGameScreen({
      pages: setup ? { ...pages, ...setupPages, diagnostics: memo => { settle(); return setupPages.diagnostics(memo); } } : pages, setup, homeSub: () => vm.part('home'), budget: () => port.view('budgetBar'), later: later && (fn => ahead(mine, settled ? fn : () => { settle(); ahead(mine, fn); })), head: () => vm.part('head'),
      initial: readable ? first : page ?? 'settings', onClose: () => close(),
    });
    hold = createPressHold(screen.el, doc, () => screen?.refresh());
    screen.el.addEventListener('keydown', tabTrap(screen.el, { doc, isOn: () => Boolean(screen) }));
    stilled = behind().filter(node => node && !node.hasAttribute?.('inert'));
    for (const node of stilled) node.setAttribute('inert', '');
    host.appendChild(screen.el);
    if (backStack) release = backStack.push({ id: 'game', layer: 'settings', close: back });
    screen.el.querySelector('[data-act="close"]')?.focus?.();
    onOpen?.();
    prepare();
    return true;
  }

  // The screen built once off the page (never attached) so its code and the first draw are warm before the first tap; no screen is left behind.
  function warm() {
    settled = false;         // (it runs after each chat change)
    if (screen) return;
    vm = gameParts(port);
    const first = narrow() ? 'home' : 'people';
    try { if (vm.has('head') && vm.has(first)) createGameScreen({ pages, homeSub: () => vm.part('home'), head: () => vm.part('head'), initial: first, onClose: () => {} }); } finally { vm = null; }
  }

  return {
    open,
    warm,
    close: () => close(),
    isOpen: () => screen !== null,
    // What is on show, read again (null while closed): the redraw compares it and calls update() when it changed. The other pages are read when they show.
    view() {
      if (!screen) return null;
      vm = gameParts(port, vm);
      screen.staleBar();     // (the story may have moved the bar's figures and nothing on this page, and then nothing below redraws it)
      const name = screen.current();
      if (onSetup()) return { page: name, turn: (turns += 1) };   // (the bar's figures may have moved: they are read after the paint, not to compare)
      prepare();
      return { page: name, head: vm.part('head'), [name]: vm.part(name) };
    },
    // What is on show changed: drawn at once, unless the reader is typing in the screen (their next change draws it).
    update(next) {
      if (!screen || !next) return;
      screen.refreshBar();
      if (onSetup()) return;
      const active = doc?.activeElement ?? null;
      if (active && TYPING.has(String(active.tagName).toUpperCase()) && screen.el.contains?.(active)) return;
      hold.redraw();
    },
  };
}
