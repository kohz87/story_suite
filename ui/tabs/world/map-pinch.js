// Two-finger maths for the map: the pinch reading (finger spacing and the point between the fingers, as fractions of the box) and the view a pinch gives.
import { clampWidth, viewAt } from './map-zoom.js';

const clamp01 = v => Math.min(1, Math.max(0, v));

/**
 * Reads two pointers (a and b: { x, y } in client px) against the box's rect ({ left, top, width, height }): dist is the finger
 * spacing in px (at least 1) and fx, fy the point between them as fractions of the box.
 */
export function pinchReading(a, b, rect) {
  const width = rect.width || 1;
  const height = rect.height || 1;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  return {
    dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
    fx: clamp01((mx - rect.left) / width),
    fy: clamp01((my - rect.top) / height),
  };
}

/**
 * The view for a pinch. start = { vb, dist, fx, fy } from pinchReading when the second finger landed; now = pinchReading at this move.
 * The width scales by start.dist / now.dist (spreading the fingers zooms in), and the map point under the start's midpoint
 * stays under the midpoint now, so moving both fingers pans too. The width is clamped to limits.
 */
export function pinchView(start, now, { limits, ratio }) {
  const mx = start.vb.x + start.fx * start.vb.w;
  const my = start.vb.y + start.fy * start.vb.h;
  const w = clampWidth(start.vb.w * (start.dist / now.dist), limits);
  return viewAt(w, now.fx, now.fy, mx, my, ratio);
}
