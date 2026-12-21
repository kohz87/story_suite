// The `skills.practice` command: the practice of one check's skill, made in the same transaction as the check (checks.roll calls it under the
// Skills feature; `skillsPass`: the check was made under that rule mark). The gain is the check's points (its band and difficulty) weighted by the rank the skill is at. It is claimed by the check's
// id, so one check teaches once. Only the checks module may ask; an id that is not the reader's skill teaches nothing (no change).

import { SKILL_ID } from './ids.js';
import { isRecord } from './shape.js';
import { NEXT, progressStep } from './progress.js';
import { practiceGain } from './gain.js';
import { checkNumbers } from './numbers.js';
import { standingOf } from './row.js';
import { draftSkills } from './draft.js';
import { usedKey } from './use-command.js';
import { takeBackAuto } from './auto-practice.js';
import { mayGrow } from './used-claim.js';

const FIELDS = ['skill', 'check', 'band', 'dc', 'skillsPass', 'takesBack', 'rankTasks', 'unrolled'];
const CALLERS = ['checks'];
const BANDS = ['great', 'success', 'at a cost', 'failure'];
const CHECK_ID = /^ck_[0-9a-z]{8}$/;

/** `skills.practice` as a command handler: → { summary, narrate, data }. */
export function practiceSkill(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.practice takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.practice does not take "${extra}".`);
    if (!CALLERS.includes(ctx.caller)) ctx.fail('REFUSED', 'Practice comes from a check.');
    if (!SKILL_ID.test(payload.skill ?? '')) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
    if (!CHECK_ID.test(payload.check ?? '')) ctx.fail('INVALID', 'A check id looks like ck_k3f9a2qz.');
    if (!BANDS.includes(payload.band)) ctx.fail('INVALID', 'A band is great, success, at a cost or failure.');
    if (!Number.isSafeInteger(payload.dc) || payload.dc < 1 || payload.dc > 40) ctx.fail('INVALID', 'dc is a whole number from 1 to 40.');
    if (payload.skillsPass !== undefined && payload.skillsPass !== true) ctx.fail('INVALID', 'skillsPass is true or left out.');
    if (payload.takesBack !== undefined && payload.takesBack !== true) ctx.fail('INVALID', 'takesBack is true or left out.');
    for (const flag of ['rankTasks', 'unrolled']) if (payload[flag] !== undefined && payload[flag] !== true) ctx.fail('INVALID', `${flag} is true or left out.`);
    const pass = payload.skillsPass === true;
    // (`rankTasks`: the check was made under that rule mark; `unrolled`: it passed without a roll, a trivial success)
    const ranked = payload.rankTasks === true;
    const slice = draftSkills(ctx);
    const row = slice.skills[payload.skill];
    const key = `skills:practice:${payload.check}`;
    if (!row) return done(payload, { skill: payload.skill, gained: 0, rank: null, progress: null, rankUp: null });
    // (quiet, never a refusal: a refused call would take the whole check with it)
    if (!ctx.claim(key)) return done(payload, { skill: row.id, gained: 0, rank: null, progress: null, rankUp: null });
    // (a practice line of the same reply then adds nothing more for this skill)
    const first = !ctx.reply?.sid || mayGrow(ctx, usedKey(ctx.reply.sid, row.id));
    // (`takesBack`, the mark rollTeaches: a check of a Continue takes the place of the practice the skill got by itself, auto-practice.js)
    const from = (!first && payload.takesBack ? takeBackAuto(ctx, ctx.reply.sid, row) : null) ?? row;
    const numbers = checkNumbers(ctx, pass, ranked);
    const step = progressStep(standingOf(from), practiceGain({ band: payload.band, dc: payload.dc, unrolled: payload.unrolled === true }, numbers, pass, ranked), numbers);
    // (counted: replayed as this gain alone; passed over when the reply that taught the skill is gone)
    ctx.ifThere('skills', `/skills/${row.id}`);
    slice.skills[row.id] = { ...row, points: step.rank * NEXT + step.progress };
    const result = { skill: row.id, gained: step.gained, rank: step.rank, progress: step.progress, rankUp: step.rankUp };
    return { summary: `${row.name} +${step.gained}${step.rankUp ? ` (reaches ${step.rankUp})` : ''}.`, narrate: false, data: { v2: { key: `skills.practice:${payload.check}`, result } } };
}

function done(payload, result) {
    return { summary: '', narrate: false, data: { v2: { key: `skills.practice:${payload.check}`, result } } };
}
