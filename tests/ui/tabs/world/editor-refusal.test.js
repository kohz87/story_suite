// The World editor (W2): a refused edit keeps the window open and shows the engine's reason; a kept one closes it and redraws (in the edit window).
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow } from '../../helpers/edit-window.js';
import { openWorldEditor } from '../../../../ui/tabs/world/editor.js';

const flush = () => new Promise(resolve => setImmediate(resolve));

function open(answer) {
  installFakeDom();
  const sent = [];
  let refreshed = 0;
  const ctx = { command: (type, payload) => { sent.push([type, payload]); return Promise.resolve(answer); }, refresh: () => { refreshed += 1; } };
  const sheet = openWorldEditor(ctx, { kind: 'news', id: 'f1', current: { name: 'Salt Guild', state: 'ongoing' } });
  const form = sheet.body.querySelector('.wsheet');
  form.querySelector('input').value = 'Iron Guild';
  sheet.el.querySelector('[data-act="save"]').click();
  return { sent, form, sheet, refreshed: () => refreshed };
}

test('a refused edit stays open and says why; nothing is redrawn', async () => {
  const { sent, sheet, refreshed } = open({ ok: false, message: 'There is already news called Iron Guild.' });
  await flush();
  assert.deepEqual(sent, [['chronicle.edit', { id: 'f1', name: 'Iron Guild' }]]);
  const note = sheet.el.querySelector('.ew-err');
  assert.equal(note.hasAttribute('hidden'), false);
  assert.equal(note.textContent, 'There is already news called Iron Guild.');
  assert.equal(refreshed(), 0);
});

test('a kept edit closes the window and redraws', async () => {
  const { sheet, refreshed } = open({ ok: true });
  await flush();
  assert.equal(sheet.el.querySelector('.ew-err').hasAttribute('hidden'), true);
  assert.equal(refreshed(), 1);
  assert.equal(activeEditWindow(), null);
});
