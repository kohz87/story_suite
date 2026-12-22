// Keeps what you zoom in on in view: a fanned town is drawn larger than life, so a zoom follows the drawn place nearest to the pointer and not the bare map under it; and how far one press of + or − goes. Pure.

const IN = 0.75;       // one press in, the whole land in view
const OUT = 1.33;
const CLOSE = 0.5;     // one press in on a town that is spread out; a press out undoes it

/**
 * The view `next` (a zoom of `prev`) moved so that the place drawn nearest to the pointer goes where a zoom about the pointer takes it: that is `next` itself where the map is true to scale;
 * one drawn larger than life keeps its px from the pointer (its town grows far less than the map, so a gap grown with the map would carry it off).
 * `lay(vb)`: the layout at a view; `W`: the map's px width; `from`, `to`: the pointer { fx, fy } before and after, as fractions of the box. `hold`: the place keeps its spot on the
 * screen instead (the zoom buttons, which have no pointer).
 */
export function followZoom(prev, next, { lay, W, from, to = from, hold = false }) {
  const s = W / prev.w, t = W / next.w;
  const at = { x: from.fx * W, y: from.fy * prev.h * s };
  let near = null;
  for (const p of lay(prev).shown) {
    const x = (p.x - prev.x) * s - at.x, y = (p.y - prev.y) * s - at.y, d = Math.hypot(x, y);
    if (!near || d < near.d) near = { id: p.id, x, y, d };
  }
  const after = near && lay(next), place = after?.pos.get(near.id);
  if (!place) return next;
  const k = hold || after.off?.has(near.id) ? 1 : t / s;
  return { ...next, x: place.x - (to.fx * W + near.x * k) / t, y: place.y - (to.fy * next.h * t + near.y * k) / t };
}

/** What one press multiplies the view's width `w` by: `dir` 1 in, -1 out; `close`: the width from which the town in the middle is spread out, so presses go farther there. */
export function pressZoom(dir, w, close) {
  if (dir > 0) return w <= close * 1.01 ? CLOSE : IN;
  return w / CLOSE <= close * 1.01 ? 1 / CLOSE : OUT;
}
