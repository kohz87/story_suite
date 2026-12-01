// One reader's skill as the state keeps it (skillRow) and as the You tab shows it (skillView): its name, short description, Strain cost,
// rank and progress; the view adds the rank's name and word, the progress as "x / 100", and the rank bonus. Pure.

import { MAX_DESC, MAX_NAME } from './ids.js';
import { RANK_NAMES, RANK_WORDS, clampRank } from './ranks.js';
import { cleanText } from './shape.js';
import { costOf } from './strain.js';
import { NEXT, progressOf } from './progress.js';
import { rankBonus } from './bonus.js';

/** The stored row of a skill, with every field kept in range (a missing cost is free). */
export function skillRow({ id, name, description = '', cost = 'free', rank = 0, progress = 0 }) {
    return {
        id,
        name: cleanText(name, MAX_NAME),
        description: cleanText(description, MAX_DESC),
        cost: costOf(cost) ?? 'free',
        rank: clampRank(rank),
        progress: progressOf(progress),
    };
}

/** The row as the You tab shows it, with the numbers from `numbers` (numbersOf(settings) from checks). */
export function skillView(row, numbers) {
    const rank = clampRank(row.rank);
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        cost: row.cost,
        rank,
        rankName: RANK_NAMES[rank],
        rankWord: RANK_WORDS[rank],
        progress: progressOf(row.progress),
        next: NEXT,
        label: `${progressOf(row.progress)} / ${NEXT}`,
        bonus: rankBonus(rank, numbers),
    };
}
