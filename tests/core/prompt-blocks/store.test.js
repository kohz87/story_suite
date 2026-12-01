// The override store: all-chats and this-chat maps are separate, every write is a whole map, a format block refuses an edit, and the legacy values are adopted once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';
import { createPromptStore } from '../../../core/prompt-blocks/store.js';
import { adoptLegacy } from '../../../core/prompt-blocks/legacy.js';
import { baseOf } from '../../../core/prompt-blocks/base.js';

function fixture() {
  const registry = createBlockRegistry();
  const wording = { id: 'alpha.one', module: 'alpha', title: 'One', kind: 'wording', text: 'Built-in.' };
  registry.register(wording);
  registry.register({ id: 'alpha.shape', module: 'alpha', title: 'Shape', kind: 'format', text: '+ npc Name' });
  const host = { global: {}, chat: {}, writes: [] };
  const store = createPromptStore({
    registry,
    readGlobal: () => host.global,
    writeGlobal: map => { host.writes.push(['global', map]); host.global = map; },
    readChat: () => host.chat,
    writeChat: map => { host.writes.push(['chat', map]); host.chat = map; },
  });
  return { registry, wording, host, store };
}

test('set writes the all-chats map by default and the this-chat map on request; the two never share a write', () => {
  const { host, store, wording } = fixture();
  store.set('alpha.one', 'All chats.');
  store.set('alpha.one', 'This chat.', 'chat');
  assert.equal(host.global['alpha.one'].text, 'All chats.');
  assert.equal(host.chat['alpha.one'].text, 'This chat.');
  assert.equal(host.global['alpha.one'].base, baseOf(wording));
  assert.deepEqual(host.writes.map(([scope]) => scope), ['global', 'chat']);
});

test('reset removes only that scope’s override; keep rewrites its base against the current default', () => {
  const { host, store, registry } = fixture();
  store.set('alpha.one', 'All chats.');
  store.set('alpha.one', 'This chat.', 'chat');
  store.reset('alpha.one', 'chat');
  assert.deepEqual(host.chat, {});
  assert.equal(host.global['alpha.one'].text, 'All chats.');
  const changed = { id: 'alpha.one', module: 'alpha', title: 'One', kind: 'wording', text: 'Release two.' };
  registry.setModuleBlocks('alpha', [changed, registry.get('alpha.shape')]);
  store.keep('alpha.one');
  assert.equal(host.global['alpha.one'].base, baseOf(changed));
});

test('a format block refuses an edit, and an unknown block or scope is an error', () => {
  const { store } = fixture();
  assert.throws(() => store.set('alpha.shape', 'Edited.'), /read-only/);
  assert.throws(() => store.set('nope.none', 'x'), /No prompt block/);
  assert.throws(() => store.set('alpha.one', 'x', 'elsewhere'), /Unknown prompt override scope/);
});

test('legacy values become overrides once: blank and default texts are not adopted, the adoption flag stops a second read', () => {
  const legacy = { 'npc-state-delta': { mine: 'My own rubric.' }, 'story-director': { arc: 'x' } };
  const blocks = [
    { id: 'npc.mine', module: 'npc-state', title: 'Mine', kind: 'wording', text: 'Built-in rubric.', legacy: { module: 'npc-state-delta', field: 'mine' } },
    { id: 'npc.blank', module: 'npc-state', title: 'Blank', kind: 'wording', text: 'Built-in rubric.', legacy: { module: 'npc-state-delta', field: 'blank' } },
    { id: 'npc.same', module: 'npc-state', title: 'Same', kind: 'wording', text: 'Same.', legacy: { module: 'npc-state-delta', field: 'same' } },
  ];
  const first = adoptLegacy({ blocks, legacyValues: { ...legacy, 'npc-state-delta': { ...legacy['npc-state-delta'], same: 'Same.' } } });
  assert.deepEqual(Object.keys(first.global), ['npc.mine']);
  assert.equal(first.global['npc.mine'].text, 'My own rubric.');
  assert.equal(first.adopted, true);
  const second = adoptLegacy({ global: {}, adopted: true, blocks, legacyValues: legacy });
  assert.deepEqual(second.global, {});
});

test('legacy adoption never replaces an override already stored', () => {
  const blocks = [{ id: 'npc.mine', module: 'npc-state', title: 'Mine', kind: 'wording', text: 'Built-in.', legacy: { module: 'm', field: 'f' } }];
  const stored = { 'npc.mine': { text: 'Already mine.', base: 'abc' } };
  const got = adoptLegacy({ global: stored, legacyValues: { m: { f: 'Old.' } }, blocks });
  assert.equal(got.global['npc.mine'].text, 'Already mine.');
});
