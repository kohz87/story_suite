// The `~ train` change line: `~ train Skill | sessions: N` (N from 1, default 1), downtime practice for a skill the reader has. The name is
// found in the reader's skills (any case); `skills.train` counts the sessions up to the days the clock moved. With `| who: Name` (rule mark
// skillsPass, ./who-line.js) it is a companion's ability: `people.train`. Under the rule mark trainMonths a skip pays each
// person a pool by the time passed, split by sessions (./train-pay.js); under sharedTraining alone its 60 points are shared evenly between their skills (./train-share.js).

import { MAX_NAME } from './ids.js';
import { cleanText } from './shape.js';
import { sessionsOf, trainShare } from './train-share.js';
import { trainPay } from './train-pay.js';
import { skillCalled } from './former.js';
import { companionOf } from './who-line.js';
import { BUILT_IN_LIMITS } from '../people/core/core-record-parts/built-in-fields.js';

/** Applies one `~ train` line. */
export function applyTrainLine(ctx, line) {
    const name = cleanText(line?.name, MAX_NAME + 1);
    if (!name) ctx.fail('INVALID', 'A training line names the skill.');
    const sessions = sessionsOf(line);
    if (Number.isNaN(sessions)) ctx.fail('INVALID', 'sessions is a whole number of at least 1.');
    // (rule mark trainMonths: this skill's share of the pool; sharedTraining alone: one skip pays 60 points in all per person; a reply without the mark pays every line as it did)
    const points = trainPay(ctx, line);
    const share = points === undefined ? trainShare(ctx, line) : undefined;
    const shared = points !== undefined ? { points } : share === undefined ? {} : { share };
    const id = companionOf(ctx, line);
    if (id) return { ...ctx.call('people.train', { id, skill: cleanText(line.name, BUILT_IN_LIMITS.name), sessions, ...shared }), narrate: false };
    const row = skillCalled(ctx.read('skills'), name);
    if (!row) ctx.fail('NOT_FOUND', `The reader has no skill called ${name.slice(0, 40)}.`);
    return { ...ctx.call('skills.train', { skill: row.id, sessions, ...shared }), narrate: false };
}
