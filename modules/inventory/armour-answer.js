// The armour and shield a person has on (B3, bag-engine item 6): what the checks module and the wounds rules read. Armour is a sound piece worn at
// the body place (a hit lands one wound step lighter); a shield is a sound piece at the off-hand place (it turns one hit a fight). Sound means
// Worn or better (GEAR.soak.minCond, as soakFor reads it). A companion's are read from their keepsakes by name. Pure.

import { GEAR } from './gear/stats.js';
import { ownerOf, wornPieces } from './try-answer.js';
import { piecesOfKeepsakes } from './try-keepsake.js';

/** The first piece worn at `slot` that is sound, or null. */
export function soundIn(pieces, slot) {
    return (Array.isArray(pieces) ? pieces : []).find(piece => piece?.slot === slot && (piece.cond ?? 100) >= GEAR.soak.minCond) ?? null;
}

/**
 * `inventory.armour { owner }` → `{ owner, armour, shield, armourItem, shieldItem }` (names are null when there is none). `condOf` and `keepsakes`
 * as try-answer.js takes them.
 */
export function armourAnswer(state, args, { condOf, keepsakes = [] }) {
    const owner = ownerOf(args);
    const pieces = owner === 'party' ? wornPieces(state, 'party', condOf) : piecesOfKeepsakes(keepsakes);
    const body = soundIn(pieces, 'body');
    const shield = soundIn(pieces, 'off-hand');
    return { owner, armour: body !== null, shield: shield !== null, armourItem: body?.name ?? null, shieldItem: shield?.name ?? null };
}
