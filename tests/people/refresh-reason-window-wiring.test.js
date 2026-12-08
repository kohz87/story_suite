// The reader's own Refresh through the real handlers on the synthetic host (hosted): a grown body answered without its reason lands.
// Made-up people.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runCalls } from './onepass-host-run.mjs';
import { EEL, GROWN_EEL, EEL_STORY, HATCHLING, FALCON, FALCON_STORY } from './refresh-reason-window.helpers.js';

/* global ZERO, SHAPES */
test('a manual Refresh stores a grown body the answer gave without its reason, and refuses one the story does not tell', () => {
    const shapes = JSON.stringify({ EEL, GROWN_EEL, EEL_STORY: EEL_STORY.slice(5), HATCHLING, FALCON, FALCON_STORY: FALCON_STORY.slice(5) });
    // The scenario runs as source text in the child process, so the made-up texts are written into it.
    const scenario = async ({ reply, mockState }) => {
        const answers = [];
        const inner = mockState.quietResponder;
        mockState.quietResponder = async args => (/reconciliation scanner/i.test(String(args?.systemPrompt || '')) ? JSON.stringify(answers.shift()) : inner(args));
        const meet = async (name, body) => {
            await reply(`${name}, a ${body}, watches from the bank.`, { npcs: [{ name, present: true, role: 'companion', identityKind: 'proper_name', dossierSignal: 'persistent', dossierReason: 'named',
                directInteraction: true, relationshipImpact: 'none', relationshipDelta: ZERO, overallAppearance: body }] });
            return globalThis.NPCStateDelta.getState().npcs.find(item => item.name === name).id;
        };
        const refresh = async (id, name, overallAppearance) => {
            const sentBefore = mockState.sdk.sent.length;
            answers.push({ npcs: [], profileUpdates: [{ id, name, overallAppearance, overallAppearanceState: 'change' }] });
            const notes = [];
            const kept = globalThis.toastr;
            globalThis.toastr = { ...kept, success: text => notes.push(String(text)), info: text => notes.push(String(text)) };
            try {
                await globalThis.NPCStateDelta.refreshFromChat(id);
                await new Promise(resolve => setTimeout(resolve, 200));
            } finally { globalThis.toastr = kept; }
            return { overall: globalThis.NPCStateDelta.getNpc(id).overallAppearance, sent: JSON.stringify(mockState.sdk.sent.slice(sentBefore)), notes };
        };
        const eel = await meet('Orrin', SHAPES.EEL);
        const bird = await meet('Peregrine', SHAPES.HATCHLING);
        const seeded = [globalThis.NPCStateDelta.getNpc(eel).overallAppearance, globalThis.NPCStateDelta.getNpc(bird).overallAppearance];
        await reply(SHAPES.EEL_STORY, null);
        await reply(SHAPES.FALCON_STORY.replace('Orrin', 'Peregrine'), null);
        const invented = await refresh(eel, 'Orrin', 'Towering granite colossus crowned in antlers');
        const grown = await refresh(eel, 'Orrin', SHAPES.GROWN_EEL);
        const flown = await refresh(bird, 'Peregrine', SHAPES.FALCON);
        return { seeded, invented, grown, flown };
    };
    const result = runCalls('refresh-reason-window-wiring', true, `async tools => { globalThis.SHAPES = ${shapes}; return (${scenario})(tools); }`);
    assert.deepEqual(result.seeded, [EEL, HATCHLING]);
    assert.equal(result.invented.overall, EEL);
    assert.equal(result.grown.overall, `slender build; ${GROWN_EEL}`);
    assert.equal(result.flown.overall, FALCON);
    for (const landed of [result.grown, result.flown]) assert.doesNotMatch(landed.sent, /"drift"/, 'no refused look is reported to the host');
    // (the Refresh note names the changed body; it said "already consistent" before)
    for (const landed of [result.grown, result.flown]) assert.ok(landed.notes.some(note => /refreshed .*\(.*\bbody\b.*\)/.test(note)), landed.notes.join(' | '));
    assert.ok(result.invented.notes.some(note => /already consistent/.test(note)), result.invented.notes.join(' | '));
});
