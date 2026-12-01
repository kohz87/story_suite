// The answer to `inventory.tryGear { owner, words }` (B3, bag-engine item 6): the piece a person has made for a try and its rarity, for the checks
// module to turn into a bonus. The reader (owner 'party', the default) is read from what they wear; any other owner from `keepsakes`, the NPC State
// keepsakes the caller passes (the inventory cannot read NPC State). Pure.

import { wornStacks } from './gear/views-parts/worn.js';
import { tryGearOf } from './try-gear.js';
import { piecesOfKeepsakes } from './try-keepsake.js';

/** What the reader wears as pieces, in GEAR.places order: `{ stack, name, rarity, cond, slot }` (slot is the place it is worn at). */
export function wornPieces(state, owner, condOf) {
    const inventory = state?.domains?.inventory;
    return Object.entries(wornStacks(state, owner)).filter(([, worn]) => worn).map(([place, worn]) => ({
        stack: worn.stack.id, name: worn.def.name, rarity: worn.def.rarity, cond: condOf(worn.stack, inventory), slot: place,
    }));
}

/** The owner an args object names (`party` when none is given). */
export const ownerOf = args => (typeof args?.owner === 'string' && args.owner ? args.owner : 'party');

/**
 * `inventory.tryGear { owner, words }` → `{ owner, made, rarity, item }` (tryGearOf's answer for the owner's pieces). `condOf(stack, inventory)` reads a
 * condition as the gear views do; `keepsakes` are the companion's NPC State keepsakes, read only when the owner is not `party`.
 */
export function tryGearAnswer(state, args, { condOf, keepsakes = [] }) {
    const owner = ownerOf(args);
    const pieces = owner === 'party' ? wornPieces(state, 'party', condOf) : piecesOfKeepsakes(keepsakes);
    return { owner, ...tryGearOf(pieces, args?.words ?? []) };
}
