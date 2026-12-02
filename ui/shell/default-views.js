// Supplies the default card and tab renderers for mountSuite: the character card and a "not built yet" card.
import { h } from '../kit/dom.js';
import { characterCard } from '../card/character-card.js';
import { openSceneSheet } from '../sheets/scene-sheet.js';
import { createTabViews } from './tab-views.js';
import { dossierPage } from '../tabs/people/dossier/dossier.js';

const TITLES = { bag: 'Bag', here: 'Here', world: 'World', journal: 'Journal', scene: 'Activity' };
// The pages that are the game screen's own, not tabs.
const GAME_PAGES = new Set(['people', 'story', 'calendar', 'pulse']);

/** Builds the honest placeholder card for a tab that is not built yet. */
export function pendingCard(tab) {
  return h('section', { class: 'card glass su-pending', dataset: { pending: tab } },
    h('div', { class: 'ch' }, h('h3', TITLES[tab] ?? tab)),
    h('p', { class: 'su-pending-note' }, 'This tab is not built yet.'));
}

/**
 * Returns the default `{ card, tab, closePage }` renderers wired to a port, back-stack and prefs. `onPageGone({ why, to })` hears a dossier go:
 * why 'closed' (✕, Escape, Back, closePage), 'away' (one of its links went to `to`, a tab or a game page) or 'swap' (another dossier took its place).
 */
export function defaultViews({ port, tabHost = () => null, prefs = null, backStack = null, doc, onChat = null, onGame = null, game = null, width = null, refresh = null, onPageGone = null }) {
  let dossier = null;
  let openId = null;
  let hereStart = null;
  let found = null;   // personKey's last answer ({ sig, id, vm }), kept to the end of the task: the open that follows reads the person once, not three times
  let going = null;   // why the dossier is being taken down by this file ({ why, to }), told to onPageGone
  const takeDown = (why, to = null) => { going = { why, to }; try { dossier?.close(); } finally { going = null; } };
  const openDossier = (personId) => {
    const vm = found?.id === personId && found.vm ? found.vm : port.view('dossier', { personId });
    const host = tabHost()?.el?.parentNode;
    if (!vm || !host) return;
    takeDown('swap');
    const from = tabHost().current();
    const opener = doc?.activeElement ?? null;
    const el = dossierPage(vm, {
      port, prefs, backStack, go,
      // (the library, a tie or the map showed another person in place: a redraw after a reply reads that one)
      onPerson: (id) => { if (dossier === el) openId = id; },
      onClose: () => {
        const had = !doc?.activeElement || doc.activeElement === doc.body || el.contains(doc.activeElement);
        el.remove();
        if (dossier === el) dossier = null;
        const gone = going ?? { why: 'closed', to: null };
        tabHost()?.select(from);
        if (had) giveBack(host, opener, openId ?? personId);
        onPageGone?.(gone);
      },
    });
    dossier = el;
    openId = personId;
    host.appendChild(el);
    el.querySelector('[data-act="close"]')?.focus();
  };
  // The dossier closed with the focus in it: back to the card that opened it, or (redrawn meanwhile) that person's card, or the suite.
  const giveBack = (host, opener, personId) => {
    const card = [...host.querySelectorAll('[data-person-id]')].find(node => node.dataset.personId === personId && !node.closest('.dossier'));
    const target = opener && opener !== doc.body && doc.body?.contains?.(opener) ? opener : card ?? host.closest?.('.su-root');
    target?.focus?.({ preventScroll: true });
  };
  const go = (tab, args) => {
    const opening = tab === 'people' && args?.personId;
    if (!opening) takeDown('away', tab ?? null);
    if (tab === 'chat') { onChat?.(); return; }
    // (a dossier's ‹ See on map or Day › leaves the game screen for that tab; People and Story are the game screen's pages)
    if (tab && !GAME_PAGES.has(tab)) game?.close();
    if (opening) openDossier(args.personId);
    else if (GAME_PAGES.has(tab)) { onGame?.(tab); return; }
    if (tab) tabHost()?.select(tab);
    // (a face tapped elsewhere, `go('here', { focus: personId })`: the Here tab shows that person's card, once)
    if (tab === 'here' && args?.focus) { hereStart = String(args.focus); if (tabHost()?.current() === 'here') refresh?.(); }
  };
  // A dossier built once off the page (no back-stack, never attached) so the first tap on a person draws a warm sheet; the one `personId`, or the first person listed.
  const warmDossier = (personId = null) => {
    const id = personId ?? port.view('dossierList')?.[0]?.id;
    const vm = id ? port.view('dossier', { personId: id }) : null;
    if (vm) dossierPage(vm, { port, prefs, go });
  };
  const keep = answer => { found = answer; queueMicrotask(() => { if (found === answer) found = null; }); };
  const ctx = { port, prefs, go };
  const built = createTabViews({ port, prefs, go, backStack, doc, width, refresh, focusPerson: () => { const s = hereStart; hereStart = null; return s; } });
  return {
    // A person's page left open: closed when the suite is opened on a tab (it would cover the tab asked for).
    closePage: () => dossier?.close(),
    warmDossier,
    // The open dossier's record as it is now (null when none is open), and a redraw of it from a fresh read.
    hasDossier: () => dossier !== null,
    openDossier: () => (dossier ? port.view('dossier', { personId: openId }) : null),
    updateDossier: vm => dossier?.update?.(vm),
    // The first of `keys` (a store id or a lower-case name) that has a dossier, or null.
    personKey: (keys) => {
      const wanted = (Array.isArray(keys) ? keys : [keys]).filter(item => typeof item === 'string' && item);
      const sig = JSON.stringify(wanted);
      if (found?.sig === sig) return found.id;
      const rows = port.view('dossierList') ?? [];
      for (const item of wanted) {
        const row = rows.find(each => each.id === item) ?? rows.find(each => String(each.name ?? '').trim().toLocaleLowerCase() === item);
        const vm = row ? port.view('dossier', { personId: row.id }) : null;
        if (vm) { keep({ sig, id: row.id, vm }); return row.id; }
      }
      keep({ sig, id: null, vm: null });
      return null;
    },
    // Opens the first of `keys` that has a dossier, over what is on screen; false when none has one.
    openPerson(keys) {
      const key = this.personKey(keys);
      if (!key) return false;
      go('people', { personId: key });
      return true;
    },
    card: vm => (vm ? characterCard(vm, {
      onBack: () => onChat?.(),
      onScene: () => openSceneSheet({ port, doc, backStack, refresh }, vm.scene, (port.view('now')?.here ?? []).map(p => p.name)),
      onSettings: () => (onGame ? onGame() : port.command('suite.settings', {})),
      onPace: () => go('bag'),
    }) : null),
    tab: (tab, vm) => built(tab, vm) ?? pendingCard(tab),
  };
}
