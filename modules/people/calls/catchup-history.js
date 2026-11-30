/* NPC State rolling catch-up journal marks (role: catchup-history). The counts the picker reads are on the people's records (refresh-marks.js), which the store
   keeps. A reply's journal entry holds the same marks as `roll` (`seen`, `took`, `manual`) for this page session: the running Refresh and a replay read them.
   The journal itself is not saved by the merged extension. */

import { journalKeyOf } from '../runtime/runtime-narration-parts/journal-keys.js';
import { captureJournalEntry, recordReadMark } from '../runtime/runtime-narration.js';
import { markRefresh } from './refresh-marks.js';

const isReply = message => Boolean(message) && !message.is_user && !message.is_system;

/** Writes one mark (`seen`, `took` or `manual`) on the reply's entry (made when missing); false when the reply has none. */
export function setRoll(state, chat, messageId, field, ids) {
    const entry = recordReadMark(state, chat, messageId);
    if (!entry) return false;
    entry.roll = { ...(entry.roll || {}), [field]: [...new Set(ids)] };
    return true;
}

/** A person's manual Refresh counts as their last Refresh from the latest reply on. Returns whether a mark was written. */
export function noteManualRefresh(state, chat, id) {
    const marked = markRefresh(state, id, 'manual') !== undefined;
    let at = (chat?.length ?? 0) - 1;
    while (at >= 0 && !isReply(chat[at])) at -= 1;
    if (at < 0 || !journalKeyOf(chat, at)) return marked;
    const manual = captureJournalEntry(state, chat, at)?.roll?.manual || [];
    return setRoll(state, chat, at, 'manual', [...manual, id]) || marked;
}

/** Takes an id off a reply's `took` (its Refresh did not finish), leaving the person where they were in the queue. */
export function dropTook(state, chat, messageId, id) {
    const entry = captureJournalEntry(state, chat, messageId);
    if (entry?.roll?.took) entry.roll = { ...entry.roll, took: entry.roll.took.filter(other => other !== id) };
}
