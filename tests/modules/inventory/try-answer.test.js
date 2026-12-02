// `inventory.tryGear`: everything under the reader's Equipment (H26, no slots), or a companion's keepsakes, answers which piece is made for the
// try and its rarity.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tryGearAnswer, wornPieces } from '../../../modules/inventory/try-answer.js';

const defs = {
    d1: { id: 'd1', name: 'Longbow', kind: 'equipment', slot: 'weapon', rarity: 'rare' },
    d2: { id: 'd2', name: 'Mail Shirt', kind: 'equipment', slot: 'body', rarity: 'uncommon' },
    d3: { id: 'd3', name: 'Horn-nocked yew bow', kind: 'goods', rarity: 'uncommon' },
    d4: { id: 'd4', name: 'Leather pack', kind: 'goods' },
};
const state = {
    domains: {
        inventory: {
            defs,
            stacks: {
                s1: { id: 's1', def: 'd1', qty: 1, owner: 'party', equipped: 'weapon', note: '' },
                s2: { id: 's2', def: 'd2', qty: 1, owner: 'party', equipped: 'body', note: '' },
                s3: { id: 's3', def: 'd1', qty: 1, owner: 'party', equipped: null, note: '' },
                s4: { id: 's4', def: 'd3', qty: 1, owner: 'party', equipped: 'worn', note: '' },
                s5: { id: 's5', def: 'd4', qty: 1, owner: 'party', equipped: 'bag', note: '' },
            },
        },
    },
};
const condOf = stack => (stack.id === 's2' ? 30 : 100);

test('wornPieces lists everything the reader wears or holds, an older chat\'s slot or none, not what they carry or carry as their bag', () => {
    const pieces = wornPieces(state, 'party', condOf);
    assert.deepEqual(pieces.map(piece => [piece.name, piece.rarity, piece.cond]), [['Longbow', 'rare', 100], ['Mail Shirt', 'uncommon', 30], ['Horn-nocked yew bow', 'uncommon', 100]]);
    assert.equal(pieces.some(piece => 'slot' in piece), false, 'no slot is read');
});

test('the reader\'s try answers from what they wear', () => {
    assert.deepEqual(tryGearAnswer(state, { words: ['longbow'] }, { condOf }), {
        owner: 'party', made: true, rarity: 'rare', item: { stack: 's1', name: 'Longbow' },
    });
});

test('a piece worn with no slot (goods under Equipment) makes the try and gives its rarity', () => {
    assert.deepEqual(tryGearAnswer(state, { words: ['Archery', 'shoot the stag with the yew bow'] }, { condOf }).item, { stack: 's1', name: 'Longbow' });
    const bowOnly = structuredClone(state);
    delete bowOnly.domains.inventory.stacks.s1;
    assert.deepEqual(tryGearAnswer(bowOnly, { words: ['Archery', 'shoot'] }, { condOf }), {
        owner: 'party', made: true, rarity: 'uncommon', item: { stack: 's4', name: 'Horn-nocked yew bow' },
    });
});

test('a try with no worn piece for it is not made', () => {
    assert.deepEqual(tryGearAnswer(state, { words: ['fishing'] }, { condOf }), { owner: 'party', made: false, rarity: null, item: null });
});

test('a companion\'s try answers from their keepsakes, not the reader\'s stacks', () => {
    const keepsakes = [{ name: 'Yew bow', description: 'rare, worn' }];
    const answer = tryGearAnswer(state, { owner: 'sai', words: ['bow'] }, { condOf, keepsakes });
    assert.deepEqual(answer, { owner: 'sai', made: true, rarity: 'rare', item: { stack: null, name: 'Yew bow' } });
});

test('a companion with no keepsakes has no piece for the try', () => {
    assert.deepEqual(tryGearAnswer(state, { owner: 'sai', words: ['longbow'] }, { condOf }), { owner: 'sai', made: false, rarity: null, item: null });
});
