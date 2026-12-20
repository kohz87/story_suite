// The `+ skill` change line: a story teaches the reader a skill, `+ skill Name | cost: free|straining|very straining | rank: Adept | desc: …`.
// The cost is free and the rank Novice when none is written (`| who:` for anyone but the reader: refused under the rule mark oneSkill). One `skills.learn` under the reply's evidence. A line that does not read fails whole.

import { MAX_NAME } from './ids.js';
import { cleanText } from './shape.js';
import { labelOf } from './line-labels.js';
import { findRoller } from '../checks/capture.js';

// (the reader by other words than their name)
const READER = /^(?:me|myself|yourself|(?:the )?(?:reader|player)|\{\{user\}\})$/iu;

/** Applies one `+ skill` line: a `skills.learn` made under the reply's evidence. */
export function applySkillLine(ctx, line) {
    const name = cleanText(line?.name, MAX_NAME + 1);
    if (!name || name.length > MAX_NAME) ctx.fail('INVALID', `A skill line names the skill, at most ${MAX_NAME} characters.`);
    if (!ctx.source?.evidence) ctx.fail('REFUSED', 'A skill is taught on a reply, and there is none yet: send a message first.');
    // (rule mark oneSkill: a skill taught to someone else is theirs, kept by NPC State, never the reader's)
    const who = ctx.carrier?.rules?.includes('oneSkill') === true ? labelOf(line, 'who') : '';
    if (who && !READER.test(who.trim()) && Object.keys(findRoller(ctx, who) ?? { other: true }).length) ctx.fail('REFUSED', `${name} is for ${who.slice(0, 40)}, not for you; NPC State keeps their skills, so it was not used.`);
    const payload = { name, cost: labelOf(line, 'cost') || 'free', evidence: ctx.source.evidence };
    const rank = labelOf(line, 'rank');
    const description = labelOf(line, 'desc');
    if (rank) payload.rank = rank;
    if (description) payload.description = description;
    return { ...ctx.call('skills.learn', payload), narrate: true };
}
