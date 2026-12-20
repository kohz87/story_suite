/* NPC State dossier editor save: applies one editor draft to the canonical chat state, social
   graph, branch checkpoint and persistence path. Split unchanged from runtime-editor.js with the
   same rt/deps closure state and live helper references supplied by createEditorPart. */
import { getContext } from '../../../../../../extensions.js';
import { youngAge } from '../core/core-identity-parts/age-young.js';
import { EDITOR_FIELDS, editorManualMemories, editorProfileLocks, settleEditorSave, untouchedEditorFields } from '../dossier/dossier-edit.js';
import { DEFAULT_RELATIONSHIP, IMPORTANT_MEMORY_LIMIT, KEY_RELATIONSHIP_LIMIT, BEHAVIOR_PROFILE_LIMIT, inferNpcIdentityKind, normalizeRelationshipProgress, inferManualRelationshipMilestones, normalizeRelationshipEvidence, relationshipEventMessage, npcMatchesLabel, normalizeName, normalizeGender, normalizeNpcRecord, PORTRAIT_NPC_PROMPT_LIMIT } from '../core/core.js';
import { applyNpcBirthdayUpdate, normalizeBirthDate, reanchorDerivedBirthYearFromAge } from '../birthday/birthday.js';
import { BUILT_IN_LIMITS, normalizeLevel, parsePairLines } from '../core/core-record-parts/built-in-fields.js';
import { lineSummary, takeSummarySource } from '../core/relationship-summary-source.js';
import { rpgIsOn } from '../settings/runtime-settings.js';
import { reconcileSocialState, applyManualKeyRelationshipEdit } from '../social/social.js';

export function createEditorSave(rt, deps, helpers) {
    const { noteChatLineage, ensureFreshMutationBoundary, getChatKey, getChatState, hostedMeterView, latestMessageId, latestReplyIndex, persistCriticalDurable, stampManualEdit, adapterMeters, updateInjection, workingCopyAdoption } = deps;
    const { clampEditorRelationshipStat, cleanEditorList, closeNpcEditor, customFieldEditorValues, editorField, renderDossier } = helpers;

    async function saveNpcEditor(npcId, { close = true, silent = false, popup = null } = {}) {
        const originChatKey = rt.activeEditorChatKey || getChatKey();
        const editorAtStart = rt.activeEditorPopup;
        if (getChatKey() !== originChatKey || !await ensureFreshMutationBoundary('save dossier edits', originChatKey)) {
            globalThis.toastr?.warning?.('NPC State: this editor belongs to a different or unloaded chat. Reopen the dossier in the active chat.');
            return false;
        }
        // Cancel/Escape during the freshness wait (or a replaced editor) invalidates this Save: the
        // closing popup still holds the draft inputs, but the user abandoned them.
        // An implicit save (Refresh saving the open editor first) has no popup argument: the editor
        // popup it started under must not have been cancelled meanwhile either. Host Popup sets the
        // result before its closing animation, while the draft inputs and activeEditorPopup still exist.
        const affirmative = getContext().POPUP_RESULT?.AFFIRMATIVE;
        if ((editorAtStart && rt.activeEditorPopup !== editorAtStart)
            || (popup && popup.result !== affirmative)
            || (!popup && editorAtStart && editorAtStart.result !== undefined && editorAtStart.result !== affirmative)) return false;
        if (rt.activeEditorBaseRevision !== null && Number(rt.activeEditorBaseRevision) !== workingCopyAdoption(originChatKey)) {
            globalThis.toastr?.warning?.('NPC State: this editor was opened on an older server revision. Your typed draft is still open, but it was not applied. Review the newly loaded dossier and reopen the editor before saving.');
            return false;
        }
        const state = getChatState(originChatKey);
        const index = state.npcs.findIndex(item => item.id === npcId);
        if (index < 0) { if (close) closeNpcEditor(); return false; }
        const current = state.npcs[index];
        const beforeKeyRelationships = [...(current.keyRelationships || [])];
        const next = structuredClone(current);
        const oldRelationship = { ...(current.relationship || DEFAULT_RELATIONSHIP) };
        // (v2 meters) While hosted the inputs showed the slice's numbers; edits to them go to the slice.
        const hostedMeters = adapterMeters();
        const shownRelationship = hostedMeters ? { ...hostedMeterView([current])[0].relationship } : null;
        // A field whose control still shows the stored value is kept as stored (never re-cut or compacted).
        const untouched = untouchedEditorFields(current, editorField, { rpgOn: rpgIsOn() });
        const editorControl = key => editorField(`people_edit_${EDITOR_FIELDS[key].id}`);
        const editorText = key => (untouched.has(key) ? String(current[key] ?? '') : String(editorControl(key)).trim().slice(0, EDITOR_FIELDS[key].max));
        const editorList = (key, max) => (untouched.has(key) ? structuredClone(current[key] || []) : cleanEditorList(editorControl(key), max));
        const stableInputs = {
            name: editorText('name') || current.name,
            role: editorText('role'),
            species: editorText('species'),
            gender: untouched.has('gender') ? current.gender : normalizeGender(editorControl('gender')),
            homeBase: editorText('homeBase'),
            age: editorText('age'),
            apparentAge: (!untouched.has('apparentAge') && youngAge(editorText('apparentAge'))) || editorText('apparentAge'),
            personality: editorText('personality'),
            speech: editorText('speech'),
            behaviorProfile: editorList('behaviorProfile', BEHAVIOR_PROFILE_LIMIT),
            background: editorText('background'),
            mannerisms: editorList('mannerisms', 8),
            keyRelationships: editorList('keyRelationships', KEY_RELATIONSHIP_LIMIT),
            customFields: customFieldEditorValues(current),
            aliases: editorList('aliases', 8),
        };
        // The built-in story fields (built-in-fields.js): kept as stored while untouched, else read from the control; empty clears.
        const level = untouched.has('level') ? current.level : normalizeLevel(editorControl('level'));
        const pairs = (key, max) => (untouched.has(key) ? structuredClone(current[key] || []) : parsePairLines(editorControl(key), max, current[key]));
        const storyFields = { level, abilities: pairs('abilities', BUILT_IN_LIMITS.abilities), keepsakes: pairs('keepsakes', BUILT_IN_LIMITS.keepsakes) };
        // Only what this save ADDS is checked: a person's unchanged name never blocks it, whoever else has that name (namesakes are allowed).
        const others = state.npcs.filter((item, i) => i !== index);
        // (the old own name is not "had": a rename that also types it as a nickname adds it; kept unrenamed, it is dropped below as the name itself)
        const had = new Set((current.aliases || []).map(normalizeName));
        const nameCollision = normalizeName(stableInputs.name) !== normalizeName(current.name) && others.some(item => npcMatchesLabel(item, stableInputs.name));
        if (nameCollision) {
            globalThis.toastr?.warning?.(`NPC State: another dossier already matches ${stableInputs.name}.`);
            return false;
        }
        // A new nickname that is another person's own name (living or dead) would make the next scan fold the two into one record.
        const anothersName = label => others.some(item => normalizeName(item.name) === normalizeName(label));
        const taken = stableInputs.aliases.find(alias => !had.has(normalizeName(alias)) && normalizeName(alias) !== normalizeName(stableInputs.name) && anothersName(alias));
        if (taken) {
            globalThis.toastr?.warning?.(`NPC State: ${taken} is another person's name; pick a nickname only this person has.`);
            return false;
        }
        // (the old name is kept as a nickname, unless a namesake still goes by it)
        if (stableInputs.name !== current.name && current.name && !anothersName(current.name)) {
            stableInputs.aliases = [...new Set([...stableInputs.aliases, current.name])].slice(0, 8);
        }
        stableInputs.aliases = stableInputs.aliases.filter(alias => normalizeName(alias) !== normalizeName(stableInputs.name));
        Object.assign(next, stableInputs);
        for (const [key, value] of Object.entries(storyFields)) {
            if (value === undefined || value === null || (Array.isArray(value) && !value.length)) delete next[key];
            else next[key] = value;
        }
        const birthdayInput = String(editorField('people_edit_birthday')).trim().slice(0, 180);
        const currentBirthdayDisplay = String(current.birthDateDisplay || '').trim();
        if (birthdayInput !== currentBirthdayDisplay) {
            if (!birthdayInput) {
                globalThis.toastr?.warning?.('NPC State: birthday cannot be cleared here. Enter a valid date or cancel the edit.');
                return false;
            }
            const normalizedBirthday = normalizeBirthDate(birthdayInput);
            if (!normalizedBirthday) {
                globalThis.toastr?.warning?.('NPC State: birthday is not valid for the active calendar.');
                return false;
            }
            const correctedBirthday = applyNpcBirthdayUpdate(next, {
                birthDate: normalizedBirthday,
                birthDateState: 'correct',
                birthDateReason: 'Manual dossier birthday correction.',
            });
            correctedBirthday.birthDateSourceMessageId = null;
            Object.assign(next, correctedBirthday);
        }
        next.portraitPromptPositive = String(editorField('people_edit_portrait_positive')).trim().slice(0, PORTRAIT_NPC_PROMPT_LIMIT);
        next.portraitPromptNegative = String(editorField('people_edit_portrait_negative')).trim().slice(0, PORTRAIT_NPC_PROMPT_LIMIT);
        next.portraitPromptReplace = Boolean(document.getElementById('people_edit_portrait_replace')?.checked);
        if (stableInputs.name !== current.name) next.identityKind = inferNpcIdentityKind(stableInputs.name);
        next.relationshipSummary = editorText('relationshipSummary');
        if (next.relationshipSummary !== String(current.relationshipSummary ?? '')) takeSummarySource(next);
        next.mood = editorText('mood');
        next.location = editorText('location');
        next.goal = editorText('goal');
        next.status = editorText('status');
        next.condition = editorText('condition');
        next.memories = editorList('memories', IMPORTANT_MEMORY_LIMIT);
        next.relationship = {
            trust: clampEditorRelationshipStat('people_edit_trust'),
            affection: clampEditorRelationshipStat('people_edit_affection'),
            desire: clampEditorRelationshipStat('people_edit_desire'),
            tension: clampEditorRelationshipStat('people_edit_tension'),
        };
        let meterEdits = null;
        if (shownRelationship) {
            const edited = Object.fromEntries(Object.keys(next.relationship).filter(key => next.relationship[key] !== Number(shownRelationship[key] || 0)).map(key => [key, next.relationship[key]]));
            meterEdits = Object.keys(edited).length ? edited : null;
            next.relationship = { ...oldRelationship };
        }
        const v2Edits = hostedMeters ? hostedMeters.readEditor(id => document.getElementById(id)?.value, current) : null;
        if (v2Edits?.secrets) next.secrets = v2Edits.secrets;
        if (v2Edits && v2Edits.meterSetup !== undefined) {
            if (v2Edits.meterSetup) next.meterSetup = v2Edits.meterSetup;
            else delete next.meterSetup;
        }
        if (v2Edits?.problems?.length && !silent) globalThis.toastr?.warning?.(`NPC State: ${v2Edits.problems.join('; ').slice(0, 300)}`);
        const relationshipDelta = Object.fromEntries(['trust', 'affection', 'desire', 'tension'].map(key => [key, next.relationship[key] - Number(oldRelationship[key] || 0)]));
        if (Object.values(relationshipDelta).some(value => value !== 0)) {
            const progress = normalizeRelationshipProgress(current.relationshipProgress);
            for (const key of ['trust', 'affection', 'desire', 'tension']) if (relationshipDelta[key] !== 0) progress[key] = 0;
            next.relationshipProgress = progress;
            next.relationshipMilestones = inferManualRelationshipMilestones(
                current.relationshipMilestones,
                next.relationship,
                'Manual dossier adjustment established this relationship depth.',
                latestMessageId(false),
                Number.isFinite(Number(state.turn)) ? Number(state.turn) : null,
            );
            next.lastRelationshipChange = {
                impact: 'manual',
                delta: relationshipDelta,
                evidence: normalizeRelationshipEvidence(),
                reason: 'Manual dossier adjustment by player.',
                sourceMessageId: latestMessageId(false),
                turn: Number.isFinite(Number(state.turn)) ? Number(state.turn) : null,
                ...relationshipEventMessage({ message: latestReplyIndex() }),
            };
        }
        else if (meterEdits && shownRelationship) {
            // A hosted edit of the built-in meters: the host keeps the values (setMeters below); the card still says "Manual edit" with the amounts.
            const edited = Object.fromEntries(['trust', 'affection', 'desire', 'tension'].map(key => [key, Object.hasOwn(meterEdits, key) ? meterEdits[key] - Number(shownRelationship[key] || 0) : 0]));
            next.lastRelationshipChange = {
                impact: 'manual',
                delta: edited,
                evidence: normalizeRelationshipEvidence(),
                reason: 'Manual dossier adjustment by player.',
                sourceMessageId: latestMessageId(false),
                turn: Number.isFinite(Number(state.turn)) ? Number(state.turn) : null,
                ...relationshipEventMessage({ message: latestReplyIndex() }),
            };
        }
        Object.assign(next, editorProfileLocks(current, next, { protect: Boolean(document.getElementById('people_edit_lock_profile')?.checked) }));
        next.minor = Boolean(document.getElementById('people_edit_minor')?.checked);
        const withYou = document.getElementById('people_edit_with_you')?.checked;
        if (withYou === true) next.withYou = true;
        else if (withYou === false) delete next.withYou;
        const leaveOut = document.getElementById('people_edit_leave_out')?.checked;
        if (leaveOut === true) next.leaveOut = true;
        else if (leaveOut === false) delete next.leaveOut;
        next.updatedAt = Date.now();
        // A new age typed by the reader moves a derived birth year with it (counted from today).
        state.npcs[index] = normalizeNpcRecord(next.age !== current.age && next.birthDateYearSource === 'derived' ? reanchorDerivedBirthYearFromAge(next) : next);
        // A changed relationship recalibrates the Player Dynamic even when its text was not edited.
        const relationshipMoved = Object.values(relationshipDelta).some(value => value !== 0);
        const shortened = settleEditorSave(state.npcs[index], current, next, untouched, {
            keepVerbatim: key => key !== 'relationshipSummary' || !relationshipMoved || Boolean(lineSummary(next)),
        });
        const manualMemories = editorManualMemories(current, state.npcs[index], untouched);
        if (manualMemories.length) state.npcs[index].manualMemories = manualMemories;
        else delete state.npcs[index].manualMemories;
        stampManualEdit(state, state.npcs[index], current);
        if (next.lastRelationshipChange?.impact === 'manual') state.npcs[index].lastRelationshipChange = structuredClone(next.lastRelationshipChange);
        const targetMessageId = latestMessageId(false);
        applyManualKeyRelationshipEdit(state, npcId, beforeKeyRelationships, state.npcs[index].keyRelationships || [], {
            sourceMessageId: targetMessageId,
            turn: Number.isFinite(Number(state.turn)) ? Number(state.turn) : null,
        });
        const reconciledSocial = reconcileSocialState(state, {
            provenance: 'manual', confidence: 'manual', sourceMessageId: targetMessageId,
            turn: Number.isFinite(Number(state.turn)) ? Number(state.turn) : null,
        });
        state.socialGraph = reconciledSocial.socialGraph;
        state.npcs = reconciledSocial.state.npcs;
        if (targetMessageId >= 0) noteChatLineage(state);
        renderDossier();
        updateInjection();
        // Report success only once the edit is on the server. A failed write keeps the editor open
        // with the draft; the edit stays applied in this browser and the pending write is retried.
        const savedName = state.npcs[index].name;
        if (!await persistCriticalDurable(originChatKey)) {
            if (!silent) globalThis.toastr?.warning?.(`NPC State: the edits for ${savedName} are applied in this browser but could not be saved to the server yet. Save again to retry.`);
            return false;
        }
        if (hostedMeters && (meterEdits || v2Edits)) {
            if (meterEdits) await hostedMeters.setMeters({ id: current.id, name: current.name, meters: meterEdits });
            if (v2Edits) await hostedMeters.applyEditor({ id: current.id, name: savedName }, v2Edits);
            // The notes opened or shut by hand change the dossier's Secrets section: draw it from the slice as it now stands.
            renderDossier();
            updateInjection();
        }
        if (close) closeNpcEditor();
        if (!silent) globalThis.toastr?.success?.(`NPC State: saved your edits for ${savedName}.`);
        if (!silent && shortened.length) globalThis.toastr?.warning?.(`NPC State: ${shortened.join(', ')} ${shortened.length === 1 ? 'was' : 'were'} shortened or adjusted to fit the dossier's limits for unprotected fields. Tick "Protect edited stable profile fields" to keep a longer Personality, Speech, Background or Mannerisms.`);
        return true;
    }

    return { saveNpcEditor };
}
