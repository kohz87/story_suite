// A game pack's old content.rpg (retired RPG rules) is accepted: whatever it holds is left out with one plain note, and never refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePack } from '../../packs/validate.js';
import { checkRetiredRpg, RETIRED_RPG_NOTE } from '../../packs/validate/game-parts/rpg-retired.js';

const months = [{ name: 'Frost', days: 30 }, { name: 'Bloom', days: 30 }];
const game = content => ({ id: 'g', format: 4, kind: 'game', version: '1.0.0', requires: { suite: '^0.1', capabilities: ['data-modules-v1'] }, content });

// The shapes an old pack could carry: a formula that is gone, bands that do not run, a level cap out of range, a non-object, a pull with bad fields.
const OLD_RPG = [
    { formula: 'classic' },
    { formula: 'v1', ranks: [{ name: 'F', from: 1, to: 9 }, { name: 'F', from: 3, to: 99 }], levelCap: 500 },
    { playerRank: { module: 'nowhere', field: 'letter', label: 'Guild' }, pull: { abilities: 9, more: true } },
    { skillSets: [{ name: 'x', skills: 'not a list' }], numbers: { hit: 1 } },
    'a plain string',
    [1, 2, 3],
    null,
];

test('checkRetiredRpg: any value gives one IGNORED_FIELD note, no error, and an empty list', () => {
    for (const value of OLD_RPG) {
        const notes = [];
        const add = () => assert.fail('a retired rpg value is never refused');
        const out = checkRetiredRpg(value, { add, warn: (code, path, message) => notes.push([code, path, message]) });
        assert.deepEqual(out, []);
        assert.deepEqual(notes, [['IGNORED_FIELD', 'content.rpg', RETIRED_RPG_NOTE]]);
    }
});

test('checkRetiredRpg: a missing rpg says nothing', () => {
    const notes = [];
    assert.deepEqual(checkRetiredRpg(undefined, { warn: (...note) => notes.push(note) }), []);
    assert.deepEqual(notes, []);
});

test('a game pack with an old content.rpg installs; the rpg is left out and noted', () => {
    for (const rpg of OLD_RPG) {
        const result = validatePack(game({ rpg }));
        assert.equal(result.ok, true, JSON.stringify(result.errors));
        assert.equal('rpg' in result.pack.content, false, 'the rpg is not kept');
        assert.ok(JSON.stringify(result.warnings ?? []).includes('not used any more'), 'the note is said once');
    }
});

test('the note is plain: no rule words are asked for, and the pack keeps its other content', () => {
    assert.match(RETIRED_RPG_NOTE, /^content\.rpg is not used any more/);
    const result = validatePack(game({ rpg: { formula: 'v1' }, calendar: { months } }));
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.deepEqual(result.pack.calendar.months.map(month => month.name), ['Frost', 'Bloom']);
});
