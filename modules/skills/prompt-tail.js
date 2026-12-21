// What the narrator is told about skills and condition each reply (the state's tail). The reader's skills, so a check names a skill the reader has
// and no skill is taught twice: the highest ranked first (then the most practised), at most MAX_TOLD, each with its rank, then every other skill by name,
// the newest first, as many as keep the line within MAX_LINE_TOKENS, then "and N more". Then who is hurt or worn (condition-tail-people.js). Pure.

import { RANK_NAMES } from './ranks.js';
import { skillsOf } from './state.js';
import { standingOf } from './row.js';
import { FILLER_DESCRIPTION } from './ordinary.js';
import { peopleConditionLine } from './condition-tail-people.js';
import { estimateTokens } from '../../core/prompt.js';

/** The most skills one reply's prompt names. */
const MAX_TOLD = 8;
/** The most tokens the skills line takes (the section's budget, 240, leaves room for the wounds line after it). */
const MAX_LINE_TOKENS = 140;
/** The most characters of one skill's description the narrator is told, and the most tokens of the line that tells them. */
const MAX_DESC_CHARS = 90;
const MAX_DESC_TOKENS = 120;
/** The section's budget (module.js): the cover line is optional, so it gives way before the wounds line does. */
const SECTION_TOKENS = 240;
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

/** A description on one line, without the full stop or semicolon that would double the line's own. */
const bare = text => String(text ?? '').replace(/\s+/gu, ' ').trim().replace(/[\s.;]+$/u, '');

/** A description cut at a word to at most MAX_DESC_CHARS code points (an ellipsis marks the cut). */
function shortDesc(text) {
    const one = bare(text);
    const points = Array.from(one);
    if (points.length <= MAX_DESC_CHARS) return one;
    const cut = points.slice(0, MAX_DESC_CHARS - 1).join('');
    const space = cut.lastIndexOf(' ');
    return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/u, '')}…`;
}

/** What the skills' descriptions say they cover (the built-in filler is skipped), the highest ranked first, as many as keep the line within `room` tokens ('' when none has one). */
function coverLine(slice, room) {
    const rows = [...skillsOf(slice)].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
        .map(row => ({ name: row.name, text: shortDesc(row.description) })).filter(row => row.text && row.text !== bare(FILLER_DESCRIPTION));
    const build = count => `What your skills cover: ${rows.slice(0, count).map(row => `${row.name}: ${row.text}`).join('; ')}.`;
    let count = rows.length;
    while (count > 0 && estimateTokens(build(count)) > room) count -= 1;
    return count ? build(count) : '';
}

/** `context.tail(view)` → `{ lines, optional, optionalBefore? }`: the skills line (none before the reader has a skill) and the condition line (none when all are well); the descriptions line is optional, told before the condition line (none when no skill has a description). */
export function skillsTail(view) {
    const slice = view?.state?.domains?.skills;
    const skills = skillsLine(slice);
    const condition = peopleConditionLine(view);
    const room = Math.min(MAX_DESC_TOKENS, SECTION_TOKENS - estimateTokens(skills) - estimateTokens(condition) - 1);
    const cover = coverLine(slice, room);
    const lines = [skills, condition].filter(Boolean);
    return { lines, optional: cover ? [cover] : [], ...(cover && condition ? { optionalBefore: condition } : {}) };
}
