// The `skills.train` command: downtime practice for the reader's skill, from a `~ train` line. Each session is one point, counted up to the
// days the story clock moved in this reply (at least one day) and at most 60 (more sessions count as 60, never refused), or at most 60 / `share` when the reply trains `share` different skills of the same person (rule mark sharedTraining, train-share.js); the rank's weight applies.
// Under the rule mark trainMonths the line brings its `points` (train-pay.js: its share of the skip's pool), which stop at Expert. Once per skill per reply. The story clock is read from the Director (`director.replyClock` for the reply's start, `ctx.time()` now). Not a reader's own action.

import { SKILL_ID } from './ids.js';
import { isRecord } from './shape.js';
import { NEXT, progressStep } from './progress.js';
import { trainPoints } from './gain.js';
import { TRAIN_STOP } from './train-pool.js';
import { trainTold } from './train-told.js';
import { checkNumbers } from './numbers.js';
import { standingOf } from './row.js';
import { draftSkills } from './draft.js';
import { daysMoved } from './condition-days.js';

const FIELDS = ['skill', 'sessions', 'share', 'points', 'given'];

/** `skills.train` as a command handler: → { summary, narrate, data }. */
export function trainSkill(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.train takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.train does not take "${extra}".`);
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'Training is written by the story.');
    if (!SKILL_ID.test(payload.skill ?? '')) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
    if (!Number.isSafeInteger(payload.sessions) || payload.sessions < 1) ctx.fail('INVALID', 'sessions is a whole number of at least 1.');
    if (payload.share !== undefined && (!Number.isSafeInteger(payload.share) || payload.share < 1)) ctx.fail('INVALID', 'share is a whole number of at least 1.');
    const { points } = payload;
    if (points !== undefined && (!Number.isSafeInteger(points) || points < 0)) ctx.fail('INVALID', 'points is a whole number, 0 or more.');
    const slice = draftSkills(ctx);
    const row = slice.skills[payload.skill];
    if (!row) ctx.fail('NOT_FOUND', 'That skill is not there.');
    const sid = ctx.reply?.sid ?? null;
    if (!sid || !ctx.claim(`skills:train:${sid}:${row.id}`)) ctx.fail('LIMITED', `${row.name} was already trained in this reply.`);
    const numbers = checkNumbers(ctx);
    const step = progressStep(standingOf(row), points ?? trainPoints(payload.sessions, daysMoved(ctx), payload.share), numbers, points === undefined ? null : TRAIN_STOP);
    // (counted: replayed as this gain alone; passed over when the reply that taught the skill is gone)
    ctx.ifThere('skills', `/skills/${row.id}`);
    slice.skills[row.id] = { ...row, points: step.rank * NEXT + step.progress };
    // (the whole gain is stored, held at the stop where the replay lands it, so an edited or deleted earlier reply never lets training pass Expert)
    if (step.asked > 0) ctx.stepped?.('skills', `/skills/${row.id}/points`, step.asked, { min: 0, max: TRAIN_STOP * NEXT + NEXT - 1, over: true });
    const result = { skill: row.id, gained: step.gained, rank: step.rank, progress: step.progress, rankUp: step.rankUp };
    const told = trainTold(row.name, step, points, payload.given === true);
    return { summary: told.summary, narrate: true, data: { v2: { key: `skills.train:${row.id}`, result }, card: { line: told.line } } };
}
