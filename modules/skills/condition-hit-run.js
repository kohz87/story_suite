// Runs a hit and records a condition's change for a replay: the armour and shield of the one hit a person takes (`armourOf` asks Bag, 'party' for the
// reader, the dossier's id for a companion), and `markChanged`, which marks each part that moved so a deleted reply takes its own change away.

import { ask } from './ask.js';
import { applyHit } from './condition-hit.js';
import { addWounds } from './condition-change.js';

const NONE = Object.freeze({ armour: false, shield: false });

/** The armour and shield an owner has on: { armour, shield } (both false when Bag does not answer). */
export function armourOf(ctx, owner) {
    const found = ask(ctx, 'inventory.armour', { owner }).value;
    return found && typeof found === 'object' ? { armour: found.armour === true, shield: found.shield === true } : NONE;
}

/** A hit on `cond`: { cond, applied, blocked }, where blocked is the steps the armour or shield took off. `armour` is armourOf's answer. */
export function runHit(cond, { steps, fight, armour = NONE }) {
    const soak = applyHit({ steps, armour: armour.armour, shieldHeld: armour.shield, shield: cond.shield, fight });
    const hit = addWounds({ ...cond, shield: soak.shield }, soak.steps);
    return { cond: hit.cond, applied: hit.applied, blocked: Math.max(0, steps - soak.steps) };
}

/** Marks the parts of a condition that changed under `base` (ctx.ifThere on `domain`), so a replay takes only its own change away. */
export function markChanged(ctx, domain, base, prev, next) {
    if (prev.wounds !== next.wounds) ctx.ifThere?.(domain, `${base}/wounds`);
    if (prev.strain !== next.strain) ctx.ifThere?.(domain, `${base}/strain`);
    if (JSON.stringify(prev.shield) !== JSON.stringify(next.shield)) ctx.ifThere?.(domain, `${base}/shield`);
}
