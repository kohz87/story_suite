// The Strain track: four stages from Fresh (0) to Spent (3), one track for the whole person (the owner's choice, 1 Dec). Each skill try adds its
// Strain cost in steps (condition-try.js); a night's sleep sets it to Fresh and a short rest takes one step off. Pure.

export const STRAIN_STAGES = Object.freeze(['Fresh', 'Tired', 'Strained', 'Spent']);
export const STRAIN_MAX = STRAIN_STAGES.length - 1;

/** The word of a stage (0 to 3); an out-of-range stage is read as the nearest end. */
export function strainWord(stage) {
    const at = Number.isSafeInteger(stage) ? Math.min(STRAIN_MAX, Math.max(0, stage)) : 0;
    return STRAIN_STAGES[at];
}

/** The stage after a rest: 'night' is Fresh, 'short' one step down (not below Fresh), anything else changes nothing. */
export function restStrain(stage, kind) {
    const at = Number.isSafeInteger(stage) ? Math.min(STRAIN_MAX, Math.max(0, stage)) : 0;
    if (kind === 'night') return 0;
    if (kind === 'short') return Math.max(0, at - 1);
    return at;
}
