// The rank rules of a check under the rule mark rankTasks (owner, 20 Dec): a task below the roller's rank in the skill used passes without a roll
// (never a contested one: a `vs:` check or a pre-roll's opposed try, or any check while a fight is on, roll-command.js), and a failure by someone of Expert rank or above is never a clumsy one, so the narrator is told so with the result.
// The roller's rank is their skill's (checks/skill-use.js); with no skill (a stat check, an untrained try, Skills off) they count as Novice. Pure.

import { RANK_NAMES } from './numbers-read.js';
import { LEVEL_WORDS } from './difficulty.js';

const EXPERT = RANK_NAMES.indexOf('Expert');

/** The narrator's line for a failure at Expert rank or above (owner's wording, 20 Dec). */
export const EXPERT_FAILURE = 'When someone of Expert rank or above fails, it is never a clumsy or beginner\'s mistake: the task, the foe or the conditions beat them.';

/** Whether a check passes without a roll: `level` the task's (0 novice … 6 legend), `rank` the roller's in the skill (none: Novice), `contested` a `vs:` check. */
export function passesUnrolled({ level, rank, contested }) {
    return !contested && Number.isSafeInteger(level) && Number.isSafeInteger(rank) && level < rank;
}

/** What a pass without a roll says: "Adept: passes without a roll (apprentice task)." */
export function unrolledText(rank, level) {
    return `${RANK_NAMES[rank]}: passes without a roll (${LEVEL_WORDS[level]} task).`;
}

/** Whether a result of `band` by someone at `rank` is a failure at Expert rank or above. */
export function expertFailed(band, rank) {
    return band === 'failure' && Number.isSafeInteger(rank) && rank >= EXPERT;
}
