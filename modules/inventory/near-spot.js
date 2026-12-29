// Spots of one town (rule mark `itemSibling`): a thing left at "Bluewatch / Stray Oar" is near when the scene is at "Bluewatch / Quay"; and a spot by its
// own name alone (rule mark `spotName`): "Glassdock Grass-Plain" is "Eastern Floodplain / Glassdock Grass-Plain".

import { foldKey } from '../../core/text.js';

/** Whether `a` and `b` are two spots of one town: "Bluewatch / Quay" and "Bluewatch / Stray Oar" (the same first part, each with a spot after it). */
export function siblingSpots(a, b) {
  const [x, y] = [a, b].map(text => foldKey(text).replace(/^the\s+/, '').split(' / '));
  return x.length > 1 && y.length > 1 && x[0] !== '' && x[0] === y[0];
}

/**
 * Whether one of `a` and `b` is the other's spot by its own name alone, without the town or area before it (owner, 29 Dec: a haul left at a grass-plain was
 * out of reach there). Only a name of two words or more: "Inn" could be any town's.
 */
export function sameSpot(a, b) {
  const [x, y] = [a, b].map(text => foldKey(text).replace(/^the\s+/, '').split(' / '));
  const [bare, full] = x.length < y.length ? [x, y] : [y, x];
  return bare.length === 1 && full.length > 1 && bare[0].includes(' ') && full.at(-1).replace(/^the\s+/, '') === bare[0];
}

/** Whether the scene is at a spot beside `place` in the same town now (or, with `orStart`, was when the reply began): near, though no place of its own. */
export function nearSpot(ctx, place, orStart = false) {
  const names = [];
  try { names.push(ctx.read('scene')?.place?.name ?? ''); } catch { /* no scene */ }
  if (orStart) try { names.push(ctx.carrier?.atStart?.('scene')?.place?.name ?? ''); } catch { /* no start */ }
  return names.some(name => siblingSpots(name, place));
}
