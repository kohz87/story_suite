// A command context for the wounds and strain commands, in outline (as tests/modules/skills/helpers.js): a handler runs on drafts, the drafts are
// diffed with core/ops.js, claims are a real set, `ifThere` and `absolute` are recorded in `marks` (so a test can see what a replay would count),
// and the queries other modules answer (Bag's armour, the Director's clock, the reader's name) are given by the test. `settings('checks')` is the
// checks settings given. Public face: run, makeCondState, rows.
import { apply, checkOps, diff } from '../../../core/ops.js';
import { initialSkills } from '../../../modules/skills/state.js';
import { conditionCommands } from '../../../modules/skills/condition-commands.js';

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

/** A row of the reader's skills: id, name, Strain cost, practice points (100 a rank). */
export const row = (id, name, cost = 'free', points = 0) => ({ id, name, description: '', cost, points });

/** An empty skills state with the given rows (and an optional condition). */
export function makeCondState(rows = [], condition = undefined) {
    const skills = { ...initialSkills(), skills: Object.fromEntries(rows.map(item => [item.id, item])) };
    if (condition !== undefined) skills.condition = condition;
    return deepFreeze({ v: 2, meta: { rev: 0, claims: {} }, domains: { skills } });
}

/**
 * Runs a condition command (its name) on `state`: `{ ok, state, result, ops, marks }` or `{ ok: false, code, message, state }`. Options: `cause`
 * ('ui' | 'story' | 'system'), `caller`, `checks` (the checks settings), `queries` (name -> answer or function of args), `reply` ({ sid }), `time`.
 */
export function run(state, type, payload, options = {}) {
    const { cause = 'story', caller = 'skills', checks = {}, queries = {}, reply = null, time = null } = options;
    const rev = state.meta.rev + 1;
    const drafts = {};
    const claims = { ...state.meta.claims };
    const marks = [];
    const ctx = {
        rev, cause, caller, source: null, reply,
        read: domain => deepFreeze(structuredClone(drafts[domain] ?? state.domains[domain])),
        draft: domain => { drafts[domain] ??= structuredClone(state.domains[domain]); return drafts[domain]; },
        call: (name, args) => {
            const handler = conditionCommands[name];
            if (!handler) throw Object.assign(new Error(`no command ${name}`), { code: 'UNKNOWN_COMMAND' });
            return handler({ ...ctx, caller: 'skills' }, deepFreeze(structuredClone(args)));
        },
        claim: key => { if (Object.hasOwn(claims, key)) return false; claims[key] = true; return true; },
        roll: () => ({ total: 10, dice: [10] }),
        settings: id => structuredClone(id === 'checks' ? checks : {}),
        time: () => time,
        feature: () => true,
        ifThere: (domain, path) => marks.push(`ifThere ${domain}${path}`),
        absolute: (domain, path) => marks.push(`absolute ${domain}${path}`),
        fail: (code, message) => { throw new Rejected(code, message); },
        query: (name, args) => {
            if (!Object.hasOwn(queries, name)) throw new Rejected('NOT_FOUND', `There is no query called "${name}".`);
            const answer = queries[name];
            return typeof answer === 'function' ? deepFreeze(structuredClone(answer(args))) : deepFreeze(structuredClone(answer));
        },
    };
    let result;
    try {
        result = conditionCommands[type](ctx, deepFreeze(structuredClone(payload)));
    } catch (error) {
        return { ok: false, code: error.code ?? 'FAILED', message: error.message, state };
    }
    const next = { ...state, meta: { rev, claims }, domains: { ...state.domains, ...structuredClone(drafts) } };
    const ops = diff(state, next);
    const problems = checkOps(ops, state);
    if (problems.length) return { ok: false, code: 'INVALID', message: problems.join(' '), state };
    return { ok: true, state: deepFreeze(next), result, ops, marks };
}

/** The state after a list of runs (each `{ ops }`), by replaying their ops from `initial`. */
export const replay = (initial, runs) => runs.reduce((state, one) => apply(state, one.ops), initial);
