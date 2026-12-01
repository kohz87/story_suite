// Holds the game screen over the suite: opens and closes it, draws its pages from the port's `game` view, sends what they ask for, and redraws after each answer.
import { createGameScreen } from './game-screen.js';
import { createPressHold } from './press-hold.js';
import { buildPeoplePage } from './people/people-page.js';
import { buildCalendarPage } from './calendar/calendar-page.js';
import { buildStoryPage } from './story/story-page.js';
import { buildPulsePage } from './pulse/pulse-page.js';
import { tabTrap } from '../kit/trap.js';
import { can } from '../runtime/can.js';
import { SCENE_SPOILERS } from '../select/director-rows.js';

const PHONE = 720;
const TYPING = new Set(['TEXTAREA', 'INPUT', 'SELECT']);

/**
 * Options: `doc`, `host` (where the screen is drawn), `port`, `prefs`, `backStack`, `narrow()` (the phone layout is on), `behind()` (elements made inert while the screen is open),
 * `openPerson(personId)` (the dossier opens over the screen), `links` ({ settings, diagnostics, packs }: the windows those pages open), `onChanged()` (something was written: the suite redraws).
 * Returns { open(page?), close(), isOpen(), update(vm), view() }.
 */
export function createGameHost(options = {}) {
  const { doc = globalThis.document, host, port, prefs = null, backStack = null, narrow = () => false, behind = () => [], openPerson = null, links = {}, onChanged = null } = options;
  let vm = null;
  let screen = null;
  let release = null;
  let opener = null;
  let stilled = [];
  let hold = null;

  function changed() {
    if (!screen) return;
    vm = port.view('game') ?? vm;
    hold.redraw();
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
    calendar: memo => buildCalendarPage(vm.calendar, { memo, command: send }),
    story: memo => buildStoryPage(vm.story, { memo, command: send, setSetting, setSpoiler }),
    pulse: memo => buildPulsePage(vm.pulse, { memo, setSetting, onReset: reset }),
  };

  function close(fromStack = false) {
    if (!screen) return false;
    const active = doc?.activeElement ?? null;
    const mine = !active || active === doc.body || screen.el.contains?.(active) === true;
    hold.stop();
    screen.el.remove();
    screen = null;
    for (const node of stilled) node.removeAttribute('inert');
    stilled = [];
    if (release && !fromStack) release();
    release = null;
    if (mine) opener?.focus?.({ preventScroll: true });
    opener = null;
    return true;
  }

  // Escape and the browser's Back: on a phone a page goes back to the home list first, then the screen closes.
  function back() {
    if (screen && narrow() && screen.current() !== 'home') { screen.show('home'); return false; }
    close(true);
    return true;
  }

  function open(page = null) {
    const fresh = port.view('game');
    if (!fresh) return false;
    vm = fresh;
    if (screen) { screen.show(page ?? screen.current()); return true; }
    opener = doc?.activeElement ?? null;
    screen = createGameScreen({
      pages, links, homeSub: () => vm.home, head: () => vm.head,
      initial: page ?? (narrow() ? 'home' : 'people'), onClose: () => close(),
    });
    hold = createPressHold(screen.el, doc, () => screen?.refresh());
    screen.el.addEventListener('keydown', tabTrap(screen.el, { doc, isOn: () => Boolean(screen) }));
    stilled = behind().filter(node => node && !node.hasAttribute?.('inert'));
    for (const node of stilled) node.setAttribute('inert', '');
    host.appendChild(screen.el);
    if (backStack) release = backStack.push({ id: 'game', layer: 'settings', close: back });
    screen.el.querySelector('[data-act="close"]')?.focus?.();
    return true;
  }

  return {
    open,
    close: () => close(),
    isOpen: () => screen !== null,
    view: () => (screen ? port.view('game') : null),
    // A new view from the story: drawn at once, unless the reader is typing in the screen (their next change draws it).
    update(next) {
      if (!screen || !next) return;
      vm = next;
      const active = doc?.activeElement ?? null;
      if (active && TYPING.has(String(active.tagName).toUpperCase()) && screen.el.contains?.(active)) return;
      hold.redraw();
    },
  };
}
