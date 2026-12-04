// The give and take lines: `- item X | to: Person` gives, `+ item X | from: Person` takes back when Person holds a keepsake of X.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepsakeLineOf } from '../../../modules/inventory/keepsake-line.js';
import { line } from './helpers/fake-ctx.js';

test('a minus line with to: gives the item to that person', () => {
    assert.deepEqual(keepsakeLineOf(line('-', 'item', 'Yew bow', { to: 'Sai' })), { op: 'give', person: 'Sai' });
});

test('a minus line with no to: or a blank one is not a give', () => {
    assert.equal(keepsakeLineOf(line('-', 'item', 'Yew bow', {})), null);
    assert.equal(keepsakeLineOf(line('-', 'item', 'Yew bow', { to: '  ' })), null);
});

test('a plus line with from: takes the item back when that person holds it', () => {
    assert.deepEqual(keepsakeLineOf(line('+', 'item', 'Yew bow', { from: 'sai' }), ['Sai', 'Ys']), { op: 'take', person: 'Sai' });
});

test('a plus line whose from: names no holder is not a take (a place or an origin)', () => {
    assert.equal(keepsakeLineOf(line('+', 'item', 'Yew bow', { from: 'the Stray Oar' }), ['Sai']), null);
    assert.equal(keepsakeLineOf(line('+', 'item', 'Yew bow', { from: 'Sai' }), []), null);
    assert.equal(keepsakeLineOf(line('+', 'item', 'Yew bow', {}), ['Sai']), null);
});

test('other ops are not give or take lines', () => {
    assert.equal(keepsakeLineOf(line('~', 'item', 'Yew bow', { to: 'Sai' }), ['Sai']), null);
    assert.equal(keepsakeLineOf(null), null);
});
