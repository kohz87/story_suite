// The Refresh of a person whose own body is a beast, in a human form of their own body, through the real handlers on the synthetic host (hosted):
// the prompt shows the body, and the answer lands through the targeted pass. Made-up people.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runCalls } from './onepass-host-run.mjs';

/* global ZERO */
test('a Refresh sees a grown body and stores it, and a refined form changes only that form', () => {
    const result = runCalls('refresh-body-wiring', true, async ({ reply, mockState }) => {
        const BEAST = 'Forearm-long scaled serpent with a slender build, moss-green scales, amber eyes and a notched crest.';
        const GROWN = 'Scaled serpent three forearms long with a broad, muscular build, moss-green scales, amber eyes and a notched crest.';
        const CHILD = 'A small child with black hair and amber eyes.';
        const REFINED = 'A small child with black hair and amber eyes, a faint green sheen on both temples.';
        await reply('Tessaly, a forearm-long scaled serpent with a slender build, moss-green scales, amber eyes and a notched crest, takes the shape of a small child with black hair and amber eyes.', {
            npcs: [{ name: 'Tessaly', present: true, role: 'companion', identityKind: 'proper_name', dossierSignal: 'persistent', dossierReason: 'named', directInteraction: true, relationshipImpact: 'none', relationshipDelta: ZERO,
                overallAppearance: BEAST, appearanceForms: [{ name: 'human child', appearance: CHILD, body: 'own' }], currentForm: 'human child', currentFormState: 'select' }] });
        const id = globalThis.NPCStateDelta.getState().npcs.find(item => item.name === 'Tessaly').id;
        const seeded = globalThis.NPCStateDelta.getNpc(id);
        await reply('Tessaly has grown to three times the size, three forearms long with a broad, muscular build, moss-green scales and amber eyes under the notched crest.', null);
        const prompts = [];
        const answers = [];
        const inner = mockState.quietResponder;
        mockState.quietResponder = async args => {
            if (!/reconciliation scanner/i.test(String(args?.systemPrompt || ''))) return inner(args);
            prompts.push(String(args.prompt));
            return JSON.stringify(answers.shift());
        };
        const sentBefore = mockState.sdk.sent.length;
        answers.push({ npcs: [{ id, name: 'Tessaly', overallAppearance: GROWN, overallAppearanceState: 'change', overallAppearanceReason: '"Tessaly has grown to three times the size"' }] });
        await globalThis.NPCStateDelta.refreshFromChat(id);
        await new Promise(resolve => setTimeout(resolve, 200));
        const grown = globalThis.NPCStateDelta.getNpc(id);
        const sent = JSON.stringify(mockState.sdk.sent.slice(sentBefore));
        await reply('The small child with black hair and amber eyes now shows a faint green sheen on both temples.', null);
        answers.push({ npcs: [{ id, name: 'Tessaly', appearanceForms: [{ name: 'human child', appearance: REFINED, body: 'own', state: 'refine', reason: 'a faint green sheen on both temples' }] }] });
        await globalThis.NPCStateDelta.refreshFromChat(id);
        const refined = globalThis.NPCStateDelta.getNpc(id);
        const pick = npc => ({ overall: npc.overallAppearance, forms: npc.appearanceForms, form: npc.currentForm });
        return { seeded: pick(seeded), grown: pick(grown), refined: pick(refined), prompt: prompts[0], sent, BEAST, GROWN, CHILD, REFINED };
    });
    const { BEAST, GROWN, CHILD, REFINED } = result;
    const child = [{ name: 'human child', appearance: CHILD, body: 'own' }];
    assert.deepEqual(result.seeded, { overall: BEAST, forms: child, form: 'human child' });
    assert.match(result.prompt, /Existing dossier \(current authority\): \{.*"overallAppearance":"Forearm-long scaled serpent[^"]*"/);
    assert.match(result.prompt, /Established Stage 4 appearance forms \(preserve omissions\): .*"currentForm":"human child".*"appearanceForms":\[\{"name":"human child"/);
    assert.equal(result.prompt.split('"appearanceForms"').length, 2, 'the forms are listed once');
    assert.deepEqual(result.grown, { overall: GROWN, forms: child, form: 'human child' });
    assert.doesNotMatch(result.sent, /"drift"/, 'no refused look is reported to the host');
    assert.equal(result.refined.overall, GROWN);
    assert.equal(result.refined.form, 'human child');
    assert.deepEqual(result.refined.forms, [{ name: 'human child', appearance: REFINED, body: 'own' }]);
});
