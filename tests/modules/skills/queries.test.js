import test from 'node:test';
import assert from 'node:assert/strict';
import { part } from '../../../modules/skills/index.js';
import { skillRow } from '../../../modules/skills/row.js';

const state = {
    domains: {
        skills: {
            skills: {
                sk_00000001: skillRow({ id: 'sk_00000001', name: 'Archery', cost: 'straining', rank: 2, progress: 40 }),
                sk_00000002: skillRow({ id: 'sk_00000002', name: 'Lockpicking' }),
            },
            writes: {},
        },
    },
};
const tools = { settings: id => (id === 'checks' ? {} : {}) };

test('skills.list gives the You tab its rows in the order learned, with the rank bonus and progress as x / 100', () => {
    const rows = part.queries['skills.list'](state, {}, tools);
    assert.deepEqual(rows.map(row => [row.name, row.rankName, row.label, row.bonus, row.cost]), [
        ['Archery', 'Adept', '40 / 100', 2, 'straining'],
        ['Lockpicking', 'Novice', '0 / 100', 0, 'free'],
    ]);
});

test('skills.list is empty with no skills, and skills.skill finds a row by id or name for checks', () => {
    assert.deepEqual(part.queries['skills.list']({ domains: {} }, {}, tools), []);
    assert.equal(part.queries['skills.skill'](state, { id: 'sk_00000002' }).name, 'Lockpicking');
    assert.equal(part.queries['skills.skill'](state, { name: 'archery' }).id, 'sk_00000001');
    assert.equal(part.queries['skills.skill'](state, { name: 'Swimming' }), null);
});

test('the initial state is empty and validates', () => {
    assert.deepEqual(part.domains.skills.initial(), { skills: {}, writes: {} });
    assert.deepEqual(part.domains.skills.validate(part.domains.skills.initial()), []);
});
