// A companion's condition in the people domain. It is kept beside the records, not in them (`condition`, a key NPC State's own writes keep):
// `wounds[id] = { wounds }` and `strain[id] = { strain }` (counts a replay adds and takes away: a deleted reply takes only its own change, and a
// later change stands when the reply that first hurt the person is gone), and `shields["<id> <fight>"]` (the fights a shield has turned a hit in).
// Read through the skills module's rules. Pure apart from the write.

import { conditionOf } from '../skills/condition-state.js';

const MAX_FIGHTS = 10;

/** The condition of person `id` in a people slice (unhurt and fresh when it holds none). */
export function readPersonCondition(slice, id) {
    const kept = slice?.condition;
    const prefix = `${id} `;
    const shield = Object.keys(kept?.shields ?? {}).filter(key => key.startsWith(prefix)).map(key => key.slice(prefix.length));
    return conditionOf({ wounds: kept?.wounds?.[id]?.wounds, strain: kept?.strain?.[id]?.strain, shield });
}

/** Writes on the people draft the parts of `next` that differ from `prev`, as person `id`'s condition. */
export function writePersonCondition(ctx, domain, id, prev, next) {
    const draft = ctx.draft(domain);
    const kept = draft.condition ??= { wounds: {}, strain: {}, shields: {} };
    for (const part of ['wounds', 'strain']) {
        if (prev[part] === next[part]) continue;
        if (kept[part][id]) kept[part][id][part] = next[part];
        else kept[part][id] = { [part]: next[part] };
    }
    for (const fight of next.shield) if (!prev.shield.includes(fight)) kept.shields[`${id} ${fight}`] = true;
    // (as the reader's list, a person keeps their last ten fights)
    const old = Object.keys(kept.shields).filter(key => key.startsWith(`${id} `)).slice(0, -MAX_FIGHTS);
    for (const key of old) delete kept.shields[key];
}

/** Sets person `id` to Fresh after a night: a set, so it stays Fresh on replay whatever came before it (skipped when their strain count is gone). */
export function freshenPerson(ctx, domain, id) {
    if (!ctx.read(domain)?.condition?.strain?.[id]) return;
    ctx.draft(domain).condition.strain[id].strain = 0;
    ctx.ifThere?.(domain, `/condition/strain/${id}`);
    ctx.absolute?.(domain, `/condition/strain/${id}/strain`);
}
