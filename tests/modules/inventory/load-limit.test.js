// The fixed load limit: the default is the old default-strength capacity, and a setting is held to its bounds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOAD_LIMIT, loadLimitOf } from '../../../modules/inventory/load-limit.js';

test('the default fixed load is what a default-strength reader carried', () => {
    assert.equal(LOAD_LIMIT.default, 30);
    assert.equal(loadLimitOf(undefined), 30);
    assert.equal(loadLimitOf(null), 30);
});

test('a whole number setting is used as it is, a text of digits too', () => {
    assert.equal(loadLimitOf(45), 45);
    assert.equal(loadLimitOf('40'), 40);
    assert.equal(loadLimitOf(' 12 '), 12);
});

test('a setting is held to the bounds and rounded', () => {
    assert.equal(loadLimitOf(0), LOAD_LIMIT.min);
    assert.equal(loadLimitOf(-5), LOAD_LIMIT.min);
    assert.equal(loadLimitOf(9999), LOAD_LIMIT.max);
    assert.equal(loadLimitOf(12.6), 13);
});

test('text that is not a number reads as the default', () => {
    assert.equal(loadLimitOf('lots'), 30);
    assert.equal(loadLimitOf(''), 30);
    assert.equal(loadLimitOf(NaN), 30);
    assert.equal(loadLimitOf(Infinity), 30);
});
