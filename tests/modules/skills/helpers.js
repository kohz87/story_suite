// A command context for the skills module, in outline (as tests/modules/checks/helpers.js): a handler runs on drafts, the drafts are validated
// and diffed with core/ops.js, claims are a real set, `roll` is a fixed die, `time` and the reply are given, and the queries other modules
// answer (director.replyClock here) are given by the test. `settings(id)` answers the checks bucket with `checks`, others with {}.
import { part } from '../../../modules/skills/index.js';
import { apply, checkOps, diff } from '../../../core/ops.js';
import { applySkillsLine } from '../../../modules/skills/line-dispatch.js';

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

export const makeState = () => deepFreeze({ v: 2, meta: { rev: 0, claims: {} }, domains: { skills: part.domains.skills.initial() } });

/**
 * Runs a command (its name), or a line (`line: { kind, name, labels }`) on `state`: `{ ok, state, result, ops }` or `{ ok: false, code, message, state }`.
 * Options: `cause` ('ui' | 'capture' | 'system' | 'story'), `caller`, `checks` (the checks settings), `queries` (name -> answer or function),
 * `source` ({ evidence }), `reply` ({ sid }), `time` (minutes now, or null), `seed`.
 */
export function run(state, type, payload, options = {}) {
    return execute(state, options, ctx => (type.startsWith('line:') ? applySkillsLine(ctx, deepFreeze(structuredClone(payload))) : part.commands[type](ctx, deepFreeze(structuredClone(payload)))));
}

function execute(state, { cause = 'ui', caller = null, checks = {}, queries = {}, source = null, reply = null, time = null, seed = 7 } = {}, handler) {
    const rev = state.meta.rev + 1;
    const drafts = {};
    const claims = { ...state.meta.claims };
    let counter = seed;
    const ctx = {
        rev, cause, caller, source, reply,
        read: domain => deepFreeze(structuredClone(drafts[domain] ?? state.domains[domain])),
        draft: domain => { drafts[domain] ??= structuredClone(state.domains[domain]); return drafts[domain]; },
        call: (name, args) => part.commands[name]({ ...ctx, caller: 'skills' }, deepFreeze(structuredClone(args))),
        claim: key => { if (Object.hasOwn(claims, key)) return false; claims[key] = true; return true; },
        rng: () => { counter = (counter * 16807) % 2147483647; return counter / 2147483647; },
        roll: () => ({ total: 10, dice: [10] }),
        settings: id => structuredClone(id === 'checks' ? checks : {}),
        time: () => time,
        feature: () => true,
        ifThere: () => {},
        absolute: () => {},
        fail: (code, message) => { throw new Rejected(code, message); },
        query: (name, args) => {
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

/** The state after a list of runs (each `{ ops }`), by replaying their ops from `initial`. */
export const replay = (initial, runs) => runs.reduce((state, one) => apply(state, one.ops), initial);

let writes = 0;
export const write = () => `wr_${(writes += 1).toString(36).padStart(8, '0')}`;
export const EVIDENCE = 'rp_00000001';
