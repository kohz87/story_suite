// The Bag's Equipment people, narrowed to the travellers (H6): only the people travelling with the reader (away ones too) keep their
// keepsakes in the Bag; everyone else's keepsakes stay in their dossier. Pure over the two lists the caller reads.

/**
 * The entries of `people` (`[{ id, name, keepsakes }]`, keepsake-people.js) whose `id` is one of `members` (`[{ id, name }]`, the
 * travelling roster of membersOf with `withAway`), in the order of `people`. A missing or non-array list gives [].
 */
export function travellersOnly(people, members) {
    const ids = new Set((Array.isArray(members) ? members : []).map(member => member?.id).filter(Boolean));
    return (Array.isArray(people) ? people : []).filter(person => ids.has(person?.id));
}
