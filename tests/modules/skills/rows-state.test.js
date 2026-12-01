import test from 'node:test';
import assert from 'node:assert/strict';
import { numbersOf } from '../../../modules/checks/numbers-read.js';
import { skillRow, skillView } from '../../../modules/skills/row.js';
import { skillParts } from '../../../modules/skills/roll-parts.js';
import { findSkill, initialSkills, skillsOf } from '../../../modules/skills/state.js';
import { validateSkills } from '../../../modules/skills/validate.js';
import { startingSkills } from '../../../modules/skills/start-skills.js';
import { skillFields } from '../../../modules/skills/fields.js';
import { skillsOn, SKILLS_FEATURE } from '../../../modules/skills/feature.js';

const numbers = numbersOf(null);
const archery = { id: 'sk_00000001', name: 'Archery', description: 'Bows and slings', cost: 'straining', rank: 2, progress: 40 };

test('a row keeps every field in range: a missing cost is free, a long name is cut, the progress and rank clamp', () => {
    assert.deepEqual(skillRow({ id: 'sk_00000002', name: '  Climbing  ', rank: 9, progress: 150, cost: 'heavy' }),
        { id: 'sk_00000002', name: 'Climbing', description: '', cost: 'free', rank: 6, progress: 99 });
    assert.equal(skillRow({ id: 'sk_00000003', name: 'x'.repeat(60) }).name.length, 40);
});

test('the view shows the rank name and word, progress as x / 100 and the rank bonus', () => {
    const view = skillView(archery, numbers);
    assert.deepEqual([view.rankName, view.rankWord, view.label, view.bonus, view.cost], ['Adept', 'skilled', '40 / 100', 2, 'straining']);
});

test('the skill parts: the rank bonus and the gear bonus, zero parts left out, no skill no parts', () => {
    assert.deepEqual(skillParts(archery, { rarity: 'rare', numbers }), [
        { source: 'skill', ref: 'sk_00000001', reason: 'Archery (Adept)', amount: 2 },
        { source: 'gear', ref: 'sk_00000001', reason: 'rare gear', amount: 2 },
    ]);
    assert.deepEqual(skillParts({ ...archery, rank: 0 }, { rarity: null, numbers }), []);
    assert.deepEqual(skillParts(null, { rarity: 'legendary', numbers }), []);
});

test('the state: learned order, a lookup by id or by name in any case, and nothing for a missing name', () => {
    const state = { ...initialSkills(), skills: { [archery.id]: archery, sk_00000002: skillRow({ id: 'sk_00000002', name: 'Lockpicking' }) } };
    assert.deepEqual(skillsOf(state).map(row => row.name), ['Archery', 'Lockpicking']);
    assert.equal(findSkill(state, { name: 'ARCHERY' }).id, archery.id);
    assert.equal(findSkill(state, { id: 'sk_00000002' }).name, 'Lockpicking');
    assert.equal(findSkill(state, { name: 'Swimming' }), null);
    assert.deepEqual(skillsOf(undefined), []);
});

test('the validator passes a good state and names each broken field', () => {
    assert.deepEqual(validateSkills({ ...initialSkills(), skills: { [archery.id]: archery } }), []);
    const bad = validateSkills({ skills: { [archery.id]: { ...archery, cost: 'heavy', rank: 9, progress: 100, extra: 1 } }, writes: {} });
    assert.ok(bad.some(line => line.includes('cost')));
    assert.ok(bad.some(line => line.includes('rank')));
    assert.ok(bad.some(line => line.includes('progress')));
    assert.ok(bad.some(line => line.includes('unknown field "extra"')));
    assert.match(validateSkills({ skills: {}, writes: {}, other: 1 }).join(' '), /unknown field "other"/);
    assert.match(validateSkills({ skills: { [archery.id]: archery, sk_00000009: { ...archery, id: 'sk_00000009' } } }).join(' '), /twice/);
});

test('starting skills: names unique, a rank and a cost each (Novice and free when none), problems noted', () => {
    let next = 0;
    const newId = () => `sk_0000000${(next += 1)}`;
    const out = startingSkills([
        { name: 'Archery', rank: 'Adept', cost: 'straining' },
        { name: 'archery' },
        { name: 'Lockpicking' },
        { name: 'Sailing', rank: 'Admiral' },
    ], newId);
    assert.deepEqual(out.skills.map(row => [row.name, row.rank, row.cost]), [['Archery', 2, 'straining'], ['Lockpicking', 0, 'free']]);
    assert.equal(out.problems.length, 2);
});

test('field words: a name, a cost word, a rank name and a description read; a bad word refuses with its reason', () => {
    const refusals = [];
    const ctx = { fail: (code, message) => { refusals.push(code); throw new Error(message); } };
    assert.deepEqual(skillFields(ctx, { name: 'Lockpicking', cost: 'Very straining', rank: 'expert', description: 'Locks | and pins' }),
        { name: 'Lockpicking', cost: 'very straining', rank: 3, description: 'Locks | and pins' });
    assert.throws(() => skillFields(ctx, { cost: 'heavy' }), /strain cost/);
    assert.throws(() => skillFields(ctx, { rank: 'Champion' }), /rank is/);
    assert.throws(() => skillFields(ctx, { name: '' }), /name/);
    assert.deepEqual(refusals, ['INVALID', 'INVALID', 'INVALID']);
});

test('the Skills switch: on unless the reader turned it off, and on when the host cannot be asked', () => {
    assert.equal(SKILLS_FEATURE, 'skills.enabled');
    assert.equal(skillsOn(null), true);
    assert.equal(skillsOn({ feature: id => (id === SKILLS_FEATURE ? false : true) }), false);
    assert.equal(skillsOn({ feature: () => { throw new Error('gone'); } }), true);
});
