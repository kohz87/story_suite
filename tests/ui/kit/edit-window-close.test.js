import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom as installSuiteDom } from '../../helpers/ui-fake-dom.js';
import { openEditWindow } from '../../../ui/kit/edit-window.js';
import { mountSuite } from '../../../ui/mount.js';
import { createFakePort } from '../../../ui/port/fake-port.js';
import { activeEditWindow } from '../helpers/edit-window.js';

test('the suite closing (suite.close, a dim click) closes every edit window in its root and frees their back-stack entries', () => {
  const doc = installSuiteDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.open();
  let cancelled = 0;
  const closed = [];
  openEditWindow({ doc, backStack: suite.backStack, sheetHost: suite.root ?? doc.body.querySelector('.su-root') }, { title: 'One', onCancel: () => { cancelled += 1; }, onClose: () => closed.push('one') });
  openEditWindow({ doc, backStack: suite.backStack, sheetHost: suite.root ?? doc.body.querySelector('.su-root') }, { title: 'Two', onClose: () => closed.push('two') });
  assert.equal(doc.body.querySelectorAll('.ew-ov').length, 2);
  suite.close();
  assert.equal(doc.body.querySelectorAll('.ew-ov').length, 0, 'no stale window stays in the root');
  assert.deepEqual(closed, ['two', 'one']);
  assert.equal(cancelled, 1);
  suite.open();
  assert.equal(doc.body.querySelectorAll('.ew-ov').length, 0, 'opening again shows no old window');
  suite.destroy();
});

test('Escape closes only the newest window, wherever the focus is: a capturing document listener takes it before the page beneath', () => {
  const doc = installSuiteDom();
  const heard = [];
  doc.addEventListener = (type, fn, options) => { if (type === 'keydown' && options === true) heard.push(fn); };
  doc.removeEventListener = (type, fn) => { heard.splice(heard.indexOf(fn), 1); };
  openEditWindow({ doc }, { title: 'Under', id: 'under' });
  openEditWindow({ doc }, { title: 'Over', id: 'over' });
  assert.equal(heard.length, 2, 'each window listens at the document, capturing');
  const press = fn => { const event = { key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} }; fn(event); return event; };
  assert.equal(press(heard[0]).defaultPrevented, false, 'the older window leaves Escape to the newer one');
  assert.equal(doc.body.querySelectorAll('.ew-ov').length, 2);
  assert.equal(press(heard[1]).defaultPrevented, true);
  assert.equal(doc.body.querySelectorAll('.ew-ov').length, 1);
  assert.equal(activeEditWindow().dataset.editWindow, 'under');
});

test('one Escape closes only the newest window across hosts (the card root and the suite root)', () => {
  const doc = installSuiteDom();
  const heard = [];
  doc.addEventListener = (type, fn, options) => { if (type === 'keydown' && options === true) heard.push(fn); };
  doc.removeEventListener = (type, fn) => { heard.splice(heard.indexOf(fn), 1); };
  const hostA = doc.createElement('div'); doc.body.appendChild(hostA);
  const hostB = doc.createElement('div'); doc.body.appendChild(hostB);
  openEditWindow({ doc, sheetHost: hostA }, { title: 'Card', id: 'card' });
  openEditWindow({ doc, sheetHost: hostB }, { title: 'Suite', id: 'suite' });
  for (const fn of [...heard]) fn({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(doc.body.querySelectorAll('.ew-ov').length, 1, 'one key, one window');
  assert.equal(activeEditWindow().dataset.editWindow, 'card');
});
