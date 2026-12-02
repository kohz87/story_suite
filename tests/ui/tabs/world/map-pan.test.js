// Map pan maths: a drag moves the map with the finger, the view stays on the map, and only a zoomed-in map pans.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clampPan, dragView, isZoomed } from '../../../../ui/tabs/world/map-pan.js';

const BOUNDS = { x: -500, y: -500, w: 2000, h: 1000 };
const BASE = { x: 0, y: 0, w: 800, h: 400 };

test('a view inside the bounds is left where it is; one past an edge is pulled back to it', () => {
  assert.deepEqual(clampPan({ x: 0, y: 0, w: 400, h: 200 }, BOUNDS), { x: 0, y: 0, w: 400, h: 200 });
  assert.equal(clampPan({ x: -900, y: 0, w: 400, h: 200 }, BOUNDS).x, -500);
  assert.equal(clampPan({ x: 1800, y: 0, w: 400, h: 200 }, BOUNDS).x, 1100);
  assert.equal(clampPan({ x: 0, y: 900, w: 400, h: 200 }, BOUNDS).y, 300);
});

test('a view wider than the bounds is centred on them', () => {
  const vb = clampPan({ x: 3000, y: -4000, w: 4000, h: 2000 }, BOUNDS);
  assert.equal(vb.x + vb.w / 2, BOUNDS.x + BOUNDS.w / 2);
  assert.equal(vb.y + vb.h / 2, BOUNDS.y + BOUNDS.h / 2);
});

test('dragging right shows what was on the left, in map units for the view width', () => {
  const start = { x: 0, y: 0, w: 400, h: 200 };
  const vb = dragView(start, 50, 0, 200, BOUNDS);   // 50 px on a 200 px box at 400 wide: 100 map units
  assert.equal(vb.x, -100);
  assert.equal(vb.y, 0);
  const up = dragView(start, 0, -20, 200, BOUNDS);  // dragging up shows what was below
  assert.equal(up.y, 40);
});

test('a drag that runs off the map stops at the edge', () => {
  const vb = dragView({ x: 0, y: 0, w: 400, h: 200 }, 10000, 0, 200, BOUNDS);
  assert.equal(vb.x, -500);
});

test('a zoomed-in map pans and the opening zoom does not', () => {
  assert.equal(isZoomed(BASE, BASE), false);
  assert.equal(isZoomed({ ...BASE, w: 800.0001 }, BASE), false, 'rounding does not count');
  assert.equal(isZoomed({ x: 100, y: 50, w: 400, h: 200 }, BASE), true);
  assert.equal(isZoomed({ x: -100, y: -50, w: 1000, h: 500 }, BASE), false, 'zoomed out is not zoomed in');
});
