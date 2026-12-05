// A Refresh sees the body behind the look worn now: their own body, the named forms and the form they are in. And growth the story states about a
// person lands on that body. Made-up people.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProfileRefreshPrompt, mergeScanResult, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { refusedLooks } from '../../modules/people/calls/runtime-scan-helpers-parts/scan-results.js';

const BEAST = 'Forearm-long scaled serpent with a slender build, moss-green scales, amber eyes and a notched crest.';
const GROWN = 'Scaled serpent three forearms long with a broad, muscular build, moss-green scales, amber eyes and a notched crest.';
const CHILD = 'A small child with black hair and amber eyes.';
const STORY = '[m1] Tessaly has grown to three times the size, three forearms long with a broad, muscular build, moss-green scales and amber eyes under the notched crest.';
const REASON = '[m1] "Tessaly has grown to three times the size"';
const tessaly = (extra = {}) => normalizeNpcRecord({ id: 'tessaly', name: 'Tessaly', species: 'Marsh wyrm', overallAppearance: BEAST, appearanceModelVersion: 2,
    appearanceForms: [{ name: 'human child', appearance: CHILD, body: 'own' }], currentForm: 'human child', appearance: CHILD, ...extra });
const dossier = npc => JSON.parse(buildProfileRefreshPrompt({ transcript: STORY, targetNpc: npc }).match(/^Existing dossier \(current authority\): (.*)$/m)[1]);

function merge(npc, row, { story = STORY, manual = true } = {}) {
    const rows = [{ id: npc.id, name: npc.name, present: false, relationshipImpact: 'none', ...row }];
    const result = mergeScanResult({ npcs: [npc], candidates: [], dismissed: [], socialGraph: { version: 1, edges: [], unresolved: [] }, turn: 4 }, { npcs: rows },
        { allowTargetedDurableSeed: true, ...(manual ? { statedGrowth: true } : {}), developmentContext: story, preservePresence: true, skipRelationshipUpdate: true, turn: 4, sourceMessageId: 1 });
    const after = result.state.npcs.find(item => item.id === npc.id);
    return { after, refused: refusedLooks(new Map([[npc.id, npc]]), result.state.npcs, [], rows) };
}
const growth = (state, extra = {}) => ({ overallAppearance: GROWN, overallAppearanceState: state, overallAppearanceReason: REASON, ...extra });

test('the Refresh dossier carries the body, the named forms and the current form, after appearance', () => {
    const sent = dossier(tessaly());
    assert.equal(sent.overallAppearance, BEAST);
    assert.deepEqual(sent.appearanceForms, [{ name: 'human child', appearance: CHILD, body: 'own' }]);
    assert.equal(sent.currentForm, 'human child');
    assert.ok(!('currentFormUnknown' in sent));
    const keys = Object.keys(sent);
    assert.deepEqual(keys.slice(keys.indexOf('appearance'), keys.indexOf('appearance') + 4), ['appearance', 'overallAppearance', 'appearanceForms', 'currentForm']);
});

test('the keys are left out when there is nothing to say; an unknown form says so', () => {
    const bare = dossier(normalizeNpcRecord({ id: 'orin', name: 'Orin', appearance: 'A grey travel cloak.' }));
    for (const key of ['overallAppearance', 'appearanceForms', 'currentForm', 'currentFormUnknown']) assert.ok(!(key in bare), key);
    const own = dossier(tessaly({ currentForm: '' }));
    assert.ok(!('currentForm' in own));
    const unknown = dossier(tessaly({ currentForm: '', currentFormUnknown: true }));
    assert.equal(unknown.currentFormUnknown, true);
    assert.ok(!('currentForm' in unknown));
});

test('a legacy record is read through the appearance model: its everyday form is their own body, not a form', () => {
    const sent = dossier({ id: 'mara', name: 'Mara', appearanceModelVersion: 1, currentForm: 'Human', overallAppearance: 'Silver pendant.',
        appearanceForms: [{ name: 'Human', appearance: 'Dark brown hair, amber eyes, ordinary human ears; blue wool coat.' }, { name: 'Raven', appearance: 'Black feathers, beak and wings.' }] });
    assert.ok(!('currentForm' in sent));
    assert.deepEqual(sent.appearanceForms.map(form => [form.name, form.body]), [['Raven', 'own']]);
    assert.match(sent.overallAppearance, /Dark brown hair/);
});

test('long texts are capped', () => {
    const long = `${'A very long scale pattern runs along the back. '.repeat(40)}End.`;
    const sent = dossier({ id: 'tessaly', name: 'Tessaly', overallAppearance: long, appearanceModelVersion: 2, appearanceForms: [{ name: 'human child', appearance: long, body: 'own' }] });
    assert.ok(sent.overallAppearance.length <= 900);
    assert.ok(sent.appearanceForms[0].appearance.length <= 900);
});

for (const state of ['change', 'refine']) {
    test(`a stated growth (${state}) updates their own body and leaves the form they are in`, () => {
        const { after, refused } = merge(tessaly(), growth(state));
        assert.equal(after.overallAppearance, GROWN);
        assert.deepEqual(after.appearanceForms, [{ name: 'human child', appearance: CHILD, body: 'own' }]);
        assert.equal(after.currentForm, 'human child');
        assert.equal(after.appearance, CHILD);
        assert.deepEqual(refused, []);
    });
}

test('growth that names no size trait still drops the build they outgrew', () => {
    const npc = tessaly({ overallAppearance: 'Forearm-long scaled serpent, slender, with moss-green scales and amber eyes.' });
    const grown = 'Scaled serpent three forearms long, with moss-green scales and amber eyes.';
    const { after } = merge(npc, { overallAppearance: grown, overallAppearanceState: 'change', overallAppearanceReason: REASON });
    assert.equal(after.overallAppearance, grown);
});

test('growth does not carry a colour swap with it', () => {
    const swapped = GROWN.replace('moss-green scales', 'crimson scales');
    const story = STORY.replace('moss-green scales', 'crimson scales');
    const { after, refused } = merge(tessaly(), growth('change', { overallAppearance: swapped }), { story });
    assert.equal(after.overallAppearance, BEAST);
    assert.equal(refused.length, 1);
});

test('a size trait still holds without a stated growth of this person', () => {
    const stories = {
        'someone else grew': STORY.replace('Tessaly has grown', 'Tessaly watched as Orin has grown'),
        'a doubt': STORY.replace('Tessaly has grown', 'If Tessaly has grown'),
        'another sense of grown': '[m1] Tessaly has grown fond of the broad, muscular ferryman, his build and the moss-green scales and amber eyes of the three forearms long serpent.',
    };
    for (const [label, story] of Object.entries(stories)) assert.equal(merge(tessaly(), growth('change'), { story }).after.overallAppearance, BEAST, label);
    assert.equal(merge(tessaly(), growth('change', { overallAppearanceReason: 'a broad muscular build' })).after.overallAppearance, BEAST, 'the reason names no growth');
});

test('a journaled catch-up or backfill answer merged again reads as before: only the reader\'s own Refresh takes a stated growth over a size word', () => {
    const { after, refused } = merge(tessaly(), growth('change'), { manual: false });
    assert.equal(after.overallAppearance, BEAST);
    assert.equal(refused.length, 1);
});
