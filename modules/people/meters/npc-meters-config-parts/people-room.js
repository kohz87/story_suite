// How many people NPC State keeps meters for, and how many a reply may fill that up to (rule mark `npcRoom`). Pure.

/** The most people with meters a chat keeps: a long story meets a new one every few replies, and a dossier is several times larger than its meters. */
export const MAX_NPCS = 400;
/** The most before the rule mark `npcRoom` (owner, 14 Dec): a reply without it is refused at this many on a Re-read, as it was. */
const OLD_MAX_NPCS = 80;

/**
 * The room for the change at hand: a story line's by its reply's rule marks (a reply with none at all is an old one); a change with no reply of its own
 * (the reader's, the live tick) has all of it. `marked`: what a reply's own step, which has no carrier, was told of its reply's mark.
 */
export function peopleRoom(ctx, marked = !ctx?.carrier || ctx.carrier.rules?.includes('npcRoom') === true) {
    return marked ? MAX_NPCS : OLD_MAX_NPCS;
}
