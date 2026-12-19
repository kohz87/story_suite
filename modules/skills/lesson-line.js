// The `~ lesson` change line: `~ lesson Skill | from: <foe kind>` (vermin, common, trained, elite, monster or legend): what the reader's skill
// learned from foes of that kind, at the threat of that kind against the skill's rank. Not taught (see prompt-blocks.js). Read as written.

import { MAX_NAME } from './ids.js';
import { cleanText } from './shape.js';
import { labelOf } from './line-labels.js';
import { KINDS } from './threat.js';
import { skillCalled } from './former.js';

/** Applies one `~ lesson` line. */
export function applyLessonLine(ctx, line) {
    const name = cleanText(line?.name, MAX_NAME + 1);
    if (!name) ctx.fail('INVALID', 'A lesson line names the skill.');
    const from = (labelOf(line, 'from') ?? '').toLowerCase();
    if (!KINDS.includes(from)) ctx.fail('INVALID', `from is one of ${KINDS.join(', ')}.`);
    const row = skillCalled(ctx.read('skills'), name);
    if (!row) ctx.fail('NOT_FOUND', `The reader has no skill called ${name.slice(0, 40)}.`);
    return { ...ctx.call('skills.lesson', { skill: row.id, from }), narrate: true };
}
