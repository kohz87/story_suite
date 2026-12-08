// The dossier edit window: the status field is "Doing" and a "Condition" field (a few words, comma list) saves the person's condition.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EDITOR_FIELDS, untouchedEditorFields } from '../../modules/people/dossier/dossier-edit-parts/fields.js';
import { runEditorHostScenario } from './editor-host.mjs';
import { peopleState, peopleView } from '../../modules/people/view.js';
import { suite } from './helpers/pacing-suite.js';

test('the status field is labelled Doing and Condition is its own field, kept when untouched', () => {
    assert.equal(EDITOR_FIELDS.status.label, 'Doing');
    assert.deepEqual(EDITOR_FIELDS.condition, { id: 'condition', label: 'Condition', max: 120 });
    const npc = { condition: 'soaked' };
    assert.equal(untouchedEditorFields(npc, id => (id === 'people_edit_condition' ? 'soaked' : '')).has('condition'), true);
    assert.equal(untouchedEditorFields(npc, () => 'tipsy').has('condition'), false);
});

test('the editor shows the condition and a Save stores the new words', () => {
    runEditorHostScenario('condition', async () => {
        const runtime = globalThis.NPCStateDelta;
        mockState.quietResponder = async () => JSON.stringify({ npcs: [{ name: 'Yunyun', present: true, role: 'adventurer', mood: 'calm', condition: 'soaked', identityKind: 'proper_name', dossierSignal: 'high', dossierReason: 'named companion', directInteraction: true, relationshipImpact: 'none', relationshipDelta: { trust: 0, affection: 0, desire: 0, tension: 0 } }] });
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'The guild hall is quiet.' });
        mockState.context.chat.push({ is_user: true, is_system: false, name: 'Kazuma', mes: 'Who is at the gate?' });
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'Yunyun, the adventurer, waits at the gate.', swipe_id: 0, swipes: ['Yunyun, the adventurer, waits at the gate.'] });
        await Promise.all((mockState.listeners.get('message_received') || []).map(fn => fn(mockState.context.chat.length - 1)));
        await sleep(200);
        const npc = () => runtime.getDossierState().npcs.find(item => item.name === 'Yunyun');
        const form = await openEditorForm(npc().id);
        if (form.controls.get('people_edit_condition')?.value !== 'soaked') throw new Error('the editor does not show the condition: ' + form.controls.get('people_edit_condition')?.value);
        await saveEditorForm(form, { condition: 'tipsy, bruised' });
        if (npc().condition !== 'tipsy, bruised') throw new Error('not saved: ' + npc().condition);
    });
});

test('the saved words reach the story through people.write, show as tags and come back whole after a rebuild', async () => {
    const s = await suite({ lines: true });
    await s.say(['+ npc Marta | clerk | a grey braid']);
    const slice = () => s.host.head().domains.people;
    const cache = peopleState(slice());
    cache.npcs.find(npc => npc.id === 'npc_marta').condition = 'tipsy, bruised';
    const source = (await s.host.sdk.timeline.head({})).source;
    const out = await s.host.sdk.command('people.write', { v: 1, source: { sid: source.sid, swipeKey: source.swipeKey }, view: peopleView(cache) }, { background: true });
    assert.equal(out.ok, true, out.message);
    const tags = () => s.host.sdk.query('people.condition', { id: 'npc_marta' }).tags.map(tag => tag.text);
    assert.deepEqual(tags(), ['tipsy', 'bruised']);
    s.host.store.rebuild();
    assert.deepEqual(tags(), ['tipsy', 'bruised']);
    assert.equal(peopleState(slice()).npcs.find(npc => npc.id === 'npc_marta').condition, 'tipsy, bruised');
});
