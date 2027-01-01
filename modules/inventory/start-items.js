// What the reader's character carries at the story's start, from the greeting's start line: the `inventory.startItems` command, which the chatStart hook
// (scene/start-place.js) asks for. Pure.

import { cleanDesc } from './desc.js';
import { itemText } from './validate.js';
import { count, defineByName, grantInto, stacksOf } from './stacks.js';
import { wearPlace } from './wear-parts/put-on.js';

export const START_ITEMS = 'inventory.startItems';
export const START_ITEMS_CLAIM = 'start:items';

/** The commands, `env` the inventory's own. */
export const createStartItems = env => ({
    /** `{ items: [{ name, qty?, equipped?, desc? }] }` (from the chatStart step only: ctx.chatStart): each thing is put in the Bag, or put on; one already there by that name (the game's, or the reader's own) stays as it is. */
    [START_ITEMS](ctx, payload = {}) {
        if (ctx.chatStart !== true) ctx.fail('REFUSED', 'What a story starts you with is set by Story Block from the greeting, before the first reply.');
        if (!Array.isArray(payload?.items) || !payload.items.length) ctx.fail('INVALID', 'Starting items are a list.');
        if (!ctx.claim(START_ITEMS_CLAIM)) ctx.fail('CLAIMED', 'The starting items were already given from the greeting.');
        const inv = ctx.draft('inventory');
        const given = [];
        for (const item of payload.items) {
            const { def } = defineByName(ctx, inv, String(item?.name ?? ''), env, { note: '', owner: 'party' });
            if (stacksOf(inv, def.id).some(stack => stack.owner === 'party')) continue;
            const desc = cleanDesc(item.desc);
            if (desc !== null && !def.desc) def.desc = desc;
            const qty = count(ctx, item.qty, 1);
            const stacks = grantInto(ctx, inv, def, qty, 'party', '', false, true);
            const first = inv.stacks[stacks[0]];
            if (item.equipped === true && first) first.equipped = wearPlace(inv, first, def);
            given.push(itemText(def.name, qty));
        }
        return { summary: given.length ? `You start with ${given.join(', ')} (from the greeting).` : 'You have your starting things already.', data: { given }, narrate: false };
    },
});
