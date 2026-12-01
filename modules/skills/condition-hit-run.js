// Runs a hit and stores a condition's change: the armour and shield of the one hit a person takes (`armourOf` asks Bag, 'party' for the reader, the
// dossier's id for a companion), and `writeCondition`, which writes only the parts that moved, so a replay counts only a reply's own change.

import { ask } from './ask.js';
import { applyHit } from './condition-hit.js';
import { addWounds } from './condition-change.js';

const NONE = Object.freeze({ armour: false, shield: false });

/** The armour and shield an owner has on: { armour, shield } (both false when Bag does not answer). */
export function armourOf(ctx, owner) {
    const found = ask(ctx, 'inventory.armour', { owner }).value;
    return found && typeof found === 'object' ? { armour: found.armour === true, shield: found.shield === true } : NONE;
}

/** A hit on `cond`: { cond, applied, blocked, requested }, where blocked is the steps the armour or shield took off and requested the steps left to land (before the 0..max clamp). `armour` is armourOf's answer. */
export function runHit(cond, { steps, fight, armour = NONE }) {
    const soak = applyHit({ steps, armour: armour.armour, shieldHeld: armour.shield, shield: cond.shield, fight });
    const hit = addWounds({ ...cond, shield: soak.shield }, soak.steps);
    return { cond: hit.cond, applied: hit.applied, blocked: Math.max(0, steps - soak.steps), requested: soak.steps };
}

/** Writes on `held` (a drafted condition) the parts of `next` that differ from `prev`; a part that did not move is left as stored. */
export function writeCondition(held, prev, next) {
    for (const part of ['wounds', 'strain']) if (prev[part] !== next[part]) held[part] = next[part];
    if (JSON.stringify(prev.shield) !== JSON.stringify(next.shield)) held.shield = next.shield;
}
