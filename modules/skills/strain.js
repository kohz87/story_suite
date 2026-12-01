// The Strain cost tag of a skill, set once when the skill is learned: free, straining (one step) or very straining (two steps). This file
// only reads and names the tag; the Strain rules that apply the steps come with Wounds and Strain. Pure.

export const COSTS = Object.freeze(['free', 'straining', 'very straining']);

/** The cost a word names (any case, spaces made one), or null when it is none of the three. */
export function costOf(text) {
    const word = String(text ?? '').trim().toLowerCase().replace(/\s+/gu, ' ');
    return COSTS.includes(word) ? word : null;
}

/** The Strain steps a cost is worth: 0 for free, 1 for straining, 2 for very straining. */
export function costSteps(cost) {
    const at = COSTS.indexOf(cost);
    return at < 0 ? 0 : at;
}
