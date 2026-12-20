// What the narrator is told about skills and condition each reply (the state's tail). The reader's skills, so a check names a skill the reader has
// and no skill is taught twice: the highest ranked first (then the most practised), at most MAX_TOLD, each with its rank, then every other skill by name,
// the newest first, as many as keep the line within MAX_LINE_TOKENS, then "and N more". Then who is hurt or worn (condition-tail-people.js). Pure.

import { RANK_NAMES } from './ranks.js';
import { skillsOf } from './state.js';
import { standingOf } from './row.js';
import { peopleConditionLine } from './condition-tail-people.js';
import { estimateTokens } from '../../core/prompt.js';

/** The most skills one reply's prompt names. */
const MAX_TOLD = 8;
/** The most tokens the skills line takes (the section's budget, 240, leaves room for the wounds line after it). */
const MAX_LINE_TOKENS = 140;
const RULE = 'In a check, use one of these names when it covers the try; write + skill only for what none of them covers.';

/** The skills line: the top skills with ranks, the others by name (newest first, as many as fit), and the rule for a check. */
function skillsLine(slice) {
    const all = [...skillsOf(slice)];
    if (!all.length) return '';
    const top = all.slice().sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)).slice(0, MAX_TOLD);
    const rest = all.filter(row => !top.includes(row)).reverse().map(row => row.name);
    const head = `Your skills: ${top.map(row => `${row.name} (${RANK_NAMES[standingOf(row).rank]})`).join(', ')}.`;
    const build = count => {
        const more = rest.length - count;
        const named = rest.slice(0, count).join(', ');
        const tail = more > 0 ? (named ? `${named} and ${more} more` : `${more} more`) : named;
        return `${head}${tail ? ` Also: ${tail}.` : ''} ${RULE}`;
    };
    let count = rest.length;
    while (count > 0 && estimateTokens(build(count)) > MAX_LINE_TOKENS) count -= 1;
    return build(count);
}

/** `context.tail(view)` → `{ lines, optional }`: the skills line (none before the reader has a skill), then the condition line (none when all are well). */
export function skillsTail(view) {
    const lines = [skillsLine(view?.state?.domains?.skills), peopleConditionLine(view)].filter(Boolean);
    return { lines, optional: [] };
}
