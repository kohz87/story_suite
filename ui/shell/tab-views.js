// Builds the renderer for every built tab (Bag, Here, Activity, World, Journal) from a view-model and a shared context.
import { openSheet } from '../tabs/bag/sheet-frame.js';
import { bagTab } from '../tabs/bag/bag.js';
import { sceneTab } from '../tabs/scene/host.js';
import { hereTab } from '../tabs/here/here-tab.js';
import { worldTab } from '../tabs/world/world.js';
import { journalSections } from '../tabs/journal/journal-sections.js';
import { openQuestEditor } from '../tabs/journal/quest-editor.js';
import { openWorldEditor } from '../tabs/world/editor.js';

const BUILDERS = { bag: bagTab, here: hereTab, scene: sceneTab, world: worldTab, journal: journalSections };

/** Returns the tab ids that have a built renderer. */
export const BUILT_TABS = Object.freeze(Object.keys(BUILDERS));

/**
 * Returns `(tab, vm) => node | null`. `ctx` = { port, prefs, go, backStack, doc, width(), focusPerson?() }; null when the tab has no renderer or no view-model.
 * The Bag gets a sheet opener; the Bag's sheets share one bottom-sheet frame.
 */
export function createTabViews(ctx) {
  const { port, backStack = null, doc = globalThis.document } = ctx;
  return (tab, vm) => {
    const build = BUILDERS[tab];
    if (!build || !vm) return null;
    let sheet = null;
    const own = {
      ...ctx,
      doc,
      backStack,
      back: backStack,
      // The reader is the one member (their things belong to `party`).
      members: { party: 'You' },
      portraits: {},
      pcId: 'party',
      refresh: () => ctx.refresh?.(),
      command: (type, payload) => port.command(type, payload),
      openSheet: (el, label) => { sheet?.close(); sheet = openSheet({ ...ctx, doc, backStack }, { title: label }); sheet.body.appendChild(el); },
      close: () => { sheet?.close(); sheet = null; },
      editQuest: q => openQuestEditor({ ...ctx, doc, backStack }, q, { rpg: vm.rpg !== false, focused: q.id === vm.focusId }),
      openPerson: personId => ctx.go?.('people', { personId }),
      // The Journal's news row Edit: the World editor, with what the news says now.
      editNews: item => openWorldEditor({ ...ctx, doc, backStack }, { kind: 'news', id: item.id, current: { name: item.title, summary: item.summary, state: item.state, place: item.place ?? '' }, ...(item.kind === 'event' ? { thread: true } : {}) }),
      edit: target => openWorldEditor({ ...ctx, doc, backStack }, target),
      get width() { return ctx.width?.() ?? 0; },
    };
    return build(vm, own);
  };
}
