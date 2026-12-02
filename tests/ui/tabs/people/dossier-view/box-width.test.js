import test from 'node:test';
import assert from 'node:assert/strict';
import { LONG_TEXT_CHARS, isWideBox } from '../../../../../ui/tabs/people/dossier-view/box-width.js';

test('a short text is not wide, whatever field it is in', () => {
  assert.equal(isWideBox('eager, fierce, quick to grin'), false);
  assert.equal(isWideBox('a real fight'), false);
});

test('a text over the limit takes the row', () => {
  assert.equal(LONG_TEXT_CHARS, 220);
  assert.equal(isWideBox('x'.repeat(LONG_TEXT_CHARS)), false);
  assert.equal(isWideBox('x'.repeat(LONG_TEXT_CHARS + 1)), true);
});

test('a text with a line break takes the row; a list is measured joined', () => {
  assert.equal(isWideBox('one\ntwo'), true);
  assert.equal(isWideBox(['a', 'b']), false);
  assert.equal(isWideBox(Array.from({ length: 40 }, () => 'item').join('; ').concat('x'.repeat(100))), true);
});

test('an empty or missing text is not wide', () => {
  assert.equal(isWideBox(null), false);
  assert.equal(isWideBox(undefined), false);
  assert.equal(isWideBox(''), false);
});
