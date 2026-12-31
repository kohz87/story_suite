/* NPC State batched Refresh (role: refresh-batch). One model call for the people the rolling catch-up takes after one reply, read back as one answer per person.
   Each answer is then merged by that person's own Refresh exactly as a single call's answer is (and journaled as theirs), so replay reads it unchanged.
   A person whose answer is missing, or whose record changed meanwhile, takes the single call: this file never merges and marks nothing. */

import { chatContext as getContext, replayScope, latestMessageId, setScanIndicator, lineageMoved } from './runtime-scan-helpers.js';
import { BACKFILL_RESPONSE_LENGTH, generateParsedNpcJson } from './scanner-request.js';
import { recentTranscript, refreshMessageGate, storyDayAt } from '../transcript/transcript.js';
import { buildRefreshBatchPrompt } from '../core/core.js';
import { getSettings, effectiveCustomFieldNames } from '../settings/runtime-settings.js';
import { chatLineage } from '../lineage/index.js';
import { answerFor } from './fill-batch-answer.js';
import { peoplePrompts } from '../prompt-texts.js';

const SYSTEM_PROMPT = "You are NPC State Delta's targeted dossier reconciliation scanner. Re-read the supplied recent-story window for each listed existing NPC. Return only the requested JSON object.";
// The operation stands on the chat's line, not on one person's record: everyone's own record is compared after the call.
const NOBODY = '(refresh batch)';

// An answer written as one ordinary result for all (no answer keys) is told apart by the exact id of each row; a person with no row has nothing to change.
function unkeyed(parsed, id) {
    const own = list => (Array.isArray(list) ? list : []).filter(row => row?.id === id);
    return { npcs: own(parsed.npcs), profileUpdates: own(parsed.profileUpdates) };
}

export function createRefreshBatchPart(rt, deps, { prepareCanonicalScanBase }) {
    const { beginScanOperation, editorIsMounted, endScanOperation, ensureChatStateLoaded, getChatKey, getChatState, hostedMeterView, hostedTargetNotes, isScanBusy, requireReadyChatMutation, scanCanonicalBaseCurrent, scanOperationCurrent, targetFingerprint, targetNoteOptions, updateInjection } = deps;

    /** Asks once for the people `ids`: { answers: Map(id -> scan result), fingerprints: Map(id -> their record the call read), failed }. `fills`: the ids asked only for empty fields (no notes to watch).
     *  `onCall`: the call is being sent. `failed`: the call ran and ended in an error, so nobody is asked again now. Empty answers without it: each person takes the single call. */
    async function batchRefreshAnswers(ids, { fills = [], onCall = null } = {}) {
        const none = { answers: new Map(), fingerprints: new Map(), failed: false };
        const settings = getSettings();
        const cap = Number(settings.scannerMaxOutputTokens) || 0;   // (the reader's own scanner maximum has no room for so many answers: one by one)
        const chatKey = getChatKey();
        if (ids.length < 2 || replayScope() || chatKey === 'no-chat' || (cap > 0 && cap < BACKFILL_RESPONSE_LENGTH * ids.length)) return none;
        try { await ensureChatStateLoaded(chatKey); } catch { return none; }
        if (getChatKey() !== chatKey || editorIsMounted() || isScanBusy(chatKey) || !requireReadyChatMutation('refresh a dossier', chatKey, { notify: false })) return none;
        if (!await prepareCanonicalScanBase(chatKey, 'dossier refresh')) return none;
        await refreshMessageGate();
        if (getChatKey() !== chatKey) return none;
        const ctx = getContext();
        const state = getChatState(chatKey);
        const transcript = recentTranscript(settings.scanDepth, { messageIds: true, hidden: true });
        const members = ids.map(id => ({ request: { npcId: id }, existing: state.npcs.find(npc => npc.id === id) })).filter(({ existing }) => existing);
        if (!transcript || members.length < 2) return none;
        for (const member of members) member.request.label = member.existing.name;
        const prompt = buildRefreshBatchPrompt({
            transcript,
            userName: ctx.name1 || 'User',
            charName: ctx.name2 || 'Character',
            memoryCriteria: peoplePrompts(settings).memoryCriteria,
            turn: Number.isInteger(state.turn) ? state.turn : null,
            storyDay: storyDayAt(latestMessageId(true)),
            customFieldNames: effectiveCustomFieldNames(settings),
            fillLooks: false,
            fillBackground: true,
            people: members.map(({ existing }) => ({
                targetNpc: hostedMeterView([existing])[0],
                ...targetNoteOptions(fills.includes(existing.id) ? null : hostedTargetNotes(existing, { tastes: true })),
            })),
        });
        if (!prompt) return none;
        const label = `chat refresh batch of ${members.length}`;   // (a label with "chat refresh" keeps the compact JSON retry's memory limit; no names in it)
        const operation = beginScanOperation(chatKey, label, { npcId: NOBODY });
        if (!operation) return none;
        const before = new Map(members.map(({ request }) => [request.npcId, targetFingerprint(chatKey, request.npcId)]));
        const lineage = chatLineage(ctx.chat || []);
        operation.sourceLineage = lineage;
        operation.sourceMessageId = latestMessageId(true) >= 0 ? latestMessageId(true) : null;
        rt.runningTargetedPasses.add(operation);
        setScanIndicator(true);
        try {
            onCall?.();
            const { parsed } = await generateParsedNpcJson(ctx, { systemPrompt: SYSTEM_PROMPT, prompt, responseLength: BACKFILL_RESPONSE_LENGTH * members.length, label, requestScope: operation.requestScope });
            if (!scanOperationCurrent(chatKey, operation) || !await scanCanonicalBaseCurrent(chatKey, operation, 'dossier refresh')
                || getChatKey() !== chatKey || lineageMoved(lineage, chatLineage(getContext().chat || []), operation.sourceMessageId)) return { ...none, failed: true };
            const answers = new Map();
            for (const { request, existing } of members) {
                const answer = answerFor(parsed, request, existing, members);
                if (answer) answers.set(request.npcId, answer);
            }
            const rows = [...(Array.isArray(parsed.npcs) ? parsed.npcs : []), ...(Array.isArray(parsed.profileUpdates) ? parsed.profileUpdates : [])];
            if (!answers.size && Array.isArray(parsed.npcs) && rows.every(row => before.has(row?.id))) for (const id of before.keys()) answers.set(id, unkeyed(parsed, id));
            return { answers, fingerprints: before, failed: false };
        } catch (error) {
            console.warn('[NPC State] the batched Refresh failed; its people wait for a later reply.', error?.message || error);
            // An answer that could not be read is asked for one by one; a call that did not come back is not repeated for each person.
            return error?.jsonFailed ? none : { ...none, failed: true };
        } finally {
            rt.runningTargetedPasses.delete(operation);
            endScanOperation(chatKey, operation);
            if (getChatKey() === chatKey) setScanIndicator(isScanBusy(chatKey));
            updateInjection();
        }
    }

    return { batchRefreshAnswers };
}
