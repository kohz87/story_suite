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

// (under the mark the player's name is the stored one, else the one pinned on the reply, ctx.carrier.you; the live persona is never read)
const markedCtx = (answers, { you = 'Corvan Ashe', npcs = {}, lines } = {}) => ({ ...ctxWith(answers), read: domain => (domain === 'people' ? { npcs } : null), carrier: { rules: ['youName'], ...(you ? { you } : {}), ...(lines ? { lines } : {}) } });

test('the youName mark: the first name alone is the reader when no person goes by it; without the mark it is nobody, as before', () => {
  const answers = { 'skills.reader': { name: '' }, 'persona.name': 'Corvan Ashe', 'npc.identity': null };
  const marked = markedCtx(answers);
  assert.deepEqual(routeOf(marked, 'corvan'), { reader: true });
  assert.deepEqual(routeOf(marked, 'Corvan Ashe'), { reader: true });
  assert.throws(() => routeOf({ ...ctxWith(answers), carrier: { rules: [] } }, 'Corvan'), /No one called Corvan/);
  assert.throws(() => routeOf(marked, 'Ashe'), /No one called Ashe/, 'only the first name');
  const person = markedCtx({ ...answers, 'npc.identity': { id: 'corvan', nativeKey: 'npc_corvan', name: 'Corvan Tull' } }, { npcs: { npc_corvan: { name: 'Corvan Tull' } } });
  assert.deepEqual(routeOf(person, 'Corvan'), { reader: false, id: 'corvan', key: 'npc_corvan', name: 'Corvan Tull' }, 'a person who goes by it wins');
});

test('the youName mark: a person whose name holds the word is never the reader, though their lookup does not find them by it', () => {
  // (npc.identity matches only a whole name, alias or id: "Corvan" finds nobody, yet Corvan Tull could be meant)
  const answers = { 'skills.reader': { name: '' }, 'persona.name': 'Corvan Ashe', 'npc.identity': null };
  assert.throws(() => routeOf(markedCtx(answers, { npcs: { npc_corvan_tull: { name: 'Corvan Tull', aliases: [] } } }), 'Corvan'), /No one called Corvan/);
  assert.throws(() => routeOf(markedCtx(answers, { npcs: { npc_brisk: { name: 'Brisk', aliases: ['Old Corvan'] } } }), 'Corvan'), /No one called Corvan/, 'an alias word too');
  assert.throws(() => routeOf(markedCtx(answers, { lines: [{ kind: 'npc', op: '+', name: 'Corvan' }] }), 'Corvan'), /No one called Corvan/, 'a person this reply makes, whatever the order');
  assert.throws(() => routeOf(markedCtx({ ...answers, 'packs.content': [{ name: 'Corvan Brisk' }] }), 'Corvan'), /No one called Corvan/, 'a pack cast person, met or not');
  assert.deepEqual(routeOf(markedCtx(answers, { npcs: { npc_corvan_tull: { name: 'Corvan Tull' } } }), 'Corvan Ashe'), { reader: true }, 'the whole name no one else holds');
});

test('the youName mark: the live persona name is never read; the stored name, else the pinned one, is', () => {
  const answers = { 'skills.reader': { name: '' }, 'persona.name': 'Ilse Marr', 'npc.identity': null };
  assert.deepEqual(routeOf(markedCtx(answers), 'Corvan'), { reader: true }, 'the pinned name');
  assert.throws(() => routeOf(markedCtx(answers), 'Ilse Marr'), /No one called Ilse Marr/, 'the renamed persona is not read');
  assert.throws(() => routeOf(markedCtx(answers, { you: '' }), 'Ilse'), /No one called Ilse/, 'nothing pinned: only you');
  assert.deepEqual(routeOf(markedCtx(answers, { you: '' }), 'you'), { reader: true });
  assert.deepEqual(routeOf(markedCtx({ ...answers, 'skills.reader': { name: 'Sefa Lune' } }), 'Sefa'), { reader: true }, 'the stored name first');
});
