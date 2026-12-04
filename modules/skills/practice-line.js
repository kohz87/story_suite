// The `~ practice` change line: `~ practice Skill — what was learned | gain: 1|2|3` (default 1), practice from use without a roll for a skill the
// reader has. The name is found in the reader's skills (any case); `skills.use` weighs the gain by the rank (owner, 2 Dec).

import { MAX_NAME } from './ids.js';
import { cleanText } from './shape.js';
import { labelOf } from './line-labels.js';
import { findSkill } from './state.js';

/** Applies one `~ practice` line. */
export function applyPracticeLine(ctx, line) {
    const name = cleanText(line?.name, MAX_NAME + 1);
    if (!name) ctx.fail('INVALID', 'A practice line names the skill.');
    const text = labelOf(line, 'gain');
    const gain = text === undefined || text === '' ? 1 : /^[1-3]$/u.test(String(text).trim()) ? Number(String(text).trim()) : NaN;
    if (!Number.isSafeInteger(gain)) ctx.fail('INVALID', 'gain is 1, 2 or 3.');
    const row = findSkill(ctx.read('skills'), { name });
    if (!row) ctx.fail('NOT_FOUND', `The reader has no skill called ${name.slice(0, 40)}.`);
    return { ...ctx.call('skills.use', { skill: row.id, gain }), narrate: false };
}
