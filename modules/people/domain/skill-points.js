// A companion's skill as one count of points, as the reader's (modules/skills/practice-command.js: rank x 100 plus progress), so a middle delete
// takes back only the gain of its own reply. `pointsOf` reads a row's points; `rowOfPoints` gives the rank and progress that points stand for
// (Legend keeps no progress, as progress.js does). Pure.

import { NEXT, progressOf } from '../../skills/progress.js';
import { RANK_NAMES } from '../../skills/ranks.js';

const TOP = RANK_NAMES.length - 1;

/** The points of a skill row ({ rank, progress }): rank x 100 plus progress (a missing or odd field counts as 0). */
export function pointsOf(row) {
    const rank = Number.isSafeInteger(row?.rank) ? Math.min(TOP, Math.max(0, row.rank)) : 0;
    return rank * NEXT + progressOf(row?.progress);
}

/** The { rank, progress } that `points` stand for (a rank index and 0..99; at Legend, progress 0). */
export function rowOfPoints(points) {
    const total = Number.isSafeInteger(points) && points > 0 ? points : 0;
    const rank = Math.min(TOP, Math.floor(total / NEXT));
    return { rank, progress: rank === TOP ? 0 : total - rank * NEXT };
}
