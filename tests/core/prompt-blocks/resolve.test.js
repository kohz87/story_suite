// Override order: this chat's override, then the all-chats one, then the default. Format blocks are always the default. Default-changed detection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';
import { resolveAll, resolveBlock } from '../../../core/prompt-blocks/resolve.js';
import { baseOf, isStale } from '../../../core/prompt-blocks/base.js';
import { readOverrides, setOverride, keepMine, clearOverride } from '../../../core/prompt-blocks/overrides.js';

const block = { id: 'alpha.one', module: 'alpha', title: 'One', kind: 'wording', text: 'Built-in [[max]] text.' };
const fixed = { id: 'alpha.shape', module: 'alpha', title: 'Shape', kind: 'format', text: '+ npc Name' };

test('with no override the default is sent, with its tokens filled', () => {
  const got = resolveBlock(block, { values: { max: 4 } });
  assert.deepEqual(got, { id: 'alpha.one', text: 'Built-in 4 text.', source: 'default', readOnly: false, stale: false });
});

test('the all-chats override beats the default; a this-chat override beats the all-chats one', () => {
  const global = { 'alpha.one': { text: 'All chats.', base: baseOf(block) } };
  const chat = { 'alpha.one': { text: 'This chat.', base: baseOf(block) } };
  assert.equal(resolveBlock(block, { global }).text, 'All chats.');
  assert.equal(resolveBlock(block, { global }).source, 'global');
  assert.equal(resolveBlock(block, { global, chat }).text, 'This chat.');
  assert.equal(resolveBlock(block, { global, chat }).source, 'chat');
  assert.equal(resolveBlock(block, { chat }).source, 'chat');
});

test('a blank override counts as none, so the layer below it is used', () => {
  const global = { 'alpha.one': { text: '   ', base: baseOf(block) } };
  assert.equal(resolveBlock(block, { global }).source, 'default');
});

test('a format block is always its default, whatever is stored for it', () => {
  const global = { 'alpha.shape': { text: 'Edited shape.', base: baseOf(fixed) } };
  const got = resolveBlock(fixed, { global });
  assert.equal(got.text, '+ npc Name');
  assert.equal(got.readOnly, true);
  assert.equal(got.source, 'default');
});

test('an override written against an older default is stale; the same default is not', () => {
  const old = { text: 'Mine.', base: 'deadbeef' };
  assert.equal(isStale(old, block), true);
  assert.equal(isStale({ text: 'Mine.', base: baseOf(block) }, block), false);
  assert.equal(isStale(undefined, block), false);
  const got = resolveBlock(block, { global: { 'alpha.one': old } });
  assert.equal(got.stale, true);
  assert.equal(got.text, 'Mine.');
});

test('a changed default is seen as stale until Keep mine writes the override against it; Use new drops it', () => {
  const v1 = { id: 'alpha.one', module: 'alpha', title: 'One', kind: 'wording', text: 'Release one.' };
  const v2 = { ...v1, text: 'Release two.' };
  let map = setOverride({}, v1, 'Mine.');
  assert.equal(resolveBlock(v2, { global: map }).stale, true);
  map = keepMine(map, v2);
  assert.equal(resolveBlock(v2, { global: map }).stale, false);
  assert.equal(resolveBlock(v2, { global: map }).text, 'Mine.');
  assert.deepEqual(clearOverride(map, 'alpha.one'), {});
  assert.equal(resolveBlock(v2, { global: clearOverride(map, 'alpha.one') }).text, 'Release two.');
});

test('setOverride stores nothing for blank text or for the built-in text itself', () => {
  assert.deepEqual(setOverride({}, block, '  '), {});
  assert.deepEqual(setOverride({}, block, block.text), {});
  assert.deepEqual(setOverride({}, block, 'Mine.'), { 'alpha.one': { text: 'Mine.', base: baseOf(block) } });
});

test('readOverrides drops anything that is not a usable entry', () => {
  const raw = { ok: { text: 'x', base: 'y' }, blank: { text: ' ', base: 'y' }, nobase: { text: 'x' }, list: [1], nul: null };
  assert.deepEqual(readOverrides(raw), { ok: { text: 'x', base: 'y' } });
  assert.deepEqual(readOverrides('nope'), {});
});

test('resolveAll gives every registered block its text, keyed by id', () => {
  const registry = createBlockRegistry();
  registry.register(block);
  registry.register(fixed);
  const all = resolveAll(registry, { values: { max: 2 } });
  assert.deepEqual(Object.keys(all), ['alpha.one', 'alpha.shape']);
  assert.equal(all['alpha.one'].text, 'Built-in 2 text.');
});
