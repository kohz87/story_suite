import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { mountSuite } from '../../../ui/mount.js';
import { createFakePort } from '../../../ui/port/fake-port.js';
import { scheduleWarm, warmPortraits } from '../../../ui/shell/warm-up.js';

const later = ms => new Promise(resolve => setTimeout(resolve, ms));

test('scheduleWarm runs the steps in order, skips one that throws, and stops when asked', async () => {
  const ran = [];
  scheduleWarm(null, [() => ran.push(1), () => { throw new Error('x'); }, () => ran.push(3)]);
  await later(900);
  assert.deepEqual(ran, [1, 3]);
  const more = [];
  const stop = scheduleWarm(null, [() => more.push(1), () => more.push(2)]);
  stop();
  await later(600);
  assert.deepEqual(more, []);
});

test('warmPortraits loads usable addresses once each, up to the limit, and ignores the rest', () => {
  const made = [];
  const win = { Image: class { set src(value) { made.push(value); } } };
  warmPortraits(win, ['/a.png', '/a.png', 'javascript:x', null, 'https://e.invalid/b.png', '/c.png'], 2);
  assert.deepEqual(made, ['/a.png', 'https://e.invalid/b.png']);
  warmPortraits({}, ['/a.png']);
});

test('warmPortraits decodes each portrait it loads, and a failed decode is swallowed', async () => {
  const decoded = [];
  const win = { Image: class { set src(value) { this.url = value; } decode() { decoded.push(this.url); return this.url === '/bad.png' ? Promise.reject(new Error('x')) : Promise.resolve(); } } };
  warmPortraits(win, ['/a.png', '/bad.png', 'javascript:x']);
  assert.deepEqual(decoded, ['/a.png', '/bad.png']);
  await later(10);
});

test('suite.warm reads the views and builds the game screen and a dossier off the page, leaving nothing on it', async () => {
  const doc = installFakeDom();
  const port = createFakePort();
  const asked = [];
  const view = port.view.bind(port);
  port.view = (name, args) => { asked.push(name); return view(name, args); };
  const suite = mountSuite({ port, doc });
  const before = doc.body.querySelectorAll('.dossier').length;
  suite.warm();
  await later(1500);
  assert.ok(asked.includes('game') && asked.includes('dossierList') && asked.includes('dossier'));
  assert.equal(doc.body.querySelectorAll('.dossier').length, before);
  assert.equal(doc.body.querySelector('.gframe'), null);
  assert.equal(suite.root.hasAttribute('inert'), true, 'the suite stays closed');
  suite.destroy();
});
