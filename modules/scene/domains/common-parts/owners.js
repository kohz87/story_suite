// Owner display names (state or handler ctx) and the sentence-start capital. Pure.

/** An owner's display name: "the party", a person's name from the NPC State slice (`people.npcs`), or the ID. */
export function ownerName(state, owner) {
    if (owner === 'party') return 'the party';
    const name = state?.domains?.people?.npcs?.[owner]?.name;
    return typeof name === 'string' && name.trim() ? name.trim() : owner;
}

/** The same, read through a handler ctx (the people slice may not exist). */
export function ownerNameIn(ctx, owner) {
    if (owner === 'party') return 'the party';
    let people = null;
    try {
        people = ctx.read('people');
    } catch {
        people = null;
    }
    return ownerName({ domains: { people } }, owner);
}

// "the party" starts a sentence as "The party"; names and IDs are left as they are.
export const capitalize = text => (text.startsWith('the ') ? `T${text.slice(1)}` : text);
