// The "Left at <place>" group: the places in name order, each with the rows left there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { leftGroups } from '../../../modules/inventory/bag-left.js';
import { bagRow } from '../../../modules/inventory/bag-row.js';

const row = (stack, place, extra = {}) => ({ stack, name: stack, qty: 1, desc: '', place, ...extra });

test('leftGroups groups the rows by place, the places sorted by name and the rows in their order', () => {
    const groups = leftGroups([row('b', 'the Stray Oar'), row('a', 'Bluewatch'), row('c', 'the Stray Oar'), row('d', null), row('e', '')], bagRow);
    assert.deepEqual(groups.map(group => group.place), ['Bluewatch', 'the Stray Oar']);
    assert.deepEqual(groups[1].items.map(item => item.stack), ['b', 'c']);
});

test('leftGroups gives no groups when nothing is left anywhere', () => {
    assert.deepEqual(leftGroups([row('x', null)], bagRow), []);
});
