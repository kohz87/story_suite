// checkAbilities: a cast entry's abilities with an optional rank and strain cost. Plain abilities stay plain; a bad rank or cost refuses the person.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAbilities } from '../../packs/validate/world-pack-parts/cast-abilities.js';
import { WORLD_CAST_LIMITS } from '../../packs/limits.js';

function run(value) {
    const problems = [];
    const kept = checkAbilities(value, (field, message, code = 'BAD_RECORD') => problems.push({ field, message, code }));
    return { kept, problems };
}

const ability = (extra = {}) => ({ name: 'Sleeve-Knife', description: 'a short blade up the sleeve', ...extra });

test('a plain ability (no rank, no cost) is kept as name and description only', () => {
    const { kept, problems } = run([{ name: 'Swimming', description: 'rivers and cold water' }]);
    assert.deepEqual(kept, [{ name: 'Swimming', description: 'rivers and cold water' }]);
    assert.deepEqual(problems, []);
});

test('absent abilities are none; a non-list or a list over the limit refuses the person', () => {
    assert.deepEqual(run(undefined), { kept: [], problems: [] });
    assert.equal(run('Swimming').problems[0].field, 'abilities');
    const many = Array.from({ length: WORLD_CAST_LIMITS.abilities + 1 }, (_, i) => ({ name: `a${i}`, description: 'd' }));
    assert.equal(run(many).problems[0].field, 'abilities');
});

test('a rank word (any case) is kept as its position; Novice and 0 are left out as plain', () => {
    assert.equal(run([ability({ rank: 'Expert' })]).kept[0].rank, 3);
    assert.equal(run([ability({ rank: 'master' })]).kept[0].rank, 4);
    assert.equal(run([ability({ rank: 'LEGEND' })]).kept[0].rank, 6);
    assert.equal(run([ability({ rank: 6 })]).kept[0].rank, 6);
    assert.equal(run([ability({ rank: 'Apprentice' })]).kept[0].rank, 1);
    for (const plain of ['Novice', 0]) assert.equal(Object.hasOwn(run([ability({ rank: plain })]).kept[0], 'rank'), false, String(plain));
});

test('a strain cost is free, straining or very straining; free is left out', () => {
    assert.equal(run([ability({ rank: 'Adept', cost: 'straining' })]).kept[0].cost, 'straining');
    assert.equal(run([ability({ rank: 'Adept', cost: 'very straining' })]).kept[0].cost, 'very straining');
    assert.equal(run([ability({ rank: 'Adept', cost: '  Very   Straining ' })]).kept[0].cost, 'very straining');
    assert.equal(Object.hasOwn(run([ability({ rank: 'Adept', cost: 'free' })]).kept[0], 'cost'), false);
});

test('a bad rank or cost is reported by its field and that row is left out', () => {
    for (const rank of [7, -1, 'Ace', 1.5, '3', null, true]) {
        const { kept, problems } = run([ability({ rank })]);
        assert.deepEqual(kept, [], JSON.stringify(rank));
        assert.equal(problems[0].field, 'abilities[0].rank', JSON.stringify(rank));
    }
    for (const cost of ['hard', 3, null]) {
        const { kept, problems } = run([ability({ cost })]);
        assert.deepEqual(kept, [], JSON.stringify(cost));
        assert.equal(problems[0].field, 'abilities[0].cost', JSON.stringify(cost));
    }
});

test('an unknown key, a non-object row or plain text with markup refuses the person', () => {
    assert.equal(run([ability({ level: 2 })]).problems[0].code, 'UNKNOWN_FIELD');
    assert.equal(run(['Swimming']).problems[0].field, 'abilities[0]');
    assert.equal(run([ability({ description: '<b>bold</b>' })]).problems[0].field, 'abilities[0].description');
    assert.equal(run([{ name: 'Swimming' }]).problems[0].field, 'abilities[0].description', 'description is required, as for every list row');
});

test('each bad row is reported by its field and left out; the good rows still come back (the caller refuses the person)', () => {
    const { kept, problems } = run([ability({ rank: 'Expert' }), ability({ rank: 'Ace' }), { name: 'x' }]);
    assert.deepEqual(kept, [{ name: 'Sleeve-Knife', description: 'a short blade up the sleeve', rank: 3 }]);
    assert.deepEqual(problems.map(problem => problem.field), ['abilities[1].rank', 'abilities[2].description']);
});
