// The dossier's Edit, ⋯ › Delete and "Mark alive": answered through NPC State's public handle (its editor and its dossier tools), as Portrait and Refresh are.
// Edit opens NPC State's dossier editor in the shared edit window (the editor hands its fields and its Save to `mount`).
// Merge is not here: NPC State has no merge to call, so the ⋯ menu leaves it out (port.can says no).

import { pageHandles } from '../../modules/people/runtime/handles.js';
import { openEditWindow } from '../kit/edit-window.js';
import { dropDeathAsk } from '../../modules/people/death-check/asks.js';

/** The editor's mount: its fields go in the edit window, whose Save is the editor's own save (it answers false, with a toast, when something is wrong, and the window stays open). */
const mountInWindow = ({ title, content, onSave, onCancel, onClose }) => openEditWindow({}, { id: 'dossier-editor', title, content, save: 'Save dossier', onSave, onCancel, onClose, focus: false });

const NO = message => ({ ok: false, code: 'FAILED', message });

/** The command names this file answers. */
export const MANAGE_NAMES = Object.freeze(['npc.edit', 'npc.delete', 'npc.markAlive', 'npc.add', 'npc.markDead', 'npc.notDead']);

/**
 * `npc.add { name? }` adds a dossier for that name (NPC State asks for one when none is given). `npc.edit | npc.delete | npc.markAlive { personId, name? }`.
 * The People page's death question (NPC State's death check): `npc.markDead { personId }` records the death as Edit's Deceased does, `npc.notDead { personId }`
 * only closes the question; both take it off the chat's list (`chat`: SillyTavern's context). `api` is NPC State's public handle (default `pageHandles.deltaApi`, set once NPC State is running).
 */
export async function manageCommand(type, payload, api = pageHandles.deltaApi, chat = null) {
  if (type === 'npc.add') {
    if (typeof api?.addNpc !== 'function') return NO('NPC State is not running, so this cannot be done now.');
    try { await api.addNpc(String(payload?.name ?? '').trim()); return { ok: true }; } catch (error) { return NO(String(error?.message || 'That did not work.')); }
  }
  const id = String(payload?.personId ?? payload?.name ?? '').trim();
  if (!id) return NO('Say which person.');
  if (type === 'npc.notDead') return dropDeathAsk(chat, id) ? { ok: true } : NO('That question is already closed.');
  const method = { 'npc.edit': 'openEditor', 'npc.delete': 'deleteNpc', 'npc.markAlive': 'updateLifeState', 'npc.markDead': 'updateLifeState' }[type];
  if (!method || typeof api?.[method] !== 'function') return NO('NPC State is not running, so this cannot be done now.');
  try {
    if (type === 'npc.edit') return api.openEditor(id, { mount: mountInWindow }) ? { ok: true } : NO('That person has no NPC State dossier to edit.');
    if (type === 'npc.delete') return (await api.deleteNpc(id)) ? { ok: true } : NO('That person could not be deleted (they may already be gone).');
    const chatKey = api.uiStatus?.()?.chatKey;
    if (type === 'npc.markDead') {
      if (!chatKey || !(await api.updateLifeState(id, 'deceased', { chatKey }))) return NO('That person could not be marked dead.');
      dropDeathAsk(chat, id);
      return { ok: true };
    }
    return chatKey && (await api.updateLifeState(id, 'alive', { chatKey })) ? { ok: true } : NO('That person could not be marked alive.');
  } catch (error) {
    return NO(String(error?.message || 'That did not work.'));
  }
}
