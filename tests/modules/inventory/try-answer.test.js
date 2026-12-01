// `inventory.tryGear`: the reader's worn pieces, or a companion's keepsakes, answer which piece is made for the try and its rarity.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tryGearAnswer, wornPieces } from '../../../modules/inventory/try-answer.js';

const defs = {
    d1: { id: 'd1', name: 'Longbow', kind: 'equipment', slot: 'weapon', rarity: 'rare' },
    d2: { id: 'd2', name: 'Mail Shirt', kind: 'equipment', slot: 'body', rarity: 'uncommon' },
};
const state = {
    domains: {
        inventory: {
            defs,
            stacks: {
                s1: { id: 's1', def: 'd1', qty: 1, owner: 'party', equipped: 'weapon', note: '' },
                s2: { id: 's2', def: 'd2', qty: 1, owner: 'party', equipped: 'body', note: '' },
                s3: { id: 's3', def: 'd1', qty: 1, owner: 'party', equipped: null, note: '' },
            },
        },
    },
};
const condOf = stack => (stack.id === 's2' ? 30 : 100);

test('wornPieces lists what the reader wears, at each place, not what they carry', () => {
    const pieces = wornPieces(state, 'party', condOf);
    assert.deepEqual(pieces.map(piece => [piece.slot, piece.name, piece.cond]), [['weapon', 'Longbow', 100], ['body', 'Mail Shirt', 30]]);
});

test('the reader\'s try answers from what they wear', () => {
    assert.deepEqual(tryGearAnswer(state, { words: ['longbow'] }, { condOf }), {
        owner: 'party', made: true, rarity: 'rare', item: { stack: 's1', name: 'Longbow', slot: 'weapon' },
    });
});

test('a try with no worn piece for it is not made', () => {
    assert.deepEqual(tryGearAnswer(state, { words: ['fishing'] }, { condOf }), { owner: 'party', made: false, rarity: null, item: null });
});

test('a companion\'s try answers from their keepsakes, not the reader\'s stacks', () => {
    const keepsakes = [{ name: 'Yew bow', description: 'rare, worn' }];
    const answer = tryGearAnswer(state, { owner: 'sai', words: ['bow'] }, { condOf, keepsakes });
    assert.deepEqual(answer, { owner: 'sai', made: true, rarity: 'rare', item: { stack: null, name: 'Yew bow', slot: 'weapon' } });
});

test('a companion with no keepsakes has no piece for the try', () => {
    assert.deepEqual(tryGearAnswer(state, { owner: 'sai', words: ['longbow'] }, { condOf }), { owner: 'sai', made: false, rarity: null, item: null });
});
