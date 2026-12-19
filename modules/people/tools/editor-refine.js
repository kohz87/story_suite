/* NPC State's NPC editor refinements: the life-state control (Alive / Unknown / Deceased, applied explicitly) and the grouped
   section layout of the editor popup, added in place whenever an editor opens. No dossier panel is involved (it was removed at B4-5).
   The edit window (.ppl-editor-host, since 2 Dec) gets the life-state control too, beside its state line; its layout is editor-sections.js's. */
import { activeChatKey, api, flushDurably, plain } from './tools-core.js';
import { lifeStateChoice } from './life-state.js';
import { setNodeTextIfChanged, setNodeValueIfChanged } from './node-write-guards.js';
import { installStyles } from './editor-styles.js';

const EDITOR_OBSERVER_GUARD = '__pplDossierExperienceEditorObserver';
const DOCUMENT_GUARD = '__pplDossierExperienceDocumentEvents';
// (owner, 16 Dec: the control was only added to the old popup, so the edit window had no way to mark someone dead)
const EDITOR = '.ppl-editor-popup, .ppl-editor-host';

function toast(kind, message) { globalThis.toastr?.[kind]?.(message); }

function currentNpc(npcId = '') {
    try { return api()?.getNpc?.(npcId) || null; }
    catch { return null; }
}

function lifecycleLabel(npc = {}) {
    if (lifeStateChoice(npc) === 'deceased') return 'Confirmed deceased';
    if (npc?.present) return 'Active · Present';
    if (npc?.worldActive) return 'Active · Off-screen';
    return lifeStateChoice(npc) === 'alive' ? 'Alive · Off-screen' : 'Active · life state unknown';
}

async function applyManualLifeState(npcId, requested, editor) {
    const runtime = api();
    const chatKey = activeChatKey();
    const control = editor?.querySelector('.delta-editor-life-control');
    if (!runtime || !chatKey || chatKey === 'no-chat' || !editor?.isConnected || control?.dataset.chatKey !== chatKey) throw new Error('The life-state editor no longer belongs to this chat.');
    const npc = currentNpc(npcId);
    if (!npc) throw new Error('The selected NPC no longer exists.');
    const choice = ['alive', 'unknown', 'deceased'].includes(requested) ? requested : 'unknown';
    if (lifeStateChoice(npc) === choice) return npc;
    if (choice === 'deceased' && globalThis.confirm?.(`Mark ${npc.name || 'this NPC'} as deceased? This is terminal until you explicitly correct it.`) === false) return null;
    if (!await runtime.updateLifeState?.(npcId, choice, { chatKey })) throw new Error('The canonical life-state edit rejected its stale target.');
    const saved = await flushDurably(chatKey, 'manual life state');
    if (!saved.persisted) throw new Error('Life-state change applied locally, but durable save failed. The change is retained for recovery.');
    if (activeChatKey() !== chatKey || !editor.isConnected) return null;
    return currentNpc(npcId);
}

function editorNpcId(editor) {
    return plain(editor?.querySelector?.('[data-npc-id]')?.dataset?.npcId);
}

function syncEditorLifecycle(editor, npc, { preserveChoice = false } = {}) {
    if (!editor || !npc) return;
    if (!preserveChoice) setNodeValueIfChanged(editor.querySelector('[data-delta-life-state]'), lifeStateChoice(npc));
    setNodeTextIfChanged(editor.querySelector('.ppl-editor-lifecycle span'), lifecycleLabel(npc));
    setNodeTextIfChanged(editor.querySelector('.pes-state .pes-pill'), lifecycleLabel(npc));
    setNodeTextIfChanged(editor.querySelector('.pes-state .pes-why'), lifeStateChoice(npc) === 'deceased' ? plain(npc.lifeStateReason) : '');
    setNodeTextIfChanged(editor.querySelector('[data-delta-life-status]'), lifeStateChoice(npc) === 'deceased'
        ? 'Deceased is terminal for automatic writers until you explicitly correct it.'
        : 'Life state is separate from archive status and current presence.');
}

function editorSection(title, className = '') {
    const section = document.createElement('section');
    section.className = `delta-editor-section ${className}`.trim();
    const heading = document.createElement('h4');
    heading.textContent = title;
    const body = document.createElement('div');
    body.className = 'delta-editor-section-grid';
    section.append(heading, body);
    return { section, body };
}

function moveEditorLabel(editor, id, destination, { wide = false } = {}) {
    const label = editor.querySelector(`#${id}`)?.closest?.('label');
    if (!label || !destination) return null;
    if (wide) label.classList.add('delta-editor-wide');
    else label.classList.remove('delta-editor-wide');
    destination.appendChild(label);
    return label;
}

function ensureEditorStructure(editor) {
    const content = editor?.querySelector?.('#people_editor_content');
    if (!content || content.dataset.deltaExperienceStructured === '1') return;

    const identity = editorSection('Identity & profile', 'delta-editor-identity');
    for (const [id, wide] of [
        ['people_edit_name', false], ['people_edit_species', false],
        ['people_edit_gender', false], ['people_edit_role', false], ['people_edit_home_base', false],
        ['people_edit_age', false], ['people_edit_birthday', false],
        ['people_edit_apparent_age', false], ['people_edit_personality', false],
        ['people_edit_behavior_profile', true], ['people_edit_speech', false],
        ['people_edit_background', true],
    ]) moveEditorLabel(content, id, identity.body, { wide });

    const current = editorSection('Current state', 'delta-editor-current');
    for (const id of ['people_edit_mood', 'people_edit_location', 'people_edit_goal', 'people_edit_status', 'people_edit_condition']) {
        moveEditorLabel(content, id, current.body);
    }

    const relationships = editorSection('Relationships', 'delta-editor-relationships');
    moveEditorLabel(content, 'people_edit_relationship_summary', relationships.body, { wide: true });
    moveEditorLabel(content, 'people_edit_key_relationships', relationships.body, { wide: true });
    const stats = content.querySelector('.ppl-editor-stats');
    if (stats) relationships.body.appendChild(stats);

    const continuity = editorSection('Continuity', 'delta-editor-continuity');
    moveEditorLabel(content, 'people_edit_mannerisms', continuity.body, { wide: true });
    moveEditorLabel(content, 'people_edit_memories', continuity.body, { wide: true });

    const advanced = document.createElement('details');
    advanced.className = 'delta-editor-advanced';
    const summary = document.createElement('summary');
    summary.innerHTML = '<b>Advanced NPC options</b><small>Life state, profile protection, stale cleanup and present-card visibility</small>';
    const advancedBody = document.createElement('div');
    advancedBody.className = 'delta-editor-advanced-body';
    advanced.append(summary, advancedBody);

    const lifecycle = content.querySelector('.ppl-editor-lifecycle');
    const lifeControl = content.querySelector('.delta-editor-life-control');
    if (lifecycle) advancedBody.appendChild(lifecycle);
    if (lifeControl) advancedBody.appendChild(lifeControl);
    for (const lock of [...content.querySelectorAll(':scope > .ppl-editor-lock')]) advancedBody.appendChild(lock);
    const protectedText = [...content.querySelectorAll(':scope > p.ppl-muted')]
        .find(node => /^Currently protected:/i.test(plain(node.textContent)));
    if (protectedText) advancedBody.appendChild(protectedText);

    for (const oldGrid of [...content.querySelectorAll(':scope > .ppl-editor-grid')]) {
        if (!oldGrid.children.length) oldGrid.remove();
    }

    // Keep the editor's own heading/intro at the top, then present a predictable form hierarchy.
    content.append(identity.section, current.section, relationships.section, continuity.section, advanced);
    content.dataset.deltaExperienceStructured = '1';
    content.dispatchEvent?.(new CustomEvent('people:editor-mounted', { bubbles: true }));
}

function ensureEditorLifeState(editor) {
    if (!editor?.isConnected) return;
    const lifecycle = editor.querySelector('.ppl-editor-lifecycle');
    const npcId = editorNpcId(editor);
    const existing = editor.querySelector('.delta-editor-life-control');
    if (existing?.dataset.npcId === npcId && existing.dataset.chatKey === activeChatKey()) return;
    const npc = currentNpc(npcId);
    const hosted = editor.matches?.('.ppl-editor-host') === true;
    // (in the edit window the control goes on the state line at the top; the line is built when the window opens: editor-sections.js)
    const stateLine = hosted ? editor.querySelector('.pes-state') : null;
    if (!npcId || !npc || (hosted ? !stateLine : !lifecycle)) return;

    let control = editor.querySelector('.delta-editor-life-control');
    if (!control) {
        control = document.createElement('div');
        control.className = 'delta-editor-life-control';
        control.innerHTML = `<label><span>Life state</span><select class="text_pole" data-delta-life-state>
            <option value="unknown">Unknown</option><option value="alive">Alive</option><option value="deceased">Deceased</option>
          </select></label>
          <button type="button" class="menu_button" data-delta-apply-life>Apply life state</button>
          <small data-delta-life-status></small>`;
        if (stateLine) stateLine.append(control);
        else lifecycle.insertAdjacentElement('afterend', control);
    }
    const apply = control.querySelector('[data-delta-apply-life]');
    if (apply && apply.dataset.npcId !== npcId) apply.dataset.npcId = npcId;
    control.dataset.npcId = npcId;
    control.dataset.chatKey = activeChatKey();
    syncEditorLifecycle(editor, npc);
    if (!hosted) ensureEditorStructure(editor);
}

function bindDocumentEvents() {
    if (document[DOCUMENT_GUARD]) return;
    document[DOCUMENT_GUARD] = true;
    document.addEventListener('click', event => {
        const apply = event.target.closest?.('[data-delta-apply-life]');
        if (!apply) return;
        event.preventDefault();
        const editor = apply.closest(EDITOR);
        const npcId = plain(apply.dataset.npcId || editorNpcId(editor));
        const requested = plain(editor?.querySelector?.('[data-delta-life-state]')?.value || 'unknown');
        apply.disabled = true;
        void applyManualLifeState(npcId, requested, editor)
            .then(npc => {
                if (!npc) return;
                const preserveChoice = editor.querySelector('[data-delta-life-state]')?.value !== requested;
                syncEditorLifecycle(editor, npc, { preserveChoice });
                toast('success', `NPC State: ${npc.name || 'NPC'} life state set to ${lifeStateChoice(npc)}.`);
            })
            .catch(error => toast('error', `NPC State life-state update failed: ${error?.message || error}`))
            .finally(() => { if (apply.isConnected) apply.disabled = false; });
    });
}

function installEditorObserver() {
    if (document[EDITOR_OBSERVER_GUARD] || typeof MutationObserver === 'undefined' || !document.body) return;
    const observer = new MutationObserver(records => {
        const editors = new Set();
        for (const record of records) {
            const targetEditor = record.target?.closest?.(EDITOR);
            if (targetEditor) editors.add(targetEditor);
            for (const node of record.addedNodes || []) {
                if (node?.nodeType !== 1) continue;
                if (node.matches?.(EDITOR)) editors.add(node);
                node.querySelectorAll?.(EDITOR).forEach(editor => editors.add(editor));
            }
        }
        for (const editor of editors) ensureEditorLifeState(editor);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    document[EDITOR_OBSERVER_GUARD] = observer;
    document.querySelectorAll(EDITOR).forEach(ensureEditorLifeState);
    // (the edit window's state line exists once its sections are built, on this event)
    document.addEventListener('people:editor-mounted', event => setTimeout(() => {
        const editor = event.target?.closest?.(EDITOR);
        if (editor) ensureEditorLifeState(editor);
    }, 0));
}

function start() {
    if (typeof document === 'undefined') return;
    installStyles();
    bindDocumentEvents();
    installEditorObserver();
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => start(), { once: true });
    else queueMicrotask(() => start());
}
