// What the story can reach (H22, Bag v4): what you carry and wear always; a companion's things while they travel with you; anything at a
// place (an asset, a stabled mount) only when the scene is at that place, compared as the scene compares places (the same place, or one
// inside the other: "Highmark" and "Highmark / Crown Keep"; a leading "the" does not count). Read from the chat's state, so a Re-read
// decides the same.

import { foldKey } from '../../core/text.js';
import { standFinder } from './mount-away.js';

const keyOf = text => foldKey(text).replace(/^the\s+/, '');

/** Whether the places `a` and `b` are the same, or one is inside the other. */
export function samePlace(a, b) {
  const x = keyOf(a);
  const y = keyOf(b);
  return Boolean(x && y) && (x === y || x.startsWith(`${y} / `) || y.startsWith(`${x} / `));
}

// What may stand right before a place's name when a thing is there ("on Oxbow Court's green", "by the east gate of Far Ford"), not "north of" or "near" it …
const AT_NAME = /(?:^|[,;(]|(?<![\p{L}])(?:at|in|on|inside|within|by|beside|behind|under)|(?<![\p{L}])(?:gates?|edge|side|end|walls?|square|yard|market|green|docks?|quays?|stables?|outskirts|middle|cent(?:re|er)|heart|foot|streets?) of)\s*(?:the\s+)?$/iu;
// … with no distance told before it …
const AFAR = /(?<![\p{L}])(?:hours?|days?|miles?|leagues?|ride|walk|march|far)(?![\p{L}])[^,;]*$/iu;
// … and what after it makes it another name or the way there: "Oxbow Mill", "the Far Ford road".
const OTHER_NAME = /^(?:[\p{L}\p{N}]|[\s-]+(?:\p{Lu}|(?:road|way|trail|track|path|turn|fork|crossroads)(?![\p{L}])))/u;

/** Whether a mount's `where` words ("halted beside the hay-shed on Oxbow Court's green") plainly put it at the place `scene`, or the one around it. */
export function namesPlace(where, scene) {
  const name = String(scene ?? '').split(' / ')[0].replace(/^the\s+/i, '').trim();
  const text = String(where ?? '');
  if (name.length < 4) return false;
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
    if (AT_NAME.test(text.slice(0, at)) && !AFAR.test(text.slice(0, at)) && !OTHER_NAME.test(text.slice(at + name.length))) return true;
  }
  return false;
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
function travellerIds(ctx) {
  let rows = null;
  try { rows = ctx.query('people.travelling', { withAway: true }); } catch { rows = null; }
  return new Set((Array.isArray(rows) ? rows : []).map(row => row?.id).filter(Boolean));
}

/** The stacks of `stacks` the story can reach: yours, and a companion's while they travel with you (asked only when there is one), less what is on a stabled mount. */
export function reachable(ctx, stacks) {
  // What is on a stabled mount is at the mount's place, out of reach like anything left there (the scene's own place reaches it, item-here.js hereStacks).
  const near = stacks.some(stack => stack.on !== undefined || stack.in !== undefined) ? (stand => stacks.filter(stack => stand(stack)?.withParty !== false))(standFinder(ctx)) : stacks;
  if (near.every(stack => (stack.owner ?? 'party') === 'party')) return near;
  const ids = travellerIds(ctx);
  return near.filter(stack => (stack.owner ?? 'party') === 'party' || ids.has(stack.owner));
}
