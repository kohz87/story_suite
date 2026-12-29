// The World editor's Remove for a place the story made: asked once more, sent as atlas.remove, a refusal shown in the window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow } from '../../helpers/edit-window.js';
import { openWorldEditor } from '../../../../ui/tabs/world/editor.js';

const flush = () => new Promise(resolve => setImmediate(resolve));

function open(answer, target = {}) {
  installFakeDom();
  const sent = [];
  const ctx = { command: (type, payload) => { sent.push([type, payload]); return Promise.resolve(answer); }, refresh: () => {} };
  return { sent, win: openWorldEditor(ctx, { kind: 'place', id: 'pl_aaaaaaaa', current: { name: 'Eastern Flats' }, ...target }) };
}

test('Remove asks once more, then takes the place off the map and closes', async () => {
  const { sent, win } = open({ ok: true }, { removable: true });
  const ask = win.body.querySelector('.cfm');
  assert.equal(ask.hasAttribute('hidden'), true);
  win.body.querySelector('.remove').click();
  assert.equal(ask.hasAttribute('hidden'), false);
  assert.deepEqual(sent, []);
  win.body.querySelector('.remove-yes').click();
  await flush();
  assert.deepEqual(sent, [['atlas.remove', { place: 'pl_aaaaaaaa' }]]);
  assert.equal(activeEditWindow(), null);
});

test('a refusal keeps the window open and says why; a pack\'s place has no Remove', async () => {
  const { win } = open({ ok: false, message: 'You are at Eastern Flats now.' }, { removable: true });
  win.body.querySelector('.remove-yes').click();
  await flush();
  assert.equal(win.el.querySelector('.ew-err').textContent, 'You are at Eastern Flats now.');
  win.close();
  assert.equal(open({ ok: true }).win.body.querySelector('.remove'), null);
});
