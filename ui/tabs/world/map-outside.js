// Draws the places out of town (a camp off the road) round their town: one too near it to read is moved out along its true bearing, clear of the town's dot or its fan, in the order they truly lie and never past a town farther off. Only where it is drawn changes. Pure.

const CLEAR_PX = 30;    // px between two dots, so one's 24 px tap circle never covers the other's dot
const FAN_OUT_PX = 34;  // px from a fan to a place outside it
const STEP_PX = 6;
const STEPS = 16;       // never more steps than this past its first spot: on a crowded, zoomed-out map it covers a dot rather than drift away
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// The least px from the town for a place whose own rooms take `size` px; `reach`: px of the town's fan, 0 when it has none.
const least = (reach, size) => (reach ? reach + FAN_OUT_PX : CLEAR_PX) + size;

/**
 * The px a town takes with its fan (`reach`) and the places out of town drawn round it, at the most: `camps` = [{ far: map units from the town, size: px of its
 * own rooms }], nearest first. One that truly lies clear at this scale is drawn there and takes nothing. It never grows as the map zooms in.
 */
export function outerPx(reach, camps, scale) {
  let r = 0;
  let before = 0;
  let out = reach;
  for (const { far, size } of camps) {
    const at = Math.max(least(reach, size), r ? r + CLEAR_PX + STEP_PX + before + size : 0);
    if (far * scale >= at) break;
    r = at;
    before = size;
    out = r + size;
  }
  return out;
}

/**
 * Where each of `camps` (the places out of town nearest to the town `hub`, nearest first) is drawn: `[{ place, x, y, moved }]`. `reach`: px of the town's fan; `size(place)`:
 * the px the place's own fan takes; `marks`: the dots drawn already; `cap(units)`: how far off (units) the nearest town is that lies farther from `hub` than that.
 * One clear of the town stays where it is; two that share a spot at any zoom (closer than `never` units) part.
 */
export function placeOutside(hub, camps, { scale, reach = 0, size = () => 0, marks = [], cap = () => Infinity, never = 0 }) {
  const done = [];
  let last = 0;
  for (const place of camps) {
    const far = dist(place, hub), mine = size(place);
    // (on the town's very point: straight up)
    const [ux, uy] = far > 1e-9 ? [(place.x - hub.x) / far, (place.y - hub.y) / far] : [0, -1];
    const truly = far * scale, most = cap(far) * scale;
    const spot = r => ({ x: hub.x + (ux * r) / scale, y: hub.y + (uy * r) / scale });
    const covers = r => {
      const at = spot(r), moved = r > truly + 1e-6;
      return done.some(o => (moved || o.moved || dist(o.place, place) <= never) && dist(o, at) * scale < CLEAR_PX + mine + size(o.place) - 1e-6)
        || (moved && marks.some(m => dist(m, at) * scale < CLEAR_PX + mine - 1e-6));
    };
    let r = Math.max(truly, last, least(reach, mine));
    if (r > most) r = Math.max(truly, last);
    const steps = STEPS + Math.ceil((2 * mine) / STEP_PX);
    for (let i = 0; i <= steps && r + i * STEP_PX <= most; i += 1) if (!covers(r + i * STEP_PX)) { r += i * STEP_PX; break; }
    last = r;
    const moved = r > truly + 1e-6;
    done.push({ place, ...(moved ? spot(r) : { x: place.x, y: place.y }), moved });
  }
  return done;
}
