// The Here view-model from the store: who is here with their newest thought and condition tags, and who just arrived, read from the state at the reply before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectHere } from '../../../ui/select/here.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { HERE_SHAPE } from '../../../ui/contract/here.js';
import { makeReader } from '../../../ui/port/sb-port.js';
import { createHost } from '../../../testkit/index.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';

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

test('condition tags come from people.condition per person, wounds red, strain amber, other blue, gear grey', () => {
  const conditions = {
    a: { tags: [{ kind: 'wounds', text: 'Hurt' }, { kind: 'strain', text: 'Winded' }, { kind: 'other', text: 'soaked' }, { kind: 'gear', text: 'cracked shield' }, { kind: 'other', text: ' ' }] },
    b: { tags: [] },
  };
  const vm = selectHere((name, args) => (name === 'people.condition' ? conditions[args?.id] ?? null : read(name, args)), chat);
  assert.deepEqual(checkShape(vm, HERE_SHAPE), []);
  assert.deepEqual(vm.people.find(person => person.personId === 'a').tags, [
    { id: 'wounds:Hurt', label: 'Hurt', tone: 'red' }, { id: 'strain:Winded', label: 'Winded', tone: 'amber' },
    { id: 'other:soaked', label: 'soaked', tone: 'blue' }, { id: 'gear:cracked shield', label: 'cracked shield', tone: 'grey' },
  ]);
  assert.deepEqual(vm.people.find(person => person.personId === 'b').tags, []);
});

// NPC State's identity query, as its adapter answers it on the page (not started in Node), for one companion.
const identity = {
  id: 'fake-identity', name: 'Fake identity', version: '1.0.0',
  queries: { 'npc.identity': (_state, args) => (args?.id === 'np_tam' || String(args?.name ?? '').toLowerCase() === 'tamsin' ? { id: 'np_tam', nativeKey: 'npc_tamsin', name: 'Tamsin' } : null) },
};

test('the real query: a wounded companion here shows a red tag, read from the store', async t => {
  const host = await createHost({ modules: [identity, checksModule, skillsModule] });
  t.after(() => host.close());
  await host.send('Hello.', 'The road is quiet.');
  const head = await host.sdk.timeline.head({});
  const made = await host.sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_tamsin'], npcs: { npc_tamsin: { id: 'npc_tamsin', name: 'Tamsin' } } } }, { cause: 'ui' });
  assert.equal(made.ok, true, made.message);
  await host.send('We go.', 'Arrows fly.\n\n<Changes>\n+ present Tamsin\n~ hit Tamsin | steps: 2 | why: an arrow in the shoulder\n</Changes>');
  const vm = selectHere(makeReader(host.sdk), host.ctx.chat);
  assert.deepEqual(checkShape(vm, HERE_SHAPE), []);
  assert.deepEqual(vm.people.map(person => [person.name, person.tags]), [['Tamsin', [{ id: 'wounds:Hurt', label: 'Hurt', tone: 'red' }]]]);
});

test('doing is the person\'s stored status; none without one', () => {
  const rows = [row('a', 'Sai', true, { status: 'Counting the coins' }), row('b', 'Bernd', true, { status: '  ' }), row('d', 'Dora', true)];
  const vm = selectHere(name => (name === 'people.list' ? rows : null), chat.slice(0, 2));
  assert.deepEqual(checkShape(vm, HERE_SHAPE), []);
  assert.deepEqual(vm.people.map(person => person.doing), ['Counting the coins', null, null]);
});
