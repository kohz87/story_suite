// H21: a dossier opened from the reply card (the suite shut) stands alone in the suite's window: no game screen under it, the card and tabs
// not drawn, and ✕, Escape or the dim go straight back to the chat. Opened with the game screen up, it closes back to the screen as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { mountSuite } from '../../../ui/mount.js';
import { createFakePort } from '../../../ui/port/fake-port.js';
import { openTimes } from '../../../ui/runtime/open-timing.js';

const esc = suite => suite.backStack.handleKeydown({ key: 'Escape', preventDefault() {} });
const state = doc => doc.body.querySelector('.su-layer').getAttribute('data-state');

function counting() {
  const port = createFakePort();
  const reads = [];
  return { reads, port: { ...port, view: (name, args) => { reads.push(name); return port.view(name, args); } } };
}

test('from the card: the dossier opens alone, with no game screen and no card or tab drawn behind it', () => {
  const doc = installFakeDom();
  const { port, reads } = counting();
  const suite = mountSuite({ port, doc });
  reads.length = 0;
  assert.equal(suite.person(['torka']), true);
  assert.equal(state(doc), 'open');
  assert.equal(doc.body.querySelector('.dossier').dataset.personId, 'torka');
  assert.equal(doc.body.querySelector('.gframe'), null, 'no game screen');
  assert.equal(doc.body.querySelector('[data-card="character"]'), null, 'the card behind it is not drawn');
  assert.equal(suite.tabHost.el.hidden, true, 'the tabs are out of sight');
  assert.deepEqual(reads.filter(name => ['game', 'settings', 'card'].includes(name)), [], 'neither the game screen nor the card is read');
  assert.equal(reads.filter(name => name === 'dossier').length, 1, 'the person is read once');
  suite.destroy();
});

test('Escape on a dossier opened from the card goes straight back to the chat', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.person(['torka']);
  esc(suite);
  assert.equal(doc.body.querySelector('.dossier'), null);
  assert.equal(state(doc), 'closed', 'one Escape: the chat');
  assert.equal(suite.backStack.list().length, 0, 'nothing left on the back-stack');
  assert.equal(suite.tabHost.el.hidden, false);
  suite.destroy();
});

test('✕ on a dossier opened from the card goes straight back to the chat; the next tap opens alone again', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.person(['torka']);
  doc.body.querySelector('.dossier [data-act="close"]').click();
  assert.equal(doc.body.querySelector('.dossier'), null);
  assert.equal(state(doc), 'closed');
  suite.person(['rika']);
  assert.equal(doc.body.querySelector('.dossier').dataset.personId, 'rika');
  assert.equal(doc.body.querySelector('.gframe'), null);
  suite.destroy();
});

test('a click on the dim takes the lone dossier down with the suite', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.person(['torka']);
  doc.body.querySelector('.su-dim').click();
  assert.equal(state(doc), 'closed');
  assert.equal(doc.body.querySelector('.dossier'), null);
  assert.equal(suite.backStack.list().length, 0);
  suite.destroy();
});

test('a second tap from the card replaces the lone dossier and still closes to the chat', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.person(['torka']);
  suite.person(['rika']);
  assert.equal(doc.body.querySelectorAll('.dossier').length, 1);
  assert.equal(state(doc), 'open', 'the swap did not close the suite');
  esc(suite);
  assert.equal(state(doc), 'closed');
  suite.destroy();
});

test('the game screen opened over a lone dossier replaces it, and closing the screen returns to the chat', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.person(['torka']);
  suite.open('people');
  assert.equal(doc.body.querySelector('.dossier'), null);
  assert.ok(doc.body.querySelector('.gframe'));
  assert.equal(state(doc), 'open');
  esc(suite);
  assert.equal(doc.body.querySelector('.gframe'), null);
  assert.equal(state(doc), 'closed', 'back to the chat, not to the tabs');
  suite.destroy();
});

test('opened from inside the game screen, the dossier closes back to the screen (Escape and ✕)', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.open('people');
  suite.person(['torka']);
  assert.ok(doc.body.querySelector('.gframe'));
  esc(suite);
  assert.equal(doc.body.querySelector('.dossier'), null);
  assert.ok(doc.body.querySelector('.gframe'), 'the game screen is still there');
  assert.equal(state(doc), 'open');
  doc.body.querySelector('.gframe [data-person-id="rika"]').click();
  doc.body.querySelector('.dossier [data-act="close"]').click();
  assert.ok(doc.body.querySelector('.gframe'));
  assert.equal(state(doc), 'open');
  suite.destroy();
});

test('the open is timed for Diagnostics: find, suite, dossier, then the paint', async () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.person(['torka']);
  await new Promise(resolve => setTimeout(resolve, 30));
  const last = openTimes()[0];
  assert.equal(last.kind, 'dossier');
  assert.deepEqual(last.steps.map(([step]) => step), ['find', 'suite', 'dossier', 'paint']);
  suite.destroy();
});
