// Who a wounds or strain line is for: the reader ("you", or the name given at character creation) or a person NPC State knows (by name). Also the
// steps a line names and the key that makes its change once (a retry of the same reply is the same change). Pure apart from the asks.

import { ask } from './ask.js';
import { isRecord } from './shape.js';
import { labelOf } from './line-labels.js';

const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/**
 * → { reader: true } for the reader, or { reader: false, id, key, name } for a person: `key` is the dossier's id (npc_…, what people.* and Bag
 * take), `id` the NPC State id. A name that is nobody's fails NOT_FOUND.
 */
export function routeOf(ctx, who) {
    const name = String(who ?? '').trim();
    if (!name) ctx.fail('INVALID', 'The line names who it is for.');
    const own = ask(ctx, 'skills.reader', {}).value?.name ?? '';
    if (same(name, 'you') || (own && same(name, own))) return { reader: true };
    const identity = ask(ctx, 'npc.identity', { name }).value;
    if (!isRecord(identity) || typeof identity.nativeKey !== 'string') ctx.fail('NOT_FOUND', `No one called ${name.slice(0, 40)}.`);
    return { reader: false, id: identity.id, key: identity.nativeKey, name: typeof identity.name === 'string' ? identity.name : name };
}

/** The whole steps a line's `steps:` names, from 1 to 5 (`text` as labelOf gives it). */
export function stepsOf(ctx, text) {
    if (!/^[1-5]$/u.test(String(text ?? '').trim())) ctx.fail('INVALID', 'steps is a whole number from 1 to 5.');
    return Number(String(text).trim());
}

/** The reply a line stands on (its sid, or the evidence it is read on): the same for every line of one reply. */
export function replyKeyOf(ctx) {
    return String(ctx.reply?.sid ?? ctx.source?.evidence ?? 'none');
}

/** The key of a line: the reply it stands on and its place in the reply, so the same line twice in one reply makes its change once. */
export function lineKey(ctx, line, at = 0) {
    return `${replyKeyOf(ctx)}:${at}:${line?.kind ?? ''}:${labelOf(line, 'why') ?? ''}`;
}
