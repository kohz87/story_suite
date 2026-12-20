import test from 'node:test';
import assert from 'node:assert/strict';
import { part } from '../../../modules/skills/index.js';
import { skillRow } from '../../../modules/skills/row.js';

const RULE = 'In a check, use one of these names when it covers the try; write + skill only for what none of them covers.';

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

test('skills.list gives the You tab its rows in the order learned, with progress as x / 100', () => {
    const rows = part.queries['skills.list'](state, {});
    assert.deepEqual(rows.map(row => [row.name, row.rankName, row.label, row.cost]), [
        ['Archery', 'Adept', '40 / 100', 'straining'],
        ['Lockpicking', 'Novice', '0 / 100', 'free'],
    ]);
});

test('skills.list is empty with no skills, and skills.skill finds a row by id or name for checks', () => {
    assert.deepEqual(part.queries['skills.list']({ domains: {} }, {}), []);
    assert.equal(part.queries['skills.skill'](state, { id: 'sk_00000002' }).name, 'Lockpicking');
    assert.equal(part.queries['skills.skill'](state, { name: 'archery' }).id, 'sk_00000001');
    assert.equal(part.queries['skills.skill'](state, { name: 'Swimming' }), null);
});

test('the initial state is empty and validates', () => {
    assert.deepEqual(part.domains.skills.initial(), { name: '', skills: {}, writes: {}, condition: { wounds: 0, strain: 0, shield: [] } });
    assert.deepEqual(part.domains.skills.validate(part.domains.skills.initial()), []);
    assert.equal(part.queries['skills.reader'](state).name, '');
});

test("the reader's skills are told to the narrator highest rank first, at most eight, each with its rank", () => {
    assert.deepEqual(part.context.tail({ state }), { lines: [`Your skills: Archery (Adept), Lockpicking (Novice). ${RULE}`], optional: [] });
    assert.deepEqual(part.context.tail({ state: { domains: {} } }).lines, []);
    const many = Object.fromEntries(Array.from({ length: 12 }, (_, n) => [`sk_000001${String(n).padStart(2, '0')}`, skillRow({ id: `sk_000001${String(n).padStart(2, '0')}`, name: `Skill ${n}`, rank: n % 7 })]));
    assert.equal(part.context.tail({ state: { domains: { skills: { skills: many } } } }).lines[0].split('), ').length, 8);
});
