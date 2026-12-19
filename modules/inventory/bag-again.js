// A name the Bag knows but nothing has any more (owner, 14 Dec: a deleted item could not be written back: "You already have an item called …"). The item's
// definition stays after the last one is gone, so the story and a replay can still read it; written again in the Bag's Edit it is that item again. Pure.

import { aliasKey, cleanName } from '../scene/names.js';

/** Whether anyone has, or left somewhere, a thing of the definition `id`. */
export const inUse = (inv, id) => Object.values(inv.stacks).some(stack => stack.def === id);

/** `found` = resolveDef's answer for `written` → the definition to use again, under the name as written now, or null when it knows none or one of them is in use. */
export function goneDef(inv, found, written) {
    if (found.status === 'none' || found.ids.some(id => inUse(inv, id))) return null;
    const def = inv.defs[found.ids[0]];
    const name = cleanName(written);
    if (name && name !== def.name && !def.id.startsWith('pack.')) {
        def.name = name;
        inv.aliases[aliasKey(name)] = def.id;
    }
    return def;
}
