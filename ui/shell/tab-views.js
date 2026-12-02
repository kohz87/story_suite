// Builds the renderer for every built tab (Bag, You, Here, Activity, World, Journal) from a view-model and a shared context.
import { openSheet } from '../tabs/bag/sheet-frame.js';
import { bagTable } from '../tabs/bag/bag-table.js';
import { openBagText } from '../tabs/bag/bag-text-window.js';
import { openItemWindow } from '../tabs/bag/item-window.js';
import { youTab } from '../tabs/you/you-tab.js';
import { openEditWindow } from '../tabs/you/edit-window.js';
import { writeId } from '../tabs/you/write-id.js';
import { skillsEditor } from '../tabs/you/skills-editor.js';
import { openTrackersSheet } from '../game/trackers-sheet.js';
import { sceneTab } from '../tabs/scene/host.js';
import { hereTab } from '../tabs/here/here-tab.js';
import { worldTab } from '../tabs/world/world.js';
import { journalSections } from '../tabs/journal/journal-sections.js';
import { openQuestEditor } from '../tabs/journal/quest-editor.js';
import { openWorldEditor } from '../tabs/world/editor.js';

const BUILDERS = { you: youTab, bag: bagTable, here: hereTab, scene: sceneTab, world: worldTab, journal: journalSections };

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
      openSheet: (el, label) => {
        sheet?.close();
        sheet = openSheet({ ...ctx, doc, backStack }, { title: label });
        sheet.body.appendChild(el);
        // (in the reply card the sheet opens inline in the capped panel, below the tab: bring its top into view)
        sheet.body.closest?.('.pty-ov')?.scrollIntoView?.({ block: 'start' });
      },
      close: () => { sheet?.close(); sheet = null; },
      editQuest: q => openQuestEditor({ ...ctx, doc, backStack }, q, { rpg: vm.rpg !== false, focused: q.id === vm.focusId }),
      openPerson: personId => ctx.go?.('people', { personId }),
      // The Journal's news row Edit: the World editor, with what the news says now.
      editNews: item => openWorldEditor({ ...ctx, doc, backStack }, { kind: 'news', id: item.id, current: { name: item.title, summary: item.summary, state: item.state, place: item.place ?? '' }, ...(item.kind === 'event' ? { thread: true } : {}) }),
      edit: target => openWorldEditor({ ...ctx, doc, backStack }, target),
      get width() { return ctx.width?.() ?? 0; },
    };
    if (tab === 'bag') {
      const items = Object.fromEntries((vm.items ?? []).map(item => [item.stack, item]));
      const sheetCtx = { ...own, rpg: Boolean(vm.rpg), givees: vm.givees ?? [] };
      Object.assign(own, {
        // (a row with no sheet item, one left at a place or money, has no Edit)
        canEdit: stack => Boolean(items[stack]),
        onEdit: stack => items[stack] && openItemWindow(sheetCtx, items[stack]),
        onDrop: async stack => { await port.command('inventory.drop', { stack }); own.close(); },
        onTakeBack: (person, name) => port.command('inventory.takeBack', { person, name }),
        // (the Bag's overall Edit: the whole Bag as Inventory Block text in a floating window, saved as one `inventory.bagEdit`)
        onBagEdit: vm.edit ? () => openBagText({ ...ctx, doc, backStack }, vm.edit, { reader: vm.reader ?? '', onSave: async payload => {
          const answer = await port.command('inventory.bagEdit', payload);
          if (answer?.ok === false) return answer;
          ctx.refresh?.();
          return answer;
        } }) : null,
      });
    }
    if (tab === 'you') {
      const command = (type, payload) => port.command(type, payload);
      // (the Skills Edit is a window of the game screen's size and place, not a sheet: ui/tabs/you/edit-window.js)
      // (in the chat card `ctx.openWindow` opens the suite's window first, so the Edit window has the game screen's box over the dimmed page)
      const openWindow = ctx.openWindow ?? (({ title, fill }) => fill(openEditWindow({ ...ctx, doc, backStack }, { title })));
      // (opening Edit stores the persona's name at once, so a line naming the reader finds them even when nothing is saved)
      const storeName = () => { const reader = String(vm.persona ?? '').trim().slice(0, 40); if (reader && reader !== vm.name) command('skills.apply', { write: writeId(), reader }); };
      // (the Trackers Edit: the Trackers window, as Settings › Packs and trackers opens it)
      own.onTrackers = () => openTrackersSheet({}, { port, doc, backStack });
      own.onEdit = vm.skillsOn === false ? null : () => storeName() ?? openWindow({ title: 'Edit skills', fill: win => win.body.appendChild(skillsEditor(vm.skills, { command, doc, persona: vm.persona ?? '', reader: vm.name ?? '', cancel: win.close, done: () => { win.close(); own.refresh(); } })) });
    }
    return build(vm, own);
  };
}
