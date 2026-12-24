// Giving an item to a companion and taking it back (B2 item 3). Giving takes one item out of the inventory and writes it as the person's
// NPC State keepsake; taking back removes that keepsake and adds the item to your Bag again, with the condition its description says. The
// inventory keeps no link to the person: both writes are NPC State's own `people.fields`, in the same transaction.

import { grantInto, addStack, looseMatch } from '../stacks-parts/granting.js';
import { take } from '../stacks-parts/taking.js';
import { defineByName } from '../stacks-parts/def-create.js';
import { keepsakeOf, keepsakeCond, keepsakeRoom } from '../keepsake-give.js';
import { keepsakeProse } from '../keepsake-prose.js';
import { keepsakeNamed } from '../keepsake-people.js';
import { cleanDesc } from '../desc.js';
import { descRoom } from '../story-parts/shared-marked.js';
import { condOf, condWrite, COND_MAX } from '../state.js';

/** Why `person` cannot take one more keepsake called `name`, or null. */
export function giveRefusal(person, name) {
    if (keepsakeNamed(person, name)) return `${person.name} already has a keepsake called ${name}.`;
    if (!keepsakeRoom(person.keepsakes)) return `${person.name} already keeps as many keepsakes as they can.`;
    return null;
}

/**
 * Gives one item of a carried stack to `person` (keepsake-people.js): the stack loses it and the person gains the keepsake, which is
 * returned. Refused when their list is full or already holds one of that name. A Re-read or a deleted reply that takes the stack away
 * leaves the whole change off, so the item is never in two places.
 */
export function giveAway(ctx, inv, stack, person) {
    const keepsake = keepsakeOf(inv.defs[stack.def], condOf(stack, inv));
    const why = giveRefusal(person, keepsake.name);
    if (why) ctx.fail('REFUSED', why);
    ctx.whileSame?.('inventory', `/stacks/${stack.id}/def`);
    take(inv, stack, 1);
    ctx.call('people.fields', { id: person.id, fields: { keepsake: keepsake.description ? `+ ${keepsake.name} — ${keepsake.description}` : `+ ${keepsake.name}` } });
    return keepsake;
}

/**
 * Takes `kept` (one of `person`'s keepsakes) back as your item of its name: the def of that name, else a new one carrying the keepsake's
 * description. `story`: a story line did it. `before(def)` runs before your things change (the carry limit asks what is on top of the
 * load now). `alone`: the item gets a stack of its own (a Bag Edit that moves or changes it in the same Save). Returns `{ def, stack }`.
 */
export function takeBack(ctx, inv, person, kept, env, { story = false, before = null, alone = false } = {}) {
    const { def, created } = defineByName(ctx, inv, kept.name, env, { note: '', owner: 'party' });
    const words = cleanDesc(keepsakeProse(kept), descRoom(ctx));
    if (created && !def.desc && words !== null) def.desc = words;
    before?.(def);
    // (with the reply that gave it deleted the whole take-back is left off, the item is never yours twice; their other keepsakes may change: only this one is taken out)
    ctx.whileListed?.('people', `/npcs/${person.id}/keepsakes`, kept);
    ctx.call('people.fields', { id: person.id, fields: { keepsake: `- ${kept.name}` } });
    const cond = keepsakeCond(kept);
    if (cond === COND_MAX && !alone) return { def, stack: grantInto(ctx, inv, def, 1, 'party', '', false, story)[0] };
    const found = def.stack && !alone ? looseMatch(inv, def.id, 'party', '', null, cond) : null;
    if (found) {
        found.qty += 1;
        return { def, stack: found.id };
    }
    const id = addStack(ctx, inv, def.id, 1, 'party', '', false, story);
    if (cond !== COND_MAX) condWrite(ctx, inv, inv.stacks[id], cond - COND_MAX);
    return { def, stack: id };
}
