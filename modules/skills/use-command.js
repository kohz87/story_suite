// The `skills.use` command: practice from use without a roll, from a `~ practice` line (owner, 2 Dec). Gain 1, 2 or 3 is the Check numbers'
// practiceUse, practiceLesson or practiceBreakthrough, weighed by the rank the skill is at. Once per skill per reply, and not for a skill a check
// of this reply already practised (that check's practice claims it). Written by the story only.

import { SKILL_ID } from './ids.js';
import { isRecord } from './shape.js';
import { NEXT, progressStep } from './progress.js';
import { checkNumbers } from './numbers.js';
import { standingOf } from './row.js';
import { draftSkills } from './draft.js';
import { noteAuto, takeBackAuto } from './auto-practice.js';
import { mayGrow } from './used-claim.js';

const FIELDS = ['skill', 'gain'];

/** The claim a check's practice and a practice line share for one skill in one reply. */
export const usedKey = (sid, skill) => `skills:used:${sid}:${skill}`;

/** `skills.use` as a command handler: → { summary, narrate, data }. */
export function useSkill(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.use takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.use does not take "${extra}".`);
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'Practice from use is written by the story.');
    if (!SKILL_ID.test(payload.skill ?? '')) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
    if (![1, 2, 3].includes(payload.gain)) ctx.fail('INVALID', 'gain is 1, 2 or 3.');
    const slice = draftSkills(ctx);
    const row = slice.skills[payload.skill];
    if (!row) ctx.fail('NOT_FOUND', 'That skill is not there.');
    const done = practiseOnce(ctx, slice, row, payload.gain);
    if (!done) ctx.fail('LIMITED', `${row.name} already grew in this reply (a check or another practice line).`);
    return done;
}

/**
 * One practice from use of `gain` for `row` (in the drafted `slice`): the receipt fields, or null when it already grew in this reply. `auto`: it comes by
 * itself, after the reply's lines, so a later practice line or check of the reply takes its place (auto-practice.js).
 */
export function practiseOnce(ctx, slice, row, gain, pass, auto = false) {
    const sid = ctx.reply?.sid ?? null;
    if (!sid) return null;
    let from = row;
    if (!mayGrow(ctx, usedKey(sid, row.id))) from = auto ? null : takeBackAuto(ctx, sid, row);
    if (!from) return null;
    const numbers = checkNumbers(ctx, pass);
    const points = numbers.practice.use?.[gain - 1] ?? 0;
    const step = progressStep(standingOf(from), points, numbers);
    if (auto) noteAuto(ctx, sid, row.id, step.rankUp !== null);
    // (counted: replayed as this gain alone; passed over when the reply that taught the skill is gone)
    ctx.ifThere('skills', `/skills/${row.id}`);
    slice.skills[row.id] = { ...row, points: step.rank * NEXT + step.progress };
    const result = { skill: row.id, gained: step.gained, rank: step.rank, progress: step.progress, rankUp: step.rankUp };
    return { summary: `${row.name} practised: +${step.gained}${step.rankUp ? ` (reaches ${step.rankUp})` : ''}.`, narrate: true, data: { v2: { key: `skills.use:${row.id}`, result }, card: { line: `${row.name} +${step.gained} practice${step.rankUp ? `, reaches ${step.rankUp}` : ''}` } } };
}
