// `~ npc Name | form: …` under the static rule mark `npcForm` (owner, 4 Dec): `form: X | look: …` stores the form and puts the person in it (their own
// Look untouched), `form: X` switches to a stored form, `form: own` takes them back to their own body; an unknown form with no look is a problem.
// A reply without the mark reads the label as before ("is not a meter"). Swipe, middle delete, Re-read, rebuild and a fresh load equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { createStore } from '../../core/store.js';
import { createCommandBus } from '../../core/commands.js';
import { resolveNpcAppearance } from '../../modules/people/core/core.js';
import { formBodyOf } from '../../modules/people/domain/form-write.js';

const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const OWN_LOOK = 'Small girl of about twelve with copper hair';
const WEARS = 'a grey wool smock';
const FOX = 'A sleek fox the size of a pony with ember-red fur.';
const mira = extra => ({ id: 'npc_mira', name: 'Mira', aliases: ['Little Ember'], present: true, gender: 'female', overallAppearance: OWN_LOOK, appearance: WEARS, appearanceModelVersion: 2,
    memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const her = s => s.host.head().domains.people.npcs.npc_mira;
const snap = s => JSON.stringify(s.host.head().domains);
const lastLine = s => s.host.store.receipts().map(item => item.receipt).filter(item => item.type === 'capture.npc').at(-1);
const told = s => lastLine(s)?.summary ?? '';
const quiet = async run => { const original = console.warn; console.warn = () => {}; try { return await run(); } finally { console.warn = original; } };
const same = (s, why) => { const live = snap(s); s.host.store.rebuild(); assert.equal(snap(s), live, why); };
// A second store over a copy of the chat, as a reload makes it.
const reloaded = s => {
    const r = s.host.registry;
    const validate = (state, names) => names.flatMap(name => { const fn = r.validator(name); const out = typeof fn === 'function' ? fn(state?.domains?.[name], state) : []; return Array.isArray(out) ? out.map(String) : []; });
    const store = createStore({ chat: () => structuredClone(s.host.ctx.chat), metadata: () => structuredClone(s.host.ctx.chatMetadata ?? {}), save: () => {}, validate, scratch: n => r.scratch(n), seed: n => r.deferredInitial(n), holders: n => r.holders(n) });
    createCommandBus({ store, registry: r, settings: id => s.host.sdk.settings(id) });
    store.ensureInitial(r.initialState());
    return store;
};
const sameReload = (s, why) => assert.equal(JSON.stringify(reloaded(s).head().domains), snap(s), why);
const begin = async (extra = {}) => suite({ lines: true, records: { ...dossiers(), npc_mira: mira(extra) } });

test('a form with a look is stored and she is in it; her own Look and Wears stay; stamped; rebuild and a fresh load equal live', async () => {
    const s = await begin();
    const at = await s.say([`~ npc Mira | form: Ember Fox | look: ${FOX}`]);
    const now = her(s);
    assert.deepEqual(now.appearanceForms, [{ name: 'Ember Fox', appearance: FOX, body: 'own' }]);
    assert.equal(now.currentForm, 'Ember Fox');
    assert.deepEqual([now.overallAppearance, now.appearance], [OWN_LOOK, WEARS], 'her own Look and Wears are not touched');
    assert.equal(resolveNpcAppearance(now), FOX);
    assert.equal(now.fieldChangeMessages.appearance, at, 'the look shown changed on this reply');
    assert.match(told(s), /Mira: form Ember Fox stored\./);
    same(s, 'rebuild == live');
    sameReload(s, 'a fresh load == live');
});

test('form: own takes her back; a look on that line is her own Look and Wears; the form stays stored', async () => {
    const s = await begin({ appearanceForms: [{ name: 'Ember Fox', appearance: FOX, body: 'own' }], currentForm: 'Ember Fox' });
    await s.say(['~ npc Mira | form: own']);
    assert.equal(Object.hasOwn(her(s), 'currentForm'), false);
    assert.match(told(s), /Mira: back in her own form\.$/);
    assert.equal(resolveNpcAppearance(her(s)), `${OWN_LOOK}; ${WEARS}`);
    await s.say(['~ npc Mira | form: Ember Fox']);
    assert.equal(her(s).currentForm, 'Ember Fox');
    assert.equal(told(s), 'Mira: in form Ember Fox.');
    await s.say(['~ npc Mira | form: self | look: Tall girl of about fourteen with copper hair, wearing a blue linen dress.']);
    const now = her(s);
    assert.equal(Object.hasOwn(now, 'currentForm'), false);
    assert.equal(now.overallAppearance, 'Tall girl of about fourteen with copper hair');
    assert.deepEqual(now.appearanceForms, [{ name: 'Ember Fox', appearance: FOX, body: 'own' }], 'the form is not touched by her own look');
    assert.equal(told(s), 'Mira: back in her own form, look stored.');
    same(s, 'rebuild == live');
});

test('their own name, another name, "own body" and an everyday name are their own body', async () => {
    for (const word of ['Mira', 'little ember', 'own body', 'her own body', 'Human', 'true form']) {
        const s = await begin({ appearanceForms: [{ name: 'Ember Fox', appearance: FOX, body: 'own' }], currentForm: 'Ember Fox' });
        await s.say([`~ npc Mira | form: ${word}`]);
        assert.equal(Object.hasOwn(her(s), 'currentForm'), false, word);
        assert.equal(her(s).appearanceForms.length, 1, `${word}: no form stored`);
    }
});

test('form: Human for someone whose stated species is not human is a form; a stored form named Human is that form', async () => {
    const s = await begin({ species: 'dragon', overallAppearance: 'A coiling amber dragon', appearance: '' });
    await s.say(['~ npc Mira | form: Human | look: A slight copper-haired girl of about twelve.']);
    assert.deepEqual(her(s).appearanceForms, [{ name: 'Human', appearance: 'A slight copper-haired girl of about twelve.', body: 'own' }]);
    assert.equal(her(s).currentForm, 'Human');
    assert.equal(her(s).overallAppearance, 'A coiling amber dragon');
    same(s, 'rebuild == live');
    const t = await begin({ species: 'azure dragon', overallAppearance: 'Slight girl of about ten with azure hair', appearance: '' });
    await t.say(['~ npc Mira | form: Human']);
    assert.deepEqual(her(t).appearanceForms ?? [], [], 'a dragon whose own Look is already the girl: Human is that Look, not a second form');
    assert.equal(her(t).currentForm ?? '', '');
});

test('an unknown form with no look is a problem and stores nothing; a form name matches without regard to case and updates that form', async () => {
    const s = await begin({ appearanceForms: [{ name: 'Ember Fox', appearance: FOX, body: 'own' }] });
    const before = JSON.stringify(her(s));
    await s.say(['~ npc Mira | form: Storm Hawk']);
    assert.match(told(s), /form: "Storm Hawk" is not one of Mira's forms; write \| look: with it to store it\./);
    assert.equal(JSON.stringify(her(s)), before, 'nothing stored');
    await s.say(['~ npc Mira | form: ember fox | look: A fox the size of a horse with ember-red fur.']);
    assert.deepEqual(her(s).appearanceForms, [{ name: 'Ember Fox', appearance: 'A fox the size of a horse with ember-red fur.', body: 'own' }]);
    assert.equal(her(s).currentForm, 'Ember Fox');
});

test('a part on her own body is a same-body form; the rule is by the form\'s name', async () => {
    assert.deepEqual(['Fox tail', 'Wings', 'Horns', 'Cat ears', 'Dragon eyes', 'Ember Fox', 'Storm Hawk', 'Winged Serpent', 'Horned Wolf'].map(formBodyOf), ['same', 'same', 'same', 'same', 'same', 'own', 'own', 'own', 'own']);
    const s = await begin();
    await s.say(['~ npc Mira | form: Fox tail | look: A bushy ember-red tail from the base of her spine.']);
    assert.deepEqual(her(s).appearanceForms, [{ name: 'Fox tail', appearance: 'A bushy ember-red tail from the base of her spine.', body: 'same' }]);
    assert.equal(resolveNpcAppearance(her(s)), `${OWN_LOOK}; A bushy ember-red tail from the base of her spine; ${WEARS}`);
});

test('at most 8 forms: a ninth is refused; a stored one may still change', async () => {
    const forms = Array.from({ length: 8 }, (_, n) => ({ name: `Shape ${n + 1}`, appearance: `A shape numbered ${n + 1}.`, body: 'own' }));
    const s = await begin({ appearanceForms: forms });
    await s.say([`~ npc Mira | form: Ember Fox | look: ${FOX}`]);
    assert.match(told(s), /form: "Ember Fox" not stored; Mira has 8 forms already\./);
    assert.equal(her(s).appearanceForms.length, 8);
    assert.equal(Object.hasOwn(her(s), 'currentForm'), false);
    await s.say(['~ npc Mira | form: Shape 3 | look: A shape, numbered three, now larger.']);
    assert.equal(her(s).appearanceForms[2].appearance, 'A shape, numbered three, now larger.');
    assert.equal(her(s).currentForm, 'Shape 3');
});

test('a look the reader locked keeps the forms too', async () => {
    const s = await begin({ manualProfileFields: ['appearance'] });
    const before = JSON.stringify(her(s));
    await s.say([`~ npc Mira | form: Ember Fox | look: ${FOX}`]);
    assert.match(told(s), /form is locked by you; not changed\./);
    assert.equal(JSON.stringify(her(s)), before);
});

test('a stated age carries from the form she is in to her other forms, as for a look line', async () => {
    const s = await begin({ appearanceForms: [{ name: 'Ember Fox', appearance: 'A twelve-year-old fox girl with ember fur.', body: 'own' }, { name: 'Storm Hawk', appearance: 'A twelve-year-old hawk girl.', body: 'own' }] });
    await s.say(['~ npc Mira | form: Ember Fox | look: A fourteen-year-old fox girl with ember fur.']);
    assert.deepEqual(her(s).appearanceForms.map(form => form.appearance), ['A fourteen-year-old fox girl with ember fur.', 'A fourteen-year-old hawk girl.']);
});

test('a reply without the mark reads form: as before ("is not a meter"), live and on Re-read; rebuild equals live', async () => {
    const s = await begin();
    const { setRuleMarks } = s.host.store;
    s.host.store.setRuleMarks = (index, names) => { if (names.includes('npcForm')) names.splice(names.indexOf('npcForm'), 1); return setRuleMarks(index, names); };
    const at = await s.say([`~ npc Mira | form: Ember Fox | look: ${FOX}`]);
    s.host.store.setRuleMarks = setRuleMarks;
    const unused = '"form" is not a meter (meters: trust, affection, desire, tension).';
    assert.ok(lastLine(s).data.problems.includes(unused));
    assert.equal(her(s).appearanceForms, undefined, 'no form stored');
    assert.equal(her(s).currentForm, undefined);
    const plain = await begin();
    await plain.say([`~ npc Mira | look: ${FOX}`]);
    assert.deepEqual([her(s).overallAppearance, her(s).appearance], [her(plain).overallAppearance, her(plain).appearance], 'the look is read as a look line without the label');
    const live = JSON.stringify(her(s));
    await s.say([]);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(JSON.stringify(her(s)), live, 'Re-read stores what it stored');
    assert.ok(lastLine(s).data.problems.includes(unused));
    same(s, 'rebuild == live');
});

test('swipe, middle delete and Re-read store what a live reply stores', async () => {
    const s = await begin();
    const plain = await begin();
    await plain.say(['~ npc Mira | mood: calm']);
    await plain.say(['~ npc Mira | form: Storm Hawk | look: A grey hawk with a wingspan wider than a door.']);
    // A swipe of the form reply: the swipe's own form stands, the first one is gone.
    await s.say([`~ npc Mira | form: Ember Fox | look: ${FOX}`]);
    await s.swipe(['~ npc Mira | mood: calm']);
    assert.equal(her(s).appearanceForms, undefined, 'the swiped-away form is gone');
    const at = await s.say(['~ npc Mira | form: Storm Hawk | look: A grey hawk with a wingspan wider than a door.']);
    const formOf = x => JSON.stringify([her(x).appearanceForms, her(x).currentForm, her(x).overallAppearance]);
    assert.equal(formOf(s), formOf(plain), 'after a swipe as without it');
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(her(s).currentForm, 'Storm Hawk', 'Re-read');
    same(s, 'rebuild == live');
    await s.say(['~ npc Mira | form: own']);
    const last = await s.say(['~ npc Mira | form: Storm Hawk']);
    await quiet(async () => { await s.host.st.deleteMessage(last - 2); await s.host.st.deleteMessage(last - 3); });
    assert.equal(her(s).currentForm, 'Storm Hawk', 'after the middle delete of the own-body reply she is still in the hawk form');
    same(s, 'rebuild after a middle delete == live');
    sameReload(s, 'a fresh load after a middle delete == live');
});

test('lead review: no species and a beast Look: Human is a form; an old dossier with version-1 forms is stored as it reads, so a new form is never padded', async () => {
    const s = await begin({ overallAppearance: 'A coiling amber dragon', appearance: '' });
    await s.say(['~ npc Mira | form: Human | look: A slight copper-haired girl.']);
    assert.deepEqual(her(s).appearanceForms, [{ name: 'Human', appearance: 'A slight copper-haired girl.', body: 'own' }]);
    assert.equal(her(s).overallAppearance, 'A coiling amber dragon', 'her own dragon Look stays');
    same(s, 'rebuild == live');
    const old = await begin({ appearanceModelVersion: undefined, appearanceForms: [{ name: 'Storm Hawk', appearance: 'A grey hawk with storm-dark wings.' }] });
    await old.say([`~ npc Mira | form: Ember Fox | look: ${FOX}`]);
    assert.equal(resolveNpcAppearance(her(old)), FOX, 'the new form shows alone, not after her own Look');
    assert.ok(Number(her(old).appearanceModelVersion) >= 2);
    same(old, 'rebuild == live');
    sameReload(old, 'a fresh load == live');
});
