import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/dom.js';
import { createBackStack } from '../../../ui/runtime/back-stack.js';
import { openEditWindow } from '../../../ui/kit/edit-window.js';
import { activeEditWindow, editWindowButton, assertInEditWindow, editWindows } from '../helpers/edit-window.js';

const doc = () => globalThis.document;
const win = () => doc().body.querySelector('.ew-ov');
const button = act => win().querySelector(`[data-act="${act}"]`);
const escape = target => target.dispatch('keydown', { key: 'Escape' });

function opener() {
  const node = doc().createElement('button');
  doc().body.appendChild(node);
  node.focus();
  return node;
}

test('openEditWindow draws one dialog with the title, a close ✕, a body, and Cancel and Save pinned in the footer', () => {
  installFakeDom();
  const backStack = createBackStack();
  const at = opener();
  const w = openEditWindow({ backStack }, { title: 'Edit skill', id: 'skill-edit' });
  assert.equal(doc().body.querySelectorAll('.ew-ov').length, 1);
  assert.equal(win().dataset.editWindow, 'skill-edit');
  const frame = win().querySelector('[role="dialog"]');
  assert.equal(frame.getAttribute('aria-label'), 'Edit skill');
  assert.equal(frame.querySelector('.ew-title').textContent, 'Edit skill');
  assert.equal(button('close').getAttribute('aria-label'), 'Close');
  assert.equal(frame.querySelector('.ew-foot').querySelector('[data-act="cancel"]').textContent, 'Cancel');
  assert.equal(button('save').textContent, 'Save');
  assert.equal(w.body.classList.contains('ew-body'), true);
  assert.equal(backStack.hasLayer('sheet'), true);
  assert.equal(w.el, win());
  w.close();
  assert.equal(doc().activeElement, at);
});

test('Save runs onSave once and closes; Cancel runs onCancel, not onSave, and closes; onClose fires once on each path', () => {
  installFakeDom();
  const log = [];
  openEditWindow({}, { title: 'A', onSave: () => { log.push('save'); return true; }, onCancel: () => log.push('cancel'), onClose: () => log.push('close') });
  button('save').click();
  assert.equal(win(), null);
  assert.deepEqual(log, ['save', 'close']);
  openEditWindow({}, { title: 'B', onSave: () => { log.push('save2'); }, onCancel: () => log.push('cancel2'), onClose: () => log.push('close2') });
  button('cancel').click();
  assert.equal(win(), null);
  assert.deepEqual(log, ['save', 'close', 'cancel2', 'close2']);
});

test('onSave returning false, or throwing, keeps the window open; a throw shows its message in the error line', () => {
  installFakeDom();
  let calls = 0;
  const first = openEditWindow({}, { title: 'C', onSave: () => { calls += 1; return false; } });
  button('save').click();
  assert.notEqual(win(), null);
  assert.equal(calls, 1);
  first.close();
  const w = openEditWindow({}, { title: 'D', onSave: () => { throw new Error('Name is taken'); } });
  button('save').click();
  assert.notEqual(win(), null);
  const err = win().querySelector('.ew-err');
  assert.equal(err.textContent, 'Name is taken');
  assert.equal(err.hasAttribute('hidden'), false);
  w.setError('');
  assert.equal(err.hasAttribute('hidden'), true);
  w.close();
});

test('a promise from onSave disables Save until it settles: true closes, false stays open and shows the error', async () => {
  installFakeDom();
  let resolve;
  const w = openEditWindow({}, { title: 'P', onSave: () => new Promise(done => { resolve = done; }) });
  button('save').click();
  assert.equal(button('save').disabled, true);
  button('save').click();
  resolve(true);
  await new Promise(done => setImmediate(done));
  assert.equal(win(), null);
  const again = openEditWindow({}, { title: 'Q', onSave: () => Promise.reject(new Error('Nope')) });
  button('save').click();
  await new Promise(done => setImmediate(done));
  assert.notEqual(win(), null);
  assert.equal(button('save').disabled, false);
  assert.equal(win().querySelector('.ew-err').textContent, 'Nope');
  again.close();
  w.close();
});

test('✕ and Cancel close without saving, and a repeat close is false', () => {
  installFakeDom();
  let saved = 0;
  const w = openEditWindow({}, { title: 'X', onSave: () => { saved += 1; } });
  button('close').click();
  assert.equal(win(), null);
  assert.equal(saved, 0);
  assert.equal(w.close(), false);
  assert.equal(w.save(), false);
});

test('Escape cancels the window only, and the back-stack keeps the entry beneath it', () => {
  installFakeDom();
  const backStack = createBackStack();
  let gameClosed = 0;
  backStack.push({ id: 'game', layer: 'settings', close: () => { gameClosed += 1; } });
  let cancelled = 0;
  openEditWindow({ backStack }, { title: 'Esc', id: 'esc-1', onCancel: () => { cancelled += 1; } });
  escape(win().querySelector('.ew-body'));
  assert.equal(win(), null);
  assert.equal(cancelled, 1);
  assert.equal(gameClosed, 0);
  assert.equal(backStack.has('game'), true);
  assert.equal(backStack.hasLayer('sheet'), false);
});

test('Escape with no window open does nothing here, and the back-stack ignores an Escape that was already prevented', () => {
  installFakeDom();
  const backStack = createBackStack();
  openEditWindow({ backStack }, { title: 'Once', id: 'once' });
  assert.equal(backStack.handleKeydown({ key: 'Escape', defaultPrevented: true, preventDefault() {} }), false);
  assert.notEqual(win(), null);
  escape(win());
  assert.equal(win(), null);
  assert.equal(backStack.size(), 0);
});

test('the back-stack closes the window (browser Back, a later pop) and that counts as a cancel', () => {
  installFakeDom();
  const backStack = createBackStack();
  let cancelled = 0;
  let closed = 0;
  openEditWindow({ backStack }, { title: 'Back', id: 'back-1', onCancel: () => { cancelled += 1; }, onClose: () => { closed += 1; } });
  assert.equal(backStack.handleKeydown({ key: 'Escape', preventDefault() {} }), true);
  assert.equal(win(), null);
  assert.equal(cancelled, 1);
  assert.equal(closed, 1);
  assert.equal(backStack.size(), 0);
});

test('the window does not close on a backdrop click, and a click inside keeps it open', () => {
  installFakeDom();
  openEditWindow({}, { title: 'Stay' });
  win().click();
  assert.notEqual(win(), null);
  win().querySelector('.ew-body').click();
  assert.notEqual(win(), null);
});

test('content is in the body before the focus goes to the first field; with no field the ✕ takes it; focus:false keeps it on the ✕', () => {
  installFakeDom();
  const at = opener();
  const field = doc().createElement('input');
  const w = openEditWindow({}, { title: 'Focus', content: [field, null] });
  assert.equal(w.body.children.length, 1);
  assert.equal(doc().activeElement, field);
  w.close();
  assert.equal(doc().activeElement, at);
  const bare = openEditWindow({}, { title: 'Bare' });
  assert.equal(doc().activeElement, button('close'));
  bare.close();
  const off = openEditWindow({}, { title: 'Off', focus: false, content: doc().createElement('input') });
  assert.equal(doc().activeElement, button('close'));
  off.close();
});

test('focus returns to the opener when the window closes from Cancel', () => {
  installFakeDom();
  const at = opener();
  const w = openEditWindow({}, { title: 'Back to opener', content: doc().createElement('select') });
  button('cancel').click();
  assert.equal(doc().activeElement, at);
  assert.equal(w.close(), false);
});

test('focus stays where a window opened over this one has moved it (the rule of kit/sheet.js)', () => {
  installFakeDom();
  const at = opener();
  const outer = openEditWindow({}, { title: 'Outer' });
  const inner = openEditWindow({}, { title: 'Inner' });
  outer.close();
  assert.notEqual(doc().activeElement, at);
  inner.close();
});

test('Tab stays inside the window: from its last control it wraps to the first, and focus from outside is pulled in', () => {
  installFakeDom();
  const outside = doc().createElement('button');
  doc().body.appendChild(outside);
  const w = openEditWindow({}, { title: 'Trap', onSave: () => true });
  outside.focus();
  win().dispatch('keydown', { key: 'Tab', shiftKey: false });
  assert.equal(doc().activeElement, button('close'));
  button('save').focus();
  win().dispatch('keydown', { key: 'Tab', shiftKey: false });
  assert.equal(doc().activeElement, button('close'));
  w.close();
});

test('the window goes into the window root or the host given, and works with no back-stack', () => {
  installFakeDom();
  const host = doc().createElement('div');
  doc().body.appendChild(host);
  const w = openEditWindow({ sheetHost: host }, { title: 'Host' });
  assert.equal(host.children.length, 1);
  assert.equal(host.querySelector('.ew-ov'), w.el);
  w.close();
  assert.equal(host.children.length, 0);
});

test('a close-only window (save: null) hides Save and names its button Close', () => {
  installFakeDom();
  const w = openEditWindow({}, { title: 'View', save: null });
  assert.equal(button('save').hasAttribute('hidden'), true);
  assert.equal(button('cancel').textContent, 'Close');
  w.close();
});

test('setActions swaps Save and Cancel while open: a choice list takes an edit form, and the new commit is the one that runs', () => {
  installFakeDom();
  const log = [];
  const w = openEditWindow({}, { title: 'Item', save: null, onCancel: () => log.push('first-cancel') });
  assert.equal(button('save').hasAttribute('hidden'), true);
  w.setActions({ save: 'Save', onSave: () => { log.push('form-save'); return true; }, cancel: 'Cancel', onCancel: () => log.push('form-cancel') });
  assert.equal(button('save').hasAttribute('hidden'), false);
  assert.equal(button('save').textContent, 'Save');
  button('save').click();
  assert.deepEqual(log, ['form-save']);
  assert.equal(win(), null);
  const again = openEditWindow({}, { title: 'Again', save: null, onCancel: () => log.push('x') });
  again.setActions({ save: 'Save', onSave: () => true, onCancel: () => log.push('form-cancel') });
  button('cancel').click();
  assert.deepEqual(log, ['form-save', 'form-cancel']);
});

test('the id of a window is unique when none is given, so two open windows never replace each other on the back-stack', () => {
  installFakeDom();
  const backStack = createBackStack();
  const a = openEditWindow({ backStack }, { title: 'One' });
  const b = openEditWindow({ backStack }, { title: 'Two' });
  assert.equal(backStack.size(), 2);
  assert.notEqual(win(), null);
  b.close();
  a.close();
  assert.equal(backStack.size(), 0);
});

test('a save button and error line are the ones setError and setSaveEnabled change', () => {
  installFakeDom();
  const w = openEditWindow({}, { title: 'Bits' });
  w.setSaveEnabled(false);
  assert.equal(button('save').disabled, true);
  w.setSaveEnabled(true);
  assert.equal(button('save').disabled, false);
  w.setError('Too long');
  assert.equal(win().querySelector('.ew-err').textContent, 'Too long');
  w.close();
});

test('the test helper finds the newest window, its buttons, and tells whether a control is inside one', () => {
  installFakeDom();
  assert.equal(activeEditWindow(), null);
  const outside = doc().createElement('button');
  doc().body.appendChild(outside);
  assert.throws(() => assertInEditWindow(outside), /inside an edit window/u);
  const first = openEditWindow({}, { title: 'One' });
  const second = openEditWindow({}, { title: 'Two', onSave: () => true });
  assert.equal(editWindows().length, 2);
  assert.equal(activeEditWindow(), second.el);
  assert.equal(editWindowButton('save'), second.el.querySelector('[data-act="save"]'));
  assert.equal(assertInEditWindow(second.body), true);
  second.close();
  first.close();
});
