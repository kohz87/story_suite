// The `+ skill` change line: a story teaches the reader a skill, `+ skill Name | cost: free|straining|very straining | rank: Adept | desc: …`.
// The cost is free and the rank Novice when none is written. One `skills.learn` under the reply's evidence. A line that does not read fails whole.

import { MAX_NAME } from './ids.js';
import { cleanText } from './shape.js';
import { labelOf } from './line-labels.js';

/** Applies one `+ skill` line: a `skills.learn` made under the reply's evidence. */
export function applySkillLine(ctx, line) {
    const name = cleanText(line?.name, MAX_NAME + 1);
    if (!name || name.length > MAX_NAME) ctx.fail('INVALID', `A skill line names the skill, at most ${MAX_NAME} characters.`);
    if (!ctx.source?.evidence) ctx.fail('REFUSED', 'A skill is taught on a reply, and there is none yet: send a message first.');
    const payload = { name, cost: labelOf(line, 'cost') || 'free', evidence: ctx.source.evidence };
    const rank = labelOf(line, 'rank');
    const description = labelOf(line, 'desc');
    if (rank) payload.rank = rank;
    if (description) payload.description = description;
    return { ...ctx.call('skills.learn', payload), narrate: true };
}
