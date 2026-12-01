// The folding sections' open state (ui/select/fold-prefs.js): the defaults, what a stored map keeps, and a change that leaves the others alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FOLD_IDS, foldOpenOf, foldPrefsWith } from '../../../ui/select/fold-prefs.js';

test('the sections are Rolls, Changes, What next, in that order', () => {
  assert.deepEqual(FOLD_IDS, ['rolls', 'changes', 'next']);
});

test('with nothing stored: Changes is open, Rolls and What next are folded', () => {
  assert.equal(foldOpenOf(undefined, 'rolls'), false);
  assert.equal(foldOpenOf(null, 'changes'), true);
  assert.equal(foldOpenOf({}, 'next'), false);
});

test('a stored value is kept; a missing or non-boolean one falls back to the default; an unknown id is shut', () => {
  const prefs = { rolls: true, changes: 'yes', next: false, stale: true };
  assert.equal(foldOpenOf(prefs, 'rolls'), true);
  assert.equal(foldOpenOf(prefs, 'changes'), true, 'a string is not a choice: the default');
  assert.equal(foldOpenOf(prefs, 'next'), false);
  assert.equal(foldOpenOf(prefs, 'map'), false);
  assert.equal(foldOpenOf('rolls', 'rolls'), false, 'text is not a map');
});

test('setting one section gives the whole map: the others keep their value or their default, and no stale key', () => {
  const next = foldPrefsWith({ changes: false, stale: 1 }, 'rolls', true);
  assert.deepEqual(next, { rolls: true, changes: false, next: false });
  assert.deepEqual(foldPrefsWith(undefined, 'changes', false), { rolls: false, changes: false, next: false });
  assert.deepEqual(foldPrefsWith({}, 'bogus', true), { rolls: false, changes: true, next: false }, 'an unknown id changes nothing');
});

test('a map set and read back gives the same answers', () => {
  let prefs = foldPrefsWith(undefined, 'next', true);
  prefs = foldPrefsWith(prefs, 'changes', false);
  assert.equal(foldOpenOf(prefs, 'next'), true);
  assert.equal(foldOpenOf(prefs, 'changes'), false);
  assert.equal(foldOpenOf(prefs, 'rolls'), false);
});
