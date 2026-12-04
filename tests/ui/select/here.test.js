// The Here view-model from the store: who is here with their newest thought, and who just arrived, read from the state at the reply before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectHere } from '../../../ui/select/here.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { HERE_SHAPE } from '../../../ui/contract/here.js';

const row = (id, name, present, extra = {}) => ({ id, name, aliases: [], present, lifeState: 'alive', followed: false, portrait: null, ...extra });
const NOW = [row('a', 'Sai', true, { aliases: ['the archer'] }), row('b', 'Bernd', true), row('c', 'Clover', false)];
const BEFORE = [row('a', 'Sai', true), row('b', 'Bernd', false), row('c', 'Clover', false)];
const chat = [{ is_user: true, mes: 'Go.' }, { mes: 'One.' }, { is_user: true, mes: 'On.' }, { mes: 'Two.' }];
const read = (name, args) => {
  if (name === 'people.list') return args?.asOf === 1 ? BEFORE : NOW;
  if (name === 'people.travelling') return [{ id: 'a' }];
  if (name === 'chatter.head') return [{ name: 'The Archer', text: 'Three minutes?' }, { name: 'Nobody', text: 'x' }];
  return null;
};

test('people here with their thought and travelling mark; someone absent at the reply before has just arrived', () => {
  const vm = selectHere(read, chat);
  assert.deepEqual(checkShape(vm, HERE_SHAPE), []);
  assert.deepEqual(vm.people.map(person => [person.personId, person.thought, person.travelling]), [['a', 'Three minutes?', true], ['b', null, false]]);
  assert.deepEqual(vm.arrived, ['b']);
});

test('without the travelling query the mark is left unset', () => {
  const vm = selectHere((name, args) => (name === 'people.travelling' ? null : read(name, args)), chat);
  assert.deepEqual(vm.people.map(person => 'travelling' in person), [false, false]);
});

test('with no reply before the newest nobody has just arrived, and a chat with no people gives none', () => {
  assert.deepEqual(selectHere(read, chat.slice(0, 2)).arrived, []);
  assert.deepEqual(selectHere(() => null, chat), { people: [], arrived: [] });
});
