// Map pinch maths: the reading of two fingers, and the view a pinch gives (spreading zooms in; a moving midpoint pans).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pinchReading, pinchView } from '../../../../ui/tabs/world/map-pinch.js';

const RECT = { left: 100, top: 50, width: 400, height: 200 };
const LIMITS = { min: 50, max: 1000 };
const RATIO = 0.5;

test('a pinch reading gives the finger spacing and the midpoint as fractions of the box', () => {
  const r = pinchReading({ x: 200, y: 100 }, { x: 400, y: 150 }, RECT);
  assert.equal(r.dist, Math.hypot(200, 50));
  assert.equal(r.fx, (300 - 100) / 400);
  assert.equal(r.fy, (125 - 50) / 200);
});

test('a reading clamps the midpoint to the box and never divides by zero', () => {
  const r = pinchReading({ x: 0, y: 0 }, { x: 0, y: 0 }, RECT);
  assert.equal(r.dist, 1);
  assert.equal(r.fx, 0);
  assert.equal(r.fy, 0);
  assert.equal(pinchReading({ x: 900, y: 900 }, { x: 900, y: 900 }, { left: 0, top: 0, width: 0, height: 0 }).fx, 1);
});

test('spreading the fingers halves the width when they double their spacing', () => {
  const vb = { x: 0, y: 0, w: 400, h: 200 };
  const start = { vb, dist: 100, fx: 0.5, fy: 0.5 };
  const now = { dist: 200, fx: 0.5, fy: 0.5 };
  const next = pinchView(start, now, { limits: LIMITS, ratio: RATIO });
  assert.equal(next.w, 200);
  assert.equal(next.h, 100);
  assert.equal(next.x + next.w / 2, 200, 'stays centred on the midpoint');
});

test('the map point under the starting midpoint follows the midpoint as the fingers move', () => {
  const vb = { x: 0, y: 0, w: 400, h: 200 };
  const start = { vb, dist: 100, fx: 0.25, fy: 0.25 };          // the map point (100, 50)
  const now = { dist: 100, fx: 0.75, fy: 0.5 };                  // same spacing, midpoint moved right and down
  const next = pinchView(start, now, { limits: LIMITS, ratio: RATIO });
  assert.equal(next.w, 400);
  assert.equal(next.x + 0.75 * next.w, 100);
  assert.equal(next.y + 0.5 * next.h, 50);
});

test('a pinch clamps the width to the zoom limits', () => {
  const start = { vb: { x: 0, y: 0, w: 400, h: 200 }, dist: 100, fx: 0.5, fy: 0.5 };
  assert.equal(pinchView(start, { dist: 100000, fx: 0.5, fy: 0.5 }, { limits: LIMITS, ratio: RATIO }).w, 50);
  assert.equal(pinchView(start, { dist: 1, fx: 0.5, fy: 0.5 }, { limits: LIMITS, ratio: RATIO }).w, 1000);
});
