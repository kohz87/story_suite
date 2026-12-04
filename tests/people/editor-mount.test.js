import test from 'node:test';
import { runEditorHostScenario } from './editor-host.mjs';

// The dossier editor can open in a window the Story Suite mounts (the shared edit window) instead of a SillyTavern popup: the same fields, the same save path.
test('the dossier editor mounts its fields in a given window; Save runs the same save and answers true so the window closes', () => {
    runEditorHostScenario('mount', async () => {
        const runtime = globalThis.NPCStateDelta;
        mockState.quietResponder = async () => JSON.stringify({ npcs: [{ name: 'Yunyun', present: true, role: 'adventurer', mood: 'calm', identityKind: 'proper_name', dossierSignal: 'high', dossierReason: 'named companion', directInteraction: true, relationshipImpact: 'none', relationshipDelta: { trust: 0, affection: 0, desire: 0, tension: 0 } }] });
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'The guild hall is quiet.' });
        mockState.context.chat.push({ is_user: true, is_system: false, name: 'Kazuma', mes: 'Who is at the gate?' });
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'Yunyun, the adventurer, waits at the gate.', swipe_id: 0, swipes: ['Yunyun, the adventurer, waits at the gate.'] });
        await Promise.all((mockState.listeners.get('message_received') || []).map(fn => fn(mockState.context.chat.length - 1)));
        await sleep(200);
        const yunyun = () => runtime.getDossierState().npcs.find(npc => npc.name === 'Yunyun');
        const id = yunyun().id;
        const popups = mockState.popupCalls.length;
        let mounted = null;
        let closed = 0;
        const marks = [];
        const opened = await runtime.openEditor(id, { mount: spec => { mounted = spec; return { el: { isConnected: true, classList: { add: name => marks.push(name) } }, close: () => { closed += 1; spec.onClose?.(); } }; } });
        await sleep(30);
        if (!opened || !mounted) throw new Error('the editor did not use the given mount');
        // (the add-ons, the Appearance section among them, find the window by this mark; owner, 3 Dec)
        if (!marks.includes('ppl-editor-host')) throw new Error('the window is not marked for the editor add-ons: ' + marks.join(','));
        if (mockState.popupCalls.length !== popups) throw new Error('a SillyTavern popup was opened as well');
        if (mounted.title !== 'Edit Yunyun') throw new Error('title: ' + mounted.title);
        const html = String(mounted.content.innerHTML ?? '');
        for (const field of ['people_edit_name', 'people_edit_keepsakes', 'people_edit_abilities', 'people_edit_memories']) if (!html.includes(field)) throw new Error('missing field ' + field);
        if (!runtime.uiStatus().editorMode || runtime.uiStatus().editorMode === 'closed') throw new Error('the editor is not marked open');
        // Save: the same save as the popup's (a role edit lands in the dossier); true tells the window to close.
        const controls = new Map([...html.matchAll(/<(?:input|textarea|select) id="(people_edit_[a-z_]+)"/g)].map(match => [match[1], { value: '', checked: false }]));
        const previous = document.getElementById;
        document.getElementById = field => controls.get(field) || null;
        try {
            const real = await runtime.openEditor(id, { mount: spec => { mounted = spec; return { el: { isConnected: true }, close() {} }; } });
            if (!real) throw new Error('reopen failed');
            const form = new Map();
            for (const match of String(mounted.content.innerHTML).matchAll(/<input id="(people_edit_[a-z_]+)"([^>]*)>/g)) form.set(match[1], { value: (match[2].match(/value="([^"]*)"/) || [])[1] ?? '', checked: /\bchecked\b/.test(match[2]) });
            for (const match of String(mounted.content.innerHTML).matchAll(/<textarea id="(people_edit_[a-z_]+)"([^>]*)>([^<]*)<\/textarea>/g)) form.set(match[1], { value: match[3], checked: false });
            for (const match of String(mounted.content.innerHTML).matchAll(/<select id="(people_edit_[a-z_]+)"[^>]*>([\s\S]*?)<\/select>/g)) form.set(match[1], { value: (match[2].match(/<option value="([^"]*)" selected>/) || [])[1] ?? '', checked: false });
            form.get('people_edit_role').value = 'archmage';
            document.getElementById = field => form.get(field) || null;
            const saved = await mounted.onSave();
            if (saved !== true) throw new Error('save did not answer true: ' + saved);
            if (yunyun().role !== 'archmage') throw new Error('the edit did not land: ' + yunyun().role);
        } finally { document.getElementById = previous || (() => null); }
        // (opening the editor again closed the first window: one editor at a time)
        if (closed !== 1) throw new Error('the first window should close when the editor opens again: ' + closed);
    });
});
