// The `checks.actor` command: a player's standalone actor (a name and its bonuses, to a stat or a topic) and which one is the default. Only the
// player can set one (the story cannot); a write carries its `write` id and the policy hash it was made on, and a retry with the same write
// returns the saved result. Bonuses are whole numbers within BONUS_LIMIT.

import { ACTOR_ID, MAX_NAME } from './ids.js';
import { BONUS_LIMIT, MAX_ACTORS, MAX_BONUSES } from './limits.js';
import { isRecord } from './is-record.js';
import { draftChecks } from './draft.js';
import { bonusKeyOk, validateChecks } from './validate.js';
import { policyOf, projection } from './state.js';
import { TOPIC_NAMES } from './topics.js';
import { WRITE_ID, fingerprintOf, idFrom, remember, retryOf } from '../world/writes.js';

const text = value => String(value ?? '').normalize('NFC').replace(/\p{Cf}+/gu, '').replace(/\s+/gu, ' ').trim();
const FIELDS = ['write', 'id', 'name', 'bonuses', 'makeDefault', 'expectedHash'];
const HASH = /^[0-9a-f]{64}$/;

function shape(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'checks.actor takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `checks.actor does not take "${extra}".`);
    for (const key of ['write', 'name', 'expectedHash']) if (!Object.hasOwn(payload, key)) ctx.fail('INVALID', `checks.actor needs ${key}.`);
}

function bonusesOf(ctx, value) {
    if (!isRecord(value) || Object.keys(value).length > MAX_BONUSES) ctx.fail('INVALID', `Bonuses are a record of at most ${MAX_BONUSES}.`);
    for (const [key, amount] of Object.entries(value)) {
        if (!bonusKeyOk(key, TOPIC_NAMES)) ctx.fail('INVALID', `"${key}" is not a stat or a topic:<name>.`);
        if (!Number.isSafeInteger(amount) || Math.abs(amount) > BONUS_LIMIT) ctx.fail('INVALID', `A bonus is a whole number from -${BONUS_LIMIT} to ${BONUS_LIMIT}.`);
    }
    return { ...value };
}

/** `checks.actor` as a command handler: a new or changed actor. → { summary, narrate, data }. */
export function checksActor(ctx, payload) {
    shape(ctx, payload);
    if (!WRITE_ID.test(payload.write ?? '')) ctx.fail('INVALID', 'checks.actor needs the id of the write that asks for it.');
    if (!HASH.test(payload.expectedHash ?? '')) ctx.fail('INVALID', 'checks.actor needs the hash of the policy it was made on.');
    const name = text(payload.name);
    if (!name || name.length > MAX_NAME) ctx.fail('INVALID', `An actor has a name of at most ${MAX_NAME} characters.`);
    if (payload.id !== undefined && !ACTOR_ID.test(payload.id)) ctx.fail('INVALID', 'An actor id looks like ca_k3f9a2qz.');
    if (payload.makeDefault !== undefined && typeof payload.makeDefault !== 'boolean') ctx.fail('INVALID', 'makeDefault is true or false.');
    const bonuses = payload.bonuses === undefined ? undefined : bonusesOf(ctx, payload.bonuses);
    const checks = ctx.read('checks');
    const policy = policyOf(checks);
    const known = payload.id !== undefined && Object.hasOwn(policy.actors, payload.id);
    // Only the player's own setting: the story cannot make an actor.
    const issuer = ctx.cause === 'ui' && !ctx.caller;
    if (!issuer) ctx.fail('REFUSED', 'checks.actor is the player\'s own setting; the story cannot make it.');
    const fingerprint = fingerprintOf('checks.actor', payload);
    const retry = retryOf(checks.writes, payload.write, fingerprint);
    if (retry?.conflict) ctx.fail('CONFLICT', 'That write was already made with another meaning.');
    if (retry?.result) return { summary: '', narrate: false, data: { v2: { key: `checks.actor:${retry.result.actor}`, result: retry.result } } };
    if (payload.id !== undefined && !known) ctx.fail('NOT_FOUND', 'That actor is not there.');
    if (projection(checks, ctx.settings()).hash !== payload.expectedHash) ctx.fail('STALE', 'The checks settings changed since they were read.');
    if (!known && Object.keys(policy.actors).length >= MAX_ACTORS) ctx.fail('LIMITED', `There are at most ${MAX_ACTORS} actors.`);
    const draft = draftChecks(ctx).policy;
    const id = known ? payload.id : payload.id ?? idFrom(ctx, 'ca', draft.actors);
    draft.actors[id] = { id, name, bonuses: bonuses ?? (known ? { ...policy.actors[id].bonuses } : {}) };
    if (payload.makeDefault === true || draft.defaultActor === null) draft.defaultActor = id;
    const result = { actor: id, hash: projection({ policy: draft }, ctx.settings()).hash };
    remember(draftChecks(ctx).writes, payload.write, fingerprint, result);
    const errors = validateChecks({ ...checks, policy: draft }, TOPIC_NAMES);
    if (errors.length) ctx.fail('INVALID', errors.join(' '));
    return { summary: '', narrate: false, data: { v2: { key: `checks.actor:${id}`, result } } };
}
