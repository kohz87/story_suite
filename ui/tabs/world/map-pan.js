// Pan maths for the map: a drag moves the view by the pointer's travel in map units, and the view stays on the map.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** True when the view is narrower than the opening view (base): the map is zoomed in, so a drag pans it rather than the page. */
export function isZoomed(vb, base, tolerance = 1e-3) {
  return vb.w < base.w * (1 - tolerance);
}

// One axis: a view inside the bounds' span is kept inside it; a view wider than the span is centred on it.
const along = (at, size, lo, span) => (size >= span ? lo + span / 2 - size / 2 : clamp(at, lo, lo + span - size));

/** Moves the view so it stays inside bounds { x, y, w, h } (the map's area); a view larger than the bounds is centred on them. */
export function clampPan(vb, bounds) {
  return { ...vb, x: along(vb.x, vb.w, bounds.x, bounds.w), y: along(vb.y, vb.h, bounds.y, bounds.h) };
}

/**
 * The view after a drag: start is the view when the pointer went down, dx and dy the pointer's travel in px and boxWidth the
 * box's width in px. The map follows the finger (dragging right shows what was on the left), then stays on the bounds.
 */
export function dragView(start, dx, dy, boxWidth, bounds) {
  const scale = start.w / (boxWidth || 1);
  return clampPan({ ...start, x: start.x - dx * scale, y: start.y - dy * scale }, bounds);
}
