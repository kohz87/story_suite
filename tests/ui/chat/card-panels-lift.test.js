// The reply card's tabs open their Edit windows in the suite's layer (H20): the Bag's Edit, an item's window, a quest and the World editor
// float over the page like the game screen's, not inside the card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createCardPanels } from '../../../ui/chat/card-panels.js';
import { createFakePort } from '../../../ui/port/fake-port.js';

test('the Bag tab\'s Edit opens in the lifted layer, and the layer is let go when it closes', () => {
  const doc = installFakeDom();
  const layer = doc.createElement('div');
  doc.body.appendChild(layer);
  let done = 0;
  const panels = createCardPanels({ port: createFakePort(), doc, lift: () => ({ host: layer, done: () => { done += 1; } }) });
  const card = panels.node('bag');
  doc.body.appendChild(card);
  card.querySelector('.bag-edit-btn').click();
  const win = layer.querySelector('.ew-ov');
  assert.ok(win, 'the window is in the suite\'s layer');
  assert.equal(card.querySelector('.ew-ov'), null, 'not in the card');
  assert.equal(win.querySelector('.ew-title').textContent, 'Edit the Bag');
  win.querySelector('[data-act="cancel"]').click();
  assert.equal(done, 1);
});

test('without a lift (the game screen\'s own tabs) the window opens where it did', () => {
  const doc = installFakeDom();
  const panels = createCardPanels({ port: createFakePort(), doc });
  const card = panels.node('bag');
  doc.body.appendChild(card);
  card.querySelector('.bag-edit-btn').click();
  assert.ok(card.querySelector('.ew-ov'));
});

test('the You tab\'s Trackers Edit opens in the lifted layer too, not unseen in the shut suite', () => {
  const doc = installFakeDom();
  const layer = doc.createElement('div');
  doc.body.appendChild(layer);
  let done = 0;
  const panels = createCardPanels({ port: createFakePort(), doc, lift: () => ({ host: layer, done: () => { done += 1; } }) });
  const card = panels.node('you');
  doc.body.appendChild(card);
  card.querySelector('[data-act="trackers-edit"]').click();
  const win = layer.querySelector('.ew-ov');
  assert.equal(win?.dataset.editWindow, 'trackers', 'the window is in the suite\'s layer');
  win.querySelector('[data-act="cancel"]').click();
  assert.equal(done, 1);
});
