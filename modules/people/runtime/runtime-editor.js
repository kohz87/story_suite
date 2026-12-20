/* NPC State dossier editor and roster (role: npc-editor). The settings roster, the dossier renderer, the NPC editor
   dialog and the click activation that opens it. The save path lives in runtime-editor-save.js. Built by runtime-entry.js once
   per module instance with the shared runtime state and the controller functions it calls, so each instance keeps its
   own activation memory. Bodies are moved from runtime-entry.js without change. */
import { replayScope } from '../calls/runtime-scan-helpers.js';
import { getContext } from '../../../../../../extensions.js';
import { EDITOR_FIELDS, editorShownValue } from '../dossier/dossier-edit.js';
import { DEFAULT_RELATIONSHIP, KEY_RELATIONSHIP_LIMIT, BEHAVIOR_PROFILE_LIMIT, isTerminalNpcDeath, PORTRAIT_NPC_PROMPT_LIMIT, normalizeCustomFields } from '../core/core.js';
import { escapeHtml } from '../util/html.js';
import { getSettings, effectiveCustomFieldNames, rpgIsOn } from '../settings/runtime-settings.js';
import { createEditorSave } from './runtime-editor-save.js';

export function createEditorPart(rt, deps) {
    const { chatHydrationStatus, noteChatLineage, currentNpcById, ensureFreshMutationBoundary, eventTargetClosest, getChatKey, getChatState, hostedMeterView, latestMessageId, latestReplyIndex, persistCriticalDurable, queueCastRefresh, relationshipNumber, requireReadyChatMutation, stampManualEdit, adapterMeters, updateInjection, workingCopyAdoption } = deps;
    const { hydrationErrors } = rt;

    let lastEditorActivation = { npcId: '', at: 0 };

    function editorIsMounted() {
        if (rt.activeEditorPopup?.dlg) {
            return Boolean(rt.activeEditorPopup.dlg.open || rt.activeEditorPopup.dlg.isConnected || document.body?.contains?.(rt.activeEditorPopup.dlg));
        }
        return Boolean(document.querySelector?.('.popup.ppl-editor-popup'));
    }

    async function openNpcEditorSafely(npcId, options = {}) {
        const id = String(npcId || '').trim();
        if (!id) return false;
        const chatKey = getChatKey();
        if (!await ensureFreshMutationBoundary('open a dossier editor', chatKey)) return false;
        try {
            const npc = currentNpcById(id);
            if (!npc) throw new Error(`NPC id ${id} is not in the active chat state.`);
            const editor = openNpcEditor(id, options);
            if (!editor) throw new Error('SillyTavern editor popup could not be created.');
            return true;
        } catch (error) {
            console.error('[NPC State] dossier editor failed to open', error);
            globalThis.toastr?.error?.(`NPC State editor failed: ${error?.message || error}`);
            return false;
        }
    }

    function activateNpcEditorFromEvent(event) {
        const editButton = eventTargetClosest(event, '.ppl-roster-edit');
        if (!editButton) return false;
        if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return false;
        const npcId = String(editButton.dataset?.npcId || '').trim();
        if (!npcId) return false;
        const now = Date.now();
        if (lastEditorActivation.npcId === npcId && now - lastEditorActivation.at < 650) {
            event.preventDefault?.();
            event.stopImmediatePropagation?.();
            event.stopPropagation?.();
            return true;
        }
        lastEditorActivation = { npcId, at: now };
        event.preventDefault?.();
        event.stopImmediatePropagation?.();
        event.stopPropagation?.();
        void openNpcEditorSafely(npcId);
        return true;
    }

    function wireSettingsRosterEditor() {
        const holder = document.querySelector?.('#people_roster_summary');
        if (!holder?.querySelectorAll) return;
        holder.querySelectorAll('.ppl-roster-edit').forEach(control => {
            if (control.dataset?.pplEditorBound === '1') return;
            if (control.dataset) control.dataset.pplEditorBound = '1';
            control.addEventListener?.('pointerup', activateNpcEditorFromEvent);
            control.addEventListener?.('click', activateNpcEditorFromEvent);
            control.addEventListener?.('keydown', activateNpcEditorFromEvent);
        });
    }

    function renderSettingsRoster() {
        const holder = $('#people_roster_summary');
        if (!holder.length) return;
        const key = getChatKey();
        const hydration = chatHydrationStatus(key);
        if (key === 'no-chat') {
            holder.html('<span class="ppl-muted">Open a chat to load its NPC State dossier.</span>');
            return;
        }
        if (hydration !== 'ready') {
            const error = hydrationErrors.get(key);
            const message = hydration === 'error'
                ? `NPC State could not load this chat dossier. Existing sidecar data is preserved and all dossier writes are locked.${error?.message ? ` ${escapeHtml(error.message)}` : ''}`
                : (hydration === 'pending' ? 'NPC State is waiting for SillyTavern to assign a stable chat identity. No dossier writes will occur yet.' : 'NPC State is loading this chat dossier. Dossier writes remain locked until loading succeeds.');
            const retry = hydration === 'error' ? '<div class="menu_button ppl-retry-hydration"><i class="fa-solid fa-rotate"></i> Retry Load</div>' : '';
            const detach = hydration === 'error' && getSettings().dataFiles?.[key]?.path ? '<div class="menu_button ppl-detach-sidecar"><i class="fa-solid fa-link-slash"></i> Detach Broken Sidecar</div>' : '';
            holder.html(`<div class="ppl-hydration-warning"><b>${hydration === 'error' ? 'Dossier load failed' : (hydration === 'pending' ? 'Waiting for chat identity...' : 'Loading dossier...')}</b><span>${message}</span>${retry}${detach}</div>`);
            return;
        }
        const state = getChatState(key);

        if (!state.npcs.length) {
            holder.html('<span class="ppl-muted">No tracked NPCs yet. Named NPCs are stored persistently; inline cards appear only when the latest scene marks them present.</span>');
            return;
        }
        const pointer = getSettings().dataFiles?.[getChatKey()] || null;
        const active = state.npcs;
        const activeRows = active.length ? active.map(npc => `
      <div class="ppl-roster-entry" data-npc-id="${escapeHtml(npc.id)}">
        <div class="menu_button ppl-roster-edit" role="button" tabindex="0" data-npc-id="${escapeHtml(npc.id)}" title="Edit ${escapeHtml(npc.name)} dossier">${npc.present ? '● ' : (npc.worldActive ? '◌ ' : '')}${npc.minor ? '·minor ' : ''}${escapeHtml(npc.name)} <i class="fa-solid fa-pen"></i></div>
        <div class="menu_button ppl-roster-scan ppl-scan-dossier" role="button" tabindex="0" data-npc-id="${escapeHtml(npc.id)}" title="Scan matching Megumin dossier for ${escapeHtml(npc.name)}"><i class="fa-solid fa-wand-magic-sparkles"></i></div>
        <div class="menu_button ppl-roster-delete ppl-delete-npc" role="button" tabindex="0" data-npc-id="${escapeHtml(npc.id)}" title="Delete ${escapeHtml(npc.name)} dossier"><i class="fa-solid fa-trash-can"></i></div>
      </div>`).join('') : '<span class="ppl-muted">No active NPCs.</span>';
        holder.html(`
      <span class="ppl-muted">Persistent NPC database:</span>
      <div class="ppl-roster-block"><b>Active (${active.length})</b><div class="ppl-roster-chips">${activeRows}</div></div>
      <small class="ppl-muted">● present in the latest scanned scene · ◌ current off-screen activity from World State · ·minor hidden from the portrait gallery. Present Minor NPCs still update and remain eligible for generation injection. Auto-archive is reversible; timed stale deletion does not suppress rediscovery, while manual trash does.</small>
      <small class="ppl-muted ppl-data-file">Data file: ${escapeHtml(pointer?.path || 'created on first save')}</small>`);
        wireSettingsRosterEditor();
    }

    function renderDossier() {
        if (replayScope()) return;   // nothing is drawn during a history replay
        renderSettingsRoster();
        queueCastRefresh();
    }

    // Each list entry is one line in the editor. Entries themselves may contain semicolons (a bond's
    // "…; deceased", a memory's two clauses), so only line breaks separate them.
    function cleanEditorList(value, max = 12) {
        return [...new Set(String(value || '').split(/\r?\n/).map(item => item.trim()).filter(Boolean))].slice(0, max);
    }

    // Configured custom fields, plus any value stored under a name no longer configured so it can be cleared.
    function customFieldEditorNames(npc) {
        const names = [...effectiveCustomFieldNames()];
        for (const key of Object.keys(normalizeCustomFields(npc?.customFields))) {
            if (!names.some(name => name.toLowerCase() === key.toLowerCase())) names.push(key);
        }
        return names;
    }

    function customFieldEditorHtml(npc) {
        const stored = normalizeCustomFields(npc?.customFields);
        return customFieldEditorNames(npc).map(name => {
            const key = Object.keys(stored).find(other => other.toLowerCase() === name.toLowerCase());
            return `<label>${editorValue(name)} <small>Custom field</small><input class="text_pole" maxlength="60" data-delta-custom-field="${editorValue(name)}" value="${editorValue(key ? stored[key] : '')}"></label>`;
        }).join('');
    }

    function customFieldEditorValues(current) {
        const inputs = [...document.querySelectorAll('#people_editor_content [data-delta-custom-field]')];
        if (!inputs.length) return normalizeCustomFields(current?.customFields);
        return normalizeCustomFields(Object.fromEntries(inputs.map(input => [input.dataset.deltaCustomField, String(input.value || '').trim()])));
    }

    function editorValue(value) {
        return escapeHtml(String(value ?? ''));
    }

    // (v2 meters, F90, TRS 1-4) Hidden notes, the meter preset and limits, milestones and custom meters:
    // shown in the editor only while hosted (src/storysuite-v2.js editorHtml / readEditor).
    function hostedSecretsEditorHtml(npc) {
        const adapter = adapterMeters();
        if (!adapter) return '';
        // (in one box, display: contents, so the desktop editor can place the block as one: tools/editor-desk.js)
        try { const html = String(adapter.editorHtml(npc) || ''); return html ? `<div class="ppl-editor-hosted">${html}</div>` : ''; } catch { return ''; }
    }

    // The dossier editor opens in a SillyTavern popup, or, when the caller gives `mount` (the Story Suite's edit window), in the window it mounts:
    // `mount({ title, content, onSave, onCancel, onClose })` returns { el, close }; `onSave()` answers true (saved: the window closes) or false (it stays open; the reason is a toast).
    function mountedEditor(mount, npc, content, ctx) {
        const handle = { result: undefined, dlg: null, completeCancelled: () => win?.close() };
        const affirmative = ctx.POPUP_RESULT?.AFFIRMATIVE;
        let win = null;
        win = mount({
            title: `Edit ${npc.name}`,
            content,
            onSave: async () => {
                // (the add-ons' own edits go first, the appearance group's among them: one Save keeps everything; owner, 3 Dec)
                for (const step of content.pplBeforeSave ?? []) {
                    try { await step(); } catch (error) { globalThis.toastr?.error?.(String(error?.message || error)); return false; }
                }
                handle.result = affirmative;
                const saved = await saveNpcEditor(npc.id, { close: false, popup: handle });
                if (!saved) handle.result = undefined;
                return saved === true;
            },
            onCancel: () => { handle.result = undefined; },
            onClose: () => { if (rt.activeEditorPopup === handle) rt.activeEditorPopup = null; },
        });
        handle.dlg = win?.el ?? null;
        // (the editor's add-ons, the Appearance section among them, find their editor by this mark and start on this event; owner, 3 Dec: since the
        // edit window took the editor on 2 Dec there was no Appearance to edit)
        handle.dlg?.classList?.add?.('ppl-editor-host');
        content.dispatchEvent?.(new CustomEvent('people:editor-mounted', { bubbles: true }));
        rt.activeEditorPopup = handle;
        return handle;
    }

    function openNpcEditor(npcId, { mount = null } = {}) {
        const originChatKey = getChatKey();
        if (!requireReadyChatMutation('edit a dossier', originChatKey)) return null;
        const npc = currentNpcById(npcId);
        if (!npc) return null;
        closeNpcEditor();
        rt.activeEditorChatKey = originChatKey;
        rt.activeEditorBaseRevision = workingCopyAdoption(originChatKey);
        const ctx = getContext();
        const Popup = ctx.Popup;
        const POPUP_TYPE = ctx.POPUP_TYPE;
        const POPUP_RESULT = ctx.POPUP_RESULT;
        if (!mount && (typeof Popup !== 'function' || !POPUP_TYPE?.TEXT || !POPUP_RESULT)) {
            throw new Error('SillyTavern Popup API is unavailable. NPC State requires SillyTavern 1.18+ for dossier editing.');
        }
        // While hosted the numbers shown (and edited) are the v2 slice's; without a host, the dossier's.
        const rel = hostedMeterView([npc])[0].relationship || DEFAULT_RELATIONSHIP;
        const locked = new Set(npc.manualProfileFields || []);
        const content = document.createElement('div');
        content.id = 'people_editor_content';
        content.className = 'ppl-editor-native';
        // Editor add-ons (appearance forms, life state, sections) identify their NPC from this.
        content.dataset.npcId = npc.id;
        content.innerHTML = `
      <div class="ppl-editor-head"><div><span class="ppl-kicker">Dossier</span><h3 id="people_editor_title">Edit ${editorValue(npc.name)}</h3></div></div>
      <p class="ppl-muted">Edits save to this story's NPC State. Relationship numbers are authoritative current values on a -100 to +100 scale where 0 is neutral; future story deltas continue from them.</p>
      <div class="ppl-editor-lifecycle"><b>Lifecycle</b><span>${isTerminalNpcDeath(npc) ? 'Confirmed deceased' : (npc.present ? 'Active · Present' : (npc.worldActive ? 'Active · Off-screen' : 'Active'))}</span>${npc.lifeStateReason ? `<small>${editorValue(npc.lifeStateReason)}</small>` : ''}</div>
      <div class="ppl-editor-grid ppl-editor-profile">
        <label>Name<input id="people_edit_name" class="text_pole" maxlength="${EDITOR_FIELDS.name.max}" value="${editorValue(npc.name)}"></label>
        <label>Species / Race<input id="people_edit_species" class="text_pole" maxlength="${EDITOR_FIELDS.species.max}" placeholder="Half-elf, dwarf, dwelf, human, custom species..." value="${editorValue(npc.species)}"></label>
        <label>Gender<select id="people_edit_gender" class="text_pole"><option value="" ${!npc.gender ? 'selected' : ''}>Not stated</option><option value="male" ${npc.gender === 'male' ? 'selected' : ''}>Male</option><option value="female" ${npc.gender === 'female' ? 'selected' : ''}>Female</option></select></label>
        <label>Role<input id="people_edit_role" class="text_pole" maxlength="${EDITOR_FIELDS.role.max}" value="${editorValue(npc.role)}"></label>
        <label>Aliases / nicknames <small>One per line, max 8. Distinctive nicknames ("Red", "the Butcher of Vell") recall this NPC when mentioned; role descriptions ("the innkeeper") are kept for reference only.</small><textarea id="people_edit_aliases" class="text_pole" rows="2">${editorValue((npc.aliases || []).join('\n'))}</textarea></label>
        <label>Home Base / Usual Location<input id="people_edit_home_base" class="text_pole" maxlength="${EDITOR_FIELDS.homeBase.max}" placeholder="Home, workplace, headquarters, or regular haunt" value="${editorValue(npc.homeBase)}"></label>
        ${customFieldEditorHtml(npc)}
        <label>Chronological age<input id="people_edit_age" class="text_pole" maxlength="${EDITOR_FIELDS.age.max}" placeholder="Actual stated age; leave blank if unknown" value="${editorValue(npc.age)}"></label>
        <label>Birthday <small>${npc.birthDateSource ? 'Editing records a manual correction' : 'Uses the active calendar'}</small><input id="people_edit_birthday" class="text_pole" maxlength="180" placeholder="MM-DD / YYYY-MM-DD or configured calendar date" value="${editorValue(npc.birthDateDisplay)}"></label>
        <label>Apparent age<input id="people_edit_apparent_age" class="text_pole" maxlength="${EDITOR_FIELDS.apparentAge.max}" placeholder="~25, young, middle-aged..." value="${editorValue(npc.apparentAge)}"></label>
        <label>Personality<textarea id="people_edit_personality" class="text_pole" rows="3" maxlength="${EDITOR_FIELDS.personality.max}">${editorValue(npc.personality)}</textarea></label>
        <label class="ppl-editor-wide">Behavioral Levers <small>Max ${BEHAVIOR_PROFILE_LIMIT} compact target-general response/decision rules, one per line</small><textarea id="people_edit_behavior_profile" class="text_pole" rows="6" placeholder="Disposition: kind - broadly considerate; avoids needless harm&#10;Expressiveness: low - strong feelings show subtly&#10;Independence: high - keeps own goals and boundaries&#10;Care: practical - helps through actions before reassurance&#10;Conflict: controlled - concise, firm, not gratuitously cruel">${editorValue((npc.behaviorProfile || []).join('\n'))}</textarea></label>
        <label>Speech<textarea id="people_edit_speech" class="text_pole" rows="3" maxlength="${EDITOR_FIELDS.speech.max}">${editorValue(npc.speech)}</textarea></label>
        <label>Background<textarea id="people_edit_background" class="text_pole" rows="3" maxlength="${EDITOR_FIELDS.background.max}">${editorValue(npc.background)}</textarea></label>
        <label class="ppl-editor-wide">Established mannerisms <small>One per line</small><textarea id="people_edit_mannerisms" class="text_pole" rows="4">${editorValue((npc.mannerisms || []).join('\n'))}</textarea></label>
        ${rpgIsOn() ? `<label>Level <small>1 to 99</small><input id="people_edit_level" class="text_pole" inputmode="numeric" maxlength="2" value="${editorValue(editorShownValue(npc, 'level'))}"></label>` : ''}
        <label class="ppl-editor-wide">Abilities <small>Max 16 · one per line · Name [Rank] — what it does</small><textarea id="people_edit_abilities" class="text_pole" rows="3" placeholder="Mending — closes small wounds with a touch">${editorValue(editorShownValue(npc, 'abilities'))}</textarea></label>
        <label class="ppl-editor-wide">Keepsakes <small>Max 12 · one per line · Name — what it is</small><textarea id="people_edit_keepsakes" class="text_pole" rows="3" placeholder="Brass compass — her father's">${editorValue(editorShownValue(npc, 'keepsakes'))}</textarea></label>
        <label class="ppl-editor-wide">Key relationships <small>Max ${KEY_RELATIONSHIP_LIMIT} · family, friends, rivals, mentors, partners · one per line</small><textarea id="people_edit_key_relationships" class="text_pole" rows="5" placeholder="Yunyun — friend / rival | competitive but loyal">${editorValue((npc.keyRelationships || []).join('\n'))}</textarea></label>
      </div>
      <details class="ppl-editor-portrait-overrides">
        <summary><b>Portrait prompt overrides</b> <small>Optional per-NPC additions</small></summary>
        <div class="ppl-editor-portrait-overrides-body">
          <p class="ppl-muted">These are appended only when building image prompts. They are never injected into roleplay generation and never rewritten by the NPC scanner.</p>
          <label>Additional positive prompt<textarea id="people_edit_portrait_positive" class="text_pole" rows="4" maxlength="${PORTRAIT_NPC_PROMPT_LIMIT}" placeholder="black ceremonial ribbon, winter uniform, gold ear cuff...">${editorValue(npc.portraitPromptPositive)}</textarea></label>
          <label>Additional negative prompt<textarea id="people_edit_portrait_negative" class="text_pole" rows="4" maxlength="${PORTRAIT_NPC_PROMPT_LIMIT}" placeholder="helmet, hood, short hair...">${editorValue(npc.portraitPromptNegative)}</textarea></label>
          <label class="ppl-editor-lock"><input id="people_edit_portrait_replace" type="checkbox" ${npc.portraitPromptReplace ? 'checked' : ''}> Replace the automatic positive prompt entirely <small>Use only when this NPC needs a hand-authored model-specific prompt. The global negative prompt still applies.</small></label>
        </div>
      </details>
      <label class="ppl-editor-lock"><input id="people_edit_with_you" type="checkbox" ${npc.withYou ? 'checked' : ''}> Travelling with you <small>They fight on your side and you choose for them. The story sets and clears this too; Follow is only your own marker.</small></label>
      <label class="ppl-editor-lock"><input id="people_edit_lock_profile" type="checkbox" ${locked.size ? 'checked' : ''}> Protect edited stable profile fields from future scanner rewrites <small>Leave off to use manual edits as an organic baseline. Existing locks stay protected until you uncheck and save. Also covers Player Dynamic, Mood, Location, Goal, Doing, Condition and Important memories. Memories you type are never pushed out by later scans, protected or not.</small></label>
      ${locked.size ? `<p class="ppl-muted">Currently protected: ${editorValue([...locked].join(', '))}</p>` : ''}
      <label class="ppl-editor-lock"><input id="people_edit_minor" type="checkbox" ${npc.minor ? 'checked' : ''}> Hide present-NPC card <small>The dossier still scans, updates, stores memories/relationships, and injects when present; only the present cast card is hidden.</small></label>
      <label class="ppl-editor-lock"><input id="people_edit_leave_out" type="checkbox" ${npc.leaveOut ? 'checked' : ''}> Leave out of background life <small>Nothing happens to them while you are away.</small></label>
      <div class="ppl-editor-grid">
        <label>Player Dynamic<textarea id="people_edit_relationship_summary" class="text_pole" rows="3" maxlength="${EDITOR_FIELDS.relationshipSummary.max}">${editorValue(npc.relationshipSummary)}</textarea></label>
        <label>Mood<input id="people_edit_mood" class="text_pole" maxlength="${EDITOR_FIELDS.mood.max}" value="${editorValue(npc.mood)}"></label>
        <label>Location<input id="people_edit_location" class="text_pole" maxlength="${EDITOR_FIELDS.location.max}" value="${editorValue(npc.location)}"></label>
        <label>Goal<input id="people_edit_goal" class="text_pole" maxlength="${EDITOR_FIELDS.goal.max}" value="${editorValue(npc.goal)}"></label>
        <label>Doing<input id="people_edit_status" class="text_pole" maxlength="${EDITOR_FIELDS.status.max}" value="${editorValue(npc.status)}"></label>
        <label>Condition <small>A few words, comma separated</small><input id="people_edit_condition" class="text_pole" maxlength="${EDITOR_FIELDS.condition.max}" value="${editorValue(npc.condition)}"></label>
        <label class="ppl-editor-wide">Important memories <small>Max 5 · one per line</small><textarea id="people_edit_memories" class="text_pole" rows="5">${editorValue((npc.memories || []).join('\n'))}</textarea></label>
      </div>
      <div class="ppl-editor-stats">
        <label>Trust<input id="people_edit_trust" class="text_pole" type="number" min="-100" max="100" value="${relationshipNumber(rel.trust)}"></label>
        <label>Affection<input id="people_edit_affection" class="text_pole" type="number" min="-100" max="100" value="${relationshipNumber(rel.affection)}"></label>
        <label>Desire<input id="people_edit_desire" class="text_pole" type="number" min="-100" max="100" value="${relationshipNumber(rel.desire)}"></label>
        <label>Tension<input id="people_edit_tension" class="text_pole" type="number" min="-100" max="100" value="${relationshipNumber(rel.tension)}"></label>
      </div>${hostedSecretsEditorHtml(npc)}`;

        if (typeof mount === 'function') return mountedEditor(mount, npc, content, ctx);
        let popup;
        popup = new Popup(content, POPUP_TYPE.TEXT, '', {
            okButton: 'Save dossier',
            cancelButton: 'Cancel',
            large: true,
            allowVerticalScrolling: true,
            leftAlign: true,
            animation: 'fast',
            onClosing: async currentPopup => {
                if (currentPopup.result === POPUP_RESULT.AFFIRMATIVE) {
                    return saveNpcEditor(npc.id, { close: false, popup: currentPopup });
                }
                return true;
            },
            onClose: () => {
                if (rt.activeEditorPopup === popup) rt.activeEditorPopup = null;
            },
        });
        popup.dlg?.classList?.add?.('ppl-editor-popup');
        rt.activeEditorPopup = popup;
        Promise.resolve(popup.show()).catch(error => {
            if (rt.activeEditorPopup === popup) rt.activeEditorPopup = null;
            console.error('[NPC State] native dossier popup failed', error);
            globalThis.toastr?.error?.(`NPC State editor failed: ${error?.message || error}`);
        });
        return popup;
    }

    function closeNpcEditor() {
        const popup = rt.activeEditorPopup;
        rt.activeEditorPopup = null;
        rt.activeEditorChatKey = '';
        rt.activeEditorBaseRevision = null;
        if (popup?.completeCancelled) {
            Promise.resolve(popup.completeCancelled()).catch(error => console.debug('[NPC State] editor popup close failed', error));
        }
    }

    function editorField(id) {
        return document.getElementById(id)?.value ?? '';
    }

    function clampEditorRelationshipStat(id) {
        const value = Number(editorField(id));
        return Number.isFinite(value) ? Math.max(-100, Math.min(100, Math.round(value))) : 0;
    }

    const { saveNpcEditor } = createEditorSave(rt, deps, {
        clampEditorRelationshipStat,
        cleanEditorList,
        closeNpcEditor,
        customFieldEditorValues,
        editorField,
        renderDossier,
    });


    return { editorIsMounted, openNpcEditorSafely, activateNpcEditorFromEvent, renderDossier, closeNpcEditor, saveNpcEditor };
}
