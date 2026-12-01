// SFW2: World fixes: the editor sends chronicle.edit / atlas.edit with the changed fields (W2), no stray comma in "heard" (W21), the place sheet says visited / routes (W27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { worldFor } from '../../../../ui/fixtures/world.js';
import { heardLine } from '../../../../ui/select/journal-news.js';
import { placeSheet } from '../../../../ui/tabs/world/place-sheet.js';
import { editPayload } from '../../../../ui/tabs/world/editor.js';

test('W2: editPayload sends only changed fields with the right id key; nothing when unchanged or blank', () => {
  assert.deepEqual(editPayload('news', 'ev_1', { name: 'New', summary: 'same', state: '' }, { name: 'Old', summary: 'same' }), { id: 'ev_1', name: 'New' });
  assert.deepEqual(editPayload('place', 'p1', { name: 'Auvoth', kind: 'town' }, { name: 'Auvoth', kind: 'city' }), { place: 'p1', kind: 'town' });
  assert.equal(editPayload('news', 'ev_1', { name: '  ' }, { name: 'A' }), null);
  assert.equal(editPayload('faction', 'f1', { name: 'B' }, { name: 'A' }), null, 'the Factions view and its editor are gone');
  assert.equal(editPayload('nope', 'x', { name: 'a' }, {}), null);
});

test('W21: an empty place or date leaves no stray comma', () => {
  assert.equal(heardLine([{ where: '', when: 'CY 611, October 1', from: null }]), 'heard CY 611, October 1 · you were there');
  assert.equal(heardLine([{ where: 'in Bluewatch', when: '', from: null }]), 'heard in Bluewatch · you were there');
});

test('W27: the place sheet says here / visited and lists the routes', () => {
  installFakeDom();
  const w = worldFor();
  const p = w.places.find(x => x.id === 'auvoth');
  const sheet = placeSheet({ ...p, visited: true, here: false }, w, { rpg: true }, () => {});
  const keys = sheet.querySelectorAll('dt').map(d => d.textContent);
  assert.ok(keys.includes('Status'));
  assert.equal(sheet.querySelectorAll('dd')[keys.indexOf('Status')].textContent, 'Visited');
  const linked = w.routes.some(r => r.a === 'auvoth' || r.b === 'auvoth');
  assert.equal(keys.includes('Routes to'), linked);
});

test('a blank (spaces only) where or when is left out of the heard line, with no stray comma', () => {
  assert.equal(heardLine([{ where: 'in Bluewatch Guild Hall', when: '  ', from: null }]), 'heard in Bluewatch Guild Hall · you were there');
});
