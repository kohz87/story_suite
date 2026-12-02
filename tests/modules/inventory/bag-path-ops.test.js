// Comparing and renaming category paths (H17): keys ignore case, a path is inside a group, and a group's rename rewrites the levels below it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathKey, isUnder, renameUnder } from '../../../modules/inventory/bag-path-ops.js';

test('a path key ignores case and tells levels apart', () => {
    assert.equal(pathKey(['Gear', 'Bows']), pathKey(['gear', 'BOWS']));
    assert.notEqual(pathKey(['Gear', 'Bows']), pathKey(['GearBows']));
    assert.notEqual(pathKey(['Gear', 'Bows']), pathKey(['Gear']));
    assert.equal(pathKey([]), '');
});

test('a path is under a group when it starts with the group\'s levels; the empty group holds everything', () => {
    assert.equal(isUnder(['Gear', 'Bows'], ['Gear']), true);
    assert.equal(isUnder(['gear', 'Bows'], ['GEAR']), true);
    assert.equal(isUnder(['Gear'], ['Gear']), true);
    assert.equal(isUnder(['Gear'], ['Gear', 'Bows']), false);
    assert.equal(isUnder(['Food'], ['Gear']), false);
    assert.equal(isUnder(['Food'], []), true);
});

test('renaming a group rewrites its levels and keeps the levels below', () => {
    assert.deepEqual(renameUnder(['Gear', 'Weapons', 'Bows'], ['Gear'], ['Kit']), ['Kit', 'Weapons', 'Bows']);
    assert.deepEqual(renameUnder(['Gear', 'Weapons', 'Bows'], ['Gear', 'Weapons'], ['Gear', 'Arms']), ['Gear', 'Arms', 'Bows']);
    assert.deepEqual(renameUnder(['Gear', 'Weapons', 'Bows'], ['Gear', 'Weapons'], ['Arms']), ['Arms', 'Bows']);
    assert.deepEqual(renameUnder(['Food'], ['Gear'], ['Kit']), ['Food']);
    assert.deepEqual(renameUnder(['Gear'], ['Gear'], ['Kit', 'Arms']), ['Kit', 'Arms']);
});
