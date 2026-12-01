// The seven skill ranks, lowest first (Novice to Legend), their plain words, and the rank a name or a position stands for. Pure.
// Practice weights and rank bonuses are numbers (checks' Check numbers), not here: this file is only the ladder.

export const RANK_NAMES = Object.freeze(['Novice', 'Apprentice', 'Adept', 'Expert', 'Master', 'Grandmaster', 'Legend']);

/** The word each rank is shown with, in the same order as RANK_NAMES. */
export const RANK_WORDS = Object.freeze(['knows the basics', 'trained', 'skilled', 'expert', 'a master', 'among the best alive', 'legendary']);

/** The position (0 for Novice … 6 for Legend) of a rank name (any case), or null when it is none of them. */
export function rankIndexOf(name) {
    const word = String(name ?? '').trim().toLowerCase();
    const index = RANK_NAMES.findIndex(rank => rank.toLowerCase() === word);
    return index < 0 ? null : index;
}

/** A rank position kept within 0..6; anything that is not a whole number is Novice. */
export function clampRank(index) {
    return Number.isSafeInteger(index) ? Math.min(RANK_NAMES.length - 1, Math.max(0, index)) : 0;
}
