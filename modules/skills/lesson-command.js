// The `skills.lesson` command: a lesson the reader's skill learned from a foe kind, from a `~ lesson` line. The points are 5 times the lesson
// factor of the threat (the foe kind against the skill's rank, threat.js), weighted by the rank. Once per skill per reply. A threat with no
// factor teaches nothing (refused). Not a reader's own action.

import { SKILL_ID } from './ids.js';
import { isRecord } from './shape.js';
import { NEXT, progressStep } from './progress.js';
import { lessonPoints } from './gain.js';
import { KINDS, threatOf } from './threat.js';
import { checkNumbers } from './numbers.js';
import { standingOf } from './row.js';
import { draftSkills } from './draft.js';

const FIELDS = ['skill', 'from'];

/** `skills.lesson` as a command handler: → { summary, narrate, data }. */
export function lessonSkill(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.lesson takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.lesson does not take "${extra}".`);
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'Lessons are written by the story.');
    if (!SKILL_ID.test(payload.skill ?? '')) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
    if (!KINDS.includes(payload.from)) ctx.fail('INVALID', `from is one of ${KINDS.join(', ')}.`);
    const slice = draftSkills(ctx);
    const row = slice.skills[payload.skill];
    if (!row) ctx.fail('NOT_FOUND', 'That skill is not there.');
    const sid = ctx.reply?.sid ?? null;
    if (!sid || !ctx.claim(`skills:lesson:${sid}:${row.id}`)) ctx.fail('LIMITED', `${row.name} already learned a lesson in this reply.`);
    const points = lessonPoints(threatOf(payload.from, standingOf(row).rank));
    if (points <= 0) ctx.fail('REFUSED', `Foes that far beneath ${row.name} teach nothing.`);
    const numbers = checkNumbers(ctx);
    const step = progressStep(standingOf(row), points, numbers);
    // (counted: replayed as this gain alone; passed over when the reply that taught the skill is gone)
    ctx.ifThere('skills', `/skills/${row.id}`);
    slice.skills[row.id] = { ...row, points: step.rank * NEXT + step.progress };
    const result = { skill: row.id, gained: step.gained, rank: step.rank, progress: step.progress, rankUp: step.rankUp };
    return { summary: `${row.name} lesson: +${step.gained}${step.rankUp ? ` (reaches ${step.rankUp})` : ''}.`, narrate: true, data: { v2: { key: `skills.lesson:${row.id}`, result }, card: { line: `${row.name} +${step.gained} lesson${step.rankUp ? `, reaches ${step.rankUp}` : ''}` } } };
}
