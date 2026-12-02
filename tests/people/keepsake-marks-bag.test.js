// The narrator's marks are the words the Bag writes into a keepsake (keepsakeOf, keepsake-give.js): every rarity and condition the Bag can
// give shows after the name, and nothing else does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GEAR } from '../../modules/inventory/gear/stats.js';
import { CONDITION, condWord } from '../../modules/inventory/gear/conditions-parts/words.js';
import { keepsakeOf } from '../../modules/inventory/keepsake-give.js';
import { keepsakeMarks, MARK_CONDITIONS, MARK_RARITIES } from '../../modules/people/core/core-injection-parts-parts/keepsake-marks.js';
import { keepsakeLabel } from '../../modules/people/core/core-injection-parts-parts/keepsake-names.js';

test('the narrator names the rarities the Bag can give: every rarity but common, least first', () => {
    assert.deepEqual([...MARK_RARITIES], GEAR.rarities.filter(rarity => rarity !== 'common'));
});

test('the narrator names the condition words the Bag can give: every condition but good', () => {
    assert.deepEqual([...MARK_CONDITIONS], Object.keys(CONDITION).filter(word => word !== 'good'));
});

test('a Bag gift carries the marks its rarity and condition give, and the narrator label shows them', () => {
    const conds = [100, 75, 50, 10];
    for (const rarity of GEAR.rarities) {
        for (const cond of conds) {
            const keepsake = keepsakeOf({ name: 'Yew bow', desc: 'a long bow', rarity }, cond);
            const expected = [rarity !== 'common' ? rarity : null, condWord(cond) !== 'good' ? condWord(cond) : null].filter(Boolean);
            assert.deepEqual(keepsakeMarks(keepsake), expected, `${rarity} at ${cond}: ${keepsake.description}`);
            assert.equal(keepsakeLabel(keepsake), expected.length ? `Yew bow (${expected.join(', ')})` : 'Yew bow');
        }
    }
});

test('a rare bow in worn condition is given as "rare, worn" and read as "Yew bow (rare, worn)"', () => {
    const keepsake = keepsakeOf({ name: 'Yew bow', desc: '', rarity: 'rare' }, 60);
    assert.equal(keepsake.description, 'rare, worn');
    assert.equal(keepsakeLabel(keepsake), 'Yew bow (rare, worn)');
});
