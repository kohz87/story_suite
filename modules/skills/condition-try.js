// What one skill try does to its user's condition (the owner's Strain rules). Under the rule mark skillsPass (a try given its `dc`) the strain is
// the circumstance's: a difficulty from the hard word's number is 1 step, from the very hard word's number 2, below that none. Without it, a skill
// with a Strain cost (straining = 1 step, very straining = 2) adds those steps on every try. At Spent, a try that strains is two steps harder (an
// edge of -strainSpentSteps on the roll), and a bad result (failure) also costs strainBadWounds wound steps. The numbers are the Check numbers. Pure.

import { costSteps } from './strain.js';
import { STRAIN_MAX } from './condition-strain.js';
import { addStrain, addWounds } from './condition-change.js';

const stepsAt = (dc, words) => (dc >= words['very hard'] ? 2 : dc >= words.hard ? 1 : 0);

/** The effects of a try by a person at `strain`, on a roll of `band`: { strainSteps, edge, badWoundSteps }. With `dc` (skillsPass) the difficulty sets the steps, else the skill's `cost`. */
export function tryEffects({ strain, cost, dc, band, numbers }) {
    const strainSteps = dc === undefined ? costSteps(cost) : stepsAt(dc, numbers.words);
    const spent = strainSteps > 0 && strain >= STRAIN_MAX;
    return {
        strainSteps,
        edge: spent ? -numbers.strain.spentSteps : 0,
        badWoundSteps: spent && band === 'failure' ? numbers.strain.badWounds : 0,
    };
}

/** The roll's modifier part for the edge (null when there is none), in the shape checks' combine reads. */
export function strainPart(effects) {
    if (!effects || effects.edge === 0) return null;
    return { source: 'strain', ref: null, reason: 'Spent', amount: effects.edge };
}

/** Applies a try's effects to a condition: { cond, effects }. Wounds from a bad result are not a hit (no armour or shield applies). */
export function applyTry({ cond, cost, dc, band, numbers }) {
    const effects = tryEffects({ strain: cond.strain, cost, dc, band, numbers });
    const eased = addStrain(cond, effects.strainSteps).cond;
    const hurt = addWounds(eased, effects.badWoundSteps).cond;
    return { cond: hurt, effects };
}
