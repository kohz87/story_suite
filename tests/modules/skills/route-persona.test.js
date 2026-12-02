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
