import test from 'node:test';
import assert from 'node:assert/strict';
import { collectPeople } from '../../../ui/game/people/people-collect.js';

const VM = {
  here: [{ personId: 'bernd', name: 'Bernd' }, { personId: 'sai', name: 'Sai', inParty: true }],
  elsewhere: [{ personId: 'clover', name: 'Clover', lastSeenTurn: 40 }, { personId: 'gone', name: 'Gone', away: true, lastPlace: 'the mill' }],
  deceased: [{ personId: 'old', name: 'Old Tam', lastSeenTurn: 3 }],
  dormant: [{ personId: 'mira', name: 'Mira' }],
};

test('each met person appears once, with the state that picks their section', () => {
  const people = collectPeople(VM);
  assert.deepEqual(people.map(p => p.personId), ['bernd', 'sai', 'clover', 'gone', 'old', 'mira']);
  const state = id => people.find(p => p.personId === id).state;
  assert.equal(state('sai'), 'with-you');
  assert.equal(state('bernd'), 'here');
  assert.equal(state('clover'), 'elsewhere');
  assert.equal(state('gone'), 'away');
  assert.equal(state('old'), 'dead');
  assert.equal(state('mira'), 'elsewhere');
});

test('a dead person listed also in the scene is dead, and a companion who is dead is not with you', () => {
  const people = collectPeople({ here: [{ personId: 'x', name: 'X', inParty: true }], deceased: [{ personId: 'x', name: 'X' }] });
  assert.deepEqual(people.map(p => [p.personId, p.state]), [['x', 'dead']]);
});

test('the card keeps its fields, with lastSeenTurn and meters defaulted', () => {
  const [bernd, clover] = collectPeople(VM).filter(p => ['bernd', 'clover'].includes(p.personId));
  assert.equal(bernd.lastSeenTurn, null);
  assert.deepEqual(bernd.meters, {});
  assert.equal(clover.lastSeenTurn, 40);
  assert.equal(clover.name, 'Clover');
});

test('a missing list, a bad entry or a missing personId does not break it, and nobody is invented', () => {
  assert.deepEqual(collectPeople({}), []);
  assert.deepEqual(collectPeople({ here: [null, 'x', { personId: 'a', name: 'A' }] }).map(p => p.personId), ['a']);
  assert.deepEqual(collectPeople({ here: [{ name: 'Nameless id' }] }).map(p => p.name), ['Nameless id']);
});
