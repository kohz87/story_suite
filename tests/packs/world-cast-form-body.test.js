// A world cast entry's forms take an optional body (owner, 3 Dec: looks in the pack's structure): "same" is only what the form changes on the person's own
// body, "own" a different body in full; a row without one is "same" in NPC State (packs write forms as changes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkWorldCast } from '../../packs/validate/world-pack-parts/cast-world.js';
import { normalizeEntry } from '../../modules/people/dossier/cast-dossier.js';

const person = forms => ({ kind: 'companion', id: 'moonlily', name: 'Moonlily', look: 'Fairy woman, hand-sized.', wears: 'A tiny harness.', start: { place: 'p', goal: 'g' }, forms });
const check = record => { const warnings = []; return { kept: checkWorldCast([record], 'p', () => {}, (...w) => warnings.push(w), true), warnings }; };

test('forms rows keep an optional body of "same" or "own"; without one the row is as before', () => {
    const { kept, warnings } = check(person([{ name: 'Moon form', look: 'About 165 cm: same face, wings grown to match.' }, { name: 'Moth', look: 'A great frost moth.', body: 'own' }, { name: 'Glow', look: 'A brighter glow.', body: 'same' }]));
    assert.deepEqual(warnings, []);
    assert.deepEqual(kept[0].forms, [{ name: 'Moon form', look: 'About 165 cm: same face, wings grown to match.' }, { name: 'Moth', look: 'A great frost moth.', body: 'own' }, { name: 'Glow', look: 'A brighter glow.', body: 'same' }]);
    assert.deepEqual(normalizeEntry(kept[0]).forms.map(form => [form.name, form.body]), [['Moon form', 'same'], ['Moth', 'own'], ['Glow', 'same']]);
});

test('another body word refuses that person, naming the field; an unknown key is named too', () => {
    const bad = check(person([{ name: 'Moth', look: 'A moth.', body: 'other' }]));
    assert.equal(bad.kept.length, 0);
    assert.match(bad.warnings[0][1], /forms\[0\]\.body$/);
    assert.match(bad.warnings[0][2], /must be "same" \(only what the form changes on their own body\) or "own"/);
    const odd = check(person([{ name: 'Moth', look: 'A moth.', shape: 'x' }]));
    assert.match(odd.warnings[0][2], /"shape" is not a field here \(expected name, look, body, portrait\)/);
});
