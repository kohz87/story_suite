import test from 'node:test';
import assert from 'node:assert/strict';
import { STATS, statForCheck } from '../../../modules/checks/stat-words.js';
import { TOPIC_NAMES, topicsOf } from '../../../modules/checks/topics.js';

test('a written stat wins over the words; the words suggest a stat; anything else is WIS', () => {
    assert.deepEqual(STATS, ['STR', 'VIT', 'AGI', 'DEX', 'INT', 'WIS', 'CHA']);
    assert.equal(statForCheck('Archery', 'dex'), 'DEX');
    assert.equal(statForCheck('climbing'), 'STR');
    assert.equal(statForCheck('persuade'), 'CHA');
    assert.equal(statForCheck('str'), 'STR', 'a stat name as the words');
    assert.equal(statForCheck('dance'), 'WIS');
    assert.equal(statForCheck('gardening', 'LUK'), 'WIS', 'LUK is not a stat here');
});

test('topics are the table names the words fall under, in the table order', () => {
    assert.equal(TOPIC_NAMES.length, 14);
    assert.deepEqual(topicsOf('sneak past the guard'), ['stealth']);
    assert.deepEqual(topicsOf('Persuade the guard'), ['social']);
    assert.deepEqual(topicsOf('mending boots'), ['craft']);
    assert.deepEqual(topicsOf('nothing here'), []);
    assert.deepEqual(topicsOf(undefined), []);
});
