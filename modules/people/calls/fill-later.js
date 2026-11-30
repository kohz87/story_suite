/* NPC State's later fill (role: fill-later): who is due one narrow Refresh for a background or personality still empty after first meeting. Each reply's journal
   entry keeps `roll.here` (who the scene held or an NPC State line named) and `roll.fill` ({ id: [fields asked] }), so a swipe, a delete, a reload and a replay
   count and ask the same. A person is due once their replies after the first one they were counted in reach FILL_LATER_REPLIES; a field is asked for only once. */

import { journalKeyOf } from '../runtime/runtime-narration-parts/journal-keys.js';
import { captureJournalEntry, recordReadMark } from '../runtime/runtime-narration.js';
import { windowChat } from '../transcript/transcript-parts/hidden.js';
import { isReadersOwn } from '../appearance/appearance-fill.js';
import { isTerminalNpcDeath } from '../core/terminal-lifecycle.js';
import { personNamed } from '../meters/npc-lines-parts/names.js';
import { emptyProfileFields } from './fill-later-scope.js';

export const FILL_LATER_REPLIES = 3;
// The NPC State change lines that name a person first (`~ npc Name | ...`, `+ npc Name | ...`, `+ milestone Name — ...`).
const PERSON_LINE = /^[ \t]*[~+][ \t]+(?:npc|milestone|memory|reveal|lie|know|taste|tie)[ \t]+([^|\n]+?)[ \t]*(?:\||[ \t][—–][ \t]|$)/gmu;

function lineNamed(npcs, text) {
    const people = Object.fromEntries(npcs.filter(npc => npc?.id).map(npc => [npc.id, npc]));
    return [...String(text || '').matchAll(PERSON_LINE)].map(match => personNamed(people, match[1])?.key).filter(Boolean);
}

/** Records on the reply's entry who it counts for: `presentIds` and the people its NPC State lines name. False when the reply has no entry (no host). */
export function noteFillPresence(state, chat, messageId, presentIds = []) {
    const entry = recordReadMark(state, chat, messageId);
    if (!entry) return false;
    entry.roll = { ...(entry.roll || {}), here: [...new Set([...presentIds, ...lineNamed(state.npcs || [], chat[messageId]?.mes)].filter(Boolean))] };
    return true;
}

// The entries of every reply the story stands on, up to `messageId`: the whole chat, so a field once asked for is never forgotten. A reply SillyTavern
// hid (/hide, a memory extension) still counts; a faded one of a dead timeline does not (transcript-parts/hidden.js, as a Refresh's window reads).
function standingRolls(state, chat, messageId) {
    const standing = windowChat(true);
    const rolls = [];
    for (let at = Math.min(messageId, chat.length - 1); at >= 0; at -= 1) {
        if (chat[at]?.is_user || standing[at]?.is_system || !journalKeyOf(chat, at)) continue;
        const roll = captureJournalEntry(state, chat, at)?.roll;
        if (roll) rolls.push(roll);
    }
    return rolls;
}

/** The one person due a later fill after reply `messageId`, as { id, fields }, or null: here in this reply, alive, active, not the reader's own character,
 *  no queued backfill (that is their call for this reply), and with an empty unlocked field never asked for. The longest-counted goes first. */
export function pickFillLater(state, chat, messageId, playerName = '') {
    const open = (state.npcs || []).filter(npc => npc?.id && !npc.archived && !npc.minor && !isTerminalNpcDeath(npc) && !isReadersOwn(npc, playerName)
        && emptyProfileFields(npc).length && !(state.pendingBackfills || []).some(item => item?.npcId === npc.id));
    const here = captureJournalEntry(state, chat, messageId)?.roll?.here || [];
    const candidates = open.filter(npc => here.includes(npc.id));
    if (!candidates.length) return null;
    const rolls = standingRolls(state, chat, messageId);
    const rows = candidates.map(npc => {
        const asked = new Set(rolls.flatMap(roll => roll.fill?.[npc.id] || []));
        return { id: npc.id, fields: emptyProfileFields(npc).filter(field => !asked.has(field)), after: rolls.filter(roll => roll.here?.includes(npc.id)).length - 1 };
    }).filter(row => row.fields.length && row.after >= FILL_LATER_REPLIES);
    rows.sort((a, b) => b.after - a.after || (a.id < b.id ? -1 : 1));
    return rows.length ? { id: rows[0].id, fields: rows[0].fields } : null;
}

/** Marks on the reply's entry that its Refresh of `id` is a later fill of `fields` only (`fields` null takes the mark back: the Refresh never ran). */
export function markFillLater(state, chat, messageId, id, fields) {
    const entry = captureJournalEntry(state, chat, messageId);
    if (!entry) return;
    const fill = { ...(entry.roll?.fill || {}) };
    if (fields) fill[id] = [...fields]; else delete fill[id];
    entry.roll = { ...(entry.roll || {}), fill };
}
