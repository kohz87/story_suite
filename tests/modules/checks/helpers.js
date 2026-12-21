// A command context for the checks module, in outline: a handler runs on drafts, the drafts are validated and diffed with core/ops.js, claims
// are a real set, `roll` is a fixed die, and the queries other modules answer (npc.identity, npc.socialModifier, story.evidence) are given by the test.
import { checkKind, part } from '../../../modules/checks/index.js';
import { apply, checkOps, diff } from '../../../core/ops.js';
import { projection } from '../../../modules/checks/state.js';

export function deepFreeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        Object.freeze(value);
        for (const child of Object.values(value)) deepFreeze(child);
    }
    return value;
}

export class Rejected extends Error {
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}

export const makeState = () => deepFreeze({ v: 2, meta: { rev: 0, claims: {} }, domains: { checks: part.domains.checks.initial() } });

/**
 * Runs `type` (a command name, or 'check' for the `? check` kind) on `state`: `{ ok, state, result, ops }` or `{ ok: false, code, message, state }`.
 * Options: `cause` ('ui' | 'capture' | 'system'), `caller`, `settings`, `queries` (name -> answer or (args) => answer; a missing name throws),
 * `source` ({ evidence }), `die` (the d20 the host rolls), `seed`, `features` (id -> on, for ctx.feature), `calls` (another module's command name -> handler).
 */
export function run(state, type, payload, options = {}) {
    return execute(state, options, ctx => (type === 'check' ? checkKind.apply(ctx, payload) : part.commands[type](ctx, deepFreeze(structuredClone(payload)))));
}

function execute(state, { cause = 'ui', caller = null, settings = {}, queries = {}, source = null, die = 10, seed = 7, features = {}, calls = {} } = {}, handler) {
    const rev = state.meta.rev + 1;
    const drafts = {};
    const claims = { ...state.meta.claims };
    let counter = seed;
    const ctx = {
        rev, cause, caller, source,
        read: domain => deepFreeze(structuredClone(drafts[domain] ?? state.domains[domain])),
        draft: domain => { drafts[domain] ??= structuredClone(state.domains[domain]); return drafts[domain]; },
        call: (name, args) => (Object.hasOwn(calls, name) ? calls[name](args) : part.commands[name]({ ...ctx, caller: 'checks' }, deepFreeze(structuredClone(args)))),
        feature: id => features[id] === true,
        claim: key => { if (Object.hasOwn(claims, key)) return false; claims[key] = true; return true; },
        rng: () => { counter = (counter * 16807) % 2147483647; return counter / 2147483647; },
        roll: () => ({ total: die, dice: [die] }),
        settings: () => structuredClone(settings),
        fail: (code, message) => { throw new Rejected(code, message); },
        query: (name, args) => {
            if (name === 'checks.policy') return projection(drafts.checks ?? state.domains.checks, settings);
            if (!Object.hasOwn(queries, name)) throw new Rejected('NOT_FOUND', `There is no query called "${name}".`);
            const answer = queries[name];
            return typeof answer === 'function' ? deepFreeze(structuredClone(answer(args))) : answer;
        },
    };
    let result;
    try {
        result = handler(ctx);
    } catch (error) {
        return { ok: false, code: error.code ?? 'FAILED', message: error.message, state };
    }
    for (const [domain, draft] of Object.entries(drafts)) {
        const errors = part.domains[domain]?.validate(draft, state) ?? [];
        if (errors.length) return { ok: false, code: 'INVALID', message: errors.join(' '), state };
    }
    const next = { ...state, meta: { rev, claims }, domains: { ...state.domains, ...structuredClone(drafts) } };
    const ops = diff(state, next);
    const problems = checkOps(ops, state);
    if (problems.length) return { ok: false, code: 'INVALID', message: problems.join(' '), state };
    return { ok: true, state: deepFreeze(next), result, ops };
}

/** The policy hash of a state under settings. */
export const hashOf = (state, settings = {}) => projection(state.domains.checks, settings).hash;
export const replay = (initial, runs) => runs.reduce((state, one) => apply(state, one.ops), initial);
let writes = 0;
export const write = () => `wr_${(writes += 1).toString(36).padStart(8, '0')}`;
export const EVIDENCE = 'rp_00000001';
