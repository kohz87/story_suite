// Core's reading of "travelling with you": the keys recorded in the policy, from the people query's names and aliases.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRAVELLING_QUERY, travelKey, travellingAt } from '../../../core/interaction/travelling.js';

test('the query is people.travelling and keys are trimmed, spaced once and lower case', () => {
    assert.equal(TRAVELLING_QUERY, 'people.travelling');
    assert.equal(travelKey('  Sai   Ko '), 'sai ko');
    assert.equal(travelKey(null), '');
});

test('travellingAt lists the sorted unique names and aliases of the answer', () => {
    const query = (name, args) => {
        assert.equal(name, 'people.travelling');
        assert.deepEqual(args, {});
        return [{ id: 'npc_sai', name: 'Sai', aliases: ['The Boy', 'sai'], present: true }, { id: 'npc_kel', name: 'Kel', aliases: [] }];
    };
    assert.deepEqual(travellingAt(query), ['kel', 'sai', 'the boy']);
});

test('travellingAt answers [] when the query is missing, throws or gives no list', () => {
    assert.deepEqual(travellingAt(undefined), []);
    assert.deepEqual(travellingAt(() => null), []);
    assert.deepEqual(travellingAt(() => { throw new Error('gone'); }), []);
    assert.deepEqual(travellingAt(() => [null, 'x']), []);
});
