// Holds the game screen over the suite: opens and closes it, draws its pages from the port's `game` view, sends what they ask for, and redraws after each answer.
import { createGameScreen } from './game-screen.js';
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
import { SCENE_SPOILERS } from '../select/director-rows.js';

const PHONE = 720;
const SETUP_PAGES = new Set(['settings', 'diagnostics', 'packs']);
const TYPING = new Set(['TEXTAREA', 'INPUT', 'SELECT']);

/**
 * Options: `doc`, `host` (where the screen is drawn), `port`, `prefs`, `backStack`, `narrow()` (the phone layout is on), `behind()` (elements made inert while the screen is open),
 * `openPerson(personId)` (the dossier opens over the screen), `makeSetup(repaint)` (a fresh Setup controller, ui/game/setup-controller.js, made the first time a Setup page shows after the screen opens: Settings, Diagnostics and Packs are its pages),
 * `onOpen()` / `onClose()` (the screen came up / went away), `onChanged()` (something was written: the suite redraws).
 * Returns { open(page?), warm(), close(), isOpen(), update(vm), view() } (`warm()` builds the screen off the page and drops it).
 */
export function createGameHost(options = {}) {
  const { doc = globalThis.document, host, port, prefs = null, backStack = null, narrow = () => false, behind = () => [], openPerson = null, makeSetup = null, onOpen = null, onClose = null, onChanged = null } = options;
  let vm = null;
  let screen = null;
  let release = null;
  let opener = null;
  let stilled = [];
  let hold = null;
  let setup = null;
  // (Setup pages draw themselves after a write, so a typed field keeps its focus: only Story and Pulse writes redraw the screen)
  const onSetup = () => Boolean(setup) && ['settings', 'diagnostics', 'packs'].includes(screen?.current());

  function changed() {
    if (!screen) return;
    vm = port.view('game') ?? vm;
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

  const pages = {
    people: memo => buildPeoplePage(vm.people, { memo, openPerson, addPerson: can({ port }, 'npc.add') ? name => send('npc.add', name ? { name } : {}) : null }),
    calendar: memo => buildCalendarPage(vm.calendar, { memo, command: send, window: { doc, backStack } }),
    story: () => buildStoryPage(vm.story, { command: send, setSetting, setSpoiler, window: { doc, backStack }, openTrackers: where => openTrackersSheet(where, { port, doc, backStack }) }),
    pulse: memo => buildPulsePage(vm.pulse, { memo, setSetting, onReset: reset, window: { doc, backStack } }),
  };

  function close(fromStack = false) {
    if (!screen) return false;
    const active = doc?.activeElement ?? null;
    const mine = !active || active === doc.body || screen.el.contains?.(active) === true;
    hold.stop();
    screen.el.remove();
    screen = null;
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
    const fresh = port.view('game');
    // (no game view, say a selector threw: Settings, Diagnostics and Packs still open, so the reader can reach what lists the error; the story pages need the view)
    if (!fresh && (!makeSetup || !SETUP_PAGES.has(page ?? 'settings'))) return false;
    vm = fresh ?? {};
    if (screen) { screen.show(page ?? screen.current()); return true; }
    opener = doc?.activeElement ?? null;
    // (made when a Setup page is first shown: People and the phone home open without reading the settings)
    setup = makeSetup ? lazySetup(() => makeSetup(() => screen?.refresh())) : null;
    screen = createGameScreen({
      pages: setup ? { ...pages, ...setupPageBuilders(setup, { repaint: () => screen?.refresh() }) } : pages, setup, homeSub: () => vm.home, budget: () => port.view('budgetBar'), head: () => vm.head,
      initial: page ?? (!fresh ? 'settings' : narrow() ? 'home' : 'people'), onClose: () => close(),
    });
    hold = createPressHold(screen.el, doc, () => screen?.refresh());
    screen.el.addEventListener('keydown', tabTrap(screen.el, { doc, isOn: () => Boolean(screen) }));
    stilled = behind().filter(node => node && !node.hasAttribute?.('inert'));
    for (const node of stilled) node.setAttribute('inert', '');
    host.appendChild(screen.el);
    if (backStack) release = backStack.push({ id: 'game', layer: 'settings', close: back });
    screen.el.querySelector('[data-act="close"]')?.focus?.();
    onOpen?.();
    return true;
  }

  // The screen built once off the page (never attached) so its code and the first draw are warm before the first tap; no screen is left behind.
  function warm() {
    if (screen) return;
    const fresh = port.view('game');
    if (!fresh) return;
    const before = vm;
    vm = fresh;
    try { createGameScreen({ pages, homeSub: () => fresh.home, head: () => fresh.head, initial: narrow() ? 'home' : 'people', onClose: () => {} }); } finally { vm = before; }
  }

  return {
    open,
    warm,
    close: () => close(),
    isOpen: () => screen !== null,
    view: () => (screen ? port.view('game') : null),
    // A new view from the story: drawn at once, unless the reader is typing in the screen (their next change draws it).
    update(next) {
      if (!screen || !next) return;
      vm = next;
      screen.refreshBar();
      if (onSetup()) return;
      const active = doc?.activeElement ?? null;
      if (active && TYPING.has(String(active.tagName).toUpperCase()) && screen.el.contains?.(active)) return;
      hold.redraw();
    },
  };
}
