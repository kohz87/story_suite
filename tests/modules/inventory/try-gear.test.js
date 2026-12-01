// The gear a try is made for: the piece whose name has one of the try's words, not broken; its rarity, common when it has none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tryGearOf, tryWordsOf } from '../../../modules/inventory/try-gear.js';

const pieces = [
    { stack: 's1', name: 'Longbow', rarity: 'rare', cond: 100, slot: 'weapon' },
    { stack: 's2', name: 'Oak Shield', rarity: 'epic', cond: 0, slot: 'off-hand' },
    { stack: 's3', name: 'Short Bow', cond: 70, slot: 'accessory-1' },
];

test('tryWordsOf reads the words of a text or a list, singular and lower case, once each', () => {
    assert.deepEqual(tryWordsOf('Bows, Archery'), ['bow', 'archery']);
    assert.deepEqual(tryWordsOf(['Longbow', 'bow', 'Bows']), ['longbow', 'bow']);
    assert.deepEqual(tryWordsOf(undefined), []);
});

test('the first piece made for the try gives its rarity and item', () => {
    assert.deepEqual(tryGearOf(pieces, ['longbow']), { made: true, rarity: 'rare', item: { stack: 's1', name: 'Longbow', slot: 'weapon' } });
});

test('a whole word of a name makes the piece for the try; a word inside another word does not', () => {
    // "bow" is a word of "Short Bow" but not of "Longbow", so the Short Bow is the piece for it.
    assert.deepEqual(tryGearOf(pieces, ['bow']).item, { stack: 's3', name: 'Short Bow', slot: 'accessory-1' });
});

test('a broken piece is not made for a try', () => {
    assert.deepEqual(tryGearOf(pieces, ['shield']), { made: false, rarity: null, item: null });
});

test('a piece with no rarity reads as common', () => {
    assert.equal(tryGearOf(pieces, ['short']).rarity, 'common');
});

test('no piece for the try, or no pieces at all: not made, no rarity', () => {
    assert.deepEqual(tryGearOf(pieces, ['archery']), { made: false, rarity: null, item: null });
    assert.deepEqual(tryGearOf([], ['bow']), { made: false, rarity: null, item: null });
    assert.deepEqual(tryGearOf(undefined, ['bow']), { made: false, rarity: null, item: null });
});
