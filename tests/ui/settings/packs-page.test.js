import test from 'node:test';
import assert from 'node:assert/strict';
import { mountSettings } from './sections/mount.js';

const tick = () => new Promise(resolve => setImmediate(resolve));
const fresh = packs => ({ packs });
const PACK = (name, on = true) => ({ id: name, name, version: '1.0.0', kind: 'pack', size: '1 KB', status: 'up to date', on, updateVersion: null, detail: '1 item', problem: null, inUse: false, use: 'switch' });

test('an import says what happened and the list is read again from the host', async () => {
  const live = { rows: [PACK('old')], trackers: { rows: [], count: 0, cap: 28, canAdd: true } };
  const sent = [];
  const { page, ov } = mountSettings({}, {
    onAction: async (key, value) => { sent.push([key, value]); live.rows = [PACK('old'), PACK('new')]; return { ok: true, text: 'Installed new.', errors: ['Ignored: a field'] }; },
    onView: name => (name === 'settings' ? fresh(live) : null),
  });
  const input = page('packs').querySelectorAll('input').find(i => i.getAttribute('type') === 'file');
  input.files = ['f'];
  input.dispatch('change');
  await tick();
  assert.deepEqual(sent, [['packs.import', ['f']]]);
  const el = ov.el.querySelector('.spage');
  assert.ok(el.textContent.includes('Installed new.') && el.textContent.includes('Ignored: a field'));
  assert.ok(el.querySelector('.pkbox[data-pack="new"]'), 'the new pack is in the list');
});
