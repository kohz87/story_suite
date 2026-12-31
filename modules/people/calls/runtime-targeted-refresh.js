/* NPC State targeted Refresh (role: targeted-refresh). The editor-field sync and the Refresh-from-chat pass
   for one existing NPC. Split from runtime-targeted.js; bodies are moved without change. */

import { chatContext as getContext } from './runtime-scan-helpers.js';
import { recentTranscript, recentUserDevelopmentContext, currentExclusions, storyDayAt, storyDaysForTranscript, refreshMessageGate } from '../transcript/transcript.js';
import { copiesLineSummary, takeSummarySource } from '../core/relationship-summary-source.js';
import { DEFAULT_RELATIONSHIP, relationshipSummaryConsistent, calibrateRelationshipSummary, npcMatchesLabel, buildProfileRefreshPrompt, extractExplicitKeyRelationshipEdges, normalizeCustomFields } from '../core/core.js';
import { setNpcChatRefreshIndicator, relationshipNumber, latestMessageId, replayScope } from './runtime-scan-helpers.js';
import { getSettings, effectiveCustomFieldNames } from '../settings/runtime-settings.js';
import { createTargetedScopePart } from './runtime-targeted-scope.js';
import { fillFailureNote } from '../meters/npc-lines-parts/fill-in.js';
import { fillAllowed, FILL_MERGE_OPTION } from '../appearance/appearance-fill.js';
import { noteManualRefresh } from './catchup-history.js';
import { applyBackgroundRule } from './refresh-background.js';
import { emptyProfileFields, narrowToProfileFields } from './fill-later-scope.js';
import { captureJournalEntry } from '../runtime/runtime-narration.js';
import { peoplePrompts } from '../prompt-texts.js';

const { profileRowBindsToTarget, rowContradictsTarget, soleRowMayBeTarget, edgeTouchesResolvedTarget } = createTargetedScopePart();

export function createTargetedRefreshPart(rt, deps, { prepareCanonicalScanBase, targetedRowFor, refreshChangedFields }) {
    const { editorIsMounted, ensureChatStateLoaded, flushStateFile, getChatKey, getChatState, hostedMeterView, hostedTargetNotes, isScanBusy, persist, requireReadyChatMutation, runTargetedDossierPass, saveNpcEditor, targetNoteOptions } = deps;

    function syncOpenNpcEditorFields(stored) {
        if (!stored || !editorIsMounted()) return;
        const npc = hostedMeterView([stored])[0];   // hosted: the editor shows the slice's numbers
        const set = (id, value) => { const el = document.getElementById(id); if (el) el.value = value ?? ''; };
        set('people_edit_name', npc.name || '');
        set('people_edit_role', npc.role || '');
        set('people_edit_aliases', (npc.aliases || []).join('\n'));
        set('people_edit_species', npc.species || '');
        set('people_edit_gender', npc.gender || '');
        set('people_edit_home_base', npc.homeBase || '');
        const customFields = normalizeCustomFields(npc.customFields);
        for (const input of document.querySelectorAll?.('#people_editor_content [data-delta-custom-field]') || []) {
            const key = Object.keys(customFields).find(other => other.toLowerCase() === String(input.dataset.deltaCustomField || '').toLowerCase());
            input.value = key ? customFields[key] : '';
        }
        set('people_edit_age', npc.age || '');
        set('people_edit_birthday', npc.birthDateDisplay || '');
        set('people_edit_apparent_age', npc.apparentAge || '');
        set('people_edit_personality', npc.personality || '');
        set('people_edit_speech', npc.speech || '');
        set('people_edit_behavior_profile', (npc.behaviorProfile || []).join('\n'));
        set('people_edit_background', npc.background || '');
        set('people_edit_mannerisms', (npc.mannerisms || []).join('\n'));
        set('people_edit_key_relationships', (npc.keyRelationships || []).join('\n'));
        set('people_edit_relationship_summary', npc.relationshipSummary || '');
        set('people_edit_mood', npc.mood || '');
        set('people_edit_location', npc.location || '');
        set('people_edit_goal', npc.goal || '');
        set('people_edit_status', npc.status || '');
        set('people_edit_condition', npc.condition || '');
        set('people_edit_memories', (npc.memories || []).join('\n'));
        set('people_edit_trust', relationshipNumber(npc.relationship?.trust));
        set('people_edit_affection', relationshipNumber(npc.relationship?.affection));
        set('people_edit_desire', relationshipNumber(npc.relationship?.desire));
        set('people_edit_tension', relationshipNumber(npc.relationship?.tension));
        const lock = document.getElementById('people_edit_lock_profile');
        if (lock) lock.checked = Boolean((npc.manualProfileFields || []).length);
    }

    // (1.2.11) `automatic`: a one-pass catch-up, not the reader's click. It stays quiet unless it
    // changed something, and never touches a dossier open in the editor.
    // An automatic one whose reply is marked as this person's later fill (fill-later.js) writes only the marked fields that are still empty and unlocked.
    async function refreshNpcFromChat(npcId, { automatic = false, fillLooks = false, retried = false, at = null, onCall = null, onFailed = null, onNothing = null, answer = null, answerFingerprint } = {}) {
        const notify = automatic ? () => {} : (level, text) => globalThis.toastr?.[level]?.(text);
        const id = String(npcId || '').trim();
        const ctx = getContext();
        const chatKey = getChatKey();
        if (!id || chatKey === 'no-chat') return false;
        try { await ensureChatStateLoaded(chatKey); } catch (error) { notify('warning', `NPC State: cannot refresh this dossier until the canonical server state is available. ${error?.message || error}`); return false; }
        if (getChatKey() !== chatKey || !requireReadyChatMutation('refresh a dossier', chatKey, automatic ? { notify: false } : undefined)) return false;
        if (isScanBusy(chatKey)) {
            notify('info', 'NPC State: another dossier scan is already running in this chat.');
            return false;
        }
        // Preserve any edits currently visible in this dossier before reading history. Otherwise
        // the old popup values could overwrite a successful refresh when Save is clicked later.
        if (editorIsMounted()) {
            if (automatic) return false;
            const savedEditor = await saveNpcEditor(id, { close: false, silent: true });
            if (!savedEditor) return false;
            try { await flushStateFile(chatKey); } catch { return false; }
        }
        if (!await prepareCanonicalScanBase(chatKey, 'dossier refresh')) return false;
        // (timeline) The window and the story day are read from the messages the story stands on: the gate is asked first.
        await refreshMessageGate();
        if (getChatKey() !== chatKey) return false;
        const settings = getSettings();
        const state = getChatState(chatKey);
        const existing = state.npcs.find(npc => npc.id === id);
        if (!existing) return false;
        // The mark is read from the reply's entry, never passed in, so a replay of the kept answer is cut the same way.
        const marked = automatic ? captureJournalEntry(replayScope() || state, getContext().chat || [], Number.isInteger(at) ? at : latestMessageId(true))?.roll?.fill?.[id] : null;
        const stillEmpty = npc => emptyProfileFields(npc).filter(field => marked.includes(field));
        if (marked && !stillEmpty(existing).length) return true;
        const transcript = recentTranscript(settings.scanDepth, { messageIds: true, hidden: true });
        const developmentSourceMessageIds = [...transcript.matchAll(/^\[m(\d+)\]/gm)]
            .map(match => Number(match[1])).filter(Number.isInteger);
        if (!transcript) {
            notify('info', `NPC State: no recent story text is available to refresh ${existing.name}.`);
            return false;
        }
        const before = structuredClone(existing);
        // A new person's blank looks are filled by this one call (the catch-up asks for it); the reader's own Refresh click asks too.
        // Never the reader's own character, never a dead/archived record (appearance-fill.js). Nothing else changes in this call.
        const fillBlankLooks = (fillLooks || !automatic) && fillAllowed(existing, ctx.name1);
        // (v2 hidden notes) A Refresh looks for this person's story events (never writes layers: the dossier is not new).
        const notes = marked ? null : hostedTargetNotes(existing, { tastes: true });
        const prompt = buildProfileRefreshPrompt({
            transcript,
            targetNpc: hostedMeterView([existing])[0],   // hosted: its currentRelationship is the slice's
            userName: ctx.name1 || 'User',
            charName: ctx.name2 || 'Character',
            memoryCriteria: peoplePrompts(settings).memoryCriteria,
            turn: Number.isInteger(state.turn) ? state.turn : null,
            storyDay: storyDayAt(latestMessageId(true)),
            customFieldNames: effectiveCustomFieldNames(settings),
            fillLooks: fillBlankLooks,
            fillBackground: true, // An unlocked blank background is a gap on every Refresh (manual or automatic); filled only from stated story facts.
            ...targetNoteOptions(notes),
        });
        return runTargetedDossierPass({
            chatKey, ctx, id, prompt, notes, onCall, answer, answerFingerprint,   // (a batched Refresh's answer for this person is used as the model's reply)
            ...(automatic ? { captureMessageId: Number.isInteger(at) ? at : latestMessageId(true), captureKind: 'refreshes' } : {}),
            label: `chat refresh for ${existing.name}`,
            systemPrompt: "You are NPC State Delta's targeted dossier reconciliation scanner. Re-read the supplied recent-story window for exactly one existing NPC. Return only the requested JSON object.",
            indicator: 'refresh',
            // (REFRESHCANCEL) Only this person's record changed while it ran: read again once on the new record, then report.
            retry: () => retried ? (notify('info', 'NPC State: this dossier kept changing during the refresh; stale result was discarded.'), false)
                : refreshNpcFromChat(id, { automatic, fillLooks, retried: true, at, onCall, onFailed, onNothing }),
            staleLabel: 'dossier refresh',
            checkpoint: 'chat-refresh',
            metricsLabel: 'targeted-refresh',
            reportsScanMetrics: true,
            setIndicator: busy => setNpcChatRefreshIndicator(id, busy),
            onBusy: () => notify('info', 'NPC State: another dossier scan is already running in this chat.'),
            onStale: () => notify('info', 'NPC State: chat or dossier state changed during dossier refresh; stale result was discarded.'),
            onLateStale: () => notify('info', 'NPC State: another session updated this chat during the refresh; the stale result was discarded.'),
            scope: (parsed, { latest, liveBefore }) => {
                const roster = latest.npcs;
                const labels = [existing.name, ...(existing.aliases || [])];
                const returned = Array.isArray(parsed.npcs) ? parsed.npcs : [];
                const match = targetedRowFor(returned, existing, roster, { labels });
                parsed.npcs = match ? [{
                    ...match,
                    id,
                    name: match.name || existing.name,
                    present: false,
                    worldActive: false,
                    relationshipImpact: 'none',
                    relationshipDelta: { trust: 0, affection: 0, desire: 0, tension: 0 },
                    relationshipChangeReason: '',
                }] : [];
                const rawProfileUpdates = Array.isArray(parsed.profileUpdates) ? parsed.profileUpdates : (Array.isArray(parsed.profile_updates) ? parsed.profile_updates : []);
                if (rawProfileUpdates.length) {
                    const profile = rawProfileUpdates.find(item => (String(item?.id || '') === id || (item?.name && npcMatchesLabel(existing, item.name))) && profileRowBindsToTarget(item, existing, roster))
                        || (rawProfileUpdates.length === 1 && soleRowMayBeTarget(rawProfileUpdates[0], { npcId: id, labels }, roster) ? rawProfileUpdates[0] : null);
                    parsed.profileUpdates = profile && !rowContradictsTarget(profile, existing, roster) ? [{ ...profile, id, name: existing.name }] : [];
                }
                // Rule 3: a background change needs a quote of the window (profileUpdates.evidence.background); without a grounded one it is left out, and the evidence is kept like the other slow fields'.
                const ruled = applyBackgroundRule(parsed.npcs[0], parsed.profileUpdates?.[0], transcript);
                if (ruled.row) parsed.npcs = [ruled.row];
                if (ruled.profile) parsed.profileUpdates = [ruled.profile];
                const edgeTouchesTarget = edge => edgeTouchesResolvedTarget(edge, existing, roster);
                const localEdges = extractExplicitKeyRelationshipEdges(transcript, roster, currentExclusions()).filter(edgeTouchesTarget);
                const modelEdges = (Array.isArray(parsed.keyRelationshipEdges) ? parsed.keyRelationshipEdges : []).filter(edgeTouchesTarget);
                parsed.keyRelationshipEdges = [...modelEdges, ...localEdges];
                if (marked) {
                    const fields = liveBefore ? stillEmpty(liveBefore) : [];
                    const said = narrowToProfileFields(parsed, fields);
                    if (!said) { onNothing?.(); return { ok: false, noChange: true, result: true, localEdges: [] }; }
                }
                if (!parsed.npcs.length && !(parsed.profileUpdates || []).length && !parsed.keyRelationshipEdges.length) {
                    onNothing?.();
                    notify('info', `NPC State: no grounded dossier changes found for ${existing.name} in the last ${settings.scanDepth} messages.`);
                    // The reader's own Refresh counts as the last Refresh whether or not it changed anything.
                    if (!automatic && getChatKey() === chatKey && noteManualRefresh(getChatState(chatKey), getContext().chat || [], id)) persist();
                    return { ok: false, noChange: true, result: true, localEdges };
                }
                if (!liveBefore) return { ok: false, result: false };
                return { ok: true, match, localEdges };
            },
            mergeOptions: {
                autoReactivateArchived: false,
                // (I-14) The Refresh prompt asks for at most three new memories (rule 14); its merge takes three.
                memoryInputLimit: 3,
                allowTargetedDurableSeed: true,
                ...(fillBlankLooks ? { [FILL_MERGE_OPTION]: true } : {}),
                // The reader's own Refresh is never merged again on replay; an automatic one is, so it keeps the reason rule as it is.
                ...(!automatic ? { reasonFromWindow: true } : {}),
                developmentSourceMessageIds,
                storyDays: storyDaysForTranscript(transcript),
                developmentContext: transcript,
                userDevelopmentContext: recentUserDevelopmentContext(settings.scanDepth, { messageIds: true, hidden: true }),
            },
            afterMerge: (refreshed, { liveBefore, scoped }) => {
                // Manual history reconciliation must never pretend the NPC was just seen or change
                // current presence merely because an older message in the window mentioned them.
                refreshed.present = Boolean(liveBefore.present);
                refreshed.worldActive = Boolean(liveBefore.worldActive);
                refreshed.lastSeenTurn = liveBefore.lastSeenTurn;
                refreshed.lastWorldActiveTurn = liveBefore.lastWorldActiveTurn;
                refreshed.seenCount = liveBefore.seenCount;
                refreshed.relationship = structuredClone(liveBefore.relationship || DEFAULT_RELATIONSHIP);
                refreshed.lastRelationshipChange = structuredClone(liveBefore.lastRelationshipChange || refreshed.lastRelationshipChange);
                const proposedSummary = String(scoped.match?.relationshipSummary ?? scoped.match?.relationship_summary ?? '').trim().slice(0, 900);
                // The reconciled summary must pass the same canonical consistency gate as every other path;
                // a proposal the merge rejected (for example an unsupported obligation) is not restored here.
                // Hosted, that gate and the wording read the slice's numbers and milestones (a read-time view; the record keeps its own).
                const shown = hostedMeterView([refreshed])[0];
                if (!marked && proposedSummary && !(liveBefore.manualProfileFields || []).includes('relationshipSummary')
                    && !copiesLineSummary(proposedSummary, liveBefore)
                    && relationshipSummaryConsistent(proposedSummary, shown.relationship, transcript, shown.relationshipMilestones)) {
                    refreshed.relationshipSummary = calibrateRelationshipSummary(proposedSummary, shown.relationship);
                    takeSummarySource(refreshed);
                }
            },
            onDone: saved => {
                syncOpenNpcEditorFields(saved);
                const changed = refreshChangedFields(before, saved);
                if (automatic) {
                    if (!changed.length) onNothing?.();   // (the answer passed, and the merge's own rules took none of it)
                    if (changed.length) globalThis.toastr?.info?.(`NPC State: caught up ${saved?.name || existing.name} from the last ${settings.scanDepth} messages (${changed.join(', ')}).`);
                } else {
                    // The reader's own Refresh counts as the person's last Refresh for the rolling catch-up (nothing was written if the chat moved on).
                    if (getChatKey() === chatKey && noteManualRefresh(getChatState(chatKey), getContext().chat || [], id)) persist();
                    globalThis.toastr?.success?.(changed.length
                        ? `NPC State: refreshed ${saved?.name || existing.name} from the last ${settings.scanDepth} messages (${changed.join(', ')}).`
                        : `NPC State: ${saved?.name || existing.name} is already consistent with the last ${settings.scanDepth} messages.`);
                }
                return true;
            },
            onError: error => {
                console.error('[NPC State] targeted chat refresh failed', error);
                if (error?.code !== 'NPC_SCANNER_ROUTE_CANCELLED') onFailed?.();
                // (NSD11) A failed catch-up shows the same note as a failed fill-in; nothing was written (the call failed before the merge).
                // A cancelled or discarded call (chat change, cancel, scope no longer current) failed nothing, so it stays silent; an error or a timeout shows the note.
                if (automatic) { if (error?.code !== 'NPC_SCANNER_ROUTE_CANCELLED') globalThis.toastr?.warning?.(fillFailureNote(existing.name)); }
                else notify('warning', `NPC State refresh failed for ${existing.name}: ${error?.message || error}`);
                return false;
            },
        });
    }

    return { syncOpenNpcEditorFields, refreshNpcFromChat };
}
