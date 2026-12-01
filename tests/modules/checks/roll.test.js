import test from 'node:test';
import assert from 'node:assert/strict';
import { MOD_LIMIT, combine, socialParts, standaloneParts } from '../../../modules/checks/roll.js';

test('standalone parts: the stat bonus and each matching topic once; zero bonuses are left out', () => {
    const actor = { bonuses: { CHA: 2, 'topic:social': 3, 'topic:lore': 0, 'topic:stealth': 1 } };
    assert.deepEqual(standaloneParts(actor, 'CHA', 'persuade the guard'), [
        { source: 'standalone', ref: 'CHA', reason: 'CHA bonus', amount: 2 },
        { source: 'standalone', ref: 'topic:social', reason: 'social bonus', amount: 3 },
    ]);
    assert.deepEqual(standaloneParts(null, 'STR', 'climb'), []);
    assert.deepEqual(standaloneParts({ bonuses: { STR: 'x' } }, 'STR', ''), [], 'a non-integer bonus is ignored');
});

test('social parts: one part per reason, and a modifier that does not add up stays one part', () => {
    const reasons = [{ text: 'Mira trusts you', value: 2 }, { text: 'Mira is wary of you', value: -1 }, { text: 'zero', value: 0 }];
    assert.deepEqual(socialParts({ mod: 1, name: 'Mira', skill: 'persuade', reasons }).map(part => part.amount), [2, -1]);
    assert.deepEqual(socialParts({ mod: 4, name: 'Mira', skill: 'persuade', reasons }), [
        { source: 'social', ref: null, reason: 'Mira persuade', amount: 4 },
    ]);
    assert.deepEqual(socialParts(null), []);
    assert.deepEqual(socialParts({ mod: 0, reasons: [] }), []);
});

test('combine keeps the parts when they are within the limit and adds a cap part when they go over', () => {
    const small = [{ source: 'standalone', ref: 'CHA', reason: 'CHA bonus', amount: 4 }];
    assert.deepEqual(combine(small), { parts: small, mod: 4 });
    const over = combine([{ source: 'social', ref: null, reason: 'a', amount: MOD_LIMIT }, { source: 'social', ref: null, reason: 'b', amount: 5 }]);
    assert.equal(over.mod, MOD_LIMIT);
    assert.deepEqual(over.parts.at(-1), { source: 'cap', ref: null, reason: `held to ${MOD_LIMIT}`, amount: -5 });
    const under = combine([{ source: 'social', ref: null, reason: 'a', amount: -40 }]);
    assert.equal(under.mod, -MOD_LIMIT);
});
