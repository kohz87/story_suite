// The `skills.train` command: downtime practice for the reader's skill, from a `~ train` line. Each session is one point, counted up to the
// days the story clock moved in this reply (at least one day) and at most 60; the rank's weight applies. Once per skill per reply. The story
// clock is read from the Director (`director.replyClock` for the reply's start, `ctx.time()` now). Not a reader's own action.

import { SKILL_ID } from './ids.js';
import { isRecord } from './shape.js';
import { NEXT, progressStep } from './progress.js';
import { trainPoints, MAX_SESSIONS } from './gain.js';
import { checkNumbers } from './numbers.js';
import { standingOf } from './row.js';
import { draftSkills } from './draft.js';
import { ask } from './ask.js';

const FIELDS = ['skill', 'sessions'];
const DAY = 1440;

/** The whole story days the clock moved since the reply began; 0 with no clock. */
function daysMoved(ctx) {
    const sid = ctx.reply?.sid ?? null;
    const start = ask(ctx, 'director.replyClock', { sid }).value?.minutes;
    const now = typeof ctx.time === 'function' ? ctx.time() : null;
    return Number.isInteger(start) && Number.isInteger(now) ? Math.max(0, Math.floor((now - start) / DAY)) : 0;
}

/** `skills.train` as a command handler: → { summary, narrate, data }. */
export function trainSkill(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.train takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.train does not take "${extra}".`);
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'Training is written by the story.');
    if (!SKILL_ID.test(payload.skill ?? '')) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
    if (!Number.isSafeInteger(payload.sessions) || payload.sessions < 1 || payload.sessions > MAX_SESSIONS) ctx.fail('INVALID', `sessions is a whole number from 1 to ${MAX_SESSIONS}.`);
    const slice = draftSkills(ctx);
    const row = slice.skills[payload.skill];
    if (!row) ctx.fail('NOT_FOUND', 'That skill is not there.');
    const sid = ctx.reply?.sid ?? null;
    if (!sid || !ctx.claim(`skills:train:${sid}:${row.id}`)) ctx.fail('LIMITED', `${row.name} was already trained in this reply.`);
    const numbers = checkNumbers(ctx);
    const step = progressStep(standingOf(row), trainPoints(payload.sessions, daysMoved(ctx)), numbers);
    // (counted: replayed as this gain alone; passed over when the reply that taught the skill is gone)
    ctx.ifThere('skills', `/skills/${row.id}`);
    slice.skills[row.id] = { ...row, points: step.rank * NEXT + step.progress };
    const result = { skill: row.id, gained: step.gained, rank: step.rank, progress: step.progress, rankUp: step.rankUp };
    return { summary: `${row.name} trained: +${step.gained}${step.rankUp ? ` (reaches ${step.rankUp})` : ''}.`, narrate: true, data: { v2: { key: `skills.train:${row.id}`, result } } };
}
