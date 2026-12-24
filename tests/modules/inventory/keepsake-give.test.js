// A given item becomes a keepsake { name, description }; a keepsake's worn word reads back as its condition; a person holds up to 12.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KEEPSAKE_MAX, keepsakeOf, keepsakeCond, keepsakeRoom } from '../../../modules/inventory/keepsake-give.js';

const bow = { id: 'story/yew-bow', name: 'Yew bow', rarity: 'rare', desc: '' };

test('keepsakeOf gives the name and the rarity and condition words, as in "Yew bow — rare, scuffed"', () => {
    assert.deepEqual(keepsakeOf(bow, 50), { name: 'Yew bow', description: 'rare, worn' });
    assert.deepEqual(keepsakeOf(bow, 0), { name: 'Yew bow', description: 'rare, broken' });
});

test('keepsakeOf leaves out a common rarity and a good condition', () => {
    assert.deepEqual(keepsakeOf({ name: 'Rope', rarity: 'common' }), { name: 'Rope', description: '' });
    assert.deepEqual(keepsakeOf({ name: 'Rope', rarity: 'common', desc: '  hemp   rope ' }, 100), { name: 'Rope', description: 'hemp rope' });
});

test('keepsakeOf puts the item description first, and cuts the name and the whole text to their limits', () => {
    const long = keepsakeOf({ name: 'n'.repeat(90), rarity: 'epic', desc: 'd'.repeat(250) }, 40);
    assert.equal(long.name.length, 60);
    assert.ok(keepsakeOf({ name: 'Ring', desc: 'x '.repeat(200) }, 100).description.length <= 200);
    assert.equal(long.description, `${'d'.repeat(188)}, epic, worn`, 'a long text gives way, never the rarity or the condition word');
    assert.equal(keepsakeOf({ name: 'Bow', rarity: 'epic', desc: 'a longbow' }, 40).description, 'a longbow, epic, worn');
});

test('keepsakeCond reads a worn word back to its condition, and is Good when it has none', () => {
    assert.equal(keepsakeCond({ name: 'Yew bow', description: 'rare, worn' }), 40);
    assert.equal(keepsakeCond({ name: 'Yew bow', description: 'a longbow, torn' }), 1);
    assert.equal(keepsakeCond({ name: 'Yew bow', description: 'rare' }), 100);
    assert.equal(keepsakeCond({ name: 'Yew bow', description: 'a wornout old bow' }), 100);
});

test('a keepsake read back keeps its condition: what was given comes back as it was worn', () => {
    const given = keepsakeOf(bow, 40);
    assert.equal(keepsakeCond(given), 40);
});

test('keepsakeRoom allows up to 12 keepsakes', () => {
    assert.equal(KEEPSAKE_MAX, 12);
    assert.equal(keepsakeRoom([]), true);
    assert.equal(keepsakeRoom(Array.from({ length: 11 }, (_, i) => ({ name: `k${i}`, description: '' }))), true);
    assert.equal(keepsakeRoom(Array.from({ length: 12 }, (_, i) => ({ name: `k${i}`, description: '' }))), false);
    assert.equal(keepsakeRoom(null), false);
});
