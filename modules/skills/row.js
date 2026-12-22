// One reader's skill as the state keeps it (skillRow) and as the You tab shows it (skillView): its name, short description, Strain cost and
// `points`, its practice in all (100 a rank), kept as one number so replay can count it: a deleted reply takes exactly its own gain away.
// standingOf reads the rank and the progress from it; the view adds the rank's name and word and the progress as "x / 100". Pure.

import { MAX_DESC, MAX_NAME } from './ids.js';
import { RANK_NAMES, RANK_WORDS, clampRank } from './ranks.js';
import { cleanText } from './shape.js';
import { costOf } from './strain.js';
import { NEXT, progressOf } from './progress.js';

/** { rank, progress } of a stored row: a hundred points a rank, and at Legend no progress. */
export function standingOf(row) {
    const points = Number.isSafeInteger(row?.points) ? Math.max(0, row.points) : 0;
    const rank = clampRank(Math.min(RANK_NAMES.length - 1, Math.floor(points / NEXT)));
    return { rank, progress: rank === RANK_NAMES.length - 1 ? 0 : points % NEXT };
}

/** The stored row of a skill, with every field kept in range (a missing cost is free). */
export function skillRow({ id, name, description = '', cost = 'free', rank = 0, progress = 0, was = [], said, first }) {
    return {
        id,
        name: cleanText(name, MAX_NAME),
        description: cleanText(description, MAX_DESC),
        cost: costOf(cost) ?? 'free',
        points: clampRank(rank) * NEXT + (clampRank(rank) === RANK_NAMES.length - 1 ? 0 : progressOf(progress)),
        ...(was.length ? { was: [...was] } : {}),   // (its former names: former.js)
        ...(said ? { said: cleanText(said, MAX_DESC) } : {}),   // (the last words that gave its container a number, and an older row's first: room.js)
        ...(first ? { first: cleanText(first, MAX_DESC) } : {}),
    };
}

/** The row as the You tab shows it. */
export function skillView(row) {
    const { rank, progress } = standingOf(row);
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        cost: row.cost,
        rank,
        rankName: RANK_NAMES[rank],
        rankWord: RANK_WORDS[rank],
        progress,
        next: NEXT,
        label: `${progress} / ${NEXT}`,
    };
}
