// Map zoom maths: zooming about a point keeps that point still, the width limits hold, and a wheel event's step is bounded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clampWidth, viewAt, wheelFactor, zoomView } from '../../../../ui/tabs/world/map-zoom.js';

const LIMITS = { min: 50, max: 1000 };
const RATIO = 0.5;
const VIEW = { x: 0, y: 0, w: 400, h: 200 };

test('clampWidth holds a width to the limits and keeps one inside them', () => {
  assert.equal(clampWidth(10, LIMITS), 50);
  assert.equal(clampWidth(5000, LIMITS), 1000);
  assert.equal(clampWidth(300, LIMITS), 300);
});

test('viewAt puts the map point at the given fraction of the box', () => {
  const vb = viewAt(200, 0.25, 0.5, 300, 100, RATIO);
  assert.deepEqual(vb, { x: 250, y: 50, w: 200, h: 100 });
  assert.equal(vb.x + 0.25 * vb.w, 300);
  assert.equal(vb.y + 0.5 * vb.h, 100);
});

test('zooming in about the centre keeps the centre still and halves the width', () => {
  const vb = zoomView(VIEW, 0.5, { limits: LIMITS, ratio: RATIO });
  assert.deepEqual(vb, { x: 100, y: 50, w: 200, h: 100 });
});

test('zooming about a pointer keeps the map point under the pointer where it was', () => {
  const fx = 0.1;
  const fy = 0.8;
  const before = { x: VIEW.x + fx * VIEW.w, y: VIEW.y + fy * VIEW.h };
  const vb = zoomView(VIEW, 0.6, { limits: LIMITS, ratio: RATIO, fx, fy });
  assert.ok(Math.abs(vb.x + fx * vb.w - before.x) < 1e-9);
  assert.ok(Math.abs(vb.y + fy * vb.h - before.y) < 1e-9);
  assert.equal(vb.h, vb.w * RATIO);
});

test('zoom clamps the width to the limits, so zooming past them stops at the limit', () => {
  assert.equal(zoomView(VIEW, 0.001, { limits: LIMITS, ratio: RATIO }).w, 50);
  assert.equal(zoomView({ ...VIEW, w: 900, h: 450 }, 10, { limits: LIMITS, ratio: RATIO }).w, 1000);
});

test('a wheel notch zooms out for a scroll down and in for a scroll up, by a bounded step', () => {
  assert.equal(wheelFactor(0), 1);
  assert.equal(wheelFactor(Number.NaN), 1);
  assert.ok(wheelFactor(100) > 1 && wheelFactor(100) < 1.5);
  assert.ok(wheelFactor(-100) < 1 && wheelFactor(-100) > 0.66);
  assert.equal(wheelFactor(1e6), 2);
  assert.equal(wheelFactor(-1e6), 0.5);
});

test('wheel lines and pages count as pixels, and a trackpad pinch steps faster than a wheel', () => {
  assert.ok(Math.abs(wheelFactor(3, { deltaMode: 1 }) - wheelFactor(48)) < 1e-12);
  assert.ok(Math.abs(wheelFactor(1, { deltaMode: 2 }) - wheelFactor(400)) < 1e-12);
  assert.ok(wheelFactor(-4, { ctrlKey: true }) < wheelFactor(-4));
  assert.ok(wheelFactor(4, { ctrlKey: true }) > wheelFactor(4));
});
