/* NPC State batched fill-in (role: fill-in-batch). One model call for the new people of one reply (the batch prompt), read back as one answer per person.
   Each answer is then merged by that person's own pass exactly as a single call's answer is (and journaled as their fill), so replay reads it unchanged.
   A person whose answer is missing or unusable, and everyone when the call fails, takes today's single call: this file never merges, queues or counts an attempt. */

import { chatContext as getContext, awayFromReplay, replayScope, latestMessageId, setScanIndicator, lineageMoved } from './runtime-scan-helpers.js';
import { isScannerRoutingError } from './scanner-routing.js';
import { automaticBackfillStillRelevant } from './scan-context.js';
import { BACKFILL_RESPONSE_LENGTH, generateParsedNpcJson } from './scanner-request.js';
import { fillTranscript, recentTranscript, currentExchangeTranscript, refreshMessageGate } from '../transcript/transcript.js';
import { buildBackfillBatchPrompt } from '../core/core.js';
import { getSettings, effectiveCustomFieldNames } from '../settings/runtime-settings.js';
import { fillAllowed } from '../appearance/appearance-fill.js';
import { FILL_REASON } from '../meters/npc-lines-parts/fill-in.js';
import { chatLineage } from '../lineage/index.js';
import { answerFor } from './fill-batch-answer.js';
import { peoplePrompts } from '../prompt-texts.js';

// (the same text as the single backfill's, so a batch is the same kind of request to the provider)
const BACKFILL_SYSTEM_PROMPT = "You are NPC State Delta's isolated dossier backfill scanner. Use only the supplied scanner payload. Return only the requested JSON object.";
/** What a pass that was handed a batch answer returns when it cannot use it: the person takes the single call. */
export const BATCH_MISS = Symbol('batch-miss');

export function createFillBatchPart(rt, deps, { prepareCanonicalScanBase }) {
    const { beginScanOperation, endScanOperation, ensureChatStateLoaded, getChatKey, getChatState, hostedTargetNotes, isScanBusy, requireReadyChatMutation, scanCanonicalBaseCurrent, scanOperationCurrent, targetMoved, targetFingerprint, targetNoteOptions, updateInjection } = deps;

    /** The group a queued request may be batched in (same reply, same layered-secrets flag), or null: it takes today's single call. */
    function batchKeyOf(request, npc, messageId = null) {
        if (!npc || replayScope() || request.reason !== FILL_REASON || request.batchTried || request.lastError || Number(request.attempts) > 0 || !Number.isInteger(request.requestedMessageId)) return null;
        const notes = hostedTargetNotes(npc, { newDossier: true, messageId });
        return notes?.watch?.length ? null : `${request.requestedMessageId}|${notes?.layered ? 1 : 0}`;
    }

    /** How many people one batch may hold: the call's response length is 3200 x people, so an owner's scanner maximum output below that makes it smaller (under 2: no batch). */
    function batchMaxPeople() {
        const cap = Number(getSettings().scannerMaxOutputTokens) || 0;
        return cap > 0 ? Math.floor(cap / BACKFILL_RESPONSE_LENGTH) : Infinity;
    }

    /** Asks once for the people of `requests`: { answers: Map(npcId -> scan result), fingerprints, stop, asked, timedOut }.
        stop: nothing was kept and the run ends (the chat is busy, not ready or moved, or the route was cancelled or timed out); asked: a model call was made; timedOut: it ran out of time. */
    async function batchFillAnswers(requests, messageId = null) {
        const result = extra => ({ answers: new Map(), fingerprints: new Map(), stop: false, asked: false, timedOut: false, ...extra });
        const none = result();
        const stop = result({ stop: true });
        const settings = getSettings();
        const ctx = getContext();
        const chatKey = getChatKey();
        if (chatKey === 'no-chat') return stop;
        try { await ensureChatStateLoaded(chatKey); } catch { return stop; }
        if (getChatKey() !== chatKey || !requireReadyChatMutation('backfill a dossier', chatKey, { notify: false }) || isScanBusy(chatKey, { ignoreParallel: true })) return stop;
        if (!await prepareCanonicalScanBase(chatKey, 'dossier backfill')) return none;
        await awayFromReplay(refreshMessageGate());
        if (getChatKey() !== chatKey) return stop;
        const state = getChatState(chatKey);
        const transcript = recentTranscript(settings.scanDepth);
        const members = requests.map(request => ({ request, existing: state.npcs.find(npc => npc.id === request.npcId) }))
            .filter(({ request, existing }) => existing && automaticBackfillStillRelevant(request, existing, state.npcs, currentExchangeTranscript(request.requestedMessageId)));
        if (!transcript || members.length < 2) return none;
        const notes = members.map(({ existing }) => hostedTargetNotes(existing, { newDossier: true, messageId }));
        if (notes.some(note => note?.watch?.length) || new Set(notes.map(note => Boolean(note?.layered))).size > 1) return none;
        const prompt = buildBackfillBatchPrompt({
            transcript: fillTranscript(settings.scanDepth, { names: members.flatMap(({ request, existing }) => [request.label, existing.name]), reply: members[0].request.requestedMessageId }),   // (one batch: one reply)
            userName: ctx.name1 || 'User',
            charName: ctx.name2 || 'Character',
            memoryCriteria: peoplePrompts(settings).memoryCriteria,
            customFieldNames: effectiveCustomFieldNames(settings),
            quoteFacts: true,
            ...targetNoteOptions(notes[0]),
            people: members.map(({ request, existing }) => ({ id: request.npcId, name: request.label, existingNpc: existing, fillLooks: fillAllowed(existing, ctx.name1) })),
        });
        if (!prompt) return none;
        const label = `backfill batch of ${members.length}`;   // (a label with "backfill" keeps the compact JSON retry's memory limit and the fill-in call kind; no names in it)
        // The operation stands on the first person's record; every person's own record is compared after the call.
        const operation = beginScanOperation(chatKey, label, { npcId: members[0].request.npcId, indicator: 'backfill', parallel: true });
        if (!operation) return isScanBusy(chatKey, { ignoreParallel: true }) ? stop : none;
        let asked = false;
        const before = new Map(members.map(({ request }) => [request.npcId, targetFingerprint(chatKey, request.npcId)]));
        const lineage = chatLineage(ctx.chat || []);
        operation.sourceLineage = lineage;
        operation.sourceMessageId = latestMessageId(true) >= 0 ? latestMessageId(true) : null;
        rt.runningTargetedPasses.add(operation);
        setScanIndicator(true);
        try {
            asked = true;
            const { parsed } = await generateParsedNpcJson(ctx, { systemPrompt: BACKFILL_SYSTEM_PROMPT, prompt, responseLength: BACKFILL_RESPONSE_LENGTH * members.length, label, requestScope: operation.requestScope });
            if (!scanOperationCurrent(chatKey, operation) || !await scanCanonicalBaseCurrent(chatKey, operation, 'dossier backfill')) return targetMoved(chatKey, operation) ? result({ asked }) : result({ stop: true, asked });
            if (getChatKey() !== chatKey || lineageMoved(lineage, chatLineage(getContext().chat || []), operation.sourceMessageId)) return stop;
            const answers = new Map();
            for (const { request, existing } of members) {
                if (targetFingerprint(chatKey, request.npcId) !== before.get(request.npcId)) continue;   // changed while the call ran: their own call
                const answer = answerFor(parsed, request, existing, members);
                if (answer) answers.set(request.npcId, answer);
            }
            return result({ answers, fingerprints: before, asked });
        } catch (error) {
            if (isScannerRoutingError(error) && (error.code === 'NPC_SCANNER_ROUTE_CANCELLED' || error.code === 'NPC_SCANNER_ROUTE_TIMEOUT')) {
                if (error.code === 'NPC_SCANNER_ROUTE_CANCELLED') return targetMoved(chatKey, operation) ? result({ asked }) : result({ stop: true, asked });
                return result({ stop: true, asked, timedOut: true });   // (the queue marks them batch-tried: the next run asks one by one)
            }
            console.warn('[NPC State] the batched fill-in failed; each person takes their own call.', error?.message || error);
            return result({ asked });
        } finally {
            rt.runningTargetedPasses.delete(operation);
            endScanOperation(chatKey, operation);
            if (getChatKey() === chatKey) setScanIndicator(isScanBusy(chatKey));
            updateInjection();
        }
    }

    return { batchKeyOf, batchFillAnswers, batchMaxPeople };
}
