// Changes to a condition, each clamped to its track and returned with the step it really moved (so a counted write stores only that). Pure.

import { WOUND_MAX } from './condition-wounds.js';
import { STRAIN_MAX, restStrain } from './condition-strain.js';

const clamp = (value, max) => Math.min(max, Math.max(0, value));

/** Moves the wounds by `steps` (negative heals): { cond, applied } where applied is the real change. */
export function addWounds(cond, steps) {
    const wounds = clamp(cond.wounds + steps, WOUND_MAX);
    return { cond: { ...cond, wounds }, applied: wounds - cond.wounds };
}

/** Moves the strain by `steps` (negative eases it): { cond, applied }. */
export function addStrain(cond, steps) {
    const strain = clamp(cond.strain + steps, STRAIN_MAX);
    return { cond: { ...cond, strain }, applied: strain - cond.strain };
}

/** The condition after a rest of `kind` ('night' or 'short'): only the strain moves. */
export function restCond(cond, kind) {
    return { ...cond, strain: restStrain(cond.strain, kind) };
}
