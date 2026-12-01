// The modifier parts a skill adds to one check, in the shape checks' roll reads ({ source, ref, reason, amount }): the rank's bonus (reason
// "Name (Rank)"), and the gear's bonus for the rarity of the item the check is made with (no item: nothing). A zero part is left out. Pure.

import { gearBonus, rankBonus } from './bonus.js';
import { RANK_NAMES, clampRank } from './ranks.js';

/** The parts of one check for a skill row (null: no skill, no parts). `rarity` is the item's word or null. */
export function skillParts(row, { rarity = null, numbers }) {
    if (!row) return [];
    const parts = [];
    const rank = rankBonus(row.rank, numbers);
    if (rank !== 0) parts.push({ source: 'skill', ref: row.id, reason: `${row.name} (${RANK_NAMES[clampRank(row.rank)]})`, amount: rank });
    const gear = gearBonus(rarity, numbers);
    if (gear !== 0) parts.push({ source: 'gear', ref: row.id, reason: `${rarity} gear`, amount: gear });
    return parts;
}
