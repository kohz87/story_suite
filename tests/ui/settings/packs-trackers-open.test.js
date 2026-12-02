// Settings › Packs and trackers: each tracker button opens its own trackers sheet (the mount, the page and the sheet, no stubs between).
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { mountSuite } from '../../../ui/mount.js';
import { createFakePort } from '../../../ui/port/fake-port.js';

const flush = () => new Promise(resolve => setImmediate(resolve));

function openPacks() {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.settings();
  doc.body.querySelector('.gnav-item[data-page="packs"]').click();
  const press = label => (label === '+ New tracker' ? doc.body.querySelectorAll('.pknew') : doc.body.querySelectorAll('.gframe .btn2').filter(b => b.textContent === label));
  return { doc, suite, press };
}

test('Edit fields on a tracker opens that tracker’s editor in the trackers window over the game screen', async () => {
  const { doc, suite, press } = openPacks();
  assert.equal(press('Edit').length, 1);
  press('Edit')[0].click();
  await flush();
  assert.ok(doc.body.querySelector('.gframe'), 'the game screen stays under the sheet');
  assert.ok(doc.body.querySelector('[data-view="trackers"]'));
  assert.match(doc.body.querySelectorAll('.ew-ov').at(-1)?.textContent ?? '', /Edit Ship/);
  suite.destroy();
});

test('+ New tracker opens the template list over the game screen', async () => {
  const { doc, suite, press } = openPacks();
  assert.equal(press('Add from a template').length + press('Build it in the chat').length + press('From a template').length, 0);
  press('+ New tracker')[0].click();
  await flush();
  assert.ok(doc.body.querySelector('.gframe'), 'the game screen stays under the sheet');
  assert.ok(doc.body.querySelector('[data-view="trackers"]'));
  assert.ok(doc.body.querySelector('.ew-ov [data-template]'), 'the template window is open');
  suite.destroy();
});

test('the sheet opens once: a redraw of the Trackers view does not reopen it', async () => {
  const { doc, suite, press } = openPacks();
  press('+ New tracker')[0].click();
  await flush();
  const byLabel = label => doc.body.querySelectorAll('.ew-ov').filter(sheet => sheet.querySelector(`[aria-label="${label}"]`));
  const closeTop = () => doc.body.querySelectorAll('.ew-ov').at(-1).querySelector('[data-act="cancel"]').click();
  closeTop();
  await flush();
  assert.equal(doc.body.querySelector('.ew-ov [data-template]'), null, 'the template window closed');
  // Edit then Cancel makes the trackers sheet draw its view again (its own refresh).
  const view = doc.body.querySelector('[data-view="trackers"]');
  view.querySelector('[data-act="edit"]').click();
  closeTop();
  await flush();
  assert.notEqual(doc.body.querySelector('[data-view="trackers"]'), view, 'the view was drawn again');
  assert.equal(doc.body.querySelector('.ew-ov [data-template]'), null, 'and the template window did not come back');
  assert.equal(byLabel('Add a tracker from a template').length, 0);
  suite.destroy();
});
