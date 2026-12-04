import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { applyAppearanceUpdate, normalizeAppearanceModel, resolveNpcAppearance, currentPresentationText } from '../../modules/people/appearance/appearance.js';
import { buildInjection, buildNpcPortraitPrompts } from '../../modules/people/core/core.js';

// NPC State looks in the pack's structure (owner, 3 Dec): Look is the person's own body, Wears their clothes, and a form is either only what it changes on
// that body ('same': a tail) or a different body in full ('own': a dragon). A dossier written before forms had a body reads every form as 'own', except one
// named for their everyday self (Human, Base, Normal, Default, True form …; never their kind's word), which folds into Look and Wears at read.
const BODY = 'Tall, rangy girl with hip-length river-azure hair and gold-slit pupils';
const TAIL = 'A six-foot tail of azure scale coils from the base of her spine';
const DRAGON = 'Five-foot coiling azure serpentine dragon with scales gleaming hard as river-slate.';
const ys = extra => ({ id: 'npc_ys', name: 'Ys', species: 'Azure dragon', overallAppearance: BODY, appearance: 'a grey hooded shawl', appearanceModelVersion: 2, ...extra });

test('a form without a body, written before this change, reads as own: the form alone is shown', () => {
    const npc = ys({ species: 'human', currentForm: 'Azure Dragon', appearance: DRAGON, appearanceForms: [{ name: 'Azure Dragon', appearance: DRAGON }] });
    assert.deepEqual(normalizeAppearanceModel(npc).appearanceForms, [{ name: 'Azure Dragon', appearance: DRAGON, body: 'own' }]);
    assert.equal(resolveNpcAppearance(npc), DRAGON);
    assert.equal(currentPresentationText(npc), '');
});

test('a form on their own body is the Look, the change and what they wear; resolving the stored text again changes nothing', () => {
    const npc = ys({ currentForm: 'Ephemeral-tail', appearanceForms: [{ name: 'Ephemeral-tail', appearance: TAIL, body: 'same' }, { name: 'Azure Dragon', appearance: DRAGON, body: 'own' }] });
    const shown = resolveNpcAppearance(npc);
    assert.equal(shown, `${BODY}; ${TAIL}; a grey hooded shawl`);
    assert.equal(currentPresentationText(npc), 'a grey hooded shawl', 'the editor\'s Wears');
    const stored = { ...npc, appearance: shown };
    assert.equal(resolveNpcAppearance(stored), shown);
    assert.equal(currentPresentationText(stored), 'a grey hooded shawl');
    assert.equal(resolveNpcAppearance({ ...npc, currentForm: 'Azure Dragon', appearance: DRAGON }), DRAGON, 'own: the form alone');
});

test('a current Human form folds into Look and Wears: its body words become the Look, the rest the Wears, and no form is current', () => {
    const human = 'Stunning young woman of about eighteen with hip-length river-azure hair, in a tight silver-badger pelt cloak over buckskin wraps.';
    const npc = ys({ overallAppearance: 'Small thirteen-year-old girl', appearance: human, currentForm: 'Human', appearanceForms: [{ name: 'Human', appearance: human }, { name: 'Azure Dragon', appearance: DRAGON }] });
    const model = normalizeAppearanceModel(npc);
    assert.equal(model.currentForm, '');
    assert.deepEqual(model.appearanceForms.map(form => [form.name, form.body]), [['Azure Dragon', 'own']]);
    assert.equal(model.overallAppearance, 'Stunning young woman of about eighteen with hip-length river-azure hair');
    assert.equal(model.appearance, 'in a tight silver-badger pelt cloak over buckskin wraps.');
    assert.equal(resolveNpcAppearance(npc), 'Stunning young woman of about eighteen with hip-length river-azure hair; in a tight silver-badger pelt cloak over buckskin wraps.');
    assert.deepEqual(normalizeAppearanceModel(model), model, 'folding is done once; the folded record reads the same');
});

test('the everyday-self names fold (Base, Normal, Default, True form …); a form the person is not in only fills an empty Look', () => {
    for (const name of ['Base', 'normal form', 'Default', 'True form', 'Usual self']) {
        const model = normalizeAppearanceModel(ys({ appearanceForms: [{ name, appearance: 'Black hair, grey eyes; a red coat' }, { name: 'Fox', appearance: 'A red fox' }] }));
        assert.deepEqual(model.appearanceForms.map(form => form.name), ['Fox'], name);
        assert.equal(model.overallAppearance, BODY, `${name}: a Look already written stays`);
    }
    const empty = normalizeAppearanceModel(ys({ overallAppearance: '', appearance: '', appearanceForms: [{ name: 'Human', appearance: 'Black hair, grey eyes; a red coat' }] }));
    assert.equal(empty.overallAppearance, 'Black hair, grey eyes');
    assert.equal(empty.appearance, '', 'not in it: their Wears are not taken from it');
});

test('a form with a body is never folded, whatever its name; a current form naming their own self that no form lists is no form', () => {
    const kept = normalizeAppearanceModel(ys({ currentForm: 'Human', appearanceForms: [{ name: 'Human', appearance: 'Human guise', body: 'own' }] }));
    assert.equal(kept.currentForm, 'Human');
    assert.deepEqual(kept.appearanceForms, [{ name: 'Human', appearance: 'Human guise', body: 'own' }]);
    assert.equal(normalizeAppearanceModel(ys({ currentForm: 'Human' })).currentForm, '');
    assert.equal(normalizeAppearanceModel(ys({ currentForm: 'Serpent' })).currentForm, 'Serpent', 'a form the story named but never described stays');
});

test('a version-1 record pads only its own forms with the shared body; a same-body change stays a change', () => {
    const model = normalizeAppearanceModel(ys({ appearanceModelVersion: 1, appearanceForms: [{ name: 'Tail', appearance: TAIL, body: 'same' }, { name: 'Cloaked', appearance: 'Wearing a grey cloak' }] }));
    assert.equal(model.appearanceForms[0].appearance, TAIL);
    assert.match(model.appearanceForms[1].appearance, /river-azure hair.*grey cloak/);
});

test('the narrator and the portrait are shown the same look; a same-body form keeps their kind in the portrait', () => {
    const npc = ys({ present: true, currentForm: 'Ephemeral-tail', appearanceForms: [{ name: 'Ephemeral-tail', appearance: TAIL, body: 'same' }] });
    const shown = resolveNpcAppearance(npc);
    assert.ok(buildInjection([npc], 'Ys waits.', 1, 3).includes(shown));
    assert.match(buildNpcPortraitPrompts(npc).positive, /dragon/i, 'her kind stays for a tail');
    const human = ys({ present: true, appearance: 'Black hair, grey eyes; a red coat', currentForm: 'Human', appearanceForms: [{ name: 'Human', appearance: 'Black hair, grey eyes; a red coat' }] });
    const injected = buildInjection([human], 'Ys waits.', 1, 3, undefined, 1800, null, { sceneDeferred: true });
    assert.doesNotMatch(injected, /FORM ANATOMY/, 'a folded Human form is no form for the narrator either');
});

test('replay equals live for a person in a same-body form whose line writes other fields', async () => {
    const npc = { ...ys({ currentForm: 'Ephemeral-tail', appearanceForms: [{ name: 'Ephemeral-tail', appearance: TAIL, body: 'same' }] }), aliases: [], present: true, memories: [], memoryStamps: {}, relationship: { trust: 0, affection: 0, desire: 0, tension: 0 }, fieldChangeMessages: {} };
    const s = await suite({ lines: true, records: { ...dossiers(), npc_ys: npc } });
    await s.say(['~ npc Ys | goal: find her sister']);
    const now = s.host.head().domains.people.npcs.npc_ys;
    assert.equal(resolveNpcAppearance(now), `${BODY}; ${TAIL}; a grey hooded shawl`);
    const live = JSON.stringify(s.host.head().domains.people);
    s.host.store.rebuild();
    assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live');
});

test('a form named for their kind is a real form: never folded, in it or out of it, and a scan adding it with select keeps it', () => {
    const plain = { name: 'Azure Dragon', appearance: DRAGON };
    for (const currentForm of ['', 'Azure Dragon']) {
        const model = normalizeAppearanceModel(ys({ currentForm, appearanceForms: [plain] }));
        assert.deepEqual(model.appearanceForms, [{ ...plain, body: 'own' }], `current: "${currentForm}"`);
        assert.equal(model.currentForm, currentForm);
        assert.equal(model.overallAppearance, BODY, 'the dragon is not the Look');
        assert.equal(model.appearance, 'a grey hooded shawl', 'nor what she wears');
    }
    assert.equal(resolveNpcAppearance(ys({ currentForm: 'Azure Dragon', appearanceForms: [plain] })), DRAGON);
    const scanned = applyAppearanceUpdate(normalizeAppearanceModel(ys({})), { appearanceForms: [plain], currentForm: 'Azure Dragon', currentFormState: 'select' });
    assert.equal(scanned.currentForm, 'Azure Dragon');
    assert.deepEqual(scanned.appearanceForms.map(form => [form.name, form.body]), [['Azure Dragon', 'own']]);
    assert.equal(normalizeAppearanceModel({ ...ys({}), ...scanned }).currentForm, 'Azure Dragon', 'read back, still the form');
});
