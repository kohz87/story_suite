/* NPC State batched fill-in (role: fill-in-batch). One model call for the new people of one reply (the batch prompt), read back as one answer per person.
   Each answer is then merged by that person's own pass exactly as a single call's answer is (and journaled as their fill), so replay reads it unchanged.
   A person whose answer is missing or unusable, and everyone when the call fails, takes today's single call: this file never merges, queues or counts an attempt. */

import { chatContext as getContext, awayFromReplay, replayScope, latestMessageId, setScanIndicator, lineageMoved } from './runtime-scan-helpers.js';
import { isScannerRoutingError } from './scanner-routing.js';
import { automaticBackfillStillRelevant } from './scan-context.js';
import { BACKFILL_RESPONSE_LENGTH, generateParsedNpcJson } from './scanner-request.js';
import { recentTranscript, currentExchangeTranscript, refreshMessageGate } from '../transcript/transcript.js';
import { buildBackfillBatchPrompt, parseScanJson } from '../core/core.js';
import { getSettings, effectiveCustomFieldNames } from '../settings/runtime-settings.js';
import { fillAllowed } from '../appearance/appearance-fill.js';
import { FILL_REASON } from '../meters/npc-lines-parts/fill-in.js';
import { chatLineage } from '../lineage/index.js';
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

    // The answer of one person: the value under their key (their id, else their name), as a scan result of its own; null when it is not one.
    function answerFor(parsed, request, npc) {
        const wanted = new Set([request.npcId, request.label, npc?.name].filter(Boolean).map(value => String(value).toLowerCase()));
        const key = Object.keys(parsed).find(name => name === request.npcId) ?? Object.keys(parsed).find(name => name !== 'npcs' && wanted.has(name.toLowerCase()));
        const value = key === undefined ? null : parsed[key];
        if (!value || typeof value !== 'object' || !Array.isArray(value.npcs)) return null;
        try { return parseScanJson(JSON.stringify(value)); } catch { return null; }
    }

    /** Asks once for the people of `requests`: { answers: Map(npcId -> scan result), stop } (stop: the route was cancelled or the chat moved; nothing was asked for or kept). */
    async function batchFillAnswers(requests, messageId = null) {
        const none = { answers: new Map(), stop: false };
        const stop = { answers: new Map(), stop: true };
        const settings = getSettings();
        const ctx = getContext();
        const chatKey = getChatKey();
        if (chatKey === 'no-chat') return none;
        try { await ensureChatStateLoaded(chatKey); } catch { return none; }
        if (getChatKey() !== chatKey || !requireReadyChatMutation('backfill a dossier', chatKey, { notify: false }) || isScanBusy(chatKey, { ignoreParallel: true })) return none;
        if (!await prepareCanonicalScanBase(chatKey, 'dossier backfill')) return none;
        await awayFromReplay(refreshMessageGate());
        if (getChatKey() !== chatKey) return none;
        const state = getChatState(chatKey);
        const transcript = recentTranscript(settings.scanDepth);
        const members = requests.map(request => ({ request, existing: state.npcs.find(npc => npc.id === request.npcId) }))
            .filter(({ request, existing }) => existing && automaticBackfillStillRelevant(request, existing, state.npcs, currentExchangeTranscript(request.requestedMessageId)));
        if (!transcript || members.length < 2) return none;
        const notes = members.map(({ existing }) => hostedTargetNotes(existing, { newDossier: true, messageId }));
        if (notes.some(note => note?.watch?.length) || new Set(notes.map(note => Boolean(note?.layered))).size > 1) return none;
        const prompt = buildBackfillBatchPrompt({
            transcript,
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
        if (!operation) return none;
        const before = new Map(members.map(({ request }) => [request.npcId, targetFingerprint(chatKey, request.npcId)]));
        const lineage = chatLineage(ctx.chat || []);
        operation.sourceLineage = lineage;
        operation.sourceMessageId = latestMessageId(true) >= 0 ? latestMessageId(true) : null;
        rt.runningTargetedPasses.add(operation);
        setScanIndicator(true);
        try {
            const { parsed } = await generateParsedNpcJson(ctx, { systemPrompt: BACKFILL_SYSTEM_PROMPT, prompt, responseLength: BACKFILL_RESPONSE_LENGTH * members.length, label, requestScope: operation.requestScope });
            if (!scanOperationCurrent(chatKey, operation) || !await scanCanonicalBaseCurrent(chatKey, operation, 'dossier backfill')) return targetMoved(chatKey, operation) ? none : stop;
            if (getChatKey() !== chatKey || lineageMoved(lineage, chatLineage(getContext().chat || []), operation.sourceMessageId)) return stop;
            const answers = new Map();
            for (const { request, existing } of members) {
                if (targetFingerprint(chatKey, request.npcId) !== before.get(request.npcId)) continue;   // changed while the call ran: their own call
                const answer = answerFor(parsed, request, existing);
                if (answer) answers.set(request.npcId, answer);
            }
            return { answers, stop: false };
        } catch (error) {
            if (isScannerRoutingError(error) && (error.code === 'NPC_SCANNER_ROUTE_CANCELLED' || error.code === 'NPC_SCANNER_ROUTE_TIMEOUT')) {
                return error.code === 'NPC_SCANNER_ROUTE_CANCELLED' && targetMoved(chatKey, operation) ? none : stop;
            }
            console.warn('[NPC State] the batched fill-in failed; each person takes their own call.', error?.message || error);
            return none;
        } finally {
            rt.runningTargetedPasses.delete(operation);
            endScanOperation(chatKey, operation);
            if (getChatKey() === chatKey) setScanIndicator(isScanBusy(chatKey));
            updateInjection();
        }
    }

    return { batchKeyOf, batchFillAnswers };
}
