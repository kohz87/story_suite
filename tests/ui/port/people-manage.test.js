// F27: the dossier's Edit, Delete and Mark alive are answered through NPC State's public handle, and the port says it can.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { activeEditWindow, assertInEditWindow, editWindowButton } from '../helpers/edit-window.js';
import { manageCommand, MANAGE_NAMES } from '../../../ui/port/people-manage.js';
import { pageHandles } from '../../../modules/people/runtime/handles.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { ASKS_KEY } from '../../../modules/people/death-check/asks.js';

const sdk = { command: async () => ({ ok: true }), modules: () => [] };

test('the port answers npc.edit, npc.delete, npc.markAlive and npc.add itself, and still has nobody for Merge', async () => {
  const seen = [];
  pageHandles.deltaApi = { openEditor: id => { seen.push(['edit', id]); return true; }, deleteNpc: async id => { seen.push(['delete', id]); return true; },
    updateLifeState: async (id, choice, options) => { seen.push(['alive', id, choice, options.chatKey]); return true; }, uiStatus: () => ({ chatKey: 'chat-1' }), addNpc: name => { seen.push(['add', name]); } };
  try {
    const port = createSbPort({ sdk });
    for (const name of MANAGE_NAMES) assert.equal(port.can(name), true, name);
    assert.equal(port.can('npc.merge'), false);
    for (const name of ['npc.edit', 'npc.delete', 'npc.markAlive', 'npc.add']) assert.deepEqual(await port.command(name, { personId: 'np_1' }), { ok: true });
    assert.deepEqual(seen, [['edit', 'np_1'], ['delete', 'np_1'], ['alive', 'np_1', 'alive', 'chat-1'], ['add', '']]);
  } finally { pageHandles.deltaApi = null; }
});

test('a refusal says why: no person, no NPC State, nothing found, a throw, no chat to change', async () => {
  const ok = { openEditor: () => false, deleteNpc: async () => false, updateLifeState: async () => false, uiStatus: () => ({ chatKey: 'c' }) };
  assert.equal((await manageCommand('npc.delete', {}, ok)).ok, false);
  assert.match((await manageCommand('npc.delete', { personId: 'a' }, null)).message, /not running/);
  assert.match((await manageCommand('npc.edit', { personId: 'a' }, ok)).message, /no NPC State dossier/);
  assert.match((await manageCommand('npc.delete', { personId: 'a' }, ok)).message, /could not be deleted/);
  assert.match((await manageCommand('npc.markAlive', { personId: 'a' }, ok)).message, /marked alive/);
  assert.match((await manageCommand('npc.markAlive', { personId: 'a' }, { ...ok, uiStatus: () => ({}) })).message, /marked alive/);
  assert.match((await manageCommand('npc.delete', { personId: 'a' }, { ...ok, deleteNpc: async () => { throw new Error('disk full'); } })).message, /disk full/);
});

test('npc.edit hands NPC State a mount that opens the editor in the edit window, with the editor\'s own Save', async () => {
  const doc = installFakeDom();
  let mount = null;
  const api = { openEditor: (id, options) => { mount = options?.mount; return true; } };
  assert.deepEqual(await manageCommand('npc.edit', { personId: 'np_1' }, api), { ok: true });
  assert.equal(typeof mount, 'function');
  const saved = [];
  const content = doc.createElement('div');
  content.append(doc.createElement('input'));
  let closed = 0;
  mount({ title: 'Edit Yunyun', content, onSave: async () => { saved.push('save'); return true; }, onCancel: () => saved.push('cancel'), onClose: () => { closed += 1; } });
  assertInEditWindow(content);
  assert.equal(activeEditWindow().querySelector('.ew-title').textContent, 'Edit Yunyun');
  assert.equal(editWindowButton('save').textContent, 'Save dossier');
  editWindowButton('save').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(saved, ['save']);
  assert.equal(activeEditWindow(), null);
  assert.equal(closed, 1);
});

test('the death question: Mark dead records the death as Edit\'s Deceased does and closes it; Not dead only closes it; both through the port, announced', async () => {
  const seen = [];
  pageHandles.deltaApi = { updateLifeState: async (id, choice, options) => { seen.push([id, choice, options.chatKey]); return true; }, uiStatus: () => ({ chatKey: 'chat-1' }) };
  const ctx = { chatMetadata: { [ASKS_KEY]: [{ id: 'np_1', name: 'Hessa', index: 4 }, { id: 'np_2', name: 'Brelka', index: 4 }] } };
  try {
    const port = createSbPort({ sdk, chat: () => ctx });
    const heard = [];
    port.on?.('change', answer => heard.push(answer));
    assert.deepEqual(await port.command('npc.markDead', { personId: 'np_1' }), { ok: true });
    assert.deepEqual(seen, [['np_1', 'deceased', 'chat-1']]);
    assert.deepEqual(await port.command('npc.notDead', { personId: 'np_2' }), { ok: true });
    assert.deepEqual(seen.length, 1, 'Not dead changes no record');
    assert.deepEqual(ctx.chatMetadata[ASKS_KEY], []);
    assert.match((await port.command('npc.notDead', { personId: 'np_2' })).message, /already closed/);
  } finally { pageHandles.deltaApi = null; }
  const refuses = { updateLifeState: async () => false, uiStatus: () => ({ chatKey: 'c' }) };
  const kept = { chatMetadata: { [ASKS_KEY]: [{ id: 'np_1', name: 'Hessa', index: 4 }] } };
  assert.match((await manageCommand('npc.markDead', { personId: 'np_1' }, refuses, kept)).message, /marked dead/);
  assert.equal(kept.chatMetadata[ASKS_KEY].length, 1, 'a refused death keeps the question');
});
