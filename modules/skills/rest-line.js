// The `~ rest` change line: `~ rest <who> | kind: night` (strain to Fresh) or `kind: short` (one step off the strain). Goes to skills.rest for the
// reader, or people.rest for a person.

import { labelOf } from './line-labels.js';
import { lineKey, routeOf } from './condition-route.js';

const KINDS = ['night', 'short'];

/** Applies one `~ rest` line; `at` is the line's place in its reply. */
export function applyRestLine(ctx, line, at = 0) {
    const target = routeOf(ctx, line?.name);
    const kind = String(labelOf(line, 'kind') ?? '').trim().toLowerCase();
    if (!KINDS.includes(kind)) ctx.fail('INVALID', 'kind is night or short.');
    const payload = { kind, key: lineKey(ctx, line, at) };
    if (target.reader) return { ...ctx.call('skills.rest', payload), narrate: true };
    return { ...ctx.call('people.rest', { id: target.key, ...payload }), narrate: true };
}
