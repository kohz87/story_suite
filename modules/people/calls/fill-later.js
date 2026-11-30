/* NPC State's later fill (role: fill-later): who is due one narrow Refresh for a background or personality still empty after first meeting. The count and the
   fields asked are on the person's record (`refreshMarks`, refresh-marks.js), so a reload keeps them and a swipe or rewind gives them back. A person is due once
   their replies after the first one they were counted in reach FILL_LATER_REPLIES; a field is asked for only once. The reply's journal entry also keeps who it
   counted (`roll.here`) and what it asked (`roll.fill`): the running Refresh and a replay in the same page session read those. */

import { captureJournalEntry, recordReadMark } from '../runtime/runtime-narration.js';
import { isReadersOwn } from '../appearance/appearance-fill.js';
import { isTerminalNpcDeath } from '../core/terminal-lifecycle.js';
import { personNamed } from '../meters/npc-lines-parts/names.js';
import { emptyProfileFields } from './fill-later-scope.js';
import { noteReply } from './refresh-marks.js';

export const FILL_LATER_REPLIES = 3;
// The NPC State change lines that name a person first (`~ npc Name | ...`, `+ npc Name | ...`, `+ milestone Name — ...`).
const PERSON_LINE = /^[ \t]*[~+][ \t]+(?:npc|milestone|memory|reveal|lie|know|taste|tie)[ \t]+([^|\n]+?)[ \t]*(?:\||[ \t][—–][ \t]|$)/gmu;

function lineNamed(npcs, text) {
    const people = Object.fromEntries(npcs.filter(npc => npc?.id).map(npc => [npc.id, npc]));
    return [...String(text || '').matchAll(PERSON_LINE)].map(match => personNamed(people, match[1])?.key).filter(Boolean);
}

/** Counts the reply for who it holds: `presentIds` and the people its NPC State lines name. Returns those ids, or null when the reply has no entry (no host). */
export function noteFillPresence(state, chat, messageId, presentIds = []) {
    const entry = recordReadMark(state, chat, messageId);
    if (!entry) return null;
    const here = [...new Set([...presentIds, ...lineNamed(state.npcs || [], chat[messageId]?.mes)].filter(Boolean))];
    entry.roll = { ...(entry.roll || {}), here };
    noteReply(state, { here });
    return here;
}

/** The one person due a later fill among `here` (this reply's people), as { id, fields }, or null: alive, active, not the reader's own character, no queued
 *  backfill (that is their call for this reply), and with an empty unlocked field never asked for. The longest-counted goes first. */
export function pickFillLater(state, here = [], playerName = '') {
    const open = (state.npcs || []).filter(npc => npc?.id && here.includes(npc.id) && !npc.archived && !npc.minor && !isTerminalNpcDeath(npc)
        && !isReadersOwn(npc, playerName) && !(state.pendingBackfills || []).some(item => item?.npcId === npc.id));
    const rows = open.map(npc => ({ id: npc.id, fields: emptyProfileFields(npc).filter(field => !npc.refreshMarks?.asked?.includes(field)), after: (npc.refreshMarks?.here || 0) - 1 }))
        .filter(row => row.fields.length && row.after >= FILL_LATER_REPLIES);
    rows.sort((a, b) => b.after - a.after || (a.id < b.id ? -1 : 1));
    return rows.length ? { id: rows[0].id, fields: rows[0].fields } : null;
}

/** Marks the reply's Refresh of `id` as a later fill of `fields` only, and the person's record as asked for them. `fields` null takes both back (no call was sent). */
export function markFillLater(state, chat, messageId, id, fields) {
    const entry = captureJournalEntry(state, chat, messageId);
    if (!entry) return;
    const fill = { ...(entry.roll?.fill || {}) };
    if (fields) {
        fill[id] = [...fields];
        noteReply(state, { fill: { [id]: fields } });
    } else if (fill[id]) {
        const npc = (state.npcs || []).find(item => item?.id === id);
        if (npc?.refreshMarks?.asked) npc.refreshMarks = { ...npc.refreshMarks, asked: npc.refreshMarks.asked.filter(field => !fill[id].includes(field)) };
        delete fill[id];
    }
    entry.roll = { ...(entry.roll || {}), fill };
}
