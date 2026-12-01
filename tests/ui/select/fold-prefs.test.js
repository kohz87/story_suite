// The folding sections' open state (ui/select/fold-prefs.js): the defaults, what a stored map keeps, and a change that leaves the others alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FOLD_IDS, foldOpenOf, foldPrefsWith } from '../../../ui/select/fold-prefs.js';
import { createPrefs } from '../../../ui/runtime/prefs.js';
import { foldStore } from '../../../ui/select/fold-prefs.js';

test('the sections are Rolls, Changes, What next, in that order', () => {
  assert.deepEqual(FOLD_IDS, ['rolls', 'changes', 'next']);
});

test('with nothing stored: What next is open, Rolls and Changes are folded', () => {
  assert.equal(foldOpenOf(undefined, 'rolls'), false);
  assert.equal(foldOpenOf(null, 'changes'), false);
  assert.equal(foldOpenOf({}, 'next'), true);
});

test('a stored value is kept; a missing or non-boolean one falls back to the default; an unknown id is shut', () => {
  const prefs = { rolls: true, changes: 'yes', next: false, stale: true };
  assert.equal(foldOpenOf(prefs, 'rolls'), true);
  assert.equal(foldOpenOf(prefs, 'changes'), false, 'a string is not a choice: the default');
  assert.equal(foldOpenOf(prefs, 'next'), false);
  assert.equal(foldOpenOf(prefs, 'map'), false);
  assert.equal(foldOpenOf('rolls', 'rolls'), false, 'text is not a map');
});

test('setting one section gives the whole map: the others keep their value or their default, and no stale key', () => {
  const next = foldPrefsWith({ changes: false, stale: 1 }, 'rolls', true);
  assert.deepEqual(next, { rolls: true, changes: false, next: true });
  assert.deepEqual(foldPrefsWith(undefined, 'changes', true), { rolls: false, changes: true, next: true });
  assert.deepEqual(foldPrefsWith({}, 'bogus', true), { rolls: false, changes: false, next: true }, 'an unknown id changes nothing');
});

test('a map set and read back gives the same answers', () => {
  let prefs = foldPrefsWith(undefined, 'next', false);
  prefs = foldPrefsWith(prefs, 'changes', true);
  assert.equal(foldOpenOf(prefs, 'next'), false);
  assert.equal(foldOpenOf(prefs, 'changes'), true);
  assert.equal(foldOpenOf(prefs, 'rolls'), false);
});

test('the folds are kept per user: a second view over the same device store opens the same way, and only a changed section is written', () => {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const first = foldStore(createPrefs({ storage }));
  assert.deepEqual(first.read(), { rolls: false, changes: false, next: true });
  first.write({ rolls: true, changes: false, next: true });
  assert.deepEqual(JSON.parse(saved.get('storySuite.ui.fold')), { 'reply.rolls': false });
  assert.deepEqual(foldStore(createPrefs({ storage })).read(), { rolls: true, changes: false, next: true });
  const page = foldStore();
  page.write({ rolls: false, changes: false, next: true });
  assert.deepEqual(page.read(), { rolls: false, changes: false, next: true });
});
