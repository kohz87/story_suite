import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { resolveNpcAppearance } from '../../modules/people/core/core.js';
import { normalizeEntry } from '../../modules/people/dossier/cast-dossier.js';
import { TEMIWA_ENTRY, madeTemiwa } from './cast-dossier.helpers.js';

// A pack person's forms reach the dossier with their body (owner, 3 Dec): a row without one is a change on their own body ('same', the arsveil moon
// form), "own" a different body. Look stays overallAppearance and wears the appearance; a same-body form shows the look, the change and the wears.
const MOON = 'About 165 cm for two days: same face, wings grown to match, a lush figure, a brighter glow.';
const FORMS = [{ name: 'Moon form', look: MOON }, { name: 'Moth', look: 'A great frost moth with veined wings.', body: 'own' }, { name: 'Odd', look: 'A glow.', body: 'other' }];

test('the entry\'s forms become appearance forms with a body; a row without one, or with another word, is same', () => {
    assert.deepEqual(normalizeEntry({ ...TEMIWA_ENTRY, forms: FORMS }).forms, [{ name: 'Moon form', appearance: MOON, body: 'same' }, { name: 'Moth', appearance: 'A great frost moth with veined wings.', body: 'own' }, { name: 'Odd', appearance: 'A glow.', body: 'same' }]);
});

test('a pack person in a same-body form shows look, change and wears; never padded; an own form shows alone', () => {
    const made = madeTemiwa({ ...TEMIWA_ENTRY, forms: FORMS });
    assert.equal(made.overallAppearance, TEMIWA_ENTRY.look);
    assert.deepEqual(made.appearanceForms.map(form => [form.name, form.appearance, form.body]), [['Moon form', MOON, 'same'], ['Moth', 'A great frost moth with veined wings.', 'own'], ['Odd', 'A glow.', 'same']]);
    const moon = resolveNpcAppearance({ ...made, currentForm: 'Moon form' });
    assert.ok(moon.startsWith(TEMIWA_ENTRY.look.replace(/[\s.;,]+$/, '')), 'the look first');
    assert.ok(moon.includes(MOON.replace(/\.$/, '')) && moon.includes(TEMIWA_ENTRY.wears.replace(/\.$/, '')), 'then the change and the wears');
    assert.equal(resolveNpcAppearance({ ...made, currentForm: 'Moth' }), 'A great frost moth with veined wings.');
});

test('a look line for a pack person in a same-body form keeps the form and its change; replay equals live', async () => {
    const made = { ...madeTemiwa({ ...TEMIWA_ENTRY, forms: FORMS }), id: 'npc_temiwa_pack', name: 'Moon Temiwa', aliases: [], present: true, currentForm: 'Moon form', memories: [], memoryStamps: {}, fieldChangeMessages: {} };
    const s = await suite({ lines: true, records: { ...dossiers(), npc_temiwa_pack: made } });
    await s.say(['~ npc Moon Temiwa | goal: hide until the moon wanes']);
    const now = s.host.head().domains.people.npcs.npc_temiwa_pack;
    assert.equal(now.currentForm, 'Moon form');
    assert.equal(now.appearanceForms[0].appearance, MOON);
    const live = JSON.stringify(s.host.head().domains.people);
    s.host.store.rebuild();
    assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live');
});
