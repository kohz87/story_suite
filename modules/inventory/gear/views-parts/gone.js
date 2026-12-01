// Who still holds things in the Bag but is no longer in the party: their rows carry their name, so the Bag can offer to take a thing back.

import { STRINGS } from '../../../../core/strings.js';
import { isPlainObject } from '../../../scene/domains/common.js';

const told = value => (typeof value === 'string' && value.trim() ? value.trim() : null);

/**
 * → Map(owner id → name) for the owners of `stacks` that `roster` ({ members, pc }, null when no party module answers: then nobody has left) does not
 * list and the `party` domain's actors do not hold. `names(id)` is how the screens call an owner.
 */
export function goneOwners(state, stacks, roster, names) {
    const out = new Map();
    if (!roster) return out;
    const actors = isPlainObject(state?.domains?.party?.actors) ? state.domains.party.actors : {};
    const listed = new Set(roster.members.map(member => member.id));
    for (const { owner } of stacks) {
        if (owner === 'party' || owner === roster.pc || listed.has(owner) || Object.hasOwn(actors, owner)) continue;
        out.set(owner, told(names(owner)) ?? STRINGS.inventory.gear.someoneLeft);
    }
    return out;
}
