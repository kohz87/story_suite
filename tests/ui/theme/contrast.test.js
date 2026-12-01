// The colour arithmetic the readability audit uses: parsing computed colours, laying a translucent one over another, and the WCAG ratio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseColour, composite, relativeLuminance, contrastRatio } from '../../../ui/theme/contrast.js';

test('parseColour reads rgb, rgba, colour(srgb), hex and the named words', () => {
  assert.deepEqual(parseColour('rgb(10, 20, 30)'), [10, 20, 30, 1]);
  assert.deepEqual(parseColour('rgba(255, 0, 0, 0.5)'), [255, 0, 0, 0.5]);
  assert.deepEqual(parseColour('rgb(0 0 0 / 50%)'), [0, 0, 0, 0.5]);
  assert.deepEqual(parseColour('color(srgb 1 0.5 0)'), [255, 127.5, 0, 1]);
  assert.deepEqual(parseColour('#fff'), [255, 255, 255, 1]);
  assert.deepEqual(parseColour('#102030'), [16, 32, 48, 1]);
  assert.deepEqual(parseColour('#00000080'), [0, 0, 0, 0.502]);
  assert.deepEqual(parseColour('transparent'), [0, 0, 0, 0]);
  assert.deepEqual(parseColour('White'), [255, 255, 255, 1]);
});

test('parseColour gives null for what it cannot read', () => {
  assert.equal(parseColour(''), null);
  assert.equal(parseColour(null), null);
  assert.equal(parseColour('var(--su-text)'), null);
  assert.equal(parseColour('#12'), null);
  assert.equal(parseColour('rgb(a, b, c)'), null);
});

test('composite lays a translucent colour over an opaque one and keeps an opaque top as it is', () => {
  assert.deepEqual(composite([255, 255, 255, 0.5], [0, 0, 0, 1]), [255, 255, 255, 1].map((v, i) => (i === 3 ? 1 : 127.5)));
  assert.deepEqual(composite([10, 20, 30, 1], [200, 200, 200, 1]), [10, 20, 30, 1]);
  assert.deepEqual(composite([0, 0, 0, 0], [5, 6, 7, 1]), [5, 6, 7, 1]);
  assert.deepEqual(composite([0, 0, 0, 0], [5, 6, 7, 0]), [0, 0, 0, 0]);
});

test('the WCAG ratio: black on white is 21, the same colour is 1, and #767676 on white passes AA, #777777 fails it', () => {
  assert.equal(Math.round(contrastRatio([0, 0, 0], [255, 255, 255]) * 100) / 100, 21);
  assert.equal(contrastRatio([9, 9, 9], [9, 9, 9]), 1);
  assert.ok(contrastRatio([0x76, 0x76, 0x76], [255, 255, 255]) >= 4.5);
  assert.ok(contrastRatio([0x77, 0x77, 0x77], [255, 255, 255]) < 4.5, '#777 on white fails AA');
  assert.equal(contrastRatio([255, 255, 255], [0, 0, 0]), contrastRatio([0, 0, 0], [255, 255, 255]));
});

test('relative luminance follows the WCAG linearisation (white 1, black 0)', () => {
  assert.equal(Math.round(relativeLuminance([255, 255, 255]) * 1000) / 1000, 1);
  assert.equal(relativeLuminance([0, 0, 0]), 0);
});
