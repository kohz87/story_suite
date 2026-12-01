// The checks validator (SPEC §2.5): the shape of the policy, the writes ledger and the results log, and the check of a bonus key.
// Pure. Returns the problems (at most ten); an empty list is a valid state.

import { ledgerProblems } from '../world/writes.js';
import { STATS } from './stat-words.js';
import { ACTOR_ID, CHECK_ID, MAX_NAME } from './ids.js';
import { BONUS_LIMIT, MAX_ACTORS, MAX_BONUSES, MAX_LOG } from './limits.js';
import { isRecord } from './is-record.js';
import { BANDS } from './band.js';

const isInt = value => Number.isSafeInteger(value);

/** Whether a bonus key is a stat or `topic:<name>` of the topic table. */
export const bonusKeyOk = (key, topics) => STATS.includes(key) || (typeof key === 'string' && key.startsWith('topic:') && topics.includes(key.slice(6)));

function actorProblems(id, actor, topics) {
    const at = `checks.policy.actors.${id}`;
    if (!isRecord(actor) || actor.id !== id || !ACTOR_ID.test(id)) return [`${at} is not whole.`];
    const errors = [];
    if (typeof actor.name !== 'string' || !actor.name.trim() || actor.name.length > MAX_NAME) errors.push(`${at} needs a name of at most ${MAX_NAME} characters.`);
    if (!isRecord(actor.bonuses) || Object.keys(actor.bonuses).length > MAX_BONUSES) errors.push(`${at}.bonuses is a record of at most ${MAX_BONUSES}.`);
    else for (const [key, value] of Object.entries(actor.bonuses)) if (!bonusKeyOk(key, topics) || !isInt(value) || Math.abs(value) > BONUS_LIMIT) errors.push(`${at}.bonuses.${key} is a stat or topic and a whole number from -${BONUS_LIMIT} to ${BONUS_LIMIT}.`);
    for (const key of Object.keys(actor)) if (!['id', 'name', 'bonuses'].includes(key)) errors.push(`${at} has an unknown field "${key}".`);
    return errors;
}

// A row of the results log: whole numbers for the dice and the total, a band word, and the reply it stands on.
function rowProblem(id, row) {
    if (!CHECK_ID.test(id) || !isRecord(row) || row.id !== id) return `checks.log.${id} is not a check.`;
    if (!isInt(row.die) || !isInt(row.total) || !isInt(row.dc) || !BANDS.includes(row.band)) return `checks.log.${id} needs whole dice and a band.`;
    if (typeof row.evidence !== 'string' || !/^[a-z]{2}_[0-9a-z]{8}$/.test(row.evidence)) return `checks.log.${id} needs the evidence it stands on.`;
    return null;
}

function logProblems(log) {
    if (!isRecord(log)) return ['checks.log is not an object.'];
    const keys = Object.keys(log);
    if (keys.length > MAX_LOG) return [`checks.log holds more than ${MAX_LOG} checks.`];
    const problem = keys.map(id => rowProblem(id, log[id])).find(Boolean);
    return problem ? [problem] : [];
}

/** The validator: `slice` is the checks state; `topics` are the names in the topic table. */
export function validateChecks(slice, topics) {
    if (!isRecord(slice) || !isRecord(slice.policy)) return ['checks is not { policy, writes, log }.'];
    const errors = [];
    const { actors, defaultActor } = slice.policy;
    if (!isRecord(actors) || Object.keys(actors).length > MAX_ACTORS) return [`checks.policy.actors is a record of at most ${MAX_ACTORS}.`];
    for (const [id, actor] of Object.entries(actors)) errors.push(...actorProblems(id, actor, topics));
    if (!(defaultActor === null || (typeof defaultActor === 'string' && Object.hasOwn(actors, defaultActor)))) errors.push('checks.policy.defaultActor is null or an actor.');
    for (const key of Object.keys(slice.policy)) if (!['actors', 'defaultActor'].includes(key)) errors.push(`checks.policy has an unknown field "${key}".`);
    errors.push(...ledgerProblems(slice.writes, 'checks.writes'));
    errors.push(...logProblems(slice.log));
    for (const key of Object.keys(slice)) if (!['policy', 'writes', 'log'].includes(key)) errors.push(`checks has an unknown field "${key}".`);
    return errors.slice(0, 10);
}
