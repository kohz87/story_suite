// The free-form table's Save part (H17): add, edit and delete are read and checked; a bad shape is refused before anything changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTable } from '../../../modules/inventory/bag-table-payload.js';
import { plainCtx } from './bag-edit.helpers.js';

const refused = (value, pattern) => assert.throws(() => parseTable(plainCtx(), value), pattern);

test('an empty or missing table is three empty lists', () => {
    assert.deepEqual(parseTable(plainCtx(), undefined), { add: [], edit: [], delete: [] });
    assert.deepEqual(parseTable(plainCtx(), {}), { add: [], edit: [], delete: [] });
});

test('a valid table is read with its defaults', () => {
    const out = parseTable(plainCtx(), {
        add: [{ ref: 'r1', name: 'Map', path: ['Gear', 'Paper'], desc: 'Of the bog road' }],
        edit: [{ stack: 's-rope', qty: 3 }, { stack: 's-bow', name: 'Longbow', path: ['Gear'] }],
        delete: ['s-lantern'],
    });
    assert.deepEqual(out.add, [{ ref: 'r1', name: 'Map', qty: 1, desc: 'Of the bog road', path: ['Gear', 'Paper'] }]);
    assert.deepEqual(out.edit, [{ stack: 's-rope', qty: 3 }, { stack: 's-bow', name: 'Longbow', path: ['Gear'] }]);
    assert.deepEqual(out.delete, ['s-lantern']);
});

test('a path of more than three levels, or a blank name, is refused', () => {
    refused({ add: [{ ref: 'r1', name: 'Map', path: ['a', 'b', 'c', 'd'] }] }, /up to 3 levels/);
    refused({ add: [{ ref: 'r1', name: '' }] }, /must be text/);
    refused({ edit: [{ stack: 's-rope', name: '   ' }] }, /must be text/);
});

test('an item edited and deleted in one Save, a repeated new ref, or an empty change are refused', () => {
    refused({ edit: [{ stack: 's-rope', qty: 2 }], delete: ['s-rope'] }, /changed and deleted/);
    refused({ add: [{ ref: 'r1', name: 'A' }, { ref: 'r1', name: 'B' }] }, /own ref/);
    refused({ edit: [{ stack: 's-rope' }] }, /names what it changes/);
});

test('a quantity must be a whole number from 1', () => {
    refused({ edit: [{ stack: 's-rope', qty: 0 }] }, /whole number/);
    refused({ edit: [{ stack: 's-rope', qty: 1.5 }] }, /whole number/);
});
