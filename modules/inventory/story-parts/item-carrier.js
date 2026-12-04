// The story's lines for carriers (H22, Bag v4): `+ item Brown mare | mount` makes a mount or cart (a carrier of the mount kind, adding its
// kind's number, a horse's 40 when the name says none); `+ item Saddlebags | on: Brown mare` loads a new thing onto a mount or cart you or a
// companion travelling with you has, and `~ item Saddlebags | on: Brown mare` loads what you have. What is on a companion's mount is theirs.

import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { carrierOf } from '../carrier-of.js';
import { mountCarry } from '../carrier-names.js';
import { contentsOf } from '../container-holder.js';
import { depthOf, nestCheck, MAX_NEST } from '../container-nest.js';
import { stacksOf } from '../stacks.js';
import { reachable } from '../reach.js';

const MOUNT_CARRY = 40;

/** `{ mount, line }`: whether the line says `| mount` (a part of its own, or a `mount:` label), and the line with that part taken out of its text. */
export function mountMark(line) {
  const parts = String(line?.text ?? '').split(/;\s*/);
  const bare = parts.some(part => part.trim().toLowerCase() === 'mount');
  if (!bare && labelOf(line, 'mount') === null) return { mount: false, line };
  return { mount: true, line: { ...line, text: parts.filter(part => part.trim().toLowerCase() !== 'mount').join('; ') } };
}

/** Marks the new stacks `ids` as mounts or carts with their kind's number (`name` the item's). */
export function makeMounts(inv, ids, name) {
  for (const id of ids) {
    if (!inv.stacks[id]) continue;
    inv.stacks[id].mount = true;
    inv.stacks[id].carry ??= mountCarry(name) ?? MOUNT_CARRY;
  }
}

// The carrier the story can reach by that name: one that holds something already, else the first.
function carrierNamed(ctx, inv, written, notDef) {
  const found = resolveDef(inv, cleanName(written));
  if (found.status !== 'found' || found.id === notDef) return null;
  const held = reachable(ctx, stacksOf(inv, found.id)).filter(stack => carrierOf(inv, stack));
  return held.find(stack => contentsOf(inv, stack.id).length) ?? held[0] ?? null;
}

/**
 * For a gain of `defId`: null when the line names no `on:` carrier, `{ id, owner }` for the carrier stack and whose it is, else `{ reason }`
 * (the item still comes, carried loose).
 */
export function carrierForGain(ctx, inv, line, defId) {
  const written = labelOf(line, 'on');
  if (written === null || !cleanName(written)) return null;
  const box = carrierNamed(ctx, inv, written, defId);
  if (!box) return { reason: `No one with you has ${cleanName(written)} to load it on, so it is carried loose.` };
  if (depthOf(inv, box.id) + 1 > MAX_NEST) return { reason: `Items can sit at most ${MAX_NEST} containers deep, so it is carried loose.` };
  return { id: box.id, owner: box.owner ?? 'party' };
}

/** `~ item X | on: Brown mare`: loads every loose lot of `def` you or the carrier's owner have onto it; returns the change in words. */
export function loadOnto(ctx, inv, def, written) {
  const box = carrierNamed(ctx, inv, written, def.id) ?? ctx.fail('NOT_FOUND', `No one with you has ${cleanName(written)} to load it on.`);
  const lots = reachable(ctx, stacksOf(inv, def.id)).filter(stack => stack.equipped === null);
  if (!lots.length) ctx.fail('NOT_FOUND', `There is no loose ${def.name} to load.`);
  for (const stack of lots) {
    for (const held of [stack, ...contentsOf(inv, stack.id)]) held.owner = box.owner;
    const check = nestCheck(inv, stack.id, box.id);
    if (!check.ok) ctx.fail('REFUSED', check.reason);
    stack.in = box.id;
  }
  return `${def.name} goes onto ${inv.defs[box.def].name}`;
}
