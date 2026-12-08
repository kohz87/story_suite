// A Refresh sees the body behind the look worn now: their own body (the named forms and the form they are in are in the prompt's forms tail,
// see refresh-body-wiring.test.js), when the look they wear now leaves it out (a form with a body of its own, or an unknown form beside named forms). A grown body the story quotes lands on it.
// (A grown body that swaps a build word, slender to muscular, is still refused as a trait swap, as before this change.) Made-up people.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProfileRefreshPrompt, mergeScanResult, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { refusedLooks } from '../../modules/people/calls/runtime-scan-helpers-parts/scan-results.js';

const BEAST = 'Forearm-long scaled serpent with a slender build, moss-green scales, amber eyes and a notched crest.';
const GROWN = 'Scaled serpent three forearms long with a slender build, moss-green scales, amber eyes and a notched crest.';
const CHILD = 'A small child with black hair and amber eyes.';
const STORY = '[m1] Tessaly has grown to three times the size, three forearms long with a slender build, moss-green scales and amber eyes under the notched crest.';
const REASON = '[m1] "Tessaly has grown to three times the size"';
const tessaly = (extra = {}) => normalizeNpcRecord({ id: 'tessaly', name: 'Tessaly', species: 'Marsh wyrm', overallAppearance: BEAST, appearanceModelVersion: 2,
    appearanceForms: [{ name: 'human child', appearance: CHILD, body: 'own' }], currentForm: 'human child', appearance: CHILD, ...extra });
const dossier = npc => JSON.parse(buildProfileRefreshPrompt({ transcript: STORY, targetNpc: npc }).match(/^Existing dossier \(current authority\): (.*)$/m)[1]);

function merge(npc, row, { story = STORY } = {}) {
    const rows = [{ id: npc.id, name: npc.name, present: false, relationshipImpact: 'none', ...row }];
    const result = mergeScanResult({ npcs: [npc], candidates: [], dismissed: [], socialGraph: { version: 1, edges: [], unresolved: [] }, turn: 4 }, { npcs: rows },
        { allowTargetedDurableSeed: true, developmentContext: story, preservePresence: true, skipRelationshipUpdate: true, turn: 4, sourceMessageId: 1 });
    const after = result.state.npcs.find(item => item.id === npc.id);
    return { after, refused: refusedLooks(new Map([[npc.id, npc]]), result.state.npcs, [], rows) };
}
const growth = (state, extra = {}) => ({ overallAppearance: GROWN, overallAppearanceState: state, overallAppearanceReason: REASON, ...extra });

test('the Refresh dossier carries their own body after appearance, and does not repeat the forms', () => {
    const sent = dossier(tessaly());
    assert.equal(sent.overallAppearance, BEAST);
    for (const key of ['appearanceForms', 'currentForm', 'currentFormUnknown']) assert.ok(!(key in sent), key);
    const keys = Object.keys(sent);
    assert.deepEqual(keys.slice(keys.indexOf('appearance'), keys.indexOf('appearance') + 2), ['appearance', 'overallAppearance']);
});

test('the body is left out when the look worn now already holds it: no form, a form on their own body, a multi-sentence or aged body', () => {
    const bare = dossier(normalizeNpcRecord({ id: 'orin', name: 'Orin', appearance: 'A grey travel cloak.' }));
    assert.ok(!('overallAppearance' in bare));
    const plain = { id: 'orin', name: 'Orin', overallAppearance: 'Tall grey-haired man. A scar across the chin. Grey eyes.', appearance: 'A grey travel cloak.', appearanceModelVersion: 2 };
    assert.ok(!('overallAppearance' in dossier(normalizeNpcRecord(plain))), 'multi-sentence body');
    assert.ok(!('overallAppearance' in dossier(normalizeNpcRecord({ ...plain, overallAppearance: 'A 30-year-old woman with red hair.' }))), 'aged body');
    const tail = normalizeNpcRecord({ ...plain, appearanceForms: [{ name: 'tailed', appearance: 'A long azure tail.', body: 'same' }], currentForm: 'tailed' });
    assert.ok(!('overallAppearance' in dossier(tail)), 'a form on their own body');
    const unknown = normalizeNpcRecord({ ...plain, currentFormUnknown: true, unclassifiedAppearance: 'A shifting shadow.' });
    assert.ok(!('overallAppearance' in dossier(unknown)), 'an unknown form with no named forms keeps the body in appearance');
    const unknownWithForms = tessaly({ currentForm: '', currentFormUnknown: true, unclassifiedAppearance: 'A shifting shadow.' });
    assert.equal(dossier(unknownWithForms).overallAppearance, BEAST, 'an unknown form beside named forms leaves the body out of appearance');
});

test('a legacy record is read through the appearance model: its everyday form is their own body, already in appearance', () => {
    const sent = dossier(normalizeNpcRecord({ id: 'mara', name: 'Mara', appearanceModelVersion: 1, currentForm: 'Human', overallAppearance: 'Silver pendant.',
        appearanceForms: [{ name: 'Human', appearance: 'Dark brown hair, amber eyes, ordinary human ears; blue wool coat.' }, { name: 'Raven', appearance: 'Black feathers, beak and wings.' }] }));
    assert.match(sent.appearance, /Dark brown hair/);
    assert.ok(!('overallAppearance' in sent));
});

test('long texts are capped', () => {
    const long = `${'A very long scale pattern runs along the back. '.repeat(40)}End.`;
    const sent = dossier(tessaly({ overallAppearance: long }));
    assert.ok(sent.overallAppearance.length > 0 && sent.overallAppearance.length <= 900);
});

for (const state of ['change', 'refine']) {
    test(`a grown body the story quotes (${state}) updates their own body and leaves the form they are in`, () => {
        const { after, refused } = merge(tessaly(), growth(state));
        assert.equal(after.overallAppearance, GROWN);
        assert.deepEqual(after.appearanceForms, [{ name: 'human child', appearance: CHILD, body: 'own' }]);
        assert.equal(after.currentForm, 'human child');
        assert.equal(after.appearance, CHILD);
        assert.deepEqual(refused, []);
    });
}
