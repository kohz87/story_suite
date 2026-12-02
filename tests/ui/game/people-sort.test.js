import test from 'node:test';
import assert from 'node:assert/strict';
import { PEOPLE_SORTS, sortPeople } from '../../../ui/game/people/people-sort.js';

const PEOPLE = [
  { personId: 'b', name: 'Bernd', lastSeenTurn: 10, meters: { trust: 20, affection: 30 } },
  { personId: 'a', name: 'alma', lastSeenTurn: 42, meters: { trust: 80, affection: 10 } },
  { personId: 'c', name: 'Clover', lastSeenTurn: null, meters: { trust: -5 } },
  { personId: 'd', name: 'Dana', lastSeenTurn: 42, meters: {} },
];

test('the sort choices are Last seen, Name and Closeness, Last seen first', () => {
  assert.deepEqual(PEOPLE_SORTS.map(([key]) => key), ['last-seen', 'name', 'closeness']);
});

test('Last seen puts the most recently seen first, the unseen last, and names break ties', () => {
  assert.deepEqual(sortPeople(PEOPLE, 'last-seen').map(p => p.personId), ['a', 'd', 'b', 'c']);
  assert.deepEqual(sortPeople(PEOPLE).map(p => p.personId), ['a', 'd', 'b', 'c']);
});

test('Name sorts A to Z ignoring case', () => {
  assert.deepEqual(sortPeople(PEOPLE, 'name').map(p => p.name), ['alma', 'Bernd', 'Clover', 'Dana']);
});

test('Closeness adds trust and affection, highest first, missing numbers counting as zero', () => {
  assert.deepEqual(sortPeople(PEOPLE, 'closeness').map(p => p.personId), ['a', 'b', 'd', 'c']);
});

test('sorting returns a new array and leaves the input alone; an unknown sort is Last seen', () => {
  const before = PEOPLE.map(p => p.personId).join();
  const sorted = sortPeople(PEOPLE, 'name');
  assert.notEqual(sorted, PEOPLE);
  assert.equal(PEOPLE.map(p => p.personId).join(), before);
  assert.deepEqual(sortPeople(PEOPLE, 'nonsense').map(p => p.personId), ['a', 'd', 'b', 'c']);
  assert.deepEqual(sortPeople(null), []);
});
