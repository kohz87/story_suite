// The armour and shield a person has on (B3, bag-engine item 6; H26 no slots): what the checks module and the wounds rules read. Armour is
// one sound piece of their Equipment whose name reads as armour (gear-role.js: a hit lands one wound step lighter; two pieces do not stack); a
// shield is one sound piece named a shield or buckler (it turns one hit a fight). Sound means Worn or better (GEAR.soak.minCond). The reader's
// pieces are everything under their Equipment; a companion's are their keepsakes. Pure.

import { GEAR } from './gear/stats.js';
import { ownerOf, wornPieces } from './try-answer.js';
import { piecesOfKeepsakes } from './try-keepsake.js';
import { gearRoleOf } from './gear-role.js';

/** The first sound piece whose name reads as `role` ('armour' or 'shield'), or null. */
export function soundIn(pieces, role) {
    return (Array.isArray(pieces) ? pieces : []).find(piece => piece && gearRoleOf(piece.name) === role && (piece.cond ?? 100) >= GEAR.soak.minCond) ?? null;
}

/**
 * `inventory.armour { owner }` → `{ owner, armour, shield, armourItem, shieldItem }` (names are null when there is none). `condOf` and `keepsakes`
 * as try-answer.js takes them.
 */
export function armourAnswer(state, args, { condOf, keepsakes = [] }) {
    const owner = ownerOf(args);
    const pieces = owner === 'party' ? wornPieces(state, 'party', condOf) : piecesOfKeepsakes(keepsakes);
    const body = soundIn(pieces, 'armour');
    const shield = soundIn(pieces, 'shield');
    return { owner, armour: body !== null, shield: shield !== null, armourItem: body?.name ?? null, shieldItem: shield?.name ?? null };
}
