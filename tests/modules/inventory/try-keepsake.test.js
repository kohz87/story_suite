// A companion's keepsakes as pieces: the rarity word of the description (a whole part, gear's synonyms too), the worn word, the slot of the name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { piecesOfKeepsakes, rarityOfKeepsake } from '../../../modules/inventory/try-keepsake.js';

test('the rarity is the description\'s part that is one rarity word', () => {
    assert.equal(rarityOfKeepsake({ description: 'a fine bow, rare, worn' }), 'rare');
    assert.equal(rarityOfKeepsake({ description: 'legendary, torn' }), 'legendary');
});

test('a rarity synonym counts (fine is uncommon), a word inside a phrase does not', () => {
    assert.equal(rarityOfKeepsake({ description: 'fine' }), 'uncommon');
    assert.equal(rarityOfKeepsake({ description: 'a fine bow' }), 'common');
});

test('the last rarity part wins, and no rarity part reads as common', () => {
    assert.equal(rarityOfKeepsake({ description: 'rare, epic' }), 'epic');
    assert.equal(rarityOfKeepsake({ description: 'scuffed, worn' }), 'common');
    assert.equal(rarityOfKeepsake({}), 'common');
});

test('a keepsake is a piece with its rarity, condition and slot', () => {
    const [bow, satchel] = piecesOfKeepsakes([
        { name: 'Yew bow', description: 'fine, worn' },
        { name: 'Leather Satchel', description: '' },
    ]);
    assert.deepEqual(bow, { stack: null, name: 'Yew bow', rarity: 'uncommon', cond: 40, slot: 'weapon' });
    assert.deepEqual(satchel, { stack: null, name: 'Leather Satchel', rarity: 'common', cond: 100, slot: null });
});

test('a keepsake with no name is left out, and a missing list is empty', () => {
    assert.deepEqual(piecesOfKeepsakes([{ description: 'rare' }, null]), []);
    assert.deepEqual(piecesOfKeepsakes(undefined), []);
});

test('only a last part that is just the wear word is a condition; prose with the word is not', () => {
    const [bow, shield, worn] = piecesOfKeepsakes([
        { name: 'Longbow', description: 'mends the broken string herself, rare' },
        { name: 'Iron shield', description: 'never broken in battle' },
        { name: 'Yew bow', description: 'rare, worn' },
    ]);
    assert.deepEqual([bow.cond, shield.cond, worn.cond], [100, 100, 40]);
});
