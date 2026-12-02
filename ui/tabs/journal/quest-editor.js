// Opens the quest editor in the shared edit window and sends the changed fields (or give up, or delete) to the port.
import { openEditWindow } from '../../kit/edit-window.js';
import { questSheet } from './quest-sheet.js';
import { can } from '../../runtime/can.js';

/**
 * Opens the editor for `quest`; ctx = { port | command, doc, backStack, refresh }; opts.rpg is false for tasks, opts.focused true for the quest already in focus
 * (else a Put in focus button sends `quest.focus`). Returns the window handle.
 * Save sends `quest.edit` with only the changed fields (nothing is sent when nothing changed); the Give up and Delete buttons send `quest.giveup` and `quest.delete`.
 */
export function openQuestEditor(ctx = {}, quest, { rpg = true, focused = false } = {}) {
  const send = ctx.command ?? (ctx.port ? ctx.port.command.bind(ctx.port) : () => {});
  let win = null;
  const finish = async (type, payload) => {
    if (type) await send(type, payload);
    win.close();
    ctx.refresh?.();
  };
  const form = questSheet(quest, {
    rpg,
    onGiveUp: () => finish('quest.giveup', { id: quest.id }),
    onDelete: () => finish('quest.delete', { id: quest.id }),
    onFocus: !focused && can(ctx, 'quest.focus') ? () => finish('quest.focus', { id: quest.id }) : null,
    allow: { giveUp: can(ctx, 'quest.giveup'), del: can(ctx, 'quest.delete') },
  });
  win = openEditWindow(ctx, {
    id: 'quest-editor',
    title: form.title,
    content: form,
    save: can(ctx, 'quest.edit') === false ? null : 'Save',
    onSave: async () => {
      const patch = form.patch();
      if (Object.keys(patch).length) await send('quest.edit', { id: quest.id, patch });
      ctx.refresh?.();
      return true;
    },
  });
  return win;
}
