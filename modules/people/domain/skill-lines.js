// A companion's practice from a line with `| who: Name` (rule mark skillsPass), as the reader's skills.use and skills.train are:
//   people.use { id, skill, gain }: `~ practice`, gain 1, 2 or 3 (practice from use, a lesson, a breakthrough); once per person and ability in a
//   reply, and not for one a check of this reply already practised.
//   people.train { id, skill, sessions, share?, points? }: `~ train`, one point a session up to the days the clock moved and at most 60 (60 / share when the reply trains that many of the person's abilities: rule mark sharedTraining),
//   or under the rule mark trainMonths the `points` the line brings (skills/train-pay.js), which stop at Expert; once per person and ability.
// Only the skills lines may ask. `id` is the dossier's own id (npc_…); the ability must be one of the person's, by its name or (rule mark abilityRenamed)
// by one it had before the reader renamed or merged it (./ability-meant.js).

import { trainPoints } from '../../skills/gain.js';
import { TRAIN_STOP } from '../../skills/train-pool.js';
import { trainTold } from '../../skills/train-told.js';
import { checkNumbers } from '../../skills/numbers.js';
import { daysMoved } from '../../skills/condition-days.js';
import { isRecord } from '../../skills/shape.js';
import { mayGrow } from '../../skills/used-claim.js';
import { abilityAt, growAbility, usedKey } from './skill-grow.js';
import { abilityMeant, oncePractised } from './ability-meant.js';

// The person's record and ability a payload names, or a refusal in the reader's words.
function found(ctx, domain, payload, command) {
    if (ctx.caller !== 'skills') ctx.fail('REFUSED', 'Practice from use is written by the story.');
    if (!isRecord(payload) || typeof payload.id !== 'string' || typeof payload.skill !== 'string') ctx.fail('INVALID', `${command} takes an id and a skill.`);
    const record = ctx.read(domain)?.npcs?.[payload.id];
    if (!record) ctx.fail('NOT_FOUND', 'No such person.');
    let at = abilityAt(record, payload.skill);
    if (at < 0 && ctx.carrier?.rules?.includes('abilityRenamed') === true) at = abilityMeant(record.abilities, payload.skill, oncePractised(ctx.read(domain), payload.id, payload.skill));
    if (at < 0) ctx.fail('NOT_FOUND', `${record.name} has no ability ${payload.skill.slice(0, 60)}; not used.`);
    return { record, row: record.abilities[at] };
}

// The reply a line's growth is counted on, or a refusal: with none there is nothing to count it against.
function replyOf(ctx) {
    const sid = ctx.reply?.sid ?? null;
    if (!sid) ctx.fail('REFUSED', 'There is no reply to count this practice on; not used.');
    return sid;
}

// (`told`: the receipt's sentence and its card line)
function done(command, id, told, step) {
    const result = { person: id, gained: step.gained, rank: step.rank, progress: step.progress, rankUp: step.rankUp };
    return { summary: told.summary, narrate: true, data: { v2: { key: `${command}:${id}`, result }, card: { line: told.line } } };
}

/** The two commands for the people domain named `domain`. */
export function peopleSkillLines(domain) {
    return {
        'people.use': {
            internal: false,
            handler(ctx, payload) {
                const { record, row } = found(ctx, domain, payload, 'people.use');
                if (![1, 2, 3].includes(payload.gain)) ctx.fail('INVALID', 'gain is 1, 2 or 3.');
                const sid = replyOf(ctx);
                if (!mayGrow(ctx, usedKey(sid, payload.id, row))) ctx.fail('LIMITED', `${record.name}: ${row.name} already grew in this reply (a check or another practice line).`);
                const numbers = checkNumbers(ctx);
                const step = growAbility(ctx, domain, payload.id, row, numbers.practice.use[payload.gain - 1], numbers);
                const name = `${record.name}: ${row.name}`;
                const [reached, reaches] = step.rankUp ? [` (reaches ${step.rankUp})`, `, reaches ${step.rankUp}`] : ['', ''];
                return done('people.use', payload.id, { summary: `${name} practised: +${step.gained}${reached}.`, line: `${name} +${step.gained} practice${reaches}` }, step);
            },
        },
        'people.train': {
            internal: false,
            handler(ctx, payload) {
                const { record, row } = found(ctx, domain, payload, 'people.train');
                if (!Number.isSafeInteger(payload.sessions) || payload.sessions < 1) ctx.fail('INVALID', 'sessions is a whole number of at least 1.');
                if (payload.share !== undefined && (!Number.isSafeInteger(payload.share) || payload.share < 1)) ctx.fail('INVALID', 'share is a whole number of at least 1.');
                const { points } = payload;
                if (points !== undefined && (!Number.isSafeInteger(points) || points < 0)) ctx.fail('INVALID', 'points is a whole number, 0 or more.');
                const sid = replyOf(ctx);
                if (!ctx.claim(`people:train:${usedKey(sid, payload.id, row)}`)) ctx.fail('LIMITED', `${record.name}: ${row.name} was already trained in this reply.`);
                const numbers = checkNumbers(ctx);
                const step = growAbility(ctx, domain, payload.id, row, points ?? trainPoints(payload.sessions, daysMoved(ctx), payload.share), numbers, points === undefined ? null : TRAIN_STOP);
                return done('people.train', payload.id, trainTold(`${record.name}: ${row.name}`, step, points, payload.given === true), step);
            },
        },
    };
}
