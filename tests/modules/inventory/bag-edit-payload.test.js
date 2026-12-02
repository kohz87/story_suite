// The Bag Edit payload's shape (H10): the lists it may hold, the destinations, and the refusals of anything it cannot read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBagEdit, BAG_EDIT_LIMIT } from '../../../modules/inventory/bag-edit-payload.js';
import { plainCtx } from './bag-edit.helpers.js';

const refused = (payload, why) => assert.throws(() => parseBagEdit(plainCtx(), payload), error => error.code === 'INVALID', why);

test('an empty Save reads as empty lists', () => {
    const edit = parseBagEdit(plainCtx(), {});
    assert.deepEqual(edit.moves, []);
    assert.deepEqual(edit.containers, { add: [], rename: [], remove: [] });
    assert.deepEqual(edit.categories, { add: [], rename: [], order: [], set: [] });
});

test('each destination keeps the fields it needs and drops the rest', () => {
    const edit = parseBagEdit(plainCtx(), { moves: [
        { stack: 'a', to: 'carried', container: '' },
        { stack: 'b', to: 'worn', slot: 'hand', junk: 1 },
        { stack: 'c', to: 'give', person: 'sai' },
        { stack: 'd', to: 'left', place: 'Stray Oar', from: 'x' },
    ] });
    assert.deepEqual(edit.moves, [
        { stack: 'a', to: 'carried', container: '' },
        { stack: 'b', to: 'worn', slot: 'hand' },
        { stack: 'c', to: 'give', person: 'sai' },
        { stack: 'd', to: 'left', place: 'Stray Oar', from: 'x' },
    ]);
});

test('an unknown destination, a missing item, a second move of one item and a list too long are refused', () => {
    refused({ moves: [{ stack: 'a', to: 'shelf' }] }, 'unknown destination');
    refused({ moves: [{ to: 'worn' }] }, 'no item');
    refused({ moves: [{ stack: 'a', to: 'worn' }, { stack: 'a', to: 'carried' }] }, 'one move per item');
    refused({ moves: Array.from({ length: BAG_EDIT_LIMIT + 1 }, (_, n) => ({ stack: `s${n}`, to: 'worn' })) }, 'too many');
});

test('a left place or a person must be text, and a category order must be a list of IDs', () => {
    refused({ moves: [{ stack: 'a', to: 'left', place: '' }] }, 'blank place');
    refused({ moves: [{ stack: 'a', to: 'give', person: 4 }] }, 'numeric person');
    refused({ categories: { order: 'goods' } }, 'order not a list');
    refused({ categories: { set: [{ stack: 'a', group: 3 }] } }, 'group not text');
});

test('the containers and categories lists are read as given, in order', () => {
    const edit = parseBagEdit(plainCtx(), {
        categories: { add: [{ ref: 'c1', name: 'Herbs' }], rename: [{ id: 'goods', name: 'Odds' }], order: ['goods', 'new:c1'], set: [{ stack: 'a', group: '' }] },
        containers: { add: [{ ref: 'k1', name: 'Sack' }], rename: [{ stack: 'p', name: 'Tin' }], remove: ['q'] },
    });
    assert.deepEqual(edit.categories.order, ['goods', 'new:c1']);
    assert.deepEqual(edit.containers.remove, ['q']);
    assert.deepEqual(edit.containers.add, [{ ref: 'k1', name: 'Sack' }]);
});
