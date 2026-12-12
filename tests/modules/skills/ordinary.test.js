// The ordinary skills a roll may teach: which words are one, how they are written, and their short descriptions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_DESC } from '../../../modules/skills/ids.js';
import { asRolled, ordinaryDescription, ordinaryName } from '../../../modules/skills/ordinary.js';

test('a word of one to three words is a skill, written with a capital; a stat, luck, a check and a long phrase are not', () => {
    assert.deepEqual(['stealth', ' sleight  of hand ', 'Weapon Throwing', 'élan'].map(ordinaryName), ['Stealth', 'Sleight of hand', 'Weapon Throwing', 'Élan']);
    for (const word of ['', 'STR', 'dexterity', 'Luck', 'chance', 'luck roll', 'stealth check', 'the long climb home', 'lock 2', 'DEX save', 'Wisdom save', 'saving throw', 'initiative', 'attack', 'climb the wall', 'luck test', 'raw strength', 'resist poison', 'x'.repeat(41), null]) assert.equal(ordinaryName(word), null, String(word));
});

test('each common skill has its own description, any other the plain one, all within the length limit', () => {
    const plain = ordinaryDescription('basket weaving');
    assert.equal(plain, 'An everyday skill, learned by doing.');
    const common = ['stealth', 'perception', 'sleight', 'persuasion', 'deception', 'athletics', 'survival', 'intimidation', 'insight', 'lore', 'medicine', 'acrobatics', 'endurance', 'riding', 'lockpicking', 'crafting', 'archery', 'swordplay', 'weapon throwing', 'brawling', 'haggling', 'investigation', 'performance'];
    for (const name of common) assert.ok(ordinaryDescription(name) !== plain && ordinaryDescription(name).length <= MAX_DESC, name);
    const same = (one, other) => assert.equal(ordinaryDescription(one), ordinaryDescription(other), one);
    same('lie detection', 'insight'); same('lying low', 'stealth'); same('hide tanning', 'crafting'); same('horse archery', 'archery'); same('performing surgery', 'medicine');
    assert.equal(ordinaryDescription('healing magic'), plain);
    assert.equal(ordinaryDescription('Stealth'), 'Move unseen and unheard, and stay hidden.');
});

test('a row reads as the roll wrote it until it is described', () => {
    assert.equal(asRolled({ name: 'Stealth', description: 'Move unseen and unheard, and stay hidden.' }), true);
    assert.equal(asRolled({ name: 'Stealth', description: '' }), false);
    assert.equal(asRolled({ name: 'Stealth', description: 'Walk in shadow.' }), false);
});
