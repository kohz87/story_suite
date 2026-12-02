// The answer to `inventory.tryGear { owner, words }` (B3, bag-engine item 6; H26 no slots): the piece a person has made for a try and its
// rarity, for the checks module to turn into a bonus. The reader (owner 'party', the default) is read from everything under their Equipment
// (every stack they wear or hold, whatever slot an older chat stored with it); any other owner from `keepsakes`, the NPC State keepsakes the
// caller passes (the inventory cannot read NPC State). Pure.

import { isPlainObject } from '../scene/domains/common.js';
import { BAG_PLACE } from './state.js';
import { tryGearOf } from './try-gear.js';
import { piecesOfKeepsakes } from './try-keepsake.js';

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** What `owner` wears or holds as pieces, in stack order: `{ stack, name, rarity, cond }` (a bag carried as their pack is not one). */
export function wornPieces(state, owner, condOf) {
    const inventory = state?.domains?.inventory;
    const defs = isPlainObject(inventory?.defs) ? inventory.defs : {};
    return Object.values(isPlainObject(inventory?.stacks) ? inventory.stacks : {})
        .filter(stack => isPlainObject(stack) && stack.owner === owner && typeof stack.equipped === 'string' && stack.equipped !== BAG_PLACE
            && stack.place === undefined && isPlainObject(defs[stack.def]))
        .sort(byId)
        .map(stack => ({ stack: stack.id, name: defs[stack.def].name, rarity: defs[stack.def].rarity, cond: condOf(stack, inventory) }));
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
