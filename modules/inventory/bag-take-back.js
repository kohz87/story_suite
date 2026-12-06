// A keepsake taken back in a Bag Edit (H20): the Bag text's line for a companion's keepsake was moved out of their Equipment, or deleted. The
// keepsake becomes your item again by the take-back rule (keepsake-edit.js, held to what you can carry); `alone` gives it its own stack, so
// the same Save can move or change just that one; `remove` lets it go at once (the line was deleted). Refusals are ctx.fail.

import { takeBack } from './edit-parts/keepsake-edit.js';
import { personNamed, keepsakeNamed } from './keepsake-people.js';
import { readerCarry } from './lines.js';
import { take, receiverArg } from './stacks.js';

/** Takes back `row` (`{ person, name, alone?, remove? }`); returns the stack the item is in, or null when it was let go. */
export function takeBackRow(ctx, inv, env, row) {
  const person = personNamed(ctx, row.person) ?? ctx.fail('NOT_FOUND', 'NPC State has no one by that name.');
  const kept = keepsakeNamed(person, row.name) ?? ctx.fail('NOT_FOUND', `${person.name} has no keepsake by that name.`);
  const alone = row.alone === true || row.remove === true;
  // (a keepsake on its way to their Inventory in the same Save never counts to your limit)
  // (the owner is the party or someone travelling with you: nothing else skips your limit)
  const owner = row.owner === undefined ? 'party' : receiverArg(ctx, row.owner);
  const before = row.remove ? null : made => readerCarry(ctx, [{ defId: made.id, qty: 1 }], owner);
  const { stack } = takeBack(ctx, inv, person, kept, env, { before, alone });
  if (!row.remove) return stack;
  take(inv, inv.stacks[stack], 1);
  return null;
}
