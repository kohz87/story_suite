// Double-tap test for the map on touch: a second tap soon after the first, close to it, is a double tap (a mouse's double click comes as dblclick).

const MAX_MS = 300;   // the two taps come within this many ms
const MAX_PX = 30;    // and within this many px of each other

/**
 * prev and next are taps { t (ms), x, y (client px) }; prev is null for no earlier tap. True when next completes a double tap.
 * A later tap is judged against the one before it, so the caller clears prev after a double tap (no triple counts).
 */
export function isDoubleTap(prev, next, { ms = MAX_MS, px = MAX_PX } = {}) {
  if (!prev || !next) return false;
  const gap = next.t - prev.t;
  return gap >= 0 && gap <= ms && Math.hypot(next.x - prev.x, next.y - prev.y) <= px;
}
