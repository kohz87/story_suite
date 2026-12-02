import test from 'node:test';
import assert from 'node:assert/strict';
import { PEOPLE_FILTERS, inFilter, matchesSearch, narrowPeople } from '../../../ui/game/people/people-narrow.js';

const PEOPLE = [
  { personId: 'sai', name: 'Sai', role: 'scout', state: 'with-you', lastPlace: null },
  { personId: 'bernd', name: 'Bernd', aliases: ['the miller'], state: 'here', where: 'the mill' },
  { personId: 'clover', name: 'Clover Inkwell', role: 'clerk', state: 'elsewhere', lastPlace: 'the Guild Office' },
  { personId: 'gone', name: 'Gone Man', state: 'away', lastPlace: 'the docks' },
  { personId: 'old', name: 'Old Tam', state: 'dead' },
];

test('the filter row is All, With you, Here, Elsewhere, Dead', () => {
  assert.deepEqual(PEOPLE_FILTERS.map(([key]) => key), ['all', 'with-you', 'here', 'elsewhere', 'dead']);
});

test('All shows everyone; each filter shows its own states, and Elsewhere includes the away', () => {
  const ids = filter => narrowPeople(PEOPLE, { filter }).map(p => p.personId);
  assert.deepEqual(ids('all'), ['sai', 'bernd', 'clover', 'gone', 'old']);
  assert.deepEqual(ids('with-you'), ['sai']);
  assert.deepEqual(ids('here'), ['bernd']);
  assert.deepEqual(ids('elsewhere'), ['clover', 'gone']);
  assert.deepEqual(ids('dead'), ['old']);
  assert.equal(inFilter({ state: 'with-you' }, 'here'), false);
  assert.equal(inFilter({ state: 'dead' }, 'mystery'), true);
});

test('search matches name, aliases, role and place across every state, ignoring case', () => {
  const ids = query => narrowPeople(PEOPLE, { query }).map(p => p.personId);
  assert.deepEqual(ids('INKWELL'), ['clover']);
  assert.deepEqual(ids('miller'), ['bernd']);
  assert.deepEqual(ids('clerk'), ['clover']);
  assert.deepEqual(ids('docks'), ['gone']);
  assert.deepEqual(ids('the mill'), ['bernd']);
  assert.deepEqual(ids('   '), ['sai', 'bernd', 'clover', 'gone', 'old']);
});

test('search and filter together narrow the same list; a search with no match is empty', () => {
  assert.deepEqual(narrowPeople(PEOPLE, { filter: 'here', query: 'clerk' }), []);
  assert.deepEqual(narrowPeople(PEOPLE, { filter: 'dead', query: 'tam' }).map(p => p.personId), ['old']);
  assert.equal(matchesSearch({ name: 'Ann' }, 'ann bob'), false);
  assert.deepEqual(narrowPeople(null), []);
});
