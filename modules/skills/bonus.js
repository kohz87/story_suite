// The two bonuses a skill adds to a check: the rank's bonus (the check numbers' rank row) and the gear's bonus by the rarity of the item the
// check is made with. No item (or an unknown rarity) is +0. `numbers` is numbersOf(settings) from checks. Pure.

import { clampRank } from './ranks.js';

/** The item rarities, lowest first: each has a gear bonus in the check numbers. */
export const RARITIES = Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary']);

/** The rank's bonus: the numbers' ranks row, read by the rank's position. */
export function rankBonus(rank, numbers) {
    return numbers.ranks[clampRank(rank)] ?? 0;
}

/** The gear bonus for an item's rarity word, or 0 for no item and a word that is not a rarity. */
export function gearBonus(rarity, numbers) {
    return RARITIES.includes(rarity) ? numbers.gear[rarity] ?? 0 : 0;
}
