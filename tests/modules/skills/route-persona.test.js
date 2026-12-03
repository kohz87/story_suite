import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeOf } from '../../../modules/skills/condition-route.js';

const ctxWith = answers => ({
  query: (name) => { if (!(name in answers)) throw new Error('no query'); return answers[name]; },
  fail: (code, message) => { throw Object.assign(new Error(message), { code }); },
});

test('a wounds line for the persona by name is the reader even before Edit stored a name', () => {
  const ctx = ctxWith({ 'skills.reader': { name: '' }, 'persona.name': 'Rav', 'npc.identity': null });
  assert.deepEqual(routeOf(ctx, 'Rav'), { reader: true });
  assert.deepEqual(routeOf(ctx, 'you'), { reader: true });
});

test('the stored name still wins, and an unknown name is nobody', () => {
  const ctx = ctxWith({ 'skills.reader': { name: 'Rav' }, 'persona.name': 'Someone', 'npc.identity': null });
  assert.deepEqual(routeOf(ctx, 'rav'), { reader: true });
  assert.throws(() => routeOf(ctx, 'Sai'), /No one called Sai/);
});

test('the youName mark: the persona\'s first name alone is the reader when no person goes by it; without the mark it is nobody, as before', () => {
  const answers = { 'skills.reader': { name: '' }, 'persona.name': 'Corvan Ashe', 'npc.identity': null };
  const marked = { ...ctxWith(answers), carrier: { rules: ['youName'] } };
  assert.deepEqual(routeOf(marked, 'corvan'), { reader: true });
  assert.throws(() => routeOf({ ...ctxWith(answers), carrier: { rules: [] } }, 'Corvan'), /No one called Corvan/);
  assert.throws(() => routeOf(marked, 'Ashe'), /No one called Ashe/, 'only the first name');
  const person = { ...ctxWith({ ...answers, 'npc.identity': { id: 'corvan', nativeKey: 'npc_corvan', name: 'Corvan Tull' } }), carrier: { rules: ['youName'] } };
  assert.deepEqual(routeOf(person, 'Corvan'), { reader: false, id: 'corvan', key: 'npc_corvan', name: 'Corvan Tull' }, 'a person who goes by it wins');
});
