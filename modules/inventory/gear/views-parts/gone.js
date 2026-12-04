// Who still holds things in the Bag but is no longer in the party: their rows carry their name, so the Bag can offer to take a thing back.

import { STRINGS } from '../../../../core/strings.js';

const told = value => (typeof value === 'string' && value.trim() ? value.trim() : null);

/**
 * → Map(owner id → name) for the owners of `stacks` that `roster` ({ members }, null when no people slice answers: then nobody has left) does not
 * list as travelling. `names(id)` is how the screens call an owner.
 */
export function goneOwners(_state, stacks, roster, names) {
    const out = new Map();
    if (!roster) return out;
    const listed = new Set(roster.members.map(member => member.id));
    for (const { owner } of stacks) {
        if (owner === 'party' || listed.has(owner)) continue;
        out.set(owner, told(names(owner)) ?? STRINGS.inventory.gear.someoneLeft);
    }
    return out;
}
