// The wound ladder: six stages from Unhurt (0) to Down (5), as Text RPG had them. A person's wounds are one whole number, 0 to 5, and each
// stage has one word. Pure.

export const WOUND_STAGES = Object.freeze(['Unhurt', 'Scratched', 'Hurt', 'Wounded', 'Badly wounded', 'Down']);
export const WOUND_MAX = WOUND_STAGES.length - 1;

/** The word of a stage (0 to 5); an out-of-range stage is read as the nearest end. */
export function woundWord(stage) {
    const at = Number.isSafeInteger(stage) ? Math.min(WOUND_MAX, Math.max(0, stage)) : 0;
    return WOUND_STAGES[at];
}
