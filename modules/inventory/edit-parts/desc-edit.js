// The reader's Edit of an item's description (`inventory.edit { stack, desc }`): it is the definition's, so every piece of the item shows it.

import { cleanDesc } from '../desc.js';
import { textArg } from '../stacks.js';
import { DESC_MAX } from '../state-parts/limits.js';

/** Sets (or, for blank text, clears) the description of the definition the stack is of; at most 300 characters are kept. */
export function descEdit(ctx, inv, stack, payload) {
    const def = inv.defs[stack.def];
    const desc = cleanDesc(textArg(ctx, payload.desc, DESC_MAX, 'description'));
    if (desc === null) delete def.desc;
    else def.desc = desc;
}
