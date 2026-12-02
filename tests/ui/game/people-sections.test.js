import test from 'node:test';
import assert from 'node:assert/strict';
import { PEOPLE_SECTIONS, groupPeople } from '../../../ui/game/people/people-sections.js';

const PEOPLE = [
  { personId: 'o', name: 'Old Tam', state: 'dead', lastSeenTurn: 1 },
  { personId: 'c', name: 'Clover', state: 'elsewhere', lastSeenTurn: 30 },
  { personId: 's', name: 'Sai', state: 'with-you', lastSeenTurn: 50 },
  { personId: 'b', name: 'Bernd', state: 'here', lastSeenTurn: 49 },
  { personId: 'g', name: 'Gone Man', state: 'away', lastSeenTurn: 20 },
  { personId: 'm', name: 'Mira', state: 'elsewhere', lastSeenTurn: 5 },
];

test('the sections come in the order With you, Here, Met elsewhere, Away, Dead', () => {
  assert.deepEqual(PEOPLE_SECTIONS.map(s => s.title), ['With you', 'Here', 'Met elsewhere', 'Away', 'Dead']);
  assert.deepEqual(groupPeople(PEOPLE).map(s => s.title), ['With you', 'Here', 'Met elsewhere', 'Away', 'Dead']);
});

test('each section has its people and a count, sorted by the chosen sort', () => {
  const groups = groupPeople(PEOPLE, 'last-seen');
  const byKey = Object.fromEntries(groups.map(g => [g.key, g]));
  assert.equal(byKey['elsewhere'].count, 2);
  assert.deepEqual(byKey['elsewhere'].people.map(p => p.personId), ['c', 'm']);
  assert.deepEqual(byKey['with-you'].people.map(p => p.personId), ['s']);
  assert.deepEqual(byKey['away'].people.map(p => p.personId), ['g']);
  assert.deepEqual(groupPeople(PEOPLE, 'name').find(g => g.key === 'elsewhere').people.map(p => p.name), ['Clover', 'Mira']);
});

test('a section with nobody is left out, and nothing is added to the people', () => {
  const groups = groupPeople(PEOPLE.filter(p => p.state !== 'away'));
  assert.deepEqual(groups.map(g => g.key), ['with-you', 'here', 'elsewhere', 'dead']);
  assert.deepEqual(groupPeople([]), []);
  assert.equal(groupPeople(PEOPLE).reduce((n, g) => n + g.count, 0), PEOPLE.length);
});
