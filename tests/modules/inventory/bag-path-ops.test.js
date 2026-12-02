// Comparing category paths (H17): keys ignore case and tell levels apart; the path limits the Bag text reads by.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathKey } from '../../../modules/inventory/bag-path-ops.js';
import { BAG_PATH_DEPTH, BAG_SEGMENT_MAX } from '../../../modules/inventory/bag-path.js';

test('a path key ignores case and tells levels apart', () => {
    assert.equal(pathKey(['Gear', 'Bows']), pathKey(['gear', 'BOWS']));
    assert.notEqual(pathKey(['Gear', 'Bows']), pathKey(['GearBows']));
    assert.notEqual(pathKey(['Gear', 'Bows']), pathKey(['Gear']));
    assert.equal(pathKey([]), '');
});

test('a path is up to three levels of up to 40 characters', () => {
    assert.equal(BAG_PATH_DEPTH, 3);
    assert.equal(BAG_SEGMENT_MAX, 40);
});
