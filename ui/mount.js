// Mounts the suite on a port: builds the shell and tab host, wires back-stack and redraw, and returns open, close and destroy.

import { checkPort } from './port/contract.js';
import { createBackStack } from './runtime/back-stack.js';
import { bindBackHistory } from './runtime/back-history.js';
import { createRedraw } from './runtime/redraw.js';
import { createSuiteView } from './shell/suite-view.js';
import { createTabHost } from './shell/tab-host.js';
import { GLASS_DARK, GLASS_LIGHT } from './theme/tokens.js';
import { followSt, watchSt } from './theme/follow-st.js';
import { skyFor } from './theme/sky.js';
import { lookOf, lookTheme } from './theme/look.js';
import { createPrefs } from './runtime/prefs.js';
import { defaultViews } from './shell/default-views.js';
import { createSettingsOverlay } from './settings/overlay.js';
import { renderSettingsSection } from './settings/sections/index.js';
import { SCENE_SPOILERS } from './select/director-rows.js';
import { PANELBG_KEY, applyPanelBg } from './settings/panel-bg.js';
import { DEVELOPER_KEY } from './settings/developer.js';
import { createGameHost } from './game/game-host.js';
import { openTrackersSheet } from './game/trackers-sheet.js';

// The game screen's pages a caller may ask the suite to open by name (they were tabs once).
const GAME_PAGES = new Set(['people', 'story', 'calendar', 'pulse']);
// A window under this width draws the phone layout (ui/css/game.css).
const PHONE_WIDTH = 720;

// SillyTavern's theme variables, read on <html> (follow-st.js reads the same).
const stVar = doc => name => {
  try { return String(doc?.defaultView?.getComputedStyle?.(doc.documentElement)?.getPropertyValue?.(name) ?? ''); } catch { return ''; }
};

function resolveTheme(theme, doc) {
  if (theme === 'light') return { tokens: GLASS_LIGHT, scheme: 'light' };
  if (theme === 'follow') {
    const tokens = followSt({ doc });
    return { tokens, scheme: tokens['--su-hp'] === GLASS_LIGHT['--su-hp'] ? 'light' : 'dark' };
  }
  return { tokens: GLASS_DARK, scheme: 'dark' };
}

// The tab strip's flags: the port's light `flags` view (no scene gather, no cast); a port without one (or whose view failed) is read the old way, from the card, fight and scene views.
function readFlags(port, override) {
  const light = port.view('flags');
  const scene = light ? null : port.view('scene');
  return {
    rpg: override?.rpg ?? (light ? light.rpg !== false : port.view('card')?.rpg !== false),
    fightOpen: override?.fightOpen ?? (light ? Boolean(light.fightOpen) : Boolean(port.view('fight'))),
    sceneOpen: override?.sceneOpen ?? (light ? Boolean(light.sceneOpen) : Boolean(scene)),
    sceneTitle: override?.sceneTitle ?? (light ? light.sceneTitle ?? '' : scene?.title ?? ''),
  };
}

/**
 * Mounts the suite. Options: `port` (required), `doc`, `host`, `flags` ({ rpg, fightOpen } overrides),
 * `theme` ('dark' | 'light' | 'follow'), `tabs` (id → (view, ctx) => node), `card` ((view, ctx) => node),
 * `schedule` (frame scheduler for tests), `initial` (first tab),
 * `storage` (a localStorage-like store: device preferences survive a reload), `look` (() → the host settings: Settings › Look's Panel style, Glass strength, Font and Text size decide the theme in place of `theme`, read again
 * on open, after every Settings change and when SillyTavern's theme changes). Returns `{ open(tab or game page), close(), person(keys), settings(), destroy(), ... }`.
 */
export function mountSuite(options = {}) {
  const { port, doc = globalThis.document, host = doc?.body, flags: override = null, theme = 'dark' } = options;
  const { tabs = {}, card = null, schedule, initial = 'party', look = null } = options;
  const verdict = checkPort(port);
  if (!verdict.ok) throw new TypeError(`mountSuite needs a working port: ${verdict.errors.join('; ')}`);

  const backStack = createBackStack();
  const unbindKeys = backStack.bindDocument(doc);
  const unbindBack = bindBackHistory(backStack, doc?.defaultView);
  const offs = [];
  let flags = readFlags(port, override);
  let scheme = 'dark';
  let destroyed = false;

  const prefs = options.prefs ?? createPrefs({ port, storage: options.storage ?? null });
  let settingsOverlay = null;
  const openSettings = (page) => {
    const settings = port.view('settings');
    if (!settings || destroyed) return port.command('suite.settings', {});
    settingsOverlay?.destroy();
    settingsOverlay = createSettingsOverlay({
      doc, host: view.root, settings: { ...settings, developer: prefs.getFold(DEVELOPER_KEY, false), panelBg: prefs.getFold(PANELBG_KEY, false) }, backStack, subtitle: 'this chat', renderSection: renderSettingsSection, prefs,
      onPlay: id => { settingsOverlay?.close(); openGame(id); },
      onClose: () => view.root.removeAttribute('data-settings'),
      onChange: (key, value) => (key === DEVELOPER_KEY ? prefs.setFold(key, value) : key === PANELBG_KEY ? setPanelBg(value) : key === SCENE_SPOILERS.key ? ({ ok: true, value: !prefs.setSpoiler('scene', value !== true) }) : relook(port.command('settings.set', { key, value }))),
      onAction: (key, value) => (key === 'trackers.open' ? openTrackers(value) : key === 'people.open' ? openPerson(value) : key === 'people.reread' ? port.command('npc.refresh', value) : key === 'packs.offer' ? port.command('packs.offer', value) : relook(port.command('settings.action', { key, value }))), onView: (name, args) => port.view(name, args),
    });
    view.root.setAttribute('data-settings', '');   // (the game screen under it is hidden while it is open: one frame, as in the mock)
    settingsOverlay.open(typeof page === 'string' ? page : undefined);
    return port.command('suite.settings', {});
  };
  // Settings › Packs and trackers: a tracker is added from a template and edited in the trackers sheet, so each button there closes Settings and opens it.
  const openTrackers = (where) => { settingsOverlay?.close(); openTrackersSheet(where, { port, doc, backStack, sheetHost: view.root }); return { ok: true }; };
  // Settings › People › People in this chat: Open closes Settings and shows the person's dossier.
  const openPerson = ({ id, name } = {}) => { settingsOverlay?.close(); return { ok: views.openPerson([String(id ?? ''), String(name ?? '').trim().toLocaleLowerCase()]) }; };
  // The game screen (the card's top-right button) over the tabs; a port with no game view opens Settings instead.
  const openGame = page => (gameHost.open(typeof page === 'string' ? page : null) ? true : openSettings());
  const views = defaultViews({
    port, prefs, backStack, doc, tabHost: () => tabHost, onGame: openGame, game: { isOpen: () => gameHost.isOpen(), close: () => gameHost.close() },
    onChat: () => view.close(), refresh: () => showTab(tabHost.current()), width: () => tabHost.panel.clientWidth,
  });
  // Settings › Look (theme/look.js) when the mount reads it: its theme, and its Text size as the root's `data-text` (the zoom in shell.css).
  const readLook = () => { try { return lookOf(look()); } catch { return lookOf(null); } };
  // Panel background (a device setting) goes in too: with it Off, Glass strength also lifts the cards off the flat colour (theme/look.js).
  const pickTheme = () => (look ? lookTheme({ ...readLook(), panelBg: prefs.getFold(PANELBG_KEY, false) }, stVar(doc)) : { ...resolveTheme(theme, doc), zoom: null });
  const setPanelBg = value => { const on = applyPanelBg(view.root, prefs.setFold(PANELBG_KEY, value)); if (look && !destroyed) applyLook(); return on; };
  const picked = pickTheme();
  scheme = picked.scheme;
  const view = createSuiteView({ doc, host, backStack, tokens: picked.tokens, scheme, onClose: () => gameHost.close() });
  // game-screen.css keeps SillyTavern's own colours under Follow SillyTavern.
  const markPanelStyle = () => view.root.setAttribute('data-panelstyle', readLook().panel);
  markPanelStyle();
  const gameHost = createGameHost({
    doc, host: view.content, port, prefs, backStack, behind: () => [tabHost.el],
    narrow: () => { const wide = view.root.clientWidth; return wide > 0 && wide < PHONE_WIDTH; },
    openPerson: personId => views.openPerson([String(personId)]),
    links: { settings: () => openSettings(view.root.clientWidth > 0 && view.root.clientWidth < PHONE_WIDTH ? 'list' : undefined), diagnostics: () => openSettings('diagnostics'), packs: () => openSettings('packs') },
    onChanged: () => redraw.markDirty(),
  });
  let shown = '';
  function applyLook(next = pickTheme()) {
    const key = JSON.stringify(next);
    if (key === shown) return;
    shown = key;
    scheme = next.scheme;
    view.setTheme(next.tokens, next.scheme);
    markPanelStyle();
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
  const redraw = createRedraw({ port, initialTab: initial, isOpen: () => view.isOpen(), ...(schedule ? { schedule } : {}) });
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

  // Port events mark the flags dirty with every section: they are read once a frame, before the card and the tab, so a fight's tab is there in the frame that draws it.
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
  redraw.register('dossier', { tab: 'always', isVisible: () => views.hasDossier(), read: () => views.openDossier(), draw: vm => views.updateDossier(vm) });
  register(tabHost.current());
  // The game screen left open follows the story the same way.
  redraw.register('game', { tab: 'always', isVisible: () => gameHost.isOpen(), read: () => gameHost.view(), draw: vm => gameHost.update(vm) });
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

  return {
    root: view.root,
    tabHost,
    backStack,
    redraw,
    // Opening on a tab the strip does not list reads the flags first (a fight that just began has its tab); opening on a tab closes a person's page left open over the tabs.
    open(tab) {
      if (destroyed) return false;
      if (tab === 'now') { refreshFlags(); tab = tabHost.tabs()[0]; }   // (the Now tab is gone: callers that still ask for it get the first tab listed: Party, or Bag with the RPG off)
      const page = GAME_PAGES.has(tab) ? tab : null;   // (People and Story are the game screen's pages)
      if (page) tab = undefined;
      if (tab && !tabHost.tabs().includes(tab)) refreshFlags();
      if (tab) views.closePage?.();
      if (tab && tab !== tabHost.current()) tabHost.select(tab);
      if (look) applyLook();
      const opened = view.open();
      redraw.setVisibleTab(tabHost.current());
      redraw.reveal();
      redraw.flush();
      if (page) { views.closePage?.(); openGame(page); } else if (tab) gameHost.close();
      return opened;
    },
    close: () => view.close(),
    // Opens the suite with one person's dossier (`keys`: their store id and/or lower-case name); false when nobody matches.
    person(keys) {
      if (destroyed) return false;
      if (!views.personKey(keys)) return false;
      this.open();
      return views.openPerson(keys);
    },
    settings: () => (destroyed ? null : openSettings()),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      gameHost.close();
      for (const off of offs) off();
      unbindKeys();
      unbindBack();
      redraw.destroy();
      settingsOverlay?.destroy();
      view.destroy();
    },
  };
}
