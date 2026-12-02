// The ctx.stepped mark (commands/ctx.js calls it): a count this command moves by a number of steps and keeps between two bounds, so replay clamps
// the step where the count then stands (ops/stepped.js). One step per count per command: a second one would have to be a sum, which clamps wrongly.
// The owner check and the shape of the path are the ctx's own rules, as ctx.absolute and ctx.anchored have them.

import { escapeKey } from '../ops.js';
import { fail } from './shared.js';

const isBound = value => value === undefined || value === null || Number.isSafeInteger(value);

/** Marks the count at `path` of `domain` as stepped by `by` on `tx` (a transaction): `bounds` is { min, max }, null or whole numbers. */
export function markStepped(tx, { registry, moduleId, domain, path, by, bounds = {} }) {
    const owner = registry.domainOwner(domain);
    if (owner !== moduleId) fail('NOT_OWNER', `${moduleId} cannot set a count in ${domain}: only its owner can.`);
    if (typeof path !== 'string' || !/^\/[^~]/.test(path)) fail('INVALID', `A count to step is a path inside the domain, like "/wounds", not "${path}".`);
    if (!Number.isSafeInteger(by)) fail('INVALID', 'A stepped count moves by a whole number of steps.');
    if (!isBound(bounds.min) || !isBound(bounds.max)) fail('INVALID', 'The bounds of a stepped count are whole numbers, or none.');
    const min = bounds.min ?? null;
    const max = bounds.max ?? null;
    if (min !== null && max !== null && min > max) fail('INVALID', 'The lower bound of a stepped count is not above its upper bound.');
    const at = `/domains/${escapeKey(domain)}${path}`;
    if (tx.absolute.has(at) || tx.anchored.has(at)) fail('CONFLICT', `${path} is already set (ctx.absolute or ctx.anchored); it cannot be stepped too.`);
    if (tx.stepped.has(at)) fail('CONFLICT', `${path} is already stepped by this command; a second step is a separate command.`);
    tx.stepped.set(at, { by, min, max });
}
