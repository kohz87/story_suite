// Giving an item to a companion and taking it back (B2 item 3). Giving takes the stack out of the inventory and returns the keepsake for the
// caller to write to NPC State; taking back adds a stack from the keepsake (its condition read from its worn word) and returns the list the
// person keeps without it. Inventory never holds a link to a person: the person's list is passed in and handed back.

import { addStack, looseMatch } from '../stacks-parts/granting.js';
import { take } from '../stacks-parts/taking.js';
import { keepsakeOf, keepsakeCond, keepsakeRoom } from '../keepsake-give.js';
import { condOf, COND_MAX, defaultDef } from '../state.js';
import { freeId } from '../stacks-parts/lookup.js';

/**
 * Gives a carried stack of one item to `person`: returns `{ keepsake }` (the NPC State keepsake to add to their list). Refused when the
 * stack holds more than one (a keepsake is one item) or when the person's list is full. The stack leaves the inventory.
 */
export function giveAway(ctx, inv, stack, keepsakes) {
    if (stack.qty !== 1) ctx.fail('REFUSED', 'A keepsake is one item: give one at a time.');
    if (!keepsakeRoom(keepsakes)) ctx.fail('REFUSED', 'They already keep as many keepsakes as they can.');
    const def = inv.defs[stack.def];
    const keepsake = keepsakeOf(def, condOf(stack, inv));
    take(inv, stack, 1);
    return { keepsake };
}

/**
 * Takes a keepsake back into the inventory as a stack of its name (the def of that name when one is held, else a new one) with the
 * condition its description says. Returns `{ stack, keepsakes }`: the stack's ID and the person's list without the keepsake.
 */
export function takeBack(ctx, inv, keepsake, keepsakes, owner = 'party') {
    const index = (keepsakes ?? []).findIndex(entry => entry.name === keepsake.name);
    if (index < 0) ctx.fail('NOT_FOUND', `${keepsake.name} is not among their keepsakes.`);
    let def = Object.values(inv.defs).find(one => one.name === keepsake.name);
    if (!def) {
        def = defaultDef(freeId(inv, `story/${keepsake.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'keepsake'}`), keepsake.name);
        inv.defs[def.id] = def;
    }
    const cond = keepsakeCond(keepsake);
    const loose = looseMatch(inv, def.id, owner, '', null, cond);
    if (loose && def.stack) {
        loose.qty += 1;
        return { stack: loose.id, keepsakes: keepsakes.filter((_, i) => i !== index) };
    }
    const id = addStack(ctx, inv, def.id, 1, owner, '');
    if (cond < COND_MAX) inv.stacks[id].cond = cond;
    return { stack: id, keepsakes: keepsakes.filter((_, i) => i !== index) };
}
