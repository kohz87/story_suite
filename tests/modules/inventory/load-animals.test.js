// Mounts and carts add to the reader's load only while they travel with the party.
import test from 'node:test';
import assert from 'node:assert/strict';
import { animalsCarry, animalsOf } from '../../../modules/inventory/load-animals.js';

test('a cart counts its kind carry times its count, a pony its own kind carry', () => {
    const rows = [
        { name: 'Two carts', kind: 'cart', count: 2, where: '' },
        { name: 'Pony', kind: 'pony', where: '' },
    ];
    assert.deepEqual(animalsOf(rows, { place: 'Ersveil' }).map(({ name, carry }) => [name, carry]), [['Two carts', 120], ['Pony', 30]]);
});

test('a row with its own carry uses it instead of its kind', () => {
    const [row] = animalsOf([{ name: 'Old wagon', kind: 'cart', carry: 200, count: 1, where: '' }]);
    assert.equal(row.carry, 200);
});

test('a mount stabled elsewhere does not add to the load', () => {
    const rows = [{ name: 'Mare', kind: 'horse', where: 'stabled at the Stray Oar' }];
    const [row] = animalsOf(rows, { place: 'Ersveil' });
    assert.equal(row.withParty, false);
    assert.equal(animalsCarry([row]), 0);
});

test('a mount ridden by a named crew member travels with the party', () => {
    const rows = [{ name: 'Grey', kind: 'horse', where: 'ridden by Wessel' }];
    const [row] = animalsOf(rows, { place: 'Ersveil', crew: [] });
    assert.equal(row.withParty, true);
    assert.equal(animalsCarry([row]), 40);
});

test('animalsCarry sums only the animals that travel', () => {
    const animals = animalsOf([
        { name: 'Cart', kind: 'cart', where: '' },
        { name: 'Barge', kind: 'barge', where: 'moored at the quay' },
        { name: 'Mule', kind: 'mule', where: 'led by Sai' },
    ], { place: 'Ersveil', crew: ['Sai'] });
    assert.equal(animalsCarry(animals), 60 + 50);
});

test('rows without a name are left out, and no rows gives an empty list', () => {
    assert.deepEqual(animalsOf([{ kind: 'cart' }, { name: '  ', kind: 'cart' }, null]), []);
    assert.deepEqual(animalsOf(undefined), []);
    assert.equal(animalsCarry([]), 0);
});
