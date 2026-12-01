// The checks state: { policy: { actors, defaultActor }, writes, log }. The policy is what a reply's rolls read (actors and their standalone
// bonuses); the log keeps each check's result row (see record.js). The policy's hash is what writers compare with `expectedHash`.
// Missing parts read as empty. Pure.

import { hashJson } from '../world/hash.js';
import { isRecord } from './is-record.js';

/** The empty checks state. */
export function initialChecks() {
    return { policy: { actors: {}, defaultActor: null }, writes: {}, log: {} };
}

/** The policy of a state (the missing parts read as empty). */
export function policyOf(checks) {
    const policy = isRecord(checks?.policy) ? checks.policy : {};
    return {
        actors: isRecord(policy.actors) ? policy.actors : {},
        defaultActor: typeof policy.defaultActor === 'string' ? policy.defaultActor : null,
    };
}

/** The settings the policy hash covers: whether NPC State's social modifier is added (the check numbers are not policy: they apply from the next reply). */
export function effective(settings) {
    return { social: settings?.social !== false };
}

/** The read-only projection `checks.policy` answers, with the hash `expectedHash` is compared with. */
export function projection(checks, settings) {
    const policy = policyOf(checks);
    const actors = Object.fromEntries(Object.keys(policy.actors).sort().map(id => {
        const bonuses = policy.actors[id].bonuses ?? {};
        return [id, { id, name: policy.actors[id].name, bonuses: Object.fromEntries(Object.keys(bonuses).sort().map(key => [key, bonuses[key]])) }];
    }));
    const body = { actors, defaultActor: policy.defaultActor, ...effective(settings) };
    return { ...structuredClone(body), hash: hashJson(body) };
}
