/* NPC State capture catch-up (role: capture-catchup). The quiet Refresh that a one-pass chat gives its most-seen NPCs every
   `narrationCaptureCatchUp` captured replies (rolling: at most `narrationCaptureCatchUpPeople` people after each reply). It runs on its own schedule and no longer runs the backfill queue (that is started once
   per reply by scheduleReplyBackfills). One model call per established NPC per reply: an NPC the catch-up takes is skipped by that
   reply's backfill. A newly met NPC (a new admission whose backfill has not tried) is the exception: the catch-up's targeted Refresh
   writes its structured appearance, so it gets the Refresh AND its backfill (never skipped, its queue entry kept). Built by runtime-scan.js; the counts it makes are on the people's records (refresh-marks.js). */

import { getSettings } from '../settings/runtime-settings.js';
import { chatContext, latestMessageId } from './runtime-scan-helpers.js';
import { pickRolling } from './catchup-pick.js';
import { dropTook, setRoll } from './catchup-history.js';
import { markRefresh, noteReply, rollHistory } from './refresh-marks.js';
import { captureJournalEntry } from '../runtime/runtime-narration.js';
import { markFillLater, noteFillPresence, pickFillLater } from './fill-later.js';

export function createCatchUpPart(rt, deps) {
    const { diagnosticStore, getChatKey, getChatState, isHostSwipeActive, isScanBusy, persist, processPendingBackfills, refreshNpcFromChat, readSettings = getSettings } = deps;
    const before = rt.catchUpBefore ?? (rt.catchUpBefore = new Map());   // each taken person's `took` mark before this take (memory only)
    // chat key -> ids the catch-up has in hand for the current reply (memory only); scheduleReplyBackfills skips them.
    const taken = rt.catchUpTaken ?? (rt.catchUpTaken = new Map());

    // (1.2.11) One-pass catch-up. Mannerisms, levers and memories fill from evidence gathered over
    // scenes, and a block written beside the story tends to leave them thin, while a Refresh (which
    // reads a window of scenes) fills them. So after each captured reply the NPCs most in the last
    // `narrationCaptureCatchUp` replies who have waited that long get a quiet Refresh (rolling, N17 Nov).
    const CATCH_UP_RETRY_MS = 3000;
    const CATCH_UP_RETRIES = 20;

    const queueEntry = (chatKey, id) => (getChatState(chatKey).pendingBackfills || []).find(item => item?.npcId === id);
    // (A new-person stub's fill-in is not counted here on purpose: it is already its own call, and a Refresh that works covers it, so the queued fill is dropped like any established person's repair.)
    // A newly met NPC: a new admission whose backfill has not tried yet. It gets both the Refresh and the backfill.
    const newlyMet = (chatKey, id) => { const entry = queueEntry(chatKey, id); return entry?.reason === 'new-admission' && !(Number(entry.attempts) > 0); };

    /** Rolling catch-up: counts who is in this captured reply and returns the NPC ids it Refreshes now, or []. After each reply at most K people go; each one
     *  waits N replies between Refreshes (catchup-pick.js). The counts are on the people's records (refresh-marks.js), so a reload keeps them.
     *  `fill` (the reply handler's call): one person due a later fill (fill-later.js) takes a slot first; with the rolling Refresh not run on this reply
     *  (`rolling: false`), it is the only one. N = 0 (automatic Refresh off) turns both off. */
    function noteCaptureCatchUp(chatKey, npcIds = [], messageId = null, { fill = false, rolling = true } = {}) {
        const settings = readSettings();
        const every = Math.max(0, Math.round(Number(settings.narrationCaptureCatchUp) || 0));
        const filling = fill && settings.fillEmptyProfileLater === true;
        const state = getChatState(chatKey);
        const chat = chatContext().chat || [];
        if (!every || (!rolling && !filling) || !state || !Number.isInteger(messageId)) return [];
        const seen = [...new Set(npcIds.filter(Boolean))];
        if (rolling) {
            if (!setRoll(state, chat, messageId, 'seen', seen)) return [];
            noteReply(state, { seen }, every);
        }
        const here = filling ? noteFillPresence(state, chat, messageId, npcIds) : null;
        if (filling && !here) return [];
        const later = filling ? pickFillLater(state, here, chatContext().name1) : null;
        const history = rollHistory(state, every);
        const people = Math.max(1, Math.round(Number(settings.narrationCaptureCatchUpPeople) || 1));
        let due = rolling ? pickRolling(history, every, people) : [];
        // (With the rolling Refresh not run here, a scan may already have taken people on this reply: they keep their marks and their slots.)
        const already = rolling ? [] : captureJournalEntry(state, chat, messageId)?.roll?.took || [];
        // Someone due their full Refresh gets that (it reads the empty fields too); otherwise the fill takes one of the reply's slots, if one is left.
        const wanted = later && already.length < people && !due.includes(later.id) && !already.includes(later.id) ? pickRolling(history, every, people, [later.id]) : [];
        if (wanted.includes(later?.id)) {
            due = rolling ? wanted : [later.id];
            markFillLater(state, chat, messageId, later.id, later.fields);
        }
        for (const id of due) before.set(`${chatKey}\n${id}`, markRefresh(state, id, 'took'));
        if (rolling || due.length) setRoll(state, chat, messageId, 'took', [...already, ...due]);
        persist();
        // Every due NPC is held from the reply's own backfill start (it would race the Refresh for the chat and could win it, leaving a
        // newly met NPC without the Refresh); a newly met NPC's backfill runs right after the Refresh instead (runCaptureCatchUp).
        if (due.length) taken.set(chatKey, new Set([...already, ...due]));
        return due;
    }

    // A Refresh given back leaves the person where they were: not taken, and (a later fill only goes back when no call was sent) not asked for.
    function giveBack(chatKey, at, id) {
        if (!Number.isInteger(at) || getChatKey() !== chatKey) return;
        const state = getChatState(chatKey);
        const chat = chatContext().chat || [];
        dropTook(state, chat, at, id);
        markRefresh(state, id, 'took', before.get(`${chatKey}\n${id}`) ?? null);
        markFillLater(state, chat, at, id, null);
        persist();
    }

    const isFill = (chatKey, at, id) => Number.isInteger(at) && Boolean(captureJournalEntry(getChatState(chatKey), chatContext().chat || [], at)?.roll?.fill?.[id]);
    // A line in NPC State's Diagnostics (memory only, this page session) for an automatic Refresh that was skipped, failed, discarded or wrote nothing. No names.
    const trace = (chatKey, fill, what, id, at) => diagnosticStore?.record(chatKey, { type: `${fill ? 'later fill' : 'auto refresh'} ${what}`, npcIds: [id], sourceMessageId: at, targeted: true });

    async function runCaptureCatchUp(chatKey, ids, tries = 0, at = null) {
        if (!ids.length) { taken.delete(chatKey); return; }
        if (getChatKey() !== chatKey) {
            for (const id of ids) trace(chatKey, false, 'skipped: the chat changed', id, at);
            taken.delete(chatKey);
            return;
        }
        if (isScanBusy(chatKey) || isHostSwipeActive()) {
            if (tries < CATCH_UP_RETRIES) setTimeout(() => void runCaptureCatchUp(chatKey, ids, tries + 1, at), CATCH_UP_RETRY_MS);
            else {
                taken.delete(chatKey);
                for (const id of ids) { trace(chatKey, isFill(chatKey, at, id), 'skipped: the chat stayed busy', id, at); giveBack(chatKey, at, id); }
            }
            return;
        }
        const established = [];
        try {
            for (const id of ids) {
                if (getChatKey() !== chatKey) { trace(chatKey, false, 'skipped: the chat changed', id, at); continue; }
                if (!getChatState(chatKey).npcs.some(npc => npc.id === id && !npc.archived)) { trace(chatKey, false, 'skipped: the person is gone', id, at); continue; }
                const fresh = newlyMet(chatKey, id);
                if (!fresh) established.push(id);
                const fill = isFill(chatKey, at, id);
                let sent = false;   // a later fill whose call was sent has been asked for, whatever became of it: never asked again
                let failed = false;
                const refreshed = await refreshNpcFromChat(id, { automatic: true, fillLooks: false, ...(Number.isInteger(at) ? { at } : {}),   // (ONEPASSCAPR2-3) the admission backfill owns the single fill
                    onCall: () => { sent = true; }, onFailed: () => { failed = true; }, onNothing: () => trace(chatKey, fill, 'wrote nothing: no grounded change in the answer', id, at) });
                if (!refreshed) {
                    trace(chatKey, fill, failed ? 'failed: the call ended in an error' : sent ? 'discarded: the chat or the dossier changed during the call' : 'skipped before the call (busy, not ready, editor open or no text)', id, at);
                    if (!(fill && sent)) giveBack(chatKey, at, id);   // not Refreshed: still waiting, so they lead next time
                }
                // A full Refresh that worked has covered an established person; the queued repair would only repeat it. A newly met one keeps its backfill,
                // and a later fill reads two fields only, so it covers no repair.
                if (refreshed && !fresh && !fill && getChatKey() === chatKey) {
                    const latest = getChatState(chatKey);
                    if ((latest.pendingBackfills || []).some(item => item?.npcId === id)) {
                        latest.pendingBackfills = latest.pendingBackfills.filter(item => item?.npcId !== id);
                        persist();
                    }
                }
            }
        } finally { taken.delete(chatKey); }
        // The reply's own backfill start finds the chat busy while the Refresh runs; a newly met NPC's backfill runs now (one call).
        if (getChatKey() === chatKey) await processPendingBackfills(latestMessageId(true), { limit: 0, skipNpcIds: established, admissions: true }); // (ONEPASSCAPR2-3) drain admissions queued during any refresh
    }

    /** A replayed hosted reply (N7): what the live catch-up did for it is in the reply's journal entry (`catchUp`: the people it took; `refreshes`: the answers it kept).
     *  Counts the reply on the records as live did, repeats the Refreshes from those answers (the scan's own replay does it for a reply that had a scan) and returns the ids the reply's backfill skips, as live. */
    async function replayCatchUp(entry, at, scanned) {
        const chatKey = getChatKey();
        const skip = [];
        if (entry?.roll) noteReply(getChatState(chatKey), entry.roll, Math.max(0, Math.round(Number(readSettings().narrationCaptureCatchUp) || 0)));
        for (const id of Array.isArray(entry?.catchUp) ? entry.catchUp : []) {
            if (!getChatState(chatKey).npcs.some(npc => npc.id === id && !npc.archived)) continue;
            const fresh = newlyMet(chatKey, id);
            if (!fresh) skip.push(id);
            if (scanned || !entry.refreshes?.[id]) continue;
            if (await refreshNpcFromChat(id, { automatic: true, fillLooks: false, at }) && !fresh && !entry.roll?.fill?.[id]) {
                const latest = getChatState(chatKey);
                latest.pendingBackfills = (latest.pendingBackfills || []).filter(item => item?.npcId !== id);
            }
        }
        return skip;
    }

    return { noteCaptureCatchUp, runCaptureCatchUp, replayCatchUp };
}
