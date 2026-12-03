import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAppearanceUpdate, normalizeAppearanceModel, resolveNpcAppearance } from '../../modules/people/appearance/appearance.js';
import { mergeScanResult, normalizeNpcRecord } from '../../modules/people/core/core.js';

// A scan's look update for a person with forms that have a body (owner, 3 Dec): a 'same' form is only its change, never padded with the shared body nor
// given body traits it left out; what arrives as `appearance` while they are in it is what they wear. 'own' forms keep their old handling.
const BODY = 'Tall, rangy girl with hip-length river-azure hair and gold-slit pupils';
const TAIL = 'A six-foot tail of azure scale coils from the base of her spine';
const DRAGON = 'Five-foot coiling azure serpentine dragon with silver eyes and scales gleaming hard as river-slate.';
const ys = extra => normalizeAppearanceModel({ name: 'Ys', overallAppearance: BODY, appearance: 'a grey hooded shawl', appearanceModelVersion: 2,
    appearanceForms: [{ name: 'Ephemeral-tail', appearance: TAIL, body: 'same' }, { name: 'Azure Dragon', appearance: DRAGON, body: 'own' }], ...extra });
const formOf = (model, name) => model.appearanceForms.find(form => form.name === name);

test('a new same-body form is stored as its change alone, never padded with the shared body', () => {
    const next = applyAppearanceUpdate(ys({ appearanceForms: [] }), { overallAppearance: BODY, appearanceForms: [{ name: 'Wings', appearance: 'Wearing a pair of folded azure wings', body: 'same' }] });
    assert.deepEqual(formOf(next, 'Wings'), { name: 'Wings', appearance: 'Wearing a pair of folded azure wings', body: 'same' });
    const own = applyAppearanceUpdate(ys({ appearanceForms: [] }), { overallAppearance: BODY, appearanceForms: [{ name: 'Cloaked', appearance: 'Wearing a grey cloak' }] });
    assert.equal(formOf(own, 'Cloaked').appearance, `${BODY}; Wearing a grey cloak`, 'a form without a body keeps today\'s handling');
    assert.equal(formOf(own, 'Cloaked').body, 'own');
});

test('a same-body form\'s update carries no body trait into it; an own form still keeps the traits it left out', () => {
    const event = 'Her tail grew longer and paler overnight: a seven-foot tail of pale azure scale coils from the base of her spine.';
    const tail = applyAppearanceUpdate(ys(), { appearanceForms: [{ name: 'Ephemeral-tail', appearance: 'A seven-foot tail of pale azure scale coils from the base of her spine', state: 'change', reason: 'Her tail grew longer and paler overnight.' }] }, { context: event });
    assert.equal(formOf(tail, 'Ephemeral-tail').appearance, 'A seven-foot tail of pale azure scale coils from the base of her spine');
    const dragonEvent = 'The dragon grew overnight: a ten-foot coiling azure serpentine dragon.';
    const dragon = applyAppearanceUpdate(ys(), { appearanceForms: [{ name: 'Azure Dragon', appearance: 'Ten-foot coiling azure serpentine dragon', state: 'change', reason: 'The dragon grew overnight.' }] }, { context: dragonEvent });
    assert.match(formOf(dragon, 'Azure Dragon').appearance, /Ten-foot.*silver eyes|silver eyes.*Ten-foot/, 'own: omitted traits are carried as before');
});

test('in a same-body form an incoming appearance is what they wear; the Look and the change stay', () => {
    const record = ys({ currentForm: 'Ephemeral-tail' });
    const next = applyAppearanceUpdate(record, { appearance: 'a tight silver-badger pelt cloak', appearanceState: 'change', appearanceReason: 'She changed her cloak.' });
    assert.equal(formOf(next, 'Ephemeral-tail').appearance, TAIL);
    assert.equal(next.overallAppearance, BODY);
    assert.equal(next.appearance, `${BODY}; ${TAIL}; a tight silver-badger pelt cloak`);
    assert.equal(resolveNpcAppearance(next), next.appearance, 'stored and shown agree');
});

test('switching forms: into a same-body form keeps what they wore, into an own form clears it, and "" with select is their own self again', () => {
    const tail = applyAppearanceUpdate(ys(), { currentForm: 'Ephemeral-tail', currentFormState: 'select' });
    assert.equal(tail.currentForm, 'Ephemeral-tail');
    assert.equal(resolveNpcAppearance(tail), `${BODY}; ${TAIL}; a grey hooded shawl`);
    const dragon = applyAppearanceUpdate(tail, { currentForm: 'Azure Dragon', currentFormState: 'select' });
    assert.equal(resolveNpcAppearance(dragon), DRAGON);
    const back = applyAppearanceUpdate(tail, { currentForm: '', currentFormState: 'select' });
    assert.equal(back.currentForm, '');
    assert.equal(resolveNpcAppearance(back), `${BODY}; a grey hooded shawl`, 'out of the tail, still in the shawl');
    const human = applyAppearanceUpdate(dragon, { currentForm: 'Human', currentFormState: 'select' });
    assert.equal(human.currentForm, '', 'their everyday self named as a form is their own self');
    assert.equal(resolveNpcAppearance(human), BODY);
    const kept = applyAppearanceUpdate(tail, { currentForm: '', currentFormState: 'keep' });
    assert.equal(kept.currentForm, 'Ephemeral-tail', 'only "select" moves');
});

test('a Human form a scan still sends without a body folds into the Look; the age carry passes over same-body forms', () => {
    const blank = ys({ overallAppearance: '', appearance: '', appearanceForms: [] });
    const folded = applyAppearanceUpdate(blank, { appearanceForms: [{ name: 'Human', appearance: 'Black hair, grey eyes; a red coat' }] });
    assert.deepEqual(folded.appearanceForms, []);
    assert.equal(folded.overallAppearance, 'Black hair, grey eyes');
    const event = 'Five years pass; she is eighteen now.';
    const aged = ys({ currentForm: 'Azure Dragon', appearanceForms: [{ name: 'Azure Dragon', appearance: 'A thirteen-year-old azure dragon', body: 'own' }, { name: 'Tail', appearance: 'A thirteen-year-old girl\'s tail', body: 'same' }, { name: 'Glamour', appearance: 'A thirteen-year-old girl in silk', body: 'own' }] });
    const next = applyAppearanceUpdate(aged, { appearanceForms: [{ name: 'Azure Dragon', appearance: 'An eighteen-year-old azure dragon', state: 'change', reason: event }] }, { context: `${event} An eighteen-year-old azure dragon.` });
    assert.equal(formOf(next, 'Tail').appearance, 'A thirteen-year-old girl\'s tail');
    assert.equal(formOf(next, 'Glamour').appearance, 'A eighteen-year-old girl in silk', 'an own form still follows her age');
});

test('a scan that meets a new person with a same-body form seeds it unpadded; the same scan merged twice gives the same record', () => {
    const scan = () => mergeScanResult({ npcs: [], turn: 1 }, { npcs: [{
        id: 'npc_mira', name: 'Mira', identityKind: 'proper_name', dossierSignal: 'meaningful', dossierReason: 'Named.', directInteraction: true, present: true,
        overallAppearance: 'Short woman with copper hair', appearance: 'Wearing a green coat',
        appearanceForms: [{ name: 'Fox ears', appearance: 'Wearing fox ears of copper fur', body: 'same' }], currentForm: 'Fox ears', currentFormState: 'select',
    }] }, { turn: 1, admissionMode: 'balanced', developmentContext: 'Mira, a short woman with copper hair wearing a green coat, flicks her copper fox ears.' });
    const npc = scan().state.npcs.find(item => item.name === 'Mira');
    assert.deepEqual(npc.appearanceForms, [{ name: 'Fox ears', appearance: 'Wearing fox ears of copper fur', body: 'same' }]);
    const looks = record => JSON.stringify(['appearance', 'overallAppearance', 'appearanceForms', 'currentForm'].map(key => normalizeNpcRecord(record)[key]));
    assert.equal(looks(npc), looks(scan().state.npcs.find(item => item.name === 'Mira')), 'deterministic: a replay merges the same');
});
