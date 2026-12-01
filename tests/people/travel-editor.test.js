// The dossier editor's "Travelling with you" box, and the way its Save reaches the story: the box writes the record's own mark (never the Follow star),
// an untouched Save keeps it, and the mark survives the trip into the people slice and back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runEditorHostScenario } from './editor-host.mjs';
import { peopleState, peopleView } from '../../modules/people/view.js';
import { suite } from './helpers/pacing-suite.js';

test('the editor draws the Travelling with you box, saves it, keeps it on an untouched Save and clears it', () => {
    runEditorHostScenario('travel-editor', async () => {
        const runtime = globalThis.NPCStateDelta;
        mockState.quietResponder = async () => JSON.stringify({ npcs: [{ name: 'Yunyun', present: true, role: 'adventurer', identityKind: 'proper_name', dossierSignal: 'high', dossierReason: 'named companion', directInteraction: true, relationshipImpact: 'none', relationshipDelta: { trust: 0, affection: 0, desire: 0, tension: 0 } }] });
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'The guild hall is quiet.' });
        mockState.context.chat.push({ is_user: true, is_system: false, name: 'Kazuma', mes: 'Who is at the gate?' });
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'Yunyun, the adventurer, waits at the gate.', swipe_id: 0, swipes: ['Yunyun, the adventurer, waits at the gate.'] });
        await Promise.all((mockState.listeners.get('message_received') || []).map(fn => fn(2)));
        await sleep(200);
        const yunyun = () => runtime.getDossierState().npcs.find(npc => npc.name === 'Yunyun');
        const id = yunyun().id;
        let form = await openEditorForm(id);
        assert.equal(form.controls.get('people_edit_with_you').checked, false);
        await saveEditorForm(form, { with_you: { checked: true } });
        assert.equal(yunyun().withYou, true);
        assert.notEqual(yunyun().followed, true, 'never the Follow star');
        form = await openEditorForm(id);
        assert.equal(form.controls.get('people_edit_with_you').checked, true);
        await saveEditorForm(form, { goal: 'Stay close.' });
        assert.equal(yunyun().withYou, true, 'an untouched box keeps the mark');
        form = await openEditorForm(id);
        await saveEditorForm(form, { with_you: { checked: false } });
        assert.equal(Object.hasOwn(yunyun(), 'withYou'), false);
    });
});

test('the saved mark reaches the story through people.write, is listed, and comes back whole after a rebuild', async () => {
    const s = await suite({ lines: true });
    await s.say(['+ npc Marta | clerk | a grey braid']);
    const slice = () => s.host.head().domains.people;
    const cache = peopleState(slice());
    cache.npcs.find(npc => npc.id === 'npc_marta').withYou = true;
    const view = peopleView(cache);
    assert.equal(view.npcs.npc_marta.withYou, true);
    const source = (await s.host.sdk.timeline.head({})).source;
    const out = await s.host.sdk.command('people.write', { v: 1, source: { sid: source.sid, swipeKey: source.swipeKey }, view }, { background: true });
    assert.equal(out.ok, true, out.message);
    assert.deepEqual(s.host.sdk.query('people.travelling').map(row => row.name), ['Marta']);
    s.host.store.rebuild();
    assert.deepEqual(s.host.sdk.query('people.travelling').map(row => row.name), ['Marta']);
    assert.equal(peopleState(slice()).npcs.find(npc => npc.id === 'npc_marta').withYou, true);
});
