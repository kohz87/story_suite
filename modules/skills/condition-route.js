// Who a wounds or strain line is for: the reader ("you", or the persona's name stored by Edit) or a person NPC State knows (by name). Also the
// steps a line names and the key that makes its change once (the same line again in the same reply is the same change). Pure apart from the asks.

import { hashJson } from '../../core/replay.js';
import { ask } from './ask.js';
import { isRecord } from './shape.js';
import { labelOf } from './line-labels.js';
import { isYouName } from '../people/you-name-rule.js';

const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/**
 * → { reader: true } for the reader, or { reader: false, id, key, name } for a person: `key` is the dossier's id (npc_…, what people.* and Bag
 * take), `id` the NPC State id. A name that is nobody's fails NOT_FOUND.
 */
export function routeOf(ctx, who) {
    const name = String(who ?? '').trim();
    if (!name) ctx.fail('INVALID', 'The line names who it is for.');
    if (ctx.carrier?.rules?.includes('youName') === true) {
        // (static mark youName: NPC State's one rule, ../people/you-name-rule.js: the name Edit stored, else the one pinned on the reply, never the live
        // persona; the whole name or the first name is the reader only when no person, pack cast person or new person of this reply could be meant)
        if (isYouName(ctx, name)) return { reader: true };
    } else {
        // (the name stored by Edit, else the persona's live name: a new chat has none stored yet)
        const own = ask(ctx, 'skills.reader', {}).value?.name || String(ask(ctx, 'persona.name', {}).value ?? '').trim();
        if (same(name, 'you') || (own && same(name, own))) return { reader: true };
    }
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

/** The key of a line: the reply it stands on, who it is for (`target`, as routeOf answers) and what it says, so two different blows both count. */
export function lineKey(ctx, line, target) {
    const said = [line?.kind ?? '', target.reader ? 'you' : target.key, labelOf(line, 'steps') ?? '', (labelOf(line, 'kind') ?? '').toLowerCase(), (labelOf(line, 'why') ?? '').toLowerCase()];
    return `${replyKeyOf(ctx).slice(0, 40)}:${hashJson(said).slice(0, 16)}`;
}
