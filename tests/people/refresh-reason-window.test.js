// The reader's own Refresh (merge option reasonFromWindow): a look `change` answered without its reason lands when the story window gives the new
// look, and every other check stays. Without the option (an automatic Refresh, which replays) it is refused as before. Made-up people.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeScanResult, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { reasonLooksFromWindow } from '../../modules/people/appearance/appearance-window-reason.js';
import { EEL, GROWN_EEL, EEL_STORY, HATCHLING, FALCON, FALCON_STORY } from './refresh-reason-window.helpers.js';

const CHILD = 'A small child with black hair and amber eyes.';
const person = (extra = {}) => normalizeNpcRecord({ id: 'orrin', name: 'Orrin', overallAppearance: EEL, appearanceModelVersion: 2,
    appearanceForms: [{ name: 'human child', appearance: CHILD, body: 'own' }], currentForm: 'human child', appearance: CHILD, ...extra });
function merge(npc, parsed, story, options = { reasonFromWindow: true }) {
    const given = structuredClone(parsed);
    const result = mergeScanResult({ npcs: [npc], candidates: [], dismissed: [], socialGraph: { version: 1, edges: [], unresolved: [] }, turn: 4 }, parsed,
        { allowTargetedDurableSeed: true, developmentContext: story, preservePresence: true, skipRelationshipUpdate: true, turn: 4, sourceMessageId: 2, ...options });
    assert.deepEqual(parsed, given, 'the answer itself is not rewritten');
    return result.state.npcs.find(item => item.id === npc.id);
}
// The two answer shapes: a profile update with no reason, beside an empty npcs list and evidence for another field, or alone.
const grownEel = (extra = {}) => ({ npcs: [], profileUpdates: [{ id: 'orrin', name: 'Orrin', evidence: { mannerisms: ['[m2] coils by the fire'] },
    overallAppearance: GROWN_EEL, overallAppearanceState: 'change', mannerisms: ['coils by the fire'], mannerismState: 'refine', developmentScale: 'gradual', ...extra }] });
const grownFalcon = () => ({ profileUpdates: [{ id: 'orrin', name: 'Orrin', overallAppearance: FALCON, overallAppearanceState: 'change' }] });
// (the build word the new body leaves out is kept in front, as for a quoted reason)
const LANDED_EEL = `slender build; ${GROWN_EEL}`;

test('a grown body without a reason lands on a manual Refresh and leaves the form they are in', () => {
    const after = merge(person(), grownEel(), EEL_STORY);
    assert.equal(after.overallAppearance, LANDED_EEL);
    assert.equal(after.appearance, CHILD);
    assert.deepEqual(after.appearanceForms, [{ name: 'human child', appearance: CHILD, body: 'own' }]);
    assert.equal(merge(person({ overallAppearance: HATCHLING }), grownFalcon(), FALCON_STORY).overallAppearance, FALCON);
});

test('the same answers are refused without the option, as an automatic Refresh merges them', () => {
    assert.equal(merge(person(), grownEel(), EEL_STORY, {}).overallAppearance, EEL);
    assert.equal(merge(person({ overallAppearance: HATCHLING }), grownFalcon(), FALCON_STORY, {}).overallAppearance, HATCHLING);
});

test('a new body that borrows only a couple of the window\'s words is refused: most of what it adds must be the window\'s', () => {
    const borrowed = grownEel({ overallAppearance: 'Orrin the eel-god, a colossal obsidian sea-dragon with six wings and a fire crown' });
    assert.equal(merge(person(), borrowed, EEL_STORY).overallAppearance, EEL);
    const padded = grownEel({ overallAppearance: 'The colossal obsidian eel now coils by the fire, thick as the oar-shaft, with the six wings of a storm' });
    assert.equal(merge(person(), padded, EEL_STORY).overallAppearance, EEL, 'common words count for nothing');
});

test('a new body the window does not tell is refused', () => {
    const invented = grownEel({ overallAppearance: 'Towering granite colossus crowned in antlers' });
    assert.equal(merge(person(), invented, EEL_STORY).overallAppearance, EEL);
});

test('a colour swap the window does not state is refused', () => {
    const swapped = grownEel({ overallAppearance: GROWN_EEL.replace('moss-green', 'scarlet') });
    assert.equal(merge(person(), swapped, EEL_STORY).overallAppearance, EEL);
});

test('the evidence for the field is the reason, and one the window does not hold refuses the change', () => {
    const quoted = grownEel({ evidence: { overallAppearance: ['[m2] "thick as an oar-shaft"'] } });
    assert.equal(merge(person(), quoted, EEL_STORY).overallAppearance, LANDED_EEL);
    const unheld = grownEel({ evidence: { overallAppearance: ['[m2] "swallowed a cursed pearl"'] } });
    assert.equal(merge(person(), unheld, EEL_STORY).overallAppearance, EEL);
});

test('a given reason is used as it is, and a locked appearance never changes', () => {
    assert.equal(merge(person(), grownEel({ overallAppearanceReason: 'swallowed a cursed pearl' }), EEL_STORY).overallAppearance, EEL);
    assert.equal(merge(person({ manualProfileFields: ['appearance'] }), grownEel(), EEL_STORY).overallAppearance, EEL);
});

test('the current look and a named form changed without a reason follow the same rule', () => {
    const story = '[m2] Orrin has thrown off the cloak and stands in a patched crimson ferry coat. As a child they now have cropped white hair.';
    const COAT = 'A patched crimson ferry coat.';
    const plain = () => normalizeNpcRecord({ id: 'orrin', name: 'Orrin', appearance: 'A grey wool cloak.', appearanceModelVersion: 2 });
    const worn = { npcs: [{ id: 'orrin', name: 'Orrin', appearance: COAT, appearanceState: 'change' }] };
    assert.equal(merge(plain(), worn, story).appearance, COAT);
    assert.equal(merge(plain(), worn, story, {}).appearance, 'A grey wool cloak.');
    const CROPPED = 'A small child with cropped white hair and amber eyes.';
    const formed = { npcs: [], profileUpdates: [{ id: 'orrin', name: 'Orrin', appearanceForms: [{ name: 'human child', appearance: CROPPED, state: 'change' }] }] };
    const told = `${story} The black hair is gone: Orrin's hair has turned white, cropped short.`;
    assert.equal(merge(person(), formed, told, {}).appearanceForms[0].appearance, CHILD);
    // (black to white is a trait swap: it needs the story event, which the new text standing in for a reason cannot name)
    assert.equal(merge(person(), formed, told).appearanceForms[0].appearance, CHILD);
    const SCARFED = 'A small child with black hair and amber eyes in a patched crimson ferry coat.';
    const coated = { npcs: [], profileUpdates: [{ id: 'orrin', name: 'Orrin', appearanceForms: [{ name: 'human child', appearance: SCARFED, state: 'change' }] }] };
    assert.equal(merge(person(), coated, story).appearanceForms[0].appearance, SCARFED);
    assert.equal(merge(person(), coated, story, {}).appearanceForms[0].appearance, CHILD);
});

test('with no window nothing is given a reason', () => {
    const parsed = grownEel();
    assert.equal(reasonLooksFromWindow(parsed, ''), parsed);
});
