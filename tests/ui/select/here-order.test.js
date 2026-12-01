// Here order: travelling people first, the arrived flag, and "just arrived" as a pure set difference.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isTravelling, justArrived, orderHere } from '../../../ui/select/here-order.js';

test('travelling people come first and keep their stored order within each group', () => {
  const people = [{ personId: 'a' }, { personId: 'b', travelling: true }, { personId: 'c', inParty: true }, { personId: 'd', followed: true }];
  assert.deepEqual(orderHere(people).map(p => p.personId), ['b', 'c', 'a', 'd']);
});

test('the NPC State travelling mark wins over followed and party', () => {
  assert.equal(isTravelling({ followed: true, travelling: false }), false);
  assert.equal(isTravelling({ travelling: true }), true);
  assert.equal(isTravelling({}), false);
  assert.equal(isTravelling({ followed: true }), false, 'Follow is the reader\'s attention mark, not travelling with you');
});

test('arrived flags come from the ids given, and an unknown earlier reply tags nobody', () => {
  const cards = orderHere([{ personId: 'x' }, { personId: 'y' }], { arrived: ['y'] });
  assert.deepEqual(cards.map(c => [c.personId, c.arrived]), [['x', false], ['y', true]]);
  assert.deepEqual(justArrived(['x', 'y'], null), []);
  assert.deepEqual(justArrived(['x', 'y'], ['x']), ['y']);
});

test('no people gives an empty list, and non-objects are dropped', () => {
  assert.deepEqual(orderHere(undefined), []);
  assert.deepEqual(orderHere([null, 'sai', { personId: 'z' }]).map(p => p.personId), ['z']);
});
