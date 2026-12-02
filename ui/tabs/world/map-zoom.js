// Zoom maths for the map: a view zoomed about the point under the pointer (or the centre), and how far one wheel or trackpad event zooms.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const WHEEL_PER_PX = 0.0025;   // a zoom step per wheel pixel: a 100 px notch is about 1.28×
const WHEEL_LINE_PX = 16;      // a wheel line (deltaMode 1) counts as this many pixels
const WHEEL_PAGE_PX = 400;     // a wheel page (deltaMode 2) counts as this many pixels
const PINCH_BOOST = 6;         // a trackpad pinch arrives as ctrl+wheel with small deltas, so it steps faster
const STEP_MAX = 2;            // no single event zooms by more than this factor either way

/** Clamps a view width (map units) to the zoom limits { min, max }. */
export function clampWidth(w, limits) {
  return clamp(w, limits.min, limits.max);
}

/** The view of width w in which the map point (mx, my) sits at the fraction (fx, fy) of the box (0 to 1 each way). */
export function viewAt(w, fx, fy, mx, my, ratio) {
  const h = w * ratio;
  return { x: mx - fx * w, y: my - fy * h, w, h };
}

/**
 * Multiplies the view's width by widthFactor (below 1 zooms in) and keeps the map point under the anchor fraction still
 * (fx, fy default to the centre). The width is clamped to limits; the caller clamps the pan to the map.
 */
export function zoomView(vb, widthFactor, { limits, ratio, fx = 0.5, fy = 0.5 }) {
  const mx = vb.x + fx * vb.w;
  const my = vb.y + fy * vb.h;
  return viewAt(clampWidth(vb.w * widthFactor, limits), fx, fy, mx, my, ratio);
}

/**
 * The width factor one wheel event gives (above 1 zooms out, as a scroll down does). deltaMode is the event's deltaMode;
 * ctrlKey marks a trackpad pinch. Each event is limited to STEP_MAX either way; no movement gives 1.
 */
export function wheelFactor(deltaY, { deltaMode = 0, ctrlKey = false } = {}) {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 1;
  const px = deltaY * (deltaMode === 1 ? WHEEL_LINE_PX : deltaMode === 2 ? WHEEL_PAGE_PX : 1);
  const boost = ctrlKey ? PINCH_BOOST : 1;
  return clamp(Math.exp(px * WHEEL_PER_PX * boost), 1 / STEP_MAX, STEP_MAX);
}
