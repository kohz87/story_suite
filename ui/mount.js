// Mounts the suite on a port: builds the shell and tab host, wires back-stack and redraw, and returns open, close and destroy.

import { checkPort } from './port/contract.js';
import { createBackStack } from './runtime/back-stack.js';
import { bindBackHistory } from './runtime/back-history.js';
import { createRedraw } from './runtime/redraw.js';
import { startOpen } from './runtime/open-timing.js';
import { createSuiteView } from './shell/suite-view.js';
import { createTabHost } from './shell/tab-host.js';
import { GLASS_DARK, GLASS_LIGHT } from './theme/tokens.js';
import { followSt, watchSt } from './theme/follow-st.js';
import { skyFor } from './theme/sky.js';
import { lookOf, lookTheme } from './theme/look.js';
import { createPrefs } from './runtime/prefs.js';
import { defaultViews } from './shell/default-views.js';
import { createSetupController } from './game/setup-controller.js';
import { createSetupActions } from './settings/setup-actions.js';
import { renderSettingsSection } from './settings/sections/index.js';
import { PANELBG_KEY, applyPanelBg } from './settings/panel-bg.js';
import { DEVELOPER_KEY } from './settings/developer.js';
import { createGameHost } from './game/game-host.js';
import { openEditWindow } from './tabs/you/edit-window.js';
import { closeEditWindows } from './kit/edit-window-registry.js';
import { openTrackersSheet } from './game/trackers-sheet.js';
import { scheduleWarm, warmPortraits } from './shell/warm-up.js';

// The game screen's pages a caller may ask the suite to open by name (they were tabs once).
const GAME_PAGES = new Set(['people', 'story', 'calendar', 'pulse', 'settings', 'diagnostics', 'packs']);
// A window under this width draws the phone layout (ui/css/game.css).
const PHONE_WIDTH = 720;

// SillyTavern's theme variables, read on <html> (follow-st.js reads the same).
const stVar = doc => name => {
  try { return String(doc?.defaultView?.getComputedStyle?.(doc.documentElement)?.getPropertyValue?.(name) ?? ''); } catch { return ''; }
};

// The suite is always dark (owner, 2 Dec): the card, the tabs and the game screen keep the dark panel whatever SillyTavern's theme is. A caller that passes theme 'follow' still takes SillyTavern's colours when its theme is dark.
function resolveTheme(theme, doc) {
  if (theme === 'follow') {
    const tokens = followSt({ doc });
    if (tokens['--su-hp'] !== GLASS_LIGHT['--su-hp']) return { tokens, scheme: 'dark' };
  }
  return { tokens: GLASS_DARK, scheme: 'dark' };
}

// The tab strip's flags: the port's light `flags` view (no scene gather, no cast); a port without one (or whose view failed) is read the old way, from the scene view.
function readFlags(port, override) {
  const light = port.view('flags');
  const scene = light ? null : port.view('scene');
  return {
    sceneOpen: override?.sceneOpen ?? (light ? Boolean(light.sceneOpen) : Boolean(scene)),
    sceneTitle: override?.sceneTitle ?? (light ? light.sceneTitle ?? '' : scene?.title ?? ''),
  };
}

/**
 * Mounts the suite. Options: `port` (required), `doc`, `host`, `flags` ({ sceneOpen, sceneTitle } overrides),
 * `theme` ('dark' | 'light' | 'follow'), `tabs` (id → (view, ctx) => node), `card` ((view, ctx) => node),
 * `schedule` (frame scheduler for tests), `initial` (first tab),
 * `storage` (a localStorage-like store: device preferences survive a reload), `look` (() → the host settings: Settings › Look's Font and Text size decide the theme in place of `theme`, read again
 * on open, after every Settings change and when SillyTavern's theme changes). Returns `{ open(tab or game page), close(), person(keys), warm(), settings(), destroy(), ... }`.
 */
export function mountSuite(options = {}) {
  const { port, doc = globalThis.document, host = doc?.body, flags: override = null, theme = 'dark' } = options;
  const { tabs = {}, card = null, schedule, initial = 'bag', look = null } = options;
  const verdict = checkPort(port);
  if (!verdict.ok) throw new TypeError(`mountSuite needs a working port: ${verdict.errors.join('; ')}`);

  const backStack = createBackStack();
  const unbindKeys = backStack.bindDocument(doc);
  const unbindBack = bindBackHistory(backStack, doc?.defaultView);
  const offs = [];
  let flags = readFlags(port, override);
  let scheme = 'dark';
  let destroyed = false;
  let editWindow = null;
  let backToChat = false;   // the game screen opened the suite window itself: closing it closes the window too
  let alone = false;        // a dossier opened from the reply card with the suite shut: it stands on its own (no game screen, no tabs drawn), and closing it closes the suite

  const prefs = options.prefs ?? createPrefs({ port, storage: options.storage ?? null });
  // Settings, Diagnostics and Packs are pages of the game screen (ui/game/setup-controller.js, made fresh each time the screen opens).
  const makeSetup = (repaint, wrote) => createSetupController({
    // (the rows alone: the next prompt's size and the token figures are slow, and read by the page that shows them)
    snapshot: () => { const settings = port.view('settings', { sent: false, costs: false }); return settings ? { ...settings, costs: false, developer: prefs.getFold(DEVELOPER_KEY, false), panelBg: prefs.getFold(PANELBG_KEY, false) } : {}; },
    view: (name, args) => port.view(name, args), actions: setupActions, prefs, narrow: () => phone(), repaint, wrote, renderSection: renderSettingsSection, doc, backStack,
  });
  // Settings › Packs and trackers: a tracker is added from a template and edited in the trackers sheet, opened over the game screen.
  const openTrackers = where => { openTrackersSheet(where, { port, doc, backStack, sheetHost: view.root }); return { ok: true }; };
  // Settings › People › People in this chat: Open shows the person's dossier over the screen.
  const openPerson = ({ id, name } = {}) => ({ ok: views.openPerson([String(id ?? ''), String(name ?? '').trim().toLocaleLowerCase()]) });
  const phone = () => { const wide = view.root.clientWidth; return wide > 0 && wide < PHONE_WIDTH; };
  // The game screen (the card's top-right button, the drawer's Settings) is the one full screen; a port with no game view says so through its own command.
  const openGame = page => {
    if (gameHost.open(typeof page === 'string' ? page : null)) return true;
    // (a story page with no game view: Settings opens instead)
    return page !== 'settings' && gameHost.open('settings');
  };
  const views = defaultViews({
    port, prefs, backStack, doc, tabHost: () => tabHost, onGame: openGame, game: { isOpen: () => gameHost.isOpen(), close: () => gameHost.close() },
    onChat: () => view.close(), refresh: () => showTab(tabHost.current()), width: () => tabHost.panel.clientWidth,
    onPageGone: ({ why, to }) => { if (alone && why !== 'swap') leaveAlone(why === 'closed' ? null : to); },
  });
  // Settings › Look (theme/look.js) when the mount reads it: its theme, and its Text size as the root's `data-text` (the zoom in shell.css).
  const readLook = () => { try { return lookOf(look()); } catch { return lookOf(null); } };
  const pickTheme = () => (look ? lookTheme(readLook(), stVar(doc), { scheme: 'dark' }) : { ...resolveTheme(theme, doc), zoom: null });
  const setPanelBg = value => { const on = applyPanelBg(view.root, prefs.setFold(PANELBG_KEY, value)); if (look && !destroyed) applyLook(); return on; };
  const picked = pickTheme();
  scheme = picked.scheme;
  const view = createSuiteView({ doc, host, backStack, tokens: picked.tokens, scheme, onClose: () => { editWindow?.close(); closeEditWindows(view.root); gameHost.close(); if (alone) { alone = false; tabHost.el.hidden = false; views.closePage(); } } });
  const gameHost = createGameHost({
    doc, host: view.content, port, prefs, backStack, behind: () => [tabHost.el],
    narrow: phone, makeSetup, later: fn => (hasFrames() ? afterFrame(fn) : fn()),
    openPerson: personId => views.openPerson([String(personId)]),
    // The tab host (the "‹ Chat" header and the old tabs) is out of sight while the screen is up; closing a screen that opened from the closed card leaves the reader on the chat.
    onOpen: () => { tabHost.el.hidden = true; },
    // (the card and the tabs are not drawn while the screen covers them: they are drawn when it goes and the suite stays)
    onClose: () => { tabHost.el.hidden = false; if (backToChat) { backToChat = false; view.close(); } else if (!alone) refreshTabs(); },
    onChanged: () => redraw.markDirty(),
  });
  const setupActions = createSetupActions({ port, prefs, relook: answer => relook(answer), setPanelBg, openTrackers, openPerson });
  let shown = '';
  function applyLook(next = pickTheme()) {
    const key = JSON.stringify(next);
    if (key === shown) return;
    shown = key;
    scheme = next.scheme;
    view.setTheme(next.tokens, next.scheme);
    if (next.zoom) view.root.setAttribute('data-text', String(Math.round(next.zoom * 100)));
    else view.root.removeAttribute('data-text');
    view.root.style.setProperty('--su-sky', skyFor(skyTime, scheme));
  }
  // A Settings write (or reset) answered: the look is read again, so a Look change shows at once.
  function relook(answer) {
    if (!look) return answer;
    return Promise.resolve(answer).then(done => { if (!destroyed) applyLook(); return done; });
  }
  applyPanelBg(view.root, prefs.getFold(PANELBG_KEY, false));
  // While the suite is closed its card and tabs are not read; open() draws what changed meanwhile (the tab strip's flags stay live).
  // (a dossier standing alone and the game screen hide the card and the tabs: they are not read until those go)
  const redraw = createRedraw({ port, initialTab: initial, isOpen: () => view.isOpen() && !alone && !gameHost.isOpen(), ...(schedule ? { schedule } : {}) });
  const tabHost = createTabHost({
    doc,
    flags,
    initial,
    onSelect: id => showTab(id),
    onChat: () => view.close(),
    onSettings: openGame,
  });
  view.content.appendChild(tabHost.el);

  let skyTime = null;   // the scene time the backdrop was last painted for: a look change paints with it and never reads the card
  function paintSky(cardVm = port.view('card')) {
    const time = cardVm?.scene?.time ?? null;
    skyTime = time;
    view.root.style.setProperty('--su-sky', skyFor(time, scheme));
  }

  // The Journal's top lists Needs you: its rows ride on the Journal view so a change redraws the tab.
  const withNeeds = vm => (vm ? { ...vm, needsYou: port.view('now')?.needsYou ?? [] } : vm);

  function register(tab) {
    redraw.register(`tab:${tab}`, {
      tab,
      read: () => (tab === 'journal' ? withNeeds(port.view(tab)) : port.view(tab)),
      target: tabHost.panel,
      render: vm => (tabs[tab] ? tabs[tab](vm, { port, backStack, flags }) : views.tab(tab, vm)),
    });
  }

  function showTab(id) {
    redraw.unregister(`tab:${id}`);
    register(id);
    redraw.setVisibleTab(id);
    redraw.flush();
  }

  // Port events mark the flags dirty with every section: they are read once a frame, before the card and the tab, so an activity's tab is there in the frame that draws it.
  redraw.register('flags', { tab: 'always', whileClosed: true, first: true, read: () => readFlags(port, override), draw: next => applyFlags(next) });
  redraw.register('card', {
    tab: 'always',
    read: () => {
      const vm = port.view('card');
      paintSky(vm);
      return vm;
    },
    target: tabHost.cardSlot,
    render: vm => (card ? card(vm, { port, backStack }) : views.card(vm)),
  });
  // A person's page left open over the tabs follows the story: it is read again with every change.
  redraw.register('dossier', { tab: 'always', whileClosed: true, isVisible: () => view.isOpen() && views.hasDossier(), read: () => views.openDossier(), draw: vm => views.updateDossier(vm) });
  register(tabHost.current());
  // The game screen left open follows the story the same way.
  redraw.register('game', { tab: 'always', whileClosed: true, isVisible: () => gameHost.isOpen(), read: () => gameHost.view(), draw: vm => gameHost.update(vm) });
  // The red count on the Journal tab: the rows of Needs you (select/now.js), read on every redraw while the suite is open.
  redraw.register('needs', { tab: 'always', read: () => ({ needsCount: port.view('now')?.needsYou?.length ?? 0 }), draw: next => tabHost.setFlags(next) });

  function applyFlags(next) {
    flags = next;
    const before = tabHost.current();
    tabHost.setFlags(flags);
    if (tabHost.current() !== before) showTab(tabHost.current());
  }
  const refreshFlags = () => applyFlags(readFlags(port, override));
  // An interaction call changes chat metadata only, so the engine says nothing: the port does (`interaction`), and the open tab and the tab strip redraw.
  offs.push(port.on('interaction', () => redraw.markDirty()));
  // The arc planner changes on its own (automatic plan, Planning…): the port says so (`arc`), and the Story page redraws.
  offs.push(port.on('arc', () => redraw.markDirty()));
  offs.push(port.on('head', told => { if (told?.reason === 'chat') gameHost.chatOpened(); }));

  if (look) applyLook(picked);
  if (look || theme === 'follow') {
    offs.push(watchSt(doc, () => {
      if (destroyed) return;
      if (look) { applyLook(); return; }
      const next = resolveTheme('follow', doc);
      scheme = next.scheme;
      view.setTheme(next.tokens, next.scheme);
      paintSky();
    }));
  }

  let inPerson = false;   // person() opens the game screen itself: that open is timed as the dossier's
  const hasFrames = () => typeof (doc?.defaultView?.requestAnimationFrame ?? globalThis.requestAnimationFrame) === 'function';
  const afterFrame = fn => { const raf = doc?.defaultView?.requestAnimationFrame ?? globalThis.requestAnimationFrame; if (typeof raf === 'function') raf.call(doc?.defaultView ?? globalThis, () => setTimeout(fn, 0)); else setTimeout(fn, 0); };
  const refreshTabs = () => { if (destroyed) return; redraw.reveal(); redraw.flush(); };
  // The dossier standing alone went: closed (`to` null) back to the chat, or one of its links went on to a tab or a game page in the suite (closing that screen returns to the chat).
  function leaveAlone(to) {
    alone = false;
    tabHost.el.hidden = false;
    if (!to) { view.close(); return; }
    if (GAME_PAGES.has(to)) backToChat = true;
    afterFrame(refreshTabs);
  }
  return {
    root: view.root,
    tabHost,
    backStack,
    redraw,
    // Opening on a tab the strip does not list reads the flags first (an activity that just began has its tab); opening on a tab closes a person's page left open over the tabs.
    open(tab) {
      if (destroyed) return false;
      // 'game' is the game screen (its first page); a game page, Settings, Diagnostics and Packs open it on that page. 'now' and the tab ids are the card's own tabs.
      const wantGame = tab === 'game' || GAME_PAGES.has(tab);
      // (a dossier standing alone gives way: the suite behind it counts as shut, so what opens now closes back to the chat)
      const wasAlone = alone;
      if (alone) { alone = false; tabHost.el.hidden = false; }
      const timing = wantGame && !inPerson && !view.isOpen() ? startOpen('game screen', doc?.defaultView ?? globalThis) : null;
      const page = GAME_PAGES.has(tab) ? tab : null;
      if (wantGame) tab = undefined;
      else if (tab === 'now') { refreshFlags(); tab = tabHost.tabs()[0]; }   // (the Now tab is gone: callers that still ask for it get the first tab listed: Party, or Bag with the RPG off)
      if (tab && !tabHost.tabs().includes(tab)) refreshFlags();
      if (tab) views.closePage?.();
      if (tab && tab !== tabHost.current()) tabHost.select(tab);
      if (look) applyLook();
      const wasOpen = view.isOpen() && !wasAlone;
      const opened = view.open();
      redraw.setVisibleTab(tabHost.current());
      // The game screen covers the card's tabs, so they are not drawn under it (reading them costs as much as the screen itself): its close draws them.
      if (!wantGame) refreshTabs();
      if (wantGame) { views.closePage?.(); if (!gameHost.isOpen()) backToChat = !wasOpen; openGame(page); } else if (tab) { backToChat = false; gameHost.close(); }
      if (timing) { timing.mark('game screen'); timing.paint(); }
      return opened;
    },
    close: () => view.close(),
    // A window of the game screen's size and place (the Skills Edit) over the suite's dim: the suite opens for it (and closes with it when it was shut).
    window({ title, fill }) {
      if (destroyed) return false;
      const wasOpen = view.isOpen();
      view.open();
      editWindow = openEditWindow({ doc, backStack, sheetHost: view.root, onClose: () => { editWindow = null; if (!wasOpen) view.close(); } }, { title });
      fill(editWindow);
      return true;
    },
    // The suite's layer for a window a reply card's tab opens (an Edit): the suite opens under it, so the window floats over the dimmed page in the game screen's box,
    // and `done()` closes the suite again when it was shut before. → { host, done } (null once destroyed).
    lift() {
      if (destroyed) return null;
      const wasOpen = view.isOpen();
      view.open();
      return { host: view.root, done: () => { if (!wasOpen && view.isOpen()) view.close(); } };
    },
    // Opens one person's dossier (`keys`: their store id and/or lower-case name); false when nobody matches. With the suite shut (a tap in the reply card) the dossier
    // stands alone in the suite's window: no game screen is built, nothing behind it is drawn, and ✕ or Escape go straight back to the chat. With the suite open it opens over the game screen.
    person(keys) {
      if (destroyed) return false;
      const timing = startOpen('dossier', doc?.defaultView ?? globalThis);
      if (!views.personKey(keys)) return false;
      timing.mark('find');
      if (!view.isOpen() || alone) {
        alone = true;
        tabHost.el.hidden = true;
        if (look) applyLook();
        view.open();
        timing.mark('suite');
        const shown = views.openPerson(keys);
        timing.mark('dossier');
        if (!shown) { alone = false; tabHost.el.hidden = false; view.close(); }
        timing.paint();
        return shown;
      }
      inPerson = true;
      try { this.open('game'); } finally { inPerson = false; }
      timing.mark('game screen');
      const shown = views.openPerson(keys);
      timing.mark('dossier');
      timing.paint();
      return shown;
    },
    // Gets the first open ready while the page is idle: the views read once, the game screen and a dossier built off the page, the portraits decoding. Returns a stop function.
    warm() {
      if (destroyed) return () => {};
      const win = doc?.defaultView ?? null;
      return scheduleWarm(win, [
        () => port.view('card'),
        () => port.view(tabHost.current()),
        () => gameHost.warm(),
        () => views.warmDossier(),
        () => warmPortraits(win, (port.view('dossierList') ?? []).map(row => row.portrait)),
      ]);
    },
    settings() { if (destroyed) return null; this.open('settings'); return port.command('suite.settings', {}); },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      gameHost.close();
      for (const off of offs) off();
      unbindKeys();
      unbindBack();
      redraw.destroy();
      view.destroy();
    },
  };
}
