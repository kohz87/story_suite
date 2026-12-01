// Threat from the rank a skill is used at, against a foe kind: the kind's base (vermin 1 … legend 6) less the rank's offset (Novice and
// Apprentice 0, Adept and Expert 1, Master 2, Grandmaster and Legend 3), kept within 0..5 (far beneath … beyond). An even match is 2.
// A lesson's factor by threat: 0, ½, 1, 2, 3, 4. An unknown kind is common. Pure.

import { clampRank } from './ranks.js';

export const KINDS = Object.freeze(['vermin', 'common', 'trained', 'elite', 'monster', 'legend']);
const BASE = Object.freeze({ vermin: 1, common: 2, trained: 3, elite: 4, monster: 5, legend: 6 });
const OFFSET = Object.freeze([0, 0, 1, 1, 2, 3, 3]);
const FACTOR = Object.freeze([0, 0.5, 1, 2, 3, 4]);

/** The threat index (0 … 5) of a foe kind against a skill used at `rank` (a position). */
export function threatOf(kind, rank) {
    const base = Object.hasOwn(BASE, kind) ? BASE[kind] : BASE.common;
    return Math.min(5, Math.max(0, base - OFFSET[clampRank(rank)]));
}

/** The lesson factor of a threat index; anything that is not 0 to 5 counts as an even match (1). */
export function threatFactor(threat) {
    return Number.isInteger(threat) && threat >= 0 && threat <= 5 ? FACTOR[threat] : 1;
}
