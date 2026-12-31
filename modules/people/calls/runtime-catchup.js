/* NPC State capture catch-up (role: capture-catchup). The quiet Refresh that a one-pass chat gives its most-seen NPCs every
   `narrationCaptureCatchUp` captured replies (rolling: at most `narrationCaptureCatchUpPeople` people after each reply). It runs on its own schedule and no longer runs the backfill queue (that is started once
   per reply by scheduleReplyBackfills). One model call per established NPC per reply: an NPC the catch-up takes is skipped by that
   reply's backfill. A newly met NPC (a new admission whose backfill has not tried) is the exception: the catch-up's targeted Refresh
   writes its structured appearance, so it gets the Refresh AND its backfill (never skipped, its queue entry kept). Built by runtime-scan.js; the counts it makes are kept with the people (refresh-marks.js).
   A pick is held in memory until its call is sent, and only then marked as taken (a later fill: as asked): a chat switch or a reload before that costs nothing. */

import { getSettings } from '../settings/runtime-settings.js';
import { chatContext, latestMessageId } from './runtime-scan-helpers.js';
import { pickRolling } from './catchup-pick.js';
import { newsIds, stringsIn } from './catchup-news.js';
import { setRoll } from './catchup-history.js';
import { markRefresh, noteReply, returnRefresh, rollHistory } from './refresh-marks.js';
import { captureJournalEntry } from '../runtime/runtime-narration.js';
import { markFillLater, noteFillPresence, pickFillLater } from './fill-later.js';
import { BATCH_MISS } from './runtime-fill-batch.js';
import { afterReplyDone } from '../../../core/turn/after-reply-runs.js';
import { trackerOn } from '../../../core/tracker/switch.js';

export function createCatchUpPart(rt, deps) {
    const { diagnosticStore, getChatKey, getChatState, isHostSwipeActive, isScanBusy, persist, processPendingBackfills, refreshNpcFromChat, batchRefreshAnswers = null, readSettings = getSettings } = deps;
    // Picked, not finished (memory only): { chatKey, id, at: the reply, turn, fields: a later fill's or null, entry: the reply's journal entry, sent }.
    const held = rt.catchUpHeld ?? (rt.catchUpHeld = []);
    const heldFor = (chatKey, id, at) => held.find(item => item.chatKey === chatKey && item.id === id && item.at === at);
    const waitOf = settings => Math.max(0, Math.round(Number(settings.narrationCaptureCatchUp) || 0));
    // chat key -> ids the catch-up has in hand for the current reply (memory only); scheduleReplyBackfills skips them.
    const taken = rt.catchUpTaken ?? (rt.catchUpTaken = new Map());

    // (1.2.11) One-pass catch-up. Mannerisms, levers and memories fill from evidence gathered over
    // scenes, and a block written beside the story tends to leave them thin, while a Refresh (which
    // reads a window of scenes) fills them. So after each captured reply the NPCs most in the last
    // `narrationCaptureCatchUp` replies who have waited that long get a quiet Refresh (rolling, N17 Nov).
    const CATCH_UP_RETRY_MS = 3000;
    const CATCH_UP_RETRIES = 20;

    // The story's counts with the held picks counted as taken (and asked), on a copy: what the next pick reads while a call still waits.
    function withHeld(chatKey, state, every) {
        const copy = { ...state };
        for (const item of held) {
            if (item.chatKey !== chatKey || item.sent || item.turn > Number(copy.turn)) continue;
            markRefresh(copy, item.id, 'took', { turn: item.turn, every });
            if (item.fields) noteReply(copy, { fill: { [item.id]: item.fields } });
        }
        return copy;
    }

    // The call is being sent: from here on the take, and a fill's fields, are the story's.
    function markSent(item) {
        if (!item || item.sent || getChatKey() !== item.chatKey) return;
        item.sent = true;
        const state = getChatState(item.chatKey);
        markRefresh(state, item.id, 'took', { turn: item.turn, every: waitOf(readSettings()) });
        if (item.fields) noteReply(state, { fill: { [item.id]: item.fields } });
        persist();
    }

    const queueEntry = (chatKey, id) => (getChatState(chatKey).pendingBackfills || []).find(item => item?.npcId === id);
    // (A new-person stub's fill-in is not counted here on purpose: it is already its own call, and a Refresh that works covers it, so the queued fill is dropped like any established person's repair.)
    // A newly met NPC: a new admission whose backfill has not tried yet. It gets both the Refresh and the backfill.
    const newlyMet = (chatKey, id) => { const entry = queueEntry(chatKey, id); return entry?.reason === 'new-admission' && !(Number(entry.attempts) > 0); };

    /** Rolling catch-up: counts who is in this captured reply and returns the NPC ids it Refreshes now, or []. After each reply at most K people go; each one
     *  waits N replies between Refreshes (catchup-pick.js). The counts are kept with the people (refresh-marks.js), so a reload keeps them.
     *  `fill` (the reply handler's call): one person due a later fill (fill-later.js) takes a slot first; with the rolling Refresh not run on this reply
     *  (`rolling: false`), it is the only one, and only with Auto scan on. N = 0 (automatic Refresh off) turns both off. */
    function noteCaptureCatchUp(chatKey, npcIds = [], messageId = null, { fill = false, rolling = true } = {}) {
        const settings = readSettings();
        const every = waitOf(settings);
        // (background scans with Auto scan off: the reader scans by hand only, so the fill makes no call of its own)
        const filling = fill && settings.fillEmptyProfileLater === true && (rolling || settings.autoScan === true);
        const state = getChatState(chatKey);
        const chat = chatContext().chat || [];
        if (!every || (!rolling && !filling) || !state || !Number.isInteger(messageId)) return [];
        const seen = [...new Set(npcIds.filter(Boolean))];
        if (rolling) {
            if (!setRoll(state, chat, messageId, 'seen', seen)) return [];
            // Who the reply's story text or NPC State lines name: only they give a Refresh something new to read (catchup-news.js).
            const news = newsIds(state.npcs, [chat[messageId]?.mes, stringsIn(captureJournalEntry(state, chat, messageId)?.parsed).join('\n')]);
            setRoll(state, chat, messageId, 'news', news);
            noteReply(state, { seen, news }, every);
        }
        const here = filling ? noteFillPresence(state, chat, messageId, npcIds, every) : null;
        if (filling && !here) return [];
        const counts = withHeld(chatKey, state, every);
        const later = filling ? pickFillLater(counts, here, chatContext().name1) : null;
        const history = rollHistory(counts, every);
        const people = Math.max(1, Math.round(Number(settings.narrationCaptureCatchUpPeople) || 1));
        let due = rolling ? pickRolling(history, every, people) : [];
        // (With the rolling Refresh not run here, a scan may already have taken people on this reply: they keep their marks and their slots.)
        const already = rolling ? [] : captureJournalEntry(state, chat, messageId)?.roll?.took || [];
        // Someone due their full Refresh gets that (it reads the empty fields too); otherwise the fill takes one of the reply's slots, if one is left.
        const wanted = later && already.length < people && !due.includes(later.id) && !already.includes(later.id) ? pickRolling(history, every, people, [later.id]) : [];
        const filled = wanted.includes(later?.id) ? later : null;
        if (filled) {
            due = rolling ? wanted : [later.id];
            markFillLater(state, chat, messageId, later.id, later.fields);
        }
        if (rolling || due.length) setRoll(state, chat, messageId, 'took', [...already, ...due]);
        const entry = due.length ? captureJournalEntry(state, chat, messageId) : null;
        for (const id of due) held.push({ chatKey, id, at: messageId, turn: state.turn, fields: id === filled?.id ? filled.fields : null, entry, sent: false });
        persist();
        // Every due NPC is held from the reply's own backfill start (it would race the Refresh for the chat and could win it, leaving a
        // newly met NPC without the Refresh); a newly met NPC's backfill runs right after the Refresh instead (runCaptureCatchUp).
        if (due.length) taken.set(chatKey, new Set([...already, ...due]));
        return due;
    }

    // Lets a held pick go. `back`: no Refresh came of it. One never sent leaves nothing behind (its journal marks go, whichever chat is open). A sent rolling
    // Refresh that did not finish is still waiting, so its take comes back off the story (only while its chat is open); a sent later fill stays asked.
    function release(item, back) {
        if (!item) return;
        held.splice(held.indexOf(item), 1);
        if (!back || (item.sent && (item.fields || getChatKey() !== item.chatKey))) return;
        const roll = item.entry?.roll;
        if (roll?.took) {
            const { [item.id]: gone, ...fill } = roll.fill || {};
            item.entry.roll = { ...roll, took: roll.took.filter(other => other !== item.id), ...(roll.fill ? { fill } : {}) };
        }
        if (!item.sent) return;
        returnRefresh(getChatState(item.chatKey), item.id, { turn: item.turn });
        persist();
    }

    // A line in NPC State's Diagnostics (memory only, this page session) for an automatic Refresh that was skipped, failed, discarded or wrote nothing. No names.
    const trace = (chatKey, fill, what, id, at) => diagnosticStore?.record(chatKey, { type: `${fill ? 'later fill' : 'auto refresh'} ${what}`, npcIds: [id], sourceMessageId: at, targeted: true });

    async function runCaptureCatchUp(chatKey, ids, tries = 0, at = null) {
        if (!ids.length) { taken.delete(chatKey); return; }
        // (31 Dec) The reply's Assist and tracking calls write about the same people: a Refresh sent before they have saved is thrown away and asked for twice.
        if (!tries && Number.isInteger(at)) await afterReplyDone(at, { expected: trackerOn() });
        const drop = (id, why) => {
            const item = heldFor(chatKey, id, at);
            trace(chatKey, Boolean(item?.fields), why, id, at);
            release(item, true);
        };
        if (getChatKey() !== chatKey) {
            for (const id of ids) drop(id, 'skipped: the chat changed');
            taken.delete(chatKey);
            return;
        }
        if (isScanBusy(chatKey) || isHostSwipeActive()) {
            if (tries < CATCH_UP_RETRIES) setTimeout(() => void runCaptureCatchUp(chatKey, ids, tries + 1, at), CATCH_UP_RETRY_MS);
            else {
                taken.delete(chatKey);
                for (const id of ids) drop(id, 'skipped: the chat stayed busy');
            }
            return;
        }
        const established = [];
        try {
            // Two or more people: one call for all, then each one's own pass on their answer (runtime-refresh-batch.js).
            const here = ids.filter(id => getChatState(chatKey).npcs.some(npc => npc.id === id && !npc.archived));
            const batch = here.length > 1 && batchRefreshAnswers ? await batchRefreshAnswers(here, {
                fills: here.filter(id => heldFor(chatKey, id, at)?.fields), onCall: () => { for (const id of here) markSent(heldFor(chatKey, id, at)); },
            }) : null;
            for (const id of ids) {
                if (batch?.failed && here.includes(id)) { drop(id, 'failed: the call ended in an error'); continue; }
                if (getChatKey() !== chatKey) { drop(id, 'skipped: the chat changed'); continue; }
                if (!getChatState(chatKey).npcs.some(npc => npc.id === id && !npc.archived)) { drop(id, 'skipped: the person is gone'); continue; }
                const fresh = newlyMet(chatKey, id);
                if (!fresh) established.push(id);
                const item = heldFor(chatKey, id, at);
                const fill = Boolean(item?.fields);
                let sent = false;
                let failed = false;
                const options = { automatic: true, fillLooks: false, ...(Number.isInteger(at) ? { at } : {}),   // (ONEPASSCAPR2-3) the admission backfill owns the single fill
                    onCall: () => { sent = true; markSent(item); }, onFailed: () => { failed = true; }, onNothing: () => trace(chatKey, fill, 'wrote nothing: no grounded change in the answer', id, at) };
                const answer = batch?.answers.get(id);
                let refreshed = await refreshNpcFromChat(id, answer ? { ...options, answer, answerFingerprint: batch.fingerprints.get(id) } : options);
                if (refreshed === BATCH_MISS) refreshed = await refreshNpcFromChat(id, options);   // (their record moved since the call read it)
                if (!refreshed) {
                    trace(chatKey, fill, failed ? 'failed: the call ended in an error' : sent ? 'discarded: the chat or the dossier changed during the call' : 'skipped before the call (busy, not ready, editor open or no text)', id, at);
                } else markSent(item);   // (answered without a call: nothing was left to ask)
                release(item, !refreshed);   // not Refreshed: still waiting, so they lead next time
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
