// "Leave out of background life": the reader's own tick on a dossier. Nothing but the reader sets or clears it, and a dossier without it holds no such field.
import test from 'node:test';
import assert from 'node:assert/strict';
import { consolidateAliasLinkedNpcDuplicates } from '../../modules/people/core/core-merge-aliases.js';
import { createNpcRecord, mergeScanResult, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { EDITOR_SECTIONS, sectionSummary } from '../../modules/people/tools/editor-sections-map.js';
import { runEditorHostScenario } from './editor-host.mjs';

test('the field is kept only when it is true, so no dossier already stored is written again', () => {
    assert.equal(Object.hasOwn(createNpcRecord('Mira'), 'leaveOut'), false);
    for (const value of [false, 'true', 1, undefined]) assert.equal(Object.hasOwn(normalizeNpcRecord({ id: 'npc_a', name: 'Mira', leaveOut: value }), 'leaveOut'), false);
    assert.equal(normalizeNpcRecord({ id: 'npc_a', name: 'Mira', leaveOut: true }).leaveOut, true);
});

test('leave-out survives a scan, which cannot set or clear it, and a merge of two dossiers of one person', () => {
    const state = { turn: 1, npcs: [normalizeNpcRecord({ id: 'npc_sora', name: 'Sora', leaveOut: true }), normalizeNpcRecord({ id: 'npc_lio', name: 'Lio' })], candidates: [], socialGraph: { version: 1, edges: [], unresolved: [] } };
    const scan = { npcs: [{ id: 'npc_sora', name: 'Sora', goal: 'Find the bell', leaveOut: false }, { id: 'npc_lio', name: 'Lio', leaveOut: true }] };
    const { npcs } = mergeScanResult(state, scan, { sourceMessageId: 4, developmentContext: '' }).state;
    assert.deepEqual(npcs.map(npc => npc.leaveOut), [true, undefined]);
    for (const [a, b, kept] of [[true, undefined, true], [undefined, true, true], [undefined, undefined, undefined]]) {
        const next = { turn: 3, socialGraph: { version: 1, edges: [], unresolved: [] }, npcs: [normalizeNpcRecord({ id: 'npc_a', name: 'Marta', aliases: ['Goodwife Marta'], leaveOut: a }), normalizeNpcRecord({ id: 'npc_b', name: 'Goodwife Marta', aliases: ['Marta'], leaveOut: b })] };
        consolidateAliasLinkedNpcDuplicates(next, { updated: [] });
        assert.equal(next.npcs.length, 1);
        assert.equal(next.npcs[0].leaveOut, kept);
    }
});

test('More shows the tick after "Hide their present card", and its summary says it', () => {
    const items = EDITOR_SECTIONS.find(section => section.key === 'more').items.map(item => item.sel);
    assert.equal(items.indexOf('#people_edit_leave_out'), items.indexOf('#people_edit_minor') + 1);
    const item = EDITOR_SECTIONS.find(section => section.key === 'more').items.find(one => one.sel === '#people_edit_leave_out');
    assert.deepEqual([item.label, item.hint], ['Leave out of background life', 'nothing happens to them while you are away']);
    assert.equal(sectionSummary('more', () => '', sel => sel === '#people_edit_leave_out'), 'left out of background life');
});

test('Save stores the tick and unticking clears it; a scan, a swipe and a Refresh keep it', () => {
    runEditorHostScenario('leave-out', async () => {
        const runtime = globalThis.NPCStateDelta;
        const answer = { name: 'Yunyun', present: true, role: 'adventurer', mood: 'calm', identityKind: 'proper_name', dossierSignal: 'high', dossierReason: 'named companion', directInteraction: true, relationshipImpact: 'none', relationshipDelta: { trust: 0, affection: 0, desire: 0, tension: 0 } };
        mockState.quietResponder = async () => JSON.stringify({ npcs: [answer] });
        const reply = async (user, text) => {
            mockState.context.chat.push({ is_user: true, is_system: false, name: 'Kazuma', mes: user }, { is_user: false, is_system: false, name: 'Megumin', mes: text, swipe_id: 0, swipes: [text] });
            const id = mockState.context.chat.length - 1;
            await Promise.all((mockState.listeners.get('message_received') || []).map(fn => fn(id)));
            await sleep(200);
            return id;
        };
        const yunyun = () => runtime.getDossierState().npcs.find(npc => npc.name === 'Yunyun');
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'The guild hall is quiet.' });
        await reply('Who is at the gate?', 'Yunyun, the adventurer, waits at the gate.');
        const { id } = yunyun();
        assert.equal((await openEditorForm(id)).controls.get('people_edit_leave_out').checked, false);
        await editNpc(id, { leave_out: { checked: true } });
        assert.equal(yunyun().leaveOut, true);
        assert.equal((await openEditorForm(id)).controls.get('people_edit_leave_out').checked, true);
        await editNpc(id, { mood: 'curious' });
        assert.equal(yunyun().leaveOut, true, 'another Save keeps it');
        const next = await reply('Say hello.', 'Yunyun the adventurer waves.');
        assert.equal(yunyun().leaveOut, true, 'a scan keeps it');
        mockState.context.chat[next] = { is_user: false, is_system: false, name: 'Megumin', swipe_id: 1, mes: 'Yunyun the adventurer bows.', swipes: ['Yunyun the adventurer waves.', 'Yunyun the adventurer bows.'] };
        mockState.swipeState = 'swiping';
        eventSource.emit('message_swiped', next);
        await sleep(150);
        eventSource.emit('message_received', next);
        await sleep(400);
        mockState.swipeState = 'none';
        assert.equal(yunyun().leaveOut, true, 'a swipe keeps it');
        await runtime.refreshFromChat(id);
        assert.equal(yunyun().leaveOut, true, 'a Refresh keeps it');
        await editNpc(id, { leave_out: { checked: false } });
        assert.equal(Object.hasOwn(yunyun(), 'leaveOut'), false);
    });
});
