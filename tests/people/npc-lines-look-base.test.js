import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { resolveNpcAppearance } from '../../modules/people/core/core.js';
import { labelFields } from '../../modules/people/meters/npc-lines-parts/live-fields.js';

// `~ npc Ys | look: …` under the rule mark `lookBase` (owner, 3 Dec: looks in the pack's structure): for a person in no form or in a form on their own
// body ('same': a tail) the line is their Look and Wears, the form's change staying as it is; in a different body's form ('own': a dragon) it is that
// form's look. A reply without the mark reads as before. Replay equals live.
const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const TAIL = 'A six-foot tail of azure scale coils from the base of her spine';
const DRAGON = 'Five-foot coiling azure serpentine dragon with scales gleaming hard as river-slate.';
const ys = extra => ({ id: 'npc_ys', name: 'Ys', aliases: [], present: true, overallAppearance: 'Small thirteen-year-old girl, hip-length river-azure hair', appearance: 'a russet wool tunic', appearanceModelVersion: 2,
    appearanceForms: [{ name: 'Ephemeral-tail', appearance: TAIL, body: 'same' }, { name: 'Azure Dragon', appearance: DRAGON, body: 'own' }], memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const LOOK = 'Tall young woman of about eighteen with hip-length river-azure hair, wearing a tight silver-badger pelt cloak.';
const her = s => s.host.head().domains.people.npcs.npc_ys;
const same = s => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live'); };
const say = async (extra, line = `~ npc Ys | look: ${LOOK}`) => { const s = await suite({ lines: true, records: { ...dossiers(), npc_ys: ys(extra) } }); await s.say([line]); return s; };

test('in a same-body form the line is her Look and Wears; the tail stays the tail and she stays in it', async () => {
    const s = await say({ currentForm: 'Ephemeral-tail' }, `~ npc Ys | look: ${LOOK} ${TAIL}.`);
    const now = her(s);
    assert.equal(now.currentForm, 'Ephemeral-tail');
    assert.equal(now.overallAppearance, 'Tall young woman of about eighteen with hip-length river-azure hair');
    assert.deepEqual(now.appearanceForms.map(form => form.appearance), [TAIL, DRAGON]);
    assert.equal(resolveNpcAppearance(now), `Tall young woman of about eighteen with hip-length river-azure hair; ${TAIL}; wearing a tight silver-badger pelt cloak.`);
    same(s);
});

test('in no form the line is her Look and Wears, as lookWhole', async () => {
    const s = await say({});
    assert.equal(her(s).overallAppearance, 'Tall young woman of about eighteen with hip-length river-azure hair');
    assert.equal(resolveNpcAppearance(her(s)), 'Tall young woman of about eighteen with hip-length river-azure hair; wearing a tight silver-badger pelt cloak.');
    same(s);
});

test('in a different body\'s form the line is that form\'s look; her Look stays', async () => {
    const s = await say({ currentForm: 'Azure Dragon', appearance: DRAGON }, '~ npc Ys | look: Seven-foot coiling azure serpentine dragon, scales gleaming.');
    const now = her(s);
    assert.equal(now.appearanceForms[1].appearance, 'Seven-foot coiling azure serpentine dragon, scales gleaming.');
    assert.equal(now.overallAppearance, 'Small thirteen-year-old girl, hip-length river-azure hair');
    assert.equal(resolveNpcAppearance(now), 'Seven-foot coiling azure serpentine dragon, scales gleaming.');
    same(s);
});

test('an old dossier in its Human form: the line is her Look and Wears, and the Human form is gone', async () => {
    const human = 'Small thirteen-year-old girl, hip-length river-azure hair, russet wool tunic';
    const s = await say({ currentForm: 'Human', appearance: human, appearanceForms: [{ name: 'Human', appearance: human }, { name: 'Azure Dragon', appearance: DRAGON }] });
    const now = her(s);
    assert.equal(Object.hasOwn(now, 'currentForm'), false);
    assert.equal(resolveNpcAppearance(now), 'Tall young woman of about eighteen with hip-length river-azure hair; wearing a tight silver-badger pelt cloak.');
    same(s);
});

// A reply without the mark (an older reply): the fields its look line sends are exactly those of before, with or without the mark beside the others.
const sent = (rules, dossier) => {
    const calls = [];
    const ctx = { carrier: { rules }, query: () => [], draft: () => ({ npcs: { npc_ys: {} } }), read: () => ({ npcs: { npc_ys: dossier } }), call: (name, payload) => calls.push(payload.fields), rev: 1 };
    const out = { summary: 'Ys: nothing moved.', data: { key: 'npc_ys', name: 'Ys', problems: [] } };
    labelFields(ctx, out, { look: LOOK }, { at: 1, reply: null, clockMinutes: () => null, timeMinutes: () => null, clockDay: () => null, startDate: () => '', moodOn: false, note: () => {} });
    return calls[0];
};

test('without lookBase a look line writes what it wrote before', () => {
    const old = ['lookWhole', 'lookWear', 'lookForm'];
    assert.deepEqual(sent(old, ys({ currentForm: 'Ephemeral-tail' })), { appearance: LOOK, formLook: LOOK }, 'a named form takes the line, as lookForm');
    const cut = LOOK.replace(', wearing', ',; wearing');
    assert.deepEqual(sent(old, ys({})), { appearance: cut, overallAppearance: '' }, 'forms listed, none current: lookWhole cannot split, as before');
    assert.deepEqual(sent(old, ys({ appearanceForms: [] })), { appearance: 'Tall young woman of about eighteen with hip-length river-azure hair; wearing a tight silver-badger pelt cloak.', overallAppearance: 'Tall young woman of about eighteen with hip-length river-azure hair' });
    assert.equal(sent([], ys({})).appearance, LOOK, 'no marks: the look as written');
    assert.deepEqual(Object.keys(sent([...old, 'lookBase'], ys({ currentForm: 'Ephemeral-tail' }))).sort(), ['appearance', 'overallAppearance']);
});

test('an older reply (lookForm, no lookBase) never writes the look line into a same-body form\'s change; replay equals live', async () => {
    const s = await suite({ lines: true, records: { ...dossiers(), npc_ys: ys({ currentForm: 'Ephemeral-tail' }) } });
    const { setRuleMarks } = s.host.store;
    s.host.store.setRuleMarks = (index, names) => { if (names.includes('lookBase')) names.splice(names.indexOf('lookBase'), 1); return setRuleMarks(index, names); };
    await s.say([`~ npc Ys | look: ${LOOK}`]);
    s.host.store.setRuleMarks = setRuleMarks;
    assert.deepEqual(her(s).appearanceForms.map(form => form.appearance), [TAIL, DRAGON], 'the tail stays only the tail');
    assert.equal(her(s).currentForm, 'Ephemeral-tail');
    same(s);
});
