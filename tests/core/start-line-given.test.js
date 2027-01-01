// The start line's `skill:` and `item:` fields: reading them, writing a greeting's, and what is refused.
import test from 'node:test';
import assert from 'node:assert/strict';

import { parseStartLine } from '../../core/start-line.js';
import { startGivenProblem, writeStartGiven } from '../../core/start-line-parts/given.js';

const read = fields => parseStartLine(`~ start 611-10-01 07:00 | ${fields}`);
const GREETING = {
    skills: [{ name: 'Stillcut', rank: 'Adept', desc: 'Self-taught quickdraw: draw and cut in one motion; weak once drawn' }, { name: 'Swimming' }],
    items: [{ name: 'Bone-sheathed dagger', equipped: true, desc: 'Plain old dagger' }, { name: 'Dried fish', qty: 3 }],
};

test('what a greeting gives is written and read back the same', () => {
    const line = writeStartGiven(GREETING);
    assert.equal(line, ' | skill: Stillcut (Adept): Self-taught quickdraw: draw and cut in one motion; weak once drawn | skill: Swimming | item: Bone-sheathed dagger (equipped): Plain old dagger | item: Dried fish x3');
    const back = read(line.slice(3));
    assert.equal(back.ok, true, back.message);
    assert.deepEqual([back.skills, back.items], [GREETING.skills, GREETING.items]);
    assert.equal(writeStartGiven({}), '');
});

test('letter case, loose spaces and the other fields between them read', () => {
    const back = read('Skill:  Stillcut  ( adept ) | money: 0 | ITEM: Rope X2');
    assert.equal(back.ok, true, back.message);
    assert.deepEqual([back.skills, back.items, back.money], [[{ name: 'Stillcut', rank: 'Adept' }], [{ name: 'Rope', qty: 2 }], 0]);
});

test('a field that cannot be read leaves the line unused and says why', () => {
    for (const [fields, why] of [
        ['skill: Stillcut (Superb)', /its skill has a rank that is none of/], ['item: Rope (broken)', /only \(equipped\)/], ['item: Rope x0', /qty from 1/],
        ['item: Rope | item: rope x2', /gives the item "rope" twice/], ['skill:', /its skill is empty/], [`skill: A: ${'x'.repeat(121)}`, /desc of 1 to 120/],
        [Array.from({ length: 7 }, (_, n) => `skill: Skill ${String.fromCharCode(65 + n)}`).join(' | '), /more than 6 skills/],
    ]) {
        const back = read(fields);
        assert.equal(back.ok, false, fields);
        assert.match(back.message, why);
    }
});

test('a list the line cannot hold is refused, entry by entry', () => {
    for (const [list, value, at] of [
        ['skills', [], null], ['skills', {}, null], ['skills', [{ name: 'A' }, { name: 'a' }], 1], ['skills', [{ name: 'A', qty: 1 }], 0], ['skills', [{ name: 'A (b)' }], 0],
        ['items', [{ name: 'Rope x2' }], 0], ['items', [{ name: 'Rope', qty: 0 }], 0], ['items', [{ name: 'Rope', desc: 'a | b' }], 0], ['items', [{ name: 'Rope', equipped: 'yes' }], 0],
    ]) {
        assert.equal(startGivenProblem(list, value)?.at, at, JSON.stringify(value));
        assert.equal(writeStartGiven({ [list]: value }), null);
    }
    assert.equal(startGivenProblem('items', GREETING.items), null);
});
