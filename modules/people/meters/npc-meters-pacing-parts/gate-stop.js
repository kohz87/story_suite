// Which milestone gate a feeling was stopped on, and the moment that opens it, for the reply's card. Pure.
import { RELATIONSHIP_MILESTONE_REQUIREMENTS } from '../../core/core-relationship-model.js';
import { PACING_TIERS } from '../../relationship/relationship-pacing.js';

/** The milestone gate a move of `tier` was stopped on at `value`, moving by `delta`: `{ at, needs }` (the tier that opens it), or null when it stands on none that is shut to it. */
export function gateStop(value, delta, tier) {
    const at = Math.abs(value), needs = RELATIONSHIP_MILESTONE_REQUIREMENTS[at];
    return needs && Math.sign(value) === Math.sign(delta) && PACING_TIERS.indexOf(needs) > PACING_TIERS.indexOf(tier) ? { at, needs } : null;
}
