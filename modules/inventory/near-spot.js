// Spots of one town (rule mark `itemSibling`): a thing left at "Bluewatch / Stray Oar" is near when the scene is at "Bluewatch / Quay".

import { foldKey } from '../../core/text.js';

/** Whether `a` and `b` are two spots of one town: "Bluewatch / Quay" and "Bluewatch / Stray Oar" (the same first part, each with a spot after it). */
export function siblingSpots(a, b) {
  const [x, y] = [a, b].map(text => foldKey(text).replace(/^the\s+/, '').split(' / '));
  return x.length > 1 && y.length > 1 && x[0] !== '' && x[0] === y[0];
}

/** Whether the scene is at a spot beside `place` in the same town now (or, with `orStart`, was when the reply began): near, though no place of its own. */
export function nearSpot(ctx, place, orStart = false) {
  const names = [];
  try { names.push(ctx.read('scene')?.place?.name ?? ''); } catch { /* no scene */ }
  if (orStart) try { names.push(ctx.carrier?.atStart?.('scene')?.place?.name ?? ''); } catch { /* no start */ }
  return names.some(name => siblingSpots(name, place));
}
