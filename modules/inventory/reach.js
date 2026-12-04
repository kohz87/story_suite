// What the story can reach (H22, Bag v4): what you carry and wear always; a companion's things while they travel with you; anything at a
// place (an asset, a stabled mount) only when the scene is at that place, compared as the scene compares places (the same place, or one
// inside the other: "Highmark" and "Highmark / Crown Keep"; a leading "the" does not count). Read from the chat's state, so a Re-read
// decides the same.

import { foldKey } from '../../core/text.js';

const keyOf = text => foldKey(text).replace(/^the\s+/, '');

/** Whether the places `a` and `b` are the same, or one is inside the other. */
export function samePlace(a, b) {
  const x = keyOf(a);
  const y = keyOf(b);
  return Boolean(x && y) && (x === y || x.startsWith(`${y} / `) || y.startsWith(`${x} / `));
}

/** Whether the scene is at `place` now; with `orStart`, or was when the reply began (a reply that packs up and moves on: owner, 3 Dec). */
export function atPlace(ctx, place, orStart = false) {
  let scene = null;
  try { scene = ctx.read('scene'); } catch { scene = null; }
  if (samePlace(scene?.place?.name ?? '', place)) return true;
  let start = null;
  if (orStart) try { start = ctx.carrier?.atStart?.('scene') ?? null; } catch { start = null; }
  return Boolean(start) && samePlace(start?.place?.name ?? '', place);
}

/** The IDs of the people travelling with you (away ones too). */
export function travellerIds(ctx) {
  let rows = null;
  try { rows = ctx.query('people.travelling', { withAway: true }); } catch { rows = null; }
  return new Set((Array.isArray(rows) ? rows : []).map(row => row?.id).filter(Boolean));
}

/** The stacks of `stacks` the story can reach: yours, and a companion's while they travel with you (asked only when there is one). */
export function reachable(ctx, stacks) {
  if (stacks.every(stack => (stack.owner ?? 'party') === 'party')) return stacks;
  const ids = travellerIds(ctx);
  return stacks.filter(stack => (stack.owner ?? 'party') === 'party' || ids.has(stack.owner));
}
