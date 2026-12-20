// Which piece a "| equipped" word on a `~ item` line means: yours first, then a companion's who travels with you; one piece.

import { stacksOf } from '../stacks.js';
import { carriedNow } from './item-stored.js';
import { reachable } from '../reach.js';

/** The piece to take off (`off`: one that is worn) or put on (one that is not); a sentence saying why not when it is so already or out of reach; a failed line when there is none at all. */
export function stackNamedWorn(ctx, inv, def, off) {
    const mine = reachable(ctx, carriedNow(ctx, inv, def.id).filter(stack => stack.place === undefined));
    const first = list => [...list.filter(stack => stack.owner === 'party'), ...list.filter(stack => stack.owner !== 'party')][0];
    const pick = first(mine.filter(stack => (stack.equipped !== null) === off));
    if (pick) return pick;
    if (!mine.length && !stacksOf(inv, def.id).length) ctx.fail('NOT_FOUND', `There is no ${def.name} in the inventory.`);
    if (!mine.length) return `There is no ${def.name} within reach.`;
    return off ? `${def.name} is not worn.` : `${def.name} is already equipped.`;
}
