// The ctx.stepped mark (commands/ctx.js calls it): a count this command moves by a number of steps and keeps between two bounds, so replay clamps
// the step where the count then stands (ops/stepped.js). One stored step per count per command: a step back the other way is refused, as the sum would clamp wrongly.
// Steps the same way by one command add up. The owner check and the shape of the path are the ctx's own rules, as ctx.absolute and ctx.anchored have them.

import { escapeKey, parsePath } from '../ops.js';
import { fail } from './shared.js';

const isBound = value => value === undefined || value === null || Number.isSafeInteger(value);

/** Marks the count at `path` of `domain` as stepped by `by` on `tx` (a transaction): `bounds` is { min, max }, null or whole numbers, `over` (a count already past max stays) and `less` (what max is less by: ops/stepped.js). */
export function markStepped(tx, { registry, moduleId, domain, path, by, bounds = {} }) {
    const owner = registry.domainOwner(domain);
    if (owner !== moduleId) fail('NOT_OWNER', `${moduleId} cannot set a count in ${domain}: only its owner can.`);
    if (typeof path !== 'string' || !/^\/[^~]/.test(path)) fail('INVALID', `A count to step is a path inside the domain, like "/wounds", not "${path}".`);
    if (!Number.isSafeInteger(by)) fail('INVALID', 'A stepped count moves by a whole number of steps.');
    if (!isBound(bounds.min) || !isBound(bounds.max)) fail('INVALID', 'The bounds of a stepped count are whole numbers, or none.');
    const min = bounds.min ?? null;
    const max = bounds.max ?? null;
    if (min !== null && max !== null && min > max) fail('INVALID', 'The lower bound of a stepped count is not above its upper bound.');
    const over = bounds.over === true;
    const at = `/domains/${escapeKey(domain)}${path}`;
    if (tx.absolute.has(at) || tx.anchored.has(at)) fail('CONFLICT', `${path} is already set (ctx.absolute or ctx.anchored); it cannot be stepped too.`);
    const held = tx.stepped.get(at);
    // (two steps the same way on the same track clamp to what their sum clamps to; opposite ways do not)
    if (held && !(held.min === min && held.max === max && (held.over === true) === over && Math.sign(held.by) === Math.sign(by))) fail('CONFLICT', `${path} is already stepped the other way or on another track by this command; that step is a separate command.`);
    tx.stepped.set(at, { by: (held?.by ?? 0) + by, min, max, ...(over ? { over: true } : {}), ...(bounds.less ? { less: structuredClone(bounds.less) } : {}) });
}

/** Puts the step `stepped` on the `add` in `changes` that makes the count at `at` (its map made with it: the count then gets an `add` of its own). → whether there was one. */
export function firstStep(changes, at, stepped) {
    const cut = at.lastIndexOf('/');
    const map = changes.find(change => change.op === 'add' && change.path === at.slice(0, cut));
    if (map) {
        const { [parsePath(at).at(-1)]: _count, ...rest } = map.value;
        map.value = rest;
        changes.push({ op: 'add', path: at, ...stepped });
        return true;
    }
    const own = changes.find(change => change.op === 'add' && change.path === at);
    if (own) Object.assign(own, stepped);
    return Boolean(own);
}
