import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAppearanceUpdate, normalizeAppearanceModel } from '../../modules/people/appearance/appearance.js';

// A Refresh that names their own body as a new form (owner, 4 Dec: Ys got a "Human child" form that was her own Look word for word, and was put in it):
// a new form whose look is their own Look, or a "Human <person word>" form while their own Look is a person, is no form; a current form naming it is their
// own body. A real other body is still a form.
const GIRL = 'Slender ten-year-old human girl with waist-length azure hair and gold-ringed blue eyes';
const DRAGON = 'Five-foot floating azure serpentine dragon with four five-toed claws';
const mira = extra => normalizeAppearanceModel({ name: 'Mira', overallAppearance: GIRL, appearance: '', appearanceModelVersion: 2, appearanceForms: [], ...extra });

test('a new form that is their own Look word for word is not stored, and naming it as the current form leaves them in their own body', () => {
    const next = applyAppearanceUpdate(mira(), { overallAppearance: GIRL, appearanceForms: [{ name: 'Human child', appearance: GIRL, body: 'own' }], currentForm: 'Human child', currentFormState: 'select' });
    assert.deepEqual(next.appearanceForms, []);
    assert.equal(next.currentForm, '');
});

test('"Human girl" while their own Look is a girl is their own body; a dragon form beside it is kept', () => {
    const next = applyAppearanceUpdate(mira(), { appearanceForms: [{ name: 'Human girl', appearance: 'A slight girl with azure hair', body: 'own' }, { name: 'Azure Dragon', appearance: DRAGON, body: 'own' }] });
    assert.deepEqual(next.appearanceForms.map(form => form.name), ['Azure Dragon']);
});

test('a "Human child" form for someone whose own Look is a beast is a real form', () => {
    const next = applyAppearanceUpdate(mira({ overallAppearance: DRAGON }), { appearanceForms: [{ name: 'Human child', appearance: GIRL, body: 'own' }] });
    assert.deepEqual(next.appearanceForms.map(form => form.name), ['Human child']);
});

test('a form already stored under that name is updated as before', () => {
    const next = applyAppearanceUpdate(mira({ appearanceForms: [{ name: 'Human child', appearance: 'A small girl', body: 'own' }] }), { appearanceForms: [{ name: 'Human child', appearance: GIRL, body: 'own' }] });
    assert.deepEqual(next.appearanceForms.map(form => form.name), ['Human child']);
});
