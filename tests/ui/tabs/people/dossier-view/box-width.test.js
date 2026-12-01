import test from 'node:test';
import assert from 'node:assert/strict';
import { LONG_TEXT_CHARS, isWideBox } from '../../../../../ui/tabs/people/dossier-view/box-width.js';

test('a paragraph field takes the whole row even when short', () => {
  for (const label of ['Personality', 'Voice', 'Background', 'Habits', 'Appearance']) {
    assert.equal(isWideBox(label, 'short'), true, label);
  }
});

test('a short field pairs with its neighbour; a text over the limit takes the row', () => {
  assert.equal(LONG_TEXT_CHARS, 220);
  assert.equal(isWideBox('Wants', 'a real fight'), false);
  assert.equal(isWideBox('Mood', 'x'.repeat(LONG_TEXT_CHARS)), false);
  assert.equal(isWideBox('Wants', 'x'.repeat(LONG_TEXT_CHARS + 1)), true);
});

test('a text with a line break takes the row; a list is measured joined', () => {
  assert.equal(isWideBox('Wants', 'one\ntwo'), true);
  assert.equal(isWideBox('Likes', ['a', 'b']), false);
  assert.equal(isWideBox('Likes', Array.from({ length: 40 }, () => 'item').join('; ').concat('x'.repeat(100))), true);
});

test('an empty or missing text is not wide', () => {
  assert.equal(isWideBox('Wants', null), false);
  assert.equal(isWideBox('Wants', undefined), false);
  assert.equal(isWideBox('Wants', ''), false);
});
