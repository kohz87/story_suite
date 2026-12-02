// H21: the game screen opened from the card neither draws the card and tabs it covers nor reads the settings until a Setup page shows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { mountSuite } from '../../../ui/mount.js';
import { createFakePort } from '../../../ui/port/fake-port.js';
import { lazySetup } from '../../../ui/game/lazy-setup.js';

const esc = suite => suite.backStack.handleKeydown({ key: 'Escape', preventDefault() {} });
const settle = () => new Promise(resolve => setTimeout(resolve, 30));

function counting() {
  const port = createFakePort();
  const reads = [];
  return { reads, port: { ...port, view: (name, args) => { reads.push(name); return port.view(name, args); } } };
}

test('the game screen from the card: the card and tabs under it are not read, not even after its first frame', async () => {
  const doc = installFakeDom();
  const { port, reads } = counting();
  const suite = mountSuite({ port, doc });
  reads.length = 0;
  suite.open('game');
  await settle();
  assert.ok(doc.body.querySelector('.gframe'));
  assert.equal(reads.includes('card'), false, 'the card is not read');
  assert.equal(reads.includes('bag'), false, 'the tab is not read');
  assert.equal(doc.body.querySelector('[data-card="character"]'), null);
  esc(suite);
  assert.equal(doc.body.querySelector('.su-layer').getAttribute('data-state'), 'closed', 'closing it returns to the chat');
  suite.destroy();
});

test('the game screen over the open tabs: closing it draws the tabs again with what changed meanwhile', () => {
  const doc = installFakeDom();
  const { port, reads } = counting();
  const suite = mountSuite({ port, doc });
  suite.open('bag');
  assert.ok(doc.body.querySelector('[data-card="character"]'));
  suite.open('people');
  reads.length = 0;
  suite.redraw.markDirty();
  suite.redraw.flush();
  assert.equal(reads.includes('card'), false, 'a change under the screen reads no card');
  esc(suite);
  assert.equal(doc.body.querySelector('.gframe'), null);
  assert.equal(doc.body.querySelector('.su-layer').getAttribute('data-state'), 'open', 'back to the tabs');
  assert.equal(reads.includes('card'), true, 'the card is read again on the way back');
  assert.equal(reads.includes('bag'), true, 'and the open tab');
  suite.destroy();
});

test('People opens without reading the settings; Settings reads them when it is first shown', () => {
  const doc = installFakeDom();
  const { port, reads } = counting();
  const suite = mountSuite({ port, doc });
  reads.length = 0;
  suite.open('people');
  assert.equal(reads.includes('settings'), false);
  doc.body.querySelector('.gnav-item[data-page="settings"]').click();
  assert.equal(reads.includes('settings'), true);
  assert.ok(doc.body.querySelector('.gframe .setup-body'));
  suite.destroy();
});

test('lazySetup makes the controller once, on the first call; state() is null until then', () => {
  let made = 0;
  const real = { state: () => ({ top: 'settings' }), open: id => id === 'settings', pick() {}, setQuery() {}, setExplain() {}, back: () => true, sync() {}, nodes: () => ['n'] };
  const lazy = lazySetup(() => { made += 1; return real; });
  assert.equal(lazy.state(), null);
  assert.equal(lazy.made(), false);
  assert.equal(made, 0);
  assert.equal(lazy.open('settings'), true);
  assert.deepEqual(lazy.nodes(), ['n']);
  assert.deepEqual(lazy.state(), { top: 'settings' });
  assert.equal(made, 1);
  assert.equal(lazy.made(), true);
});
